# Batch 1.5 — Feature specs II

Phase 1 · [Plan home](README.md) · Prev: [1.4](p1-04-feature-specs-1.md) · Next: [1.6](p1-06-eslint.md)

**Merged** on 2026-09-05 in #8 (`781e5e0`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p1-05-feature-specs-2.md`.

## Goal

All seven feature specs were in the suite, both clocks were pinned to one
instant, and the whole suite was stable.

## What landed

- `schedule-editing.spec.ts` and `monthly-overrides.spec.ts` (state transition
  testing), `payment-messages.spec.ts` (equivalence partitioning) and
  `csv-import-export.spec.ts` (decision table).
- `e2e/ui/support/clock.ts` holds `FIXED_NOW` (2026-06-15). Browser:
  `context.clock.setFixedTime(now)` on the context, overridable with
  `configureTest({ now })`. Node: `faker.setDefaultRefDate(FIXED_NOW)` at
  module scope in `test-data.ts`.
- The pin found one real bug: `payment-messages.spec.ts` took the current month
  from Node's `new Date()`. It now uses `FIXED_NOW`.
- Faker is seeded from the test title alone, not the title plus the worker
  index, so test data is reproducible.
- `payment-messages.spec.ts` seeds its own template.
- `--repeat-each=3`: 90 passed, 3 skipped, zero flaky retries. Full suite: 30
  passed, 1 skipped (the DEF-013 `fixme`).
- Not covered, and recorded: the CSV export test checks only the filename,
  DEF-006 is not exercised, and DEF-011 is avoided by a stubbed clipboard.
  Batches [1.11](p1-11-coverage-message-template.md) and
  [1.12](p1-12-coverage-csv.md) took these.

## Decisions

- Both clocks are pinned to the same instant, with `setFixedTime` rather than
  `install` or `pauseAt`, so the app's five `setTimeout` calls still run. See
  [testing.md](../../.claude/context/testing.md).

## Defects and lessons

- Lesson 11 in [lessons learned](lessons-learned.md). No new DEF.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
