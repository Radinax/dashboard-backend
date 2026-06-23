import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { env } from "../../env.js";
import { type AuthVariables, requireAuth } from "../../lib/auth/middleware.js";
import { REFRESH_TTL_DAYS } from "../../lib/auth/tokens.js";
import { loginInput, registerInput } from "./auth.schemas.js";
import {
  getUserById,
  loginUser,
  registerUser,
  revokeRefreshToken,
  rotateRefreshToken,
} from "./auth.service.js";

const REFRESH_COOKIE = "refresh_token";

// httpOnly so JS can't read it; scoped to /api/auth so it only rides refresh/logout
// requests. `secure` in production (HTTPS). SameSite=Lax works for same-site SPA + API.
const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "Lax",
  path: "/api/auth",
  maxAge: REFRESH_TTL_DAYS * 86_400,
} as const;

export const authRoutes = new Hono<{ Variables: AuthVariables }>()
  .post("/register", zValidator("json", registerInput), async (c) => {
    const { refreshToken, refreshExpiresAt, ...session } = await registerUser(c.req.valid("json"));
    setCookie(c, REFRESH_COOKIE, refreshToken, { ...cookieOptions, expires: refreshExpiresAt });
    return c.json(session, 201);
  })
  .post("/login", zValidator("json", loginInput), async (c) => {
    const { refreshToken, refreshExpiresAt, ...session } = await loginUser(c.req.valid("json"));
    setCookie(c, REFRESH_COOKIE, refreshToken, { ...cookieOptions, expires: refreshExpiresAt });
    return c.json(session);
  })
  .post("/refresh", async (c) => {
    const { refreshToken, refreshExpiresAt, ...session } = await rotateRefreshToken(
      getCookie(c, REFRESH_COOKIE),
    );
    setCookie(c, REFRESH_COOKIE, refreshToken, { ...cookieOptions, expires: refreshExpiresAt });
    return c.json(session);
  })
  .post("/logout", async (c) => {
    revokeRefreshToken(getCookie(c, REFRESH_COOKIE));
    deleteCookie(c, REFRESH_COOKIE, { path: "/api/auth" });
    return c.json({ ok: true });
  })
  .get("/me", requireAuth, (c) => c.json({ user: getUserById(c.get("user").id) }));
