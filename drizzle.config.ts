import { defineConfig } from "drizzle-kit";
import { env } from "./src/env.ts";

// `push` syncs the schema straight to the SQLite file — ideal for a template's fast
// loop. For production, generate versioned migrations instead (`drizzle-kit generate`).
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: env.DATABASE_PATH },
});
