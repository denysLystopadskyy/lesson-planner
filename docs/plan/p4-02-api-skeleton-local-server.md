# Batch 4.2 — API skeleton and local server

Phase 4 · [Plan home](README.md) · Prev: [4.1](p4-01-vercel-project-previews.md) · Next: [4.3](p4-03-cutover-to-vercel.md)

**Merged** on 2026-09-15 in #55 (`2cadc55`); the results were recorded in #56
and #59. Shortened on 2026-12-09; the full page is
`39106ad:docs/plan/p4-02-api-skeleton-local-server.md`.

## Goal

One function answers `GET /api/health`, on Vercel and on the developer's
machine, and the test suite runs against the same code.

## What landed

- `api/` with a Hono app and one Vercel entry, `api/[...all].ts`. The health
  route returns `ok`, `commit` (`VERCEL_GIT_COMMIT_SHA`) and `region`
  (`VERCEL_REGION`); both are `null` off a deployment.
- `scripts/serve.mjs` serves `app/dist` and mounts the same Hono app under
  `/api` on port 4173. `npm run serve` runs it. It exits non-zero on a busy port.
- `api/tsconfig.json` and `npm run typecheck:api`, which also covers
  `scripts/`. `ci.yml` runs it. `typecheck:app` was already in CI since #52.
- `.env` and `.env.*` ignored, `.env.example` with names only. The first
  runtime dependencies: `hono@4.13.8` and `@hono/node-server@2.1.1`, pinned.
- `api` added to `SCANNED` in `scripts/check-no-personal-data.mjs`.
- 335 unit tests and 183 end-to-end tests in 34 files, green.
- Results on production, 2026-09-15: `/api/health` 200 in 0.58s, `region`
  `fra1`, commit `d0aedc6` matching `main`. The catch-all entry needed no
  `vercel.json` rewrite. The function count was 4, not 1; fixed in
  [4.2c](p4-02c-one-function.md). It took three deployments
  ([4.2a](p4-02a-fix-vercel-entry.md), [4.2b](p4-02b-vercel-export-shape.md)).
- The preview row was "outstanding" on the page. It was met on 2026-10-17
  through the Vercel MCP server, on batch [4.3b](p4-03b-deployment-probe.md)'s
  preview.

## Decisions

- The backend shape, the function budget (1 of 12) and the local server:
  [backend.md](../../.claude/context/backend.md). API tests are a Vitest
  project: [testing.md](../../.claude/context/testing.md).

## Defects and lessons

- [Lesson 16](lessons-learned.md): `lesson-planner.vercel.app` is somebody
  else's project and also answers `/api/health`; the `commit` field told them
  apart.
- [Lesson 24](lessons-learned.md): `"type": "module"` at the root gave 693 type
  errors; it is scoped to `api/package.json`.
- [Lesson 25](lessons-learned.md): this batch's first pull request was stacked
  on 4.1 and closed when 4.1's branch was deleted.
- [Lesson 26](lessons-learned.md): the first deployment could not load
  `./app.ts`.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
