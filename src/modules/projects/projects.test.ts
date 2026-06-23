import { describe, expect, it } from "vitest";
import { app, authHeader, createProject, readJson, registerUser } from "../../test/helpers.js";

interface ProjectListing {
  items: Array<{ id: string; name: string; status: string }>;
  total: number;
  page: number;
  pageSize: number;
}

const list = (token: string, query = ""): Promise<ProjectListing> =>
  readJson<ProjectListing>(app.request(`/api/projects${query}`, { headers: authHeader(token) }));

describe("projects routes", () => {
  it("creates a project → 201 with defaults applied", async () => {
    const { token } = await registerUser();
    const { res, data } = await createProject(token, { name: "Alpha" });
    expect(res.status).toBe(201);
    expect(data.name).toBe("Alpha");
    expect(data.status).toBe("active"); // schema default
  });

  it("lists the owner's projects", async () => {
    const { token } = await registerUser();
    await createProject(token, { name: "Alpha" });
    const result = await list(token);
    expect(result.total).toBe(1);
    expect(result.items).toHaveLength(1);
    expect(result.items[0].name).toBe("Alpha");
  });

  it("filters by status", async () => {
    const { token } = await registerUser();
    await createProject(token, { name: "A", status: "active" });
    await createProject(token, { name: "B", status: "archived" });
    await createProject(token, { name: "C", status: "active" });
    const active = await list(token, "?status=active");
    expect(active.total).toBe(2);
    expect(active.items.every((p: { status: string }) => p.status === "active")).toBe(true);
  });

  it("searches by name with ?q", async () => {
    const { token } = await registerUser();
    await createProject(token, { name: "Website Redesign" });
    await createProject(token, { name: "Mobile App" });
    const result = await list(token, "?q=Website");
    expect(result.total).toBe(1);
    expect(result.items[0].name).toBe("Website Redesign");
  });

  it("paginates", async () => {
    const { token } = await registerUser();
    for (const name of ["A", "B", "C"]) await createProject(token, { name });
    const page = await list(token, "?page=1&pageSize=2");
    expect(page.items).toHaveLength(2);
    expect(page.total).toBe(3);
    expect(page.page).toBe(1);
    expect(page.pageSize).toBe(2);
  });

  it("reads, updates, and deletes a project", async () => {
    const { token } = await registerUser();
    const { data } = await createProject(token, { name: "Old name" });

    const got = await app.request(`/api/projects/${data.id}`, { headers: authHeader(token) });
    expect(got.status).toBe(200);

    const patched = await app.request(`/api/projects/${data.id}`, {
      method: "PATCH",
      headers: { ...authHeader(token), "content-type": "application/json" },
      body: JSON.stringify({ name: "New name", status: "paused" }),
    });
    expect(patched.status).toBe(200);
    const updated = await readJson<{ name: string; status: string }>(patched);
    expect(updated.name).toBe("New name");
    expect(updated.status).toBe("paused");

    const deleted = await app.request(`/api/projects/${data.id}`, {
      method: "DELETE",
      headers: authHeader(token),
    });
    expect(deleted.status).toBe(204);

    const gone = await app.request(`/api/projects/${data.id}`, { headers: authHeader(token) });
    expect(gone.status).toBe(404);
  });

  it("404s an unknown project id", async () => {
    const { token } = await registerUser();
    const res = await app.request("/api/projects/does-not-exist", { headers: authHeader(token) });
    expect(res.status).toBe(404);
    expect((await readJson<{ code: string }>(res)).code).toBe("PROJECT_NOT_FOUND");
  });

  it("isolates projects by owner — user B can't see, read, edit, or delete A's", async () => {
    const a = await registerUser();
    const b = await registerUser();
    const { data: secret } = await createProject(a.token, { name: "A's secret" });

    const bList = await list(b.token);
    expect(bList.total).toBe(0);

    const bGet = await app.request(`/api/projects/${secret.id}`, { headers: authHeader(b.token) });
    expect(bGet.status).toBe(404);

    const bPatch = await app.request(`/api/projects/${secret.id}`, {
      method: "PATCH",
      headers: { ...authHeader(b.token), "content-type": "application/json" },
      body: JSON.stringify({ name: "hijacked" }),
    });
    expect(bPatch.status).toBe(404);

    const bDelete = await app.request(`/api/projects/${secret.id}`, {
      method: "DELETE",
      headers: authHeader(b.token),
    });
    expect(bDelete.status).toBe(404);

    // A's project is untouched.
    const aGet = await app.request(`/api/projects/${secret.id}`, { headers: authHeader(a.token) });
    expect((await readJson<{ name: string }>(aGet)).name).toBe("A's secret");
  });

  it("requires auth → 401", async () => {
    const res = await app.request("/api/projects");
    expect(res.status).toBe(401);
  });
});
