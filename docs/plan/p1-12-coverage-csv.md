# Batch 1.12 — Coverage: CSV export and import

Phase 1 · [Plan home](README.md) · Prev: [1.11](p1-11-coverage-message-template.md) · Next: [1.13](p1-13-storage-contract.md)

**Merged** on 2026-09-06 in #15 (`7cba001`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p1-12-coverage-csv.md`.

## Goal

The CSV round trip was covered by reading the file bytes, and four data-loss
defects were pinned.

## What landed

- `csv-export-contract.spec.ts` (export bytes, escaping, byte order mark
  (BOM), template; 3 tests, two pinned), `csv-import-safety.spec.ts` (import
  partitions and data loss; 7, two pinned) and `csv-round-trip.spec.ts` (2).
  Batch [1.5](p1-05-feature-specs-2.md) checked only the filename.
- The round trip works for what CSV carries: export, clear all three keys,
  reload and import give deep-equal groups, including a Cyrillic name with a
  comma, two months at different prices and per-group currency. The template
  is not restored (DEF-005).
- Stored groups are in insertion order; the alphabetical sort is only a
  rendering step.
- `--repeat-each=3` exit 0; only `fixme` specs skip.

## Decisions

- DEF-002 is not pinned again here. Its pin stays in batch
  [1.9](p1-09-coverage-schedule-calendar.md).

## Defects and lessons

- Pinned, each verified by removing the flag: **DEF-007** (no UTF-8 BOM),
  **DEF-005** (the template is not in the export), **DEF-004** (an import
  replaces everything with no confirmation) and **DEF-006**.
- DEF-006, precisely: `"a"b"c"` (four quotes, so balanced) is accepted
  silently and replaces both groups with one group named `abc`. Other bad
  inputs are rejected and keep the data. The registry entry carries the
  example.
- No lesson cites this batch.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
