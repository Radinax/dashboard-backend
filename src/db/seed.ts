import { eq } from "drizzle-orm";
import { hashPassword } from "../lib/auth/password.js";
import { db } from "./index.js";
import { projects, users } from "./schema.js";

const DEMO_EMAIL = "demo@example.com";
const DEMO_PASSWORD = "password123";

/** A date `daysAgo` days before now (used to spread sample data across the chart window). */
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);

async function seed() {
  let user = db.select().from(users).where(eq(users.email, DEMO_EMAIL)).get();
  if (!user) {
    const passwordHash = await hashPassword(DEMO_PASSWORD);
    user = db
      .insert(users)
      .values({ name: "Demo User", email: DEMO_EMAIL, passwordHash })
      .returning()
      .get();
    console.log(`✓ Created demo user — ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  } else {
    console.log(`• Demo user already exists — ${DEMO_EMAIL}`);
  }

  const existing = db.select().from(projects).where(eq(projects.ownerId, user.id)).all();
  if (existing.length > 0) {
    console.log(`• ${existing.length} projects already present; skipping sample data.`);
    process.exit(0);
  }

  const samples = [
    { name: "Acme Website Redesign", status: "active", createdAt: daysAgo(0) },
    { name: "Mobile App MVP", status: "active", createdAt: daysAgo(1) },
    { name: "Q3 Marketing Campaign", status: "paused", createdAt: daysAgo(1) },
    { name: "Internal Design System", status: "active", createdAt: daysAgo(2) },
    { name: "Data Warehouse Migration", status: "archived", createdAt: daysAgo(4) },
    { name: "Customer Portal v2", status: "active", createdAt: daysAgo(5) },
    { name: "Billing Service Rewrite", status: "paused", createdAt: daysAgo(6) },
    { name: "Legacy CRM Sunset", status: "archived", createdAt: daysAgo(6) },
  ] as const;

  db.insert(projects)
    .values(
      samples.map((s) => ({
        ownerId: user.id,
        name: s.name,
        description: `Sample project — ${s.name}.`,
        status: s.status,
        createdAt: s.createdAt,
        updatedAt: s.createdAt,
      })),
    )
    .run();
  console.log(`✓ Seeded ${samples.length} projects.`);
  process.exit(0);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
