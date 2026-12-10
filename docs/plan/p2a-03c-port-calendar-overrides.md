# Batch 2a.3c — Port slice 3: calendar and overrides

Phase 2a · [Plan home](README.md) · Prev: [2a.3b](p2a-03b-port-groups.md) · Next: [2a.3d](p2a-03d-port-template-message-csv.md)

**Merged** on 2026-09-06 in #22 (`90ac0cb`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p2a-03c-port-calendar-overrides.md`.

## Goal

Schedule editing and monthly overrides worked in the React app.

## What landed

- `schedule.ts` holds the arithmetic as pure functions: commit, weekday toggle,
  bulk price, and which months get a row. `CalendarEditor.tsx` and
  `MonthlyOverrides.tsx` render it.
- All fourteen frozen hooks exist now, so the full testid-contract spec is
  tagged and green against both apps, a batch earlier than planned.
- Two tags: `@ported` (also run against the React build) and `@portedonly`
  (do not run against the legacy page). The old `grepInvert: /@ported/`
  removed every tagged spec from the legacy run.
- `npx playwright test`: 99 passed, 14 skipped, both projects.

## Decisions

- A faithful port carries the defects across. Changing behaviour in the batch
  that ports it would make the cutover impossible to reason about, so the
  page left the fixes to Phase 3.

## Defects and lessons

- Reproduced on purpose, with a comment at each site, and the pins stayed:
  **DEF-010** (bulk price writes every month that holds a selected date),
  **DEF-017** (the month price input renders inside a hidden section) and
  **DEF-012** (Escape closes without asking).
- No lesson cites this batch.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
