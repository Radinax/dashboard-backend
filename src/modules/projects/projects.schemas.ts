import { z } from "zod";

export const projectStatus = z.enum(["active", "paused", "archived"]);

export const project = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  status: projectStatus,
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const createProjectInput = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(2000).default(""),
  status: projectStatus.default("active"),
});

export const updateProjectInput = createProjectInput.partial();

export const listProjectsQuery = z.object({
  status: projectStatus.optional(),
  q: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});

export type Project = z.infer<typeof project>;
export type CreateProjectInput = z.infer<typeof createProjectInput>;
export type UpdateProjectInput = z.infer<typeof updateProjectInput>;
export type ListProjectsQuery = z.infer<typeof listProjectsQuery>;
