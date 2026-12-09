# Batch 5.1b — The specifier resolved, and the file was never shipped

Phase 5 · [Plan home](README.md) · Prev: [5.1a](p5-01a-database-plumbing.md) · Next: [5.1](p5-01-neon-database-plumbing.md)

**Merged** on 2026-09-17 in #65 (`6154f9b`); the production result was recorded
in #66. Shortened on 2026-12-09; the full page is
`39106ad:docs/plan/p5-01b-inline-the-seam.md`.

## Goal

Production `/api/health` works again after [5.1a](p5-01a-database-plumbing.md).

## What landed

- The database seam (`Db`, `getDb`, `setDb`, `pingDb`) moved into
  `api/[...all].ts`. Its imports are published npm packages only. `db/index.ts`
  is deleted; `db/` keeps `schema.ts`, `migrations/` and `testing.ts`.
- A new case in `api/deployed-entry.test.ts`: every import in the entry must
  resolve to JavaScript, not to a `.ts` or `.tsx` file. It asserts it found at
  least one specifier. Checked in both directions.
- No behaviour changed.
- Production, 2026-09-17, about 40 seconds after the deploy:
  `{"ok":true,"commit":"6154f9b…","region":"fra1","db":"ok","dbQueryMs":3}`.
  `DATABASE_URL` is set on production. Nothing is stored: the route runs
  `SELECT 1`.

## Decisions

- The deployed entry imports published npm packages only, so the auth
  configuration of 5.2 also goes in `api/[...all].ts`, and Phase 6 code shared
  by `app/` and `api/` cannot be a workspace package of TypeScript source
  ([backend.md](../../.claude/context/backend.md)).

## Defects and lessons

- [Lesson 31](lessons-learned.md): the test models Vercel's compiler; the
  failure was in Vercel's packaging.
- [Lesson 32](lessons-learned.md): a watcher on pull request #66 read "all
  checks green" while the `checks` job was still pending.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
