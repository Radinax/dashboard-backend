import { and, count, desc, eq, like } from "drizzle-orm";
import { db } from "../../db/index.js";
import { projects } from "../../db/schema.js";
import { httpError } from "../../lib/errors.js";
import type {
  CreateProjectInput,
  ListProjectsQuery,
  Project,
  UpdateProjectInput,
} from "./projects.schemas.js";

type ProjectRow = typeof projects.$inferSelect;

const toProject = (r: ProjectRow): Project => ({
  id: r.id,
  name: r.name,
  description: r.description,
  status: r.status,
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
});

/** All queries are scoped to `ownerId` — a user can only ever see/touch their own rows. */
export function listProjects(ownerId: string, query: ListProjectsQuery) {
  const conditions = [eq(projects.ownerId, ownerId)];
  if (query.status) conditions.push(eq(projects.status, query.status));
  if (query.q) conditions.push(like(projects.name, `%${query.q}%`));
  const where = and(...conditions);

  const total = db.select({ value: count() }).from(projects).where(where).get()?.value ?? 0;
  const rows = db
    .select()
    .from(projects)
    .where(where)
    .orderBy(desc(projects.createdAt))
    .limit(query.pageSize)
    .offset((query.page - 1) * query.pageSize)
    .all();

  return { items: rows.map(toProject), total, page: query.page, pageSize: query.pageSize };
}

export function getProject(ownerId: string, id: string): Project {
  const row = db
    .select()
    .from(projects)
    .where(and(eq(projects.id, id), eq(projects.ownerId, ownerId)))
    .get();
  if (!row) throw httpError(404, "PROJECT_NOT_FOUND", "Project not found");
  return toProject(row);
}

export function createProject(ownerId: string, input: CreateProjectInput): Project {
  const row = db
    .insert(projects)
    .values({ ownerId, name: input.name, description: input.description, status: input.status })
    .returning()
    .get();
  return toProject(row);
}

export function updateProject(ownerId: string, id: string, patch: UpdateProjectInput): Project {
  getProject(ownerId, id); // 404s if not owned/found
  const row = db
    .update(projects)
    .set({ ...patch, updatedAt: new Date() })
    .where(and(eq(projects.id, id), eq(projects.ownerId, ownerId)))
    .returning()
    .get();
  return toProject(row);
}

export function deleteProject(ownerId: string, id: string): void {
  getProject(ownerId, id);
  db.delete(projects)
    .where(and(eq(projects.id, id), eq(projects.ownerId, ownerId)))
    .run();
}
