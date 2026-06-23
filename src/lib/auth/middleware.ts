import { createMiddleware } from "hono/factory";
import { httpError } from "../errors.js";
import { verifyAccessToken } from "./tokens.js";

export interface AuthVariables {
  user: { id: string; email: string };
}

/**
 * Gate a route on a valid Bearer access token. On success, `c.get("user")` holds the
 * authenticated id + email. Mount it per-route or per-router (`app.use(requireAuth)`).
 */
export const requireAuth = createMiddleware<{ Variables: AuthVariables }>(async (c, next) => {
  const header = c.req.header("Authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
  if (!token) throw httpError(401, "UNAUTHENTICATED", "Missing or malformed Authorization header");
  try {
    const payload = await verifyAccessToken(token);
    c.set("user", { id: payload.sub, email: payload.email });
  } catch {
    throw httpError(401, "UNAUTHENTICATED", "Invalid or expired access token");
  }
  await next();
});
