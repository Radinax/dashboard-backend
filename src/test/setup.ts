import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { afterEach, beforeAll } from "vitest";
import { db } from "../db/index.js";
import { projects, refreshTokens, users } from "../db/schema.js";

// Build the schema once into this file's isolated in-memory DB (Vitest gives each
// test file its own module graph → its own `:memory:` connection).
beforeAll(() => {
  migrate(db, { migrationsFolder: "drizzle" });
});

// Start every test from a clean slate so row counts and stats are deterministic.
afterEach(() => {
  db.delete(refreshTokens).run();
  db.delete(projects).run();
  db.delete(users).run();
});
