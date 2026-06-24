# CLAUDE.md — dashboard-backend

Operating guide for agents working in this repo. Human onboarding is in `README.md`.

## What this is

A **modern Node + TypeScript API template** — the backend half of a full-stack base.
It pairs with **`dashboard-frontend`** (a React dashboard SPA in a sibling repo) but
runs standalone. The two are **separate repos**: this one owns auth and the business
logic behind the dashboard Home view; the frontend mirrors the zod contracts in its own
typed client and talks to this server over HTTP. Both are meant as a **base for future
projects** — keep it clean, conventional, and copy-pasteable.

## Stack (locked — don't relitigate without the owner)

| Concern | Choice |
| --- | --- |
| Framework | **Hono** + `@hono/node-server` |
| Validation | **Zod** + `@hono/zod-validator` (the wire boundary) |
| ORM / DB | **Drizzle** + **SQLite** via `better-sqlite3` (swap for libSQL/Turso or Postgres) |
| Auth | **JWT** access (HS256, 15 min) + DB-backed **rotating** refresh cookie; `@node-rs/argon2` |
| Logging | **pino** (+ pino-pretty in dev) |
| Tooling | **Biome** (lint+format), **Vitest**, **tsx**, **TypeScript** |

Runtime: **Node ≥ 22.12**. The package is **ESM** (`"type": "module"`).

## Architecture — the module pattern

One folder per domain under `src/modules/<domain>/`, three files:

- **`*.schemas.ts`** — the zod contract (input + output shapes). Types are inferred here.
- **`*.service.ts`** — business logic. **The only layer that touches the DB.** Synchronous
  better-sqlite3 calls (`.get()/.all()/.run()`). Throws `httpError(...)` for failures.
- **`*.routes.ts`** — thin Hono handlers: `zValidator` the input, call the service, return JSON.

Shared primitives live in `src/lib/` (auth: password/tokens/middleware, plus errors, logger).
`src/app.ts` assembles middleware + mounts routers + the error envelope; `src/index.ts` serves it.
**Add a feature = add a folder.** Don't put DB access in routes; don't put HTTP concerns in services.

## Commands

- `pnpm dev` — tsx watch on `src/index.ts` (http://localhost:8787, `GET /health`).
- `pnpm build` / `pnpm start` — `tsc` → `dist`, then `node dist/index.js`.
- `pnpm db:push` — sync schema → SQLite (quick dev path).
- `pnpm db:generate` / `pnpm db:migrate` — versioned migrations (production path; SQL in `drizzle/`).
- `pnpm db:seed` — demo user (`demo@example.com` / `password123`) + sample projects.
- `pnpm db:studio` — Drizzle Studio.
- `pnpm typecheck` — `tsc --noEmit` (the type gate).
- `pnpm check` / `pnpm check:fix` — Biome, read-only / `--write`.
- `pnpm test` / `pnpm test:watch` — Vitest.

## Testing

**Every change ships with tests for the behavior it touches** — especially auth, owner-scoping,
and money/stat math. Tests run against an **in-memory DB** (`DATABASE_PATH=:memory:`, set in
`vitest.config.ts`). `src/test/setup.ts` applies the Drizzle migrations into that DB before each
file and wipes rows between tests. Exercise routes through **Hono `app.request(...)`** (real
middleware + validation + error envelope, no network) using the helpers in `src/test/helpers.ts`
(`app`, `registerUser`, `createProject`, `authHeader`, `readJson`). Co-locate `*.test.ts` next to
the code. The owner-isolation test (user B cannot touch user A's rows) is the security canary —
keep it green and extend it for any new owner-scoped resource.

## Auth model

Access JWT (HS256, 15 min, `{ sub, email }`) sent as `Authorization: Bearer`. Refresh is an
**opaque** random token stored only as a **SHA-256 hash** in `refresh_tokens`, returned in an
**httpOnly** cookie scoped to `/api/auth`. `/refresh` **rotates** (deletes old, issues new) — a
reused old token is rejected. `requireAuth` middleware verifies the bearer and sets `c.get("user")`.
`secure` cookies only in production. The backend is the security boundary: always scope DB queries
by `ownerId` from the verified token, never trust an id from the body/query.

## Conventions & gotchas

- **NodeNext imports use explicit `.js` extensions** (`./tokens.js`) even though sources are `.ts` —
  required for `tsc` → Node ESM. Vitest 4 resolves these to `.ts` fine; don't "fix" them.
- **ESM only** — no `require`; `node -e "...require..."` will fail. Use `tsx` or ESM `import`.
- **`hono/jwt` `sign`/`verify` need the algorithm as the 3rd arg** (`"HS256"`) in this version —
  omitting it is a type error.
- **better-sqlite3 is synchronous** — services aren't `async` unless they hash/verify passwords.
- Errors: throw `httpError(status, CODE, message, details?)`; `app.ts onError` renders
  `{ code, message, details? }`. Use a stable machine `code` so the client can branch.
- Validate at the boundary with zod; let `zValidator` 400 on bad input. Keep services HTTP-agnostic.
- CORS is allow-listed to `CORS_ORIGIN` (the Vite dev origin) with credentials on, so the refresh
  cookie flows to the frontend.

## Anti-patterns (do NOT do these)

- ❌ Querying/updating/deleting an owner-owned row by id **without** the `ownerId` predicate.
  That's a cross-tenant data leak. Always `and(eq(t.id, id), eq(t.ownerId, ownerId))`.
- ❌ Trusting an id from the request body/query for authorization. Derive `ownerId` from the token.
- ❌ DB access or business logic in a route handler, or HTTP concerns (`c`, status) in a service.
- ❌ `c.json({ code: ... }, status)` for errors in services. Throw `httpError(...)` instead.
- ❌ Persisting a raw refresh token, or skipping rotation on `/refresh`.
- ❌ Editing `src/db/schema.ts` without running `npm run db:generate` for the migration.

## Agents

This repo ships convention-aware subagents in `.claude/agents/` (they travel with the template):
- **scaffold-module** — create a new `src/modules/<domain>/` (schemas + service + routes),
  mount it, add a migration + tests (including the owner-isolation canary).
- **backend-reviewer** — review a diff against the rules above (security/ownership first) and run the gates.

Invoke them by name (e.g. "use scaffold-module to add an invoices module"). Add new agents
here when a multi-step task recurs.

## Commits

**Commit/push only when the owner asks.** This is a template under active authoring — make and
verify changes (typecheck + test + `biome check`), but leave git to the owner.
