import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    // Isolated in-memory DB + test secrets, set before any module reads `env`.
    env: {
      NODE_ENV: "test",
      DATABASE_PATH: ":memory:",
      JWT_SECRET: "test-secret-at-least-16-chars-long",
    },
    // Build the schema into each file's in-memory DB + wipe rows between tests.
    setupFiles: ["./src/test/setup.ts"],
    globals: false,
  },
});
