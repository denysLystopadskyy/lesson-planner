# Batch 5.1a — Database plumbing, proven without an account

Phase 5 · [Plan home](README.md) · Prev: [5.0](p5-00-neon-project-link.md) · Next: [5.1](p5-01-neon-database-plumbing.md)

**Merged** on 2026-09-17 in #64 (`ae3abfe`). Shortened on 2026-12-09; the full
page is `39106ad:docs/plan/p5-01a-database-plumbing.md`.

## Goal

The function can reach a Postgres database, tests run against Postgres with no
infrastructure, and no connection string reaches the browser. All of it
provable on a laptop.

## What landed

- `db/`, an npm workspace package `@lesson-planner/db`: `index.ts` (the `pg`
  seam), `testing.ts` (PGlite), an empty `schema.ts`, `migrations/`.
- `pg` 8.23.0 and `drizzle-orm` 0.45.2; `drizzle-kit` 0.31.10,
  `@electric-sql/pglite` 0.5.8 and `@types/pg` 8.23.1 as devDependencies.
  `npm run db:generate` and `npm run db:migrate`.
- `GET /api/health` reports `db` and `dbQueryMs`. `scripts/serve.mjs` injects
  PGlite when `DATABASE_URL` is unset. `db/**` joined the root TypeScript
  project.
- Measured 2026-09-17: PGlite 3794 ms for the first database, about 1500 ms
  after; Neon `vercel-dev` 1197 ms after idle, 35 ms warm. `testTimeout: 30000`
  in `api/vitest.config.ts`.
- `npm audit`: 4 moderate, all `drizzle-kit` → `esbuild` (GHSA-67mh-4wv8-2f99);
  recorded, not fixed. `npm audit --omit=dev` reported 0.
- 346 unit tests, 189 end-to-end tests.
- **After the merge** production answered 500: `ERR_MODULE_NOT_FOUND` for
  `@lesson-planner/db/index.ts`. Vercel shipped no TypeScript into the workspace
  package. The recorded fallback was applied in
  [5.1b](p5-01b-inline-the-seam.md). Nobody was affected.

## Decisions

- PGlite lives in its own module, never imported by the deployed code:
  [backend.md](../../.claude/context/backend.md).
- No migration here: the schema had no tables, so the "migrations apply" gate
  moved to 5.2. The third recorded exception to the merge order.

## Defects and lessons

- [Lesson 30](lessons-learned.md): a devDependency named by production code is
  a module that cannot load.
- [Lesson 31](lessons-learned.md): the specifier resolved, and the file behind
  it was never shipped.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
