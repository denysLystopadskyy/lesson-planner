# Batch 4.2a — The deployed entry could not start

Phase 4 · [Plan home](README.md) · Prev: [4.2](p4-02-api-skeleton-local-server.md) · Next: [4.3](p4-03-cutover-to-vercel.md)

**Merged** on 2026-09-15 in #57 (`a3062d0`). Shortened on 2026-12-09; the full
page is `39106ad:docs/plan/p4-02a-fix-vercel-entry.md`.

## Goal

`GET /api/health` answers on the deployment, and a test runs the code the
deployment runs.

## What landed

- The first deployment of [4.2](p4-02-api-skeleton-local-server.md) returned
  500 on every API route: `ERR_MODULE_NOT_FOUND` for `/var/task/api/app.ts`.
  Node 24 strips types, so `./app.ts` exists locally; Vercel compiles each file,
  so it does not exist there.
- The application moved into `api/[...all].ts`; `api/app.ts` is deleted, so the
  entry has no relative import.
- `api/deployed-entry.test.ts` compiles the entry the way Vercel does, loads the
  output and calls it. It fails when the import is put back.
- 336 unit tests and 183 end-to-end tests green.

## Decisions

- Nothing under `api/` imports a sibling by relative path, and Vercel does
  compile: both recorded in [backend.md](../../.claude/context/backend.md). The
  catch-all entry shape is recorded as proven.

## Defects and lessons

- [Lesson 26](lessons-learned.md): every local test ran the source;
  production ran the compiler's output.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
