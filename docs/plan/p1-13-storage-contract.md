# Batch 1.13 — Storage contract specs

Phase 1 · [Plan home](README.md) · Prev: [1.12](p1-12-coverage-csv.md) · Next: [2a.1](p2a-01-vite-scaffold.md)

**Merged** on 2026-09-06 in #16 (`b7b6bb7`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p1-13-storage-contract.md`.

## Goal

Specs proved how the app reads and writes the three storage keys, with
fixtures that the React port could run against unchanged. It was the last
Phase 1 merge, after fourteen batches.

## What landed

- Fixtures in `e2e/fixtures/storage/`: `empty.json`, `realistic.json`,
  `legacy.json` and `corrupt.txt`. No personal data.
- `e2e/ui/support/storage-fixtures.ts` holds the three key names and turns a
  fixture into Playwright storage state, with an optional prefix. The fixture
  layer gained a `storageOverride` option.
- Six tests: three read partitions, a write-back check against the shapes in
  [storage-data-contract.md](../../.claude/context/storage-data-contract.md)
  (`paymentTemplate` is a raw string, not JSON), the staging prefix, and
  corrupt data.
- The prefix test seeds `next:` keys and shows the app reads the production
  keys and leaves the prefixed data untouched. Batch
  [2a.1](p2a-01-vite-scaffold.md) depends on it, and batch
  [2a.3a](p2a-03a-port-shell-storage.md) runs these fixtures against the port.
- `--repeat-each=3` exit 0; only `fixme` specs skip.

## Defects and lessons

- **DEF-003** pinned, reached from the legacy fixture: a group with no
  `currency` throws `Currency code is required with currency style.` in
  `createMonthRow`, so the dialog never opens.
- **DEF-001** pinned: with corrupt JSON the page looks normal and is inert. The
  first pin asserted "no page errors" and passed; it now asserts that a control
  responds.
- Both registry entries are corrected. Lesson 15 in
  [lessons learned](lessons-learned.md).

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
