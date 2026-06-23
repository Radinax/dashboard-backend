import { describe, expect, it } from "vitest";
import { app, authHeader, createProject, readJson, registerUser } from "../../test/helpers.js";

interface DashboardStats {
  totalProjects: number;
  byStatus: { active: number; paused: number; archived: number };
  createdLast7Days: Array<{ date: string; count: number }>;
  recentProjects: Array<{ id: string; name: string; status: string; createdAt: string }>;
}

const stats = (token: string): Promise<DashboardStats> =>
  readJson<DashboardStats>(app.request("/api/dashboard/stats", { headers: authHeader(token) }));

describe("dashboard stats", () => {
  it("aggregates totals, status breakdown, a 7-day series, and recent projects", async () => {
    const { token } = await registerUser();
    await createProject(token, { name: "A", status: "active" });
    await createProject(token, { name: "B", status: "active" });
    await createProject(token, { name: "C", status: "archived" });

    const s = await stats(token);
    expect(s.totalProjects).toBe(3);
    expect(s.byStatus).toEqual({ active: 2, paused: 0, archived: 1 });
    expect(s.createdLast7Days).toHaveLength(7);
    // All created just now → they land in today's (last) bucket.
    expect(s.createdLast7Days.at(-1)?.count).toBe(3);
    expect(s.recentProjects).toHaveLength(3);
  });

  it("is empty for a brand-new user", async () => {
    const { token } = await registerUser();
    const s = await stats(token);
    expect(s.totalProjects).toBe(0);
    expect(s.byStatus).toEqual({ active: 0, paused: 0, archived: 0 });
    expect(s.recentProjects).toEqual([]);
    expect(s.createdLast7Days).toHaveLength(7);
  });

  it("caps recent projects at 5", async () => {
    const { token } = await registerUser();
    for (const name of ["1", "2", "3", "4", "5", "6", "7"]) {
      await createProject(token, { name });
    }
    const s = await stats(token);
    expect(s.totalProjects).toBe(7);
    expect(s.recentProjects).toHaveLength(5);
  });

  it("counts only the requesting user's projects", async () => {
    const a = await registerUser();
    const b = await registerUser();
    await createProject(a.token, { name: "A1" });
    await createProject(a.token, { name: "A2" });
    await createProject(b.token, { name: "B1" });

    expect((await stats(a.token)).totalProjects).toBe(2);
    expect((await stats(b.token)).totalProjects).toBe(1);
  });

  it("requires auth → 401", async () => {
    const res = await app.request("/api/dashboard/stats");
    expect(res.status).toBe(401);
  });
});
