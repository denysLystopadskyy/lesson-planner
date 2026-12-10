# Batch 3.3 — Versioned JSON backup (closes DEF-005)

Phase 3 · [Plan home](README.md) · Prev: [3.2](p3-02-input-import-sanitation.md) · Next: [3.4a](p3-04a-interaction-defects.md)

**Merged** on 2026-09-11 in #46 (`71160b6`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p3-03-json-backup.md`.

## Goal

The teacher has a backup that can restore the whole app: one file with
everything in it, one click to save, and an undo if she loads the wrong file.

## What landed

- A JSON (JavaScript Object Notation) backup with the envelope from research
  report [RP-07](../research/rp07-data-migration-recovery/rp07-data-migration-recovery.md)
  §2: `format`, `schemaVersion`, `exportedAt`, `source.origin`, `counts`,
  `fingerprint`, and `data` with the three keys under their own names. The file
  is indented, so a person can read it.
- Import shows the counts on both sides, asks, then replaces everything or
  nothing. Before it replaces, it snapshots to `<key>.pre-import.<epoch>` and
  offers an **Undo**, which brings the template back too.
- A file that is not a backup, another app's JSON, the app's own CSV
  (comma-separated values) export, or a newer `schemaVersion` is refused whole.
- An indicator: "No backup saved yet", then "Last backup: today"; stale after
  14 days. It sits at the front of the toolbar row, after a geometry assertion
  in `visual-layout.spec.ts` caught the first placement.
- `backup-round-trip.spec.ts`: export, "Clear all data", import — the groups
  come back byte-identically, with the payment template.
- An empty planner can be exported; the CSV export refuses it.

## Decisions

- **A fourth storage key**, `groupLessonPlannerLastBackup`, a raw ISO
  (International Organization for Standardization) timestamp. It is not
  written into the backup file. Reasoning in
  [storage-data-contract.md](../../.claude/context/storage-data-contract.md).
- The CSV moves groups into a spreadsheet; the backup restores the app. The
  DEF-005 pin in `csv-export-contract.spec.ts` was retired, not flipped: it now
  asserts that the CSV carries groups and not the template.
- `source.device` is not shipped: there is one device. The old batch 6.3 that
  would have used it was dropped on 2026-11-15
  ([6.0](p6-00-record-server-first.md)).
- RP-07's Layers 1 and 2 are replaced by
  [RP-10](../research/rp10-service-evaluation/rp10-service-evaluation.md); only
  Layer 3, the envelope, is in this batch.
- The origin rule in [deployment.md](../../.claude/context/deployment.md) names
  this export as the rehearsed way to move the origin, so this batch blocked
  [4.1](p4-01-vercel-project-previews.md).

## Defects and lessons

- DEF-005 closed in the [registry](def-registry.md).
- No lesson cites this batch.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
