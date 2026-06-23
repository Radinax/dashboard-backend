import { Hono } from "hono";
import { type AuthVariables, requireAuth } from "../../lib/auth/middleware.js";
import { getDashboardStats } from "./dashboard.service.js";

export const dashboardRoutes = new Hono<{ Variables: AuthVariables }>()
  .use(requireAuth)
  .get("/stats", (c) => c.json(getDashboardStats(c.get("user").id)));
