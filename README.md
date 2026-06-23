# dashboard-backend

A modern **Node + TypeScript API template** — the backend half of a full-stack base.
Pairs with **`dashboard-frontend`** (React dashboard), but runs standalone.

## Stack (2026)

| Concern | Choice | Why |
| --- | --- | --- |
| Framework | **Hono** (`@hono/node-server`) | TS-first, fast, runs on any JS runtime; official JWT/CORS/logger middleware |
| Validation | **Zod** + `@hono/zod-validator` | one schema = runtime contract + static type; the wire boundary |
| ORM / DB | **Drizzle** + **SQLite** (better-sqlite3) | SQL-native, fully typed; zero-config file DB (swap for libSQL/Turso or Postgres) |
| Auth | **JWT** access + DB-backed rotating refresh cookie | short-lived bearer + httpOnly refresh; `@node-rs/argon2` password hashing |
| Logging | **pino** (+ pino-pretty in dev) | structured logs |
| Tooling | **Biome**, **Vitest**, **tsx**, TypeScript | lint/format, tests, fast dev runner |

Requires **Node ≥ 22.12**.

## Getting started

```bash
pnpm install          # or npm install
cp .env.example .env  # adjust JWT_SECRET etc.
pnpm db:push          # create the SQLite tables from the schema
pnpm db:seed          # demo user (demo@example.com / password123) + sample projects
pnpm dev              # http://localhost:8787  (GET /health)
```

## API

Base path `/api`. Errors are a consistent envelope: `{ code, message, details? }`.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | – | create account → `{ user, accessToken }` + refresh cookie |
| POST | `/api/auth/login` | – | `{ user, accessToken }` + refresh cookie |
| POST | `/api/auth/refresh` | cookie | rotate refresh → new `accessToken` |
| POST | `/api/auth/logout` | cookie | revoke refresh + clear cookie |
| GET | `/api/auth/me` | Bearer | the current user |
| GET | `/api/projects` | Bearer | list (filters: `?status`, `?q`, `?page`, `?pageSize`) |
| POST | `/api/projects` | Bearer | create |
| GET/PATCH/DELETE | `/api/projects/:id` | Bearer | read / update / delete (owner-scoped) |
| GET | `/api/dashboard/stats` | Bearer | totals, status breakdown, 7-day series, recent — powers the Home view |

Access tokens are short-lived (15 min); the client refreshes via the httpOnly cookie.

## Structure

```
src/
  index.ts            # entry — serve the Hono app
  app.ts              # app assembly: middleware, route mounting, error envelope
  env.ts              # zod-validated environment
  db/                 # drizzle schema, client, seed
  lib/                # logger, errors, auth primitives (password, tokens, middleware)
  modules/            # one folder per domain: schemas (zod) + service (logic) + routes
    auth/  projects/  dashboard/
```

The pattern per domain: **`*.schemas.ts`** (the zod contract) → **`*.service.ts`** (business
logic, the only place that touches the db) → **`*.routes.ts`** (thin Hono handlers that
validate + call the service). Add a feature = add a folder.

## Testing

```bash
pnpm test         # run the suite once (Vitest)
pnpm test:watch   # watch mode
```

Tests run against an **in-memory SQLite DB** (`DATABASE_PATH=:memory:`, set in
`vitest.config.ts`). `src/test/setup.ts` applies the Drizzle migrations into that DB
before each file and wipes rows between tests, so every test starts clean. Routes are
exercised through Hono's `app.request(...)` — real middleware, validation, and error
envelope, no network. Helpers live in `src/test/helpers.ts`.

What's covered: token sign/verify + refresh hashing (unit), password hashing (unit), and
the full HTTP surface — auth (register/login/me/refresh rotation + reuse/logout, plus the
400/401/409 error paths), projects CRUD with **owner-scoping isolation** (user B can't
see/read/edit/delete user A's rows), and dashboard stat aggregation.

## Connecting the frontend

`dashboard-frontend` points `VITE_API_URL` at this server and mirrors the zod contracts in
its own typed client. CORS is allow-listed to `CORS_ORIGIN` (default the Vite dev origin)
with credentials enabled so the refresh cookie flows.

## Production notes

- Set a strong `JWT_SECRET` (≥ 32 random chars) and `NODE_ENV=production` (enables `secure` cookies).
- Swap `better-sqlite3` → libSQL/Turso (`drizzle-orm/libsql`) or Postgres — the query code is unchanged.
- Use versioned migrations in production: `pnpm db:generate` (after a schema change) then
  `pnpm db:migrate`. `db:push` is the quick local/dev path; the `drizzle/` folder holds the
  committed SQL migrations (the test suite applies these too).
