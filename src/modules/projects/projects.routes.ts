import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { type AuthVariables, requireAuth } from "../../lib/auth/middleware.js";
import { createProjectInput, listProjectsQuery, updateProjectInput } from "./projects.schemas.js";
import {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  updateProject,
} from "./projects.service.js";

// Every project route requires auth; the owner id comes from the verified token.
export const projectRoutes = new Hono<{ Variables: AuthVariables }>()
  .use(requireAuth)
  .get("/", zValidator("query", listProjectsQuery), (c) =>
    c.json(listProjects(c.get("user").id, c.req.valid("query"))),
  )
  .post("/", zValidator("json", createProjectInput), (c) =>
    c.json(createProject(c.get("user").id, c.req.valid("json")), 201),
  )
  .get("/:id", (c) => c.json(getProject(c.get("user").id, c.req.param("id"))))
  .patch("/:id", zValidator("json", updateProjectInput), (c) =>
    c.json(updateProject(c.get("user").id, c.req.param("id"), c.req.valid("json"))),
  )
  .delete("/:id", (c) => {
    deleteProject(c.get("user").id, c.req.param("id"));
    return c.body(null, 204);
  });
