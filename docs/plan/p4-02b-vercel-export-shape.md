# Batch 4.2b — Export the shape Vercel actually reads

Phase 4 · [Plan home](README.md) · Prev: [4.2a](p4-02a-fix-vercel-entry.md) · Next: [4.3](p4-03-cutover-to-vercel.md)

**Merged** on 2026-09-15 in #58 (`d0aedc6`); the result was recorded in #59.
Shortened on 2026-12-09; the full page is
`39106ad:docs/plan/p4-02b-vercel-export-shape.md`.

## Goal

`GET /api/health` answers on the deployment, confirmed by reading the body, not
a status badge.

## What landed

- After [4.2a](p4-02a-fix-vercel-entry.md), `/api/health` hung for 60 seconds
  (curl exit 28) while `/` answered in 0.4s. The entry said
  `export default app.fetch`. Vercel reads a bare function as a Node.js
  `(request, response)` handler, so the `Response` was thrown away.
- The entry now says `export default app`: an object with a `fetch` method.
- `api/deployed-entry.test.ts` asserts the shape: the default export is not a
  function and carries `fetch`. Its first version passed under both exports.
- 337 unit tests and 183 end-to-end tests green.
- On production: 200 in 0.58s, `region: "fra1"`, the commit of `main`. Filled
  into [4.2's results](p4-02-api-skeleton-local-server.md) by reading the body.

## Decisions

- The export shape, and that the wrong shape fails silently:
  [backend.md](../../.claude/context/backend.md).

## Defects and lessons

- [Lesson 27](lessons-learned.md): the second deployment failed silently, with
  a green status and no log line.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
