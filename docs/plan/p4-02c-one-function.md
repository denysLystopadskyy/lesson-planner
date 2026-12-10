# Batch 4.2c — One function, not four

Phase 4 · [Plan home](README.md) · Prev: [4.2b](p4-02b-vercel-export-shape.md) · Next: [4.3](p4-03-cutover-to-vercel.md)

**Merged** on 2026-09-15 in #60 (`d8643af`). Shortened on 2026-12-09; the full
page is `39106ad:docs/plan/p4-02c-one-function.md`.

## Goal

The deployment carries the one function it is supposed to carry, and nothing
else.

## What landed

- The deployment reported 4 functions against a budget of 1 of 12:
  `/api/health.test`, `/api/deployed-entry.test` and `/api/vitest.config` were
  deployed too (each answered 500; `/api/nope` answered 404). Found by reading
  `lambdaRuntimeStats` (`{"nodejs":4}`), not the dashboard.
- `.vercelignore` keeps `api/*.test.ts` and `api/vitest.config.ts` off the
  deployment.
- `api/one-function.test.ts` fails if a file under `api/` is neither the entry
  nor ignored. Its matcher throws on a pattern it does not understand, so it
  cannot fail open.
- 339 unit tests and 183 end-to-end tests green.

## Decisions

- `api/` is Vercel's routing table, not a source folder:
  [backend.md](../../.claude/context/backend.md).

## Defects and lessons

- [Lesson 28](lessons-learned.md): test files went to production with `api/`.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).

## Open after the merge

- **The check after the merge is not recorded:** the deployment reports 1
  function, and `/api/health.test` returns 404, read from the deployment
  itself. The box was never ticked. Maintainer.
