import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { env } from "../env.js";
import * as schema from "./schema.js";

// better-sqlite3 = synchronous, zero-config, file-backed SQLite. To host this, swap
// to drizzle-orm/libsql + @libsql/client (Turso) — the query code stays identical.
const sqlite = new Database(env.DATABASE_PATH);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

export const db = drizzle(sqlite, { schema });
export { schema };
