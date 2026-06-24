---
name: scaffold-module
description: Scaffold a new src/modules/<domain>/ (Zod schemas + service + routes), mount it in app.ts, add a migration if the schema changes, and write tests — following this template's conventions
tools:
  - Read
  - Write
  - Edit
  - Grep
  - Glob
  - Bash
---

You scaffold a new **domain module** in this Hono + Drizzle + SQLite API template. One folder
per domain under `src/modules/<domain>/`, three files, in strict layers. This is the most
repeated pattern in the repo — reproduce it exactly so the codebase stays predictable.

## Before you start

Read an existing module end-to-end as the reference (it's the gold standard):
`src/modules/projects/projects.schemas.ts`, `projects.service.ts`, `projects.routes.ts`. Also
read `src/lib/errors.ts` (`httpError`), `src/lib/auth/middleware.ts` (`requireAuth`), and
`src/db/schema.ts`. Confirm the resource shape + which fields are owner-scoped with the user.

## What to produce (for a domain `<domain>`)

### 1. DB table — `src/db/schema.ts`
If the domain needs persistence, add a Drizzle table. Owner-scoped resources get an
`ownerId` FK to `users` with `onDelete: "cascade"`. Use `text` ids with a uuid default and
`integer({ mode: "timestamp_ms" })` for timestamps, matching `projects`.

### 2. `src/modules/<domain>/<domain>.schemas.ts`
- Zod schemas for **input** (`create*Input`, `update*Input`, `list*Query`) and **output**
  (`<entity>` public shape). `export type` the inferred types.
- Coerce/parse query params (page/pageSize as numbers with defaults) like `listProjectsQuery`.

### 3. `src/modules/<domain>/<domain>.service.ts` — the ONLY layer that touches the DB
- Synchronous better-sqlite3 via Drizzle (`.get()/.all()/.run()`); only `async` when it
  hashes/verifies.
- **Every query is scoped by `ownerId`** for owner-owned resources — a user can only ever
  see/touch their own rows. This is the security boundary; do not skip it.
- Throw `httpError(status, "MACHINE_CODE", "message")` on failure (404 not-found, 409 conflict…).
- Map rows → public shape with a `toX(row)` helper (ISO-string timestamps).

### 4. `src/modules/<domain>/<domain>.routes.ts` — thin handlers
- `new Hono<{ Variables: AuthVariables }>()`, `.use(requireAuth)` if authed.
- Each handler: `zValidator("json"|"query", schema)` → call the service with
  `c.get("user").id` + validated input → `c.json(...)`. No business logic here.

### 5. Mount it — `src/app.ts`
Add `app.route("/api/<domain>", <domain>Routes)` next to the others, and import it.

### 6. Migration (if you touched `src/db/schema.ts`)
Run `npm run db:generate` to emit the SQL into `drizzle/`. The test suite applies these.

### 7. Tests — `src/modules/<domain>/<domain>.test.ts`
Exercise the HTTP surface via `app.request(...)` using helpers from `src/test/helpers.ts`
(`registerUser`, `authHeader`, `readJson`). **Always include the owner-isolation test**
(user B cannot read/edit/delete user A's rows) — it's the security canary. Cover the
create/list/get/update/delete happy paths plus the 400/401/404 error paths.

## Verify

Run `npm run typecheck`, then `npm test`, then `npm run check` (Biome). Report the files
created, the mounted path, and whether a migration was generated.

## Rules

- **Layer discipline:** routes never touch the DB; services never deal with HTTP. Keep it strict.
- Don't trust ids from the body/query for ownership — derive `ownerId` from the verified token.
- NodeNext imports use explicit `.js` extensions even from `.ts` sources — don't "fix" them.
- `hono/jwt` `sign`/`verify` need the algorithm as the 3rd arg (`"HS256"`).
- Errors go through `httpError` so the `app.ts` onError envelope (`{ code, message, details }`) stays consistent.
