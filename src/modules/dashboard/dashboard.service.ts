import { eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { projects } from "../../db/schema.js";

/**
 * Everything the dashboard Home view needs in one round-trip: totals, a status
 * breakdown, a 7-day "created" time series for the chart, and the latest few rows.
 * Computed in JS over the user's rows — fine at template scale; push the buckets
 * into SQL if a user can have very large datasets.
 */
export function getDashboardStats(ownerId: string) {
  const all = db.select().from(projects).where(eq(projects.ownerId, ownerId)).all();

  const byStatus = { active: 0, paused: 0, archived: 0 };
  for (const p of all) byStatus[p.status]++;

  // Last 7 calendar days (oldest → newest), each bucket keyed by YYYY-MM-DD.
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const series = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - (6 - i));
    return { date: d.toISOString().slice(0, 10), count: 0 };
  });
  const indexByDate = new Map(series.map((bucket, i) => [bucket.date, i]));
  for (const p of all) {
    const key = p.createdAt.toISOString().slice(0, 10);
    const i = indexByDate.get(key);
    if (i !== undefined) series[i].count++;
  }

  const recentProjects = [...all]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 5)
    .map((r) => ({
      id: r.id,
      name: r.name,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
    }));

  return {
    totalProjects: all.length,
    byStatus,
    createdLast7Days: series,
    recentProjects,
  };
}
