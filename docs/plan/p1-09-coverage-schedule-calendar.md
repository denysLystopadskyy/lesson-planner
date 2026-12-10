# Batch 1.9 — Coverage: schedule and calendar

Phase 1 · [Plan home](README.md) · Prev: [1.8](p1-08-coverage-groups.md) · Next: [1.10](p1-10-coverage-overrides-pricing.md)

**Merged** on 2026-09-06 in #12 (`6f20081`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p1-09-coverage-schedule-calendar.md`.

## Goal

Calendar editing was covered with state transition, boundary value and
partition tests, and the calendar grid was pinned with an aria snapshot.

## What landed

- `calendar-edit-transitions.spec.ts` (state transition testing, 4 tests, one
  pinned), `calendar-navigation-boundaries.spec.ts` (boundary value analysis,
  4, one pinned) and `calendar-weekday-partitions.spec.ts` (equivalence
  partitioning and the grid snapshot, 4).
- The page object gained `prevMonthButton`, `nextMonthButton` and
  `todayButton`.
- Every test depends on the clock pin from batch
  [1.5](p1-05-feature-specs-2.md): `monthSelect` is asserted as `5` and the
  year as `2026`.
- `--repeat-each=3` exit 0; only `fixme` specs skip.
- The weekday header is not a toggle. With none of a weekday selected it
  selects all; with all selected it clears them; with some selected it
  completes the set. Tested as current behaviour, not filed as a defect.

## Defects and lessons

- Pinned, both verified by removing the flag: **DEF-012** (Escape during
  editing discards the selection without asking) and **DEF-002**.
- DEF-002 is worse than the registry said. A year of `5` is accepted, and
  saving writes a whole date like `5-06-01` as the month key, so the app's own
  CSV export cannot be imported again. The registry entry is corrected.
- No lesson cites this batch.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
