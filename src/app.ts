import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger as honoLogger } from "hono/logger";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { env } from "./env.js";
import { ApiError } from "./lib/errors.js";
import { authRoutes } from "./modules/auth/auth.routes.js";
import { dashboardRoutes } from "./modules/dashboard/dashboard.routes.js";
import { projectRoutes } from "./modules/projects/projects.routes.js";

export function createApp() {
  const app = new Hono();

  app.use("*", honoLogger());
  // `credentials: true` lets the browser send/receive the httpOnly refresh cookie.
  app.use("/api/*", cors({ origin: env.CORS_ORIGIN, credentials: true }));

  app.get("/health", (c) => c.json({ status: "ok", uptime: process.uptime() }));

  app.route("/api/auth", authRoutes);
  app.route("/api/projects", projectRoutes);
  app.route("/api/dashboard", dashboardRoutes);

  app.notFound((c) =>
    c.json({ code: "NOT_FOUND", message: `No route for ${c.req.method} ${c.req.path}` }, 404),
  );

  // One place turns thrown errors into the canonical { code, message, details } envelope.
  app.onError((err, c) => {
    if (err instanceof ApiError) {
      return c.json(
        { code: err.code, message: err.message, details: err.details },
        err.status as ContentfulStatusCode,
      );
    }
    console.error(err);
    return c.json({ code: "INTERNAL_ERROR", message: "Something went wrong" }, 500);
  });

  return app;
}

export type AppType = ReturnType<typeof createApp>;
