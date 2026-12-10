# Batch 1.10 — Coverage: monthly overrides and pricing

Phase 1 · [Plan home](README.md) · Prev: [1.9](p1-09-coverage-schedule-calendar.md) · Next: [1.11](p1-11-coverage-message-template.md)

**Merged** on 2026-09-06 in #13 (`61c1ce5`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p1-10-coverage-overrides-pricing.md`.

## Goal

The money math was covered, and the cross-month price defect was pinned.

## What landed

- `pricing-decision-table.spec.ts` (decision table and row snapshot, 4 tests)
  and `pricing-bulk-scope.spec.ts` (scope and boundary value analysis, 7, one
  pinned).
- The cascade rule, written down: `updateDefaultPrice` rewrites a month
  override only when the month is not in the past **and** its price still
  equals the old default. A month with a custom price is never overwritten.
- A flake fixed at its cause. `openGroupModal` focuses the name field after
  100 ms, so a fast test typed the price into the name.
  `PlannerPage.openAddGroupModal` now waits for that focus. Verified with
  eight runs of the worst spec and five full `--repeat-each=3` runs.
- `--repeat-each=3` exit 0; only `fixme` specs skip.

## Decisions

- DEF-008 and DEF-009 keep their one pin in batch
  [1.8](p1-08-coverage-groups.md); a defect wants one pin, not two.
- The DEF-010 pin describes "only the visible month" as the desired behaviour.

## Defects and lessons

- **DEF-010** pinned: a bulk price set in July also repriced June, from 100
  to 777. The registry marked it "decision needed".
- A dead guard: `setBulkPrice` starts with `if (isNaN(newPrice)) return`, but
  `Number("")` is `0`, so an empty field prices the month at zero. Tested as
  current behaviour, not filed as a defect.
- Lesson 14 in [lessons learned](lessons-learned.md).

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).

## Open after the merge

- **Owner:** should an empty bulk-price field mean "free" or "leave the price
  alone"? The page filed this with the two questions of
  [1.8](p1-08-coverage-groups.md). No answer is recorded.
