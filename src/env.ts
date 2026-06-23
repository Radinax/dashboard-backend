import "dotenv/config";
import { z } from "zod";

/**
 * The single, validated source of env config. Import `env` anywhere instead of
 * reading `process.env` directly — a missing/invalid var fails fast at startup
 * with a readable error rather than surfacing as `undefined` deep in a handler.
 */
const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(8787),
  DATABASE_PATH: z.string().min(1).default("./data.db"),
  JWT_SECRET: z.string().min(16).default("dev-only-insecure-secret-change-me-please-32chars"),
  CORS_ORIGIN: z.string().min(1).default("http://localhost:5173"),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("❌ Invalid environment:", z.flattenError(parsed.error).fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === "production";
