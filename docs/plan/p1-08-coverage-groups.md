# Batch 1.8 — Coverage: group management

Phase 1 · [Plan home](README.md) · Prev: [1.7](p1-07-ci-advisory.md) · Next: [1.9](p1-09-coverage-schedule-calendar.md)

**Merged** on 2026-09-05 in #11 (`341dbe6`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p1-08-coverage-groups.md`.

## Goal

Group management was covered with three named techniques of the
International Software Testing Qualifications Board (ISTQB), and three known
defects were pinned.

## What landed

- `group-name-partitions.spec.ts` (equivalence partitioning, 5 tests, one
  pinned), `group-price-boundaries.spec.ts` (boundary value analysis, 6) and
  `group-form-exits.spec.ts` (decision table, 7, two pinned).
- `e2e/ui/support/planner-storage.ts` reads the groups back out of
  `localStorage`.
- `--repeat-each=3`: 135 passed, 12 skipped. The skips are DEF-008, DEF-009,
  DEF-013 and DEF-014, three times each.
- Observed: duplicate group names are allowed, so the `data-group-name`
  locator can match more than one card.

## Defects and lessons

- Pinned, each verified by removing the flag: **DEF-014** (a name like
  `<b>bold</b>` is rendered through `innerHTML`), **DEF-009** and **DEF-008**.
- DEF-008 was described imprecisely. The first pin asserted the stored price
  and passed while the defect was present: storage was right and the screen
  was wrong (`UAH 777.00` on screen, 100 stored). The pin now asserts the price
  the user sees, and the registry entry is corrected.
- Lesson 15 in [lessons learned](lessons-learned.md).

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).

## Open after the merge

Two questions for the owner. Both are pinned as current behaviour.

- **Owner:** the blank-name fallback differs. A blank name gives
  `Untitled Group` on create and `Untitled` on edit.
- **Owner:** a negative price is accepted end to end. The summary shows
  `-UAH 100.00`, and that figure would reach the payment message. RP-01 raised
  this.
