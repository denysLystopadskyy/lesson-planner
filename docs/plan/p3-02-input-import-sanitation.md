# Batch 3.2 — Input and import sanitation (fixes DEF-002, DEF-020)

Phase 3 · [Plan home](README.md) · Prev: [3.1](p3-01-storage-guards.md) · Next: [3.3](p3-03-json-backup.md)

**Merged** on 2026-09-11 in #45 (`4fd40cc`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p3-02-input-import-sanitation.md`.

## Goal

No user input and no imported file can put a number into the data that the app
cannot read back.

## What landed

- **DEF-002:** `MIN_YEAR`, `MAX_YEAR` and `isSupportedYear` in `schedule.ts`.
  The year input keeps its own text while it is edited, commits only a usable
  year, and returns to the last good year when focus leaves. Typing a one-digit
  year and saving keeps every month key matching `^\d{4}-\d{2}$`; on the
  pre-batch code the key was `"5-06-01"`.
- **DEF-020:** a price cell that is not a number refuses the whole CSV
  (comma-separated values) file and leaves the existing groups in place. The
  message names the row, the column and what a price should look like. An empty
  cell still means "no override for this month".
- A file the app wrote itself still imports.
- The year input has `min` and `max`, so it is about 60px wide instead of about
  155px. Baselines refreshed: macOS locally, Linux through `baselines.yml`.
- The `test.fixme` was removed from the DEF-002 spec.

## Decisions

- An unreadable price refuses the whole file, not the row. Import replaces
  everything, so a partial import would lose data and say nothing. The unit test
  from [2b.1](p2b-01-logic-modules-adrs.md) had expected "rejects the row".
- The visual change was kept: `min` and `max` give the spinner correct bounds
  and let assistive technology announce the range.
- DEF-014 stays a standing guard, not new work:
  `grep -r dangerouslySetInnerHTML app/src` returns nothing.

## Defects and lessons

- DEF-002 and DEF-020 fixed and closed in the [registry](def-registry.md).
  DEF-003 and DEF-014, named on the old page, had closed with the cutover in
  [2a.4](p2a-04-cutover.md).
- No lesson cites this batch.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
