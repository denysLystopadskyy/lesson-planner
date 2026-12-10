# Batch 3.4b — CSV and data-reset defects (fixes DEF-004, DEF-006, DEF-007, DEF-013)

Phase 3 · [Plan home](README.md) · Prev: [3.4a](p3-04a-interaction-defects.md) · Next: [3.5](p3-05-pii-template-cleanup.md)

**Merged** on 2026-09-12 in #48 (`b9abb09`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p3-04b-csv-clipboard-defects.md`.

## Goal

The CSV (comma-separated values) path can no longer destroy data, and "Clear
all data" clears all of it.

## What landed

- **DEF-004:** a CSV import shows a preview, asks, and snapshots to
  `<key>.pre-import.<epoch>` with an Undo — the same steps as the backup import
  of [3.3](p3-03-json-backup.md). The preview says that a CSV never carries the
  payment template, so hers is kept.
- **DEF-006:** the parser follows RFC (Request for Comments) 4180: a closing
  quote must be followed by a delimiter, a line break or the end of the file.
  `"a"b"c"` and `Ab"cd"` are refused, and the data survives. A quoted field with
  a comma and a doubled quote still parses.
- **DEF-007:** the export starts with a UTF-8 BOM (byte order mark), and the app
  reads its own export back. A `bodyOf()` helper strips it, so the BOM is
  asserted once, in its own test.
- **DEF-013:** "Clear all data" removes all three keys, including the template,
  and its warning names the template. `groupLessonPlannerLastBackup` is kept.
  The reducer changed with the storage adapter.
- The last four `test.fixme` pins were removed; the suite has none left.
- The DEF-004 test failed on its first CI (continuous integration) run: a race
  with `FileReader`. Tests now wait for the dialog event, and
  `grep -rn waitForTimeout e2e/` returns nothing.
- All checks exit 0 — **165 passed, 0 skipped**.

## Defects and lessons

- DEF-004, DEF-006, DEF-007 and DEF-013 closed in the
  [registry](def-registry.md).
- No lesson cites this batch.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
