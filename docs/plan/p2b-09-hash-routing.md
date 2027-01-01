# Batch 2b.9 — Hash routing

Phase 2b · [Plan home](README.md) · Prev: [2b.8](p2b-08-visual-regression.md) · Next: [2b.10](p2b-10-state-store.md)

**Merged** on 2026-09-07 in #39 (`67efb42`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p2b-09-hash-routing.md`.

## Goal

The main screen, the group dialog and the template dialog have URLs. The
routes are in the hash, so they work on GitHub Pages without a 404 fallback.

## What landed

- Four routes: `#/`, `#/group/<index>`, `#/group/new` and `#/template`.
- Opening a dialog pushes a history entry, so Back closes it. Closing goes back
  only for an entry the app pushed, marked in `history.state`. A dialog opened
  from a shared link is replaced with `#/` instead, so Escape does not leave the
  app.
- Saving a new group replaces the history entry, so Back returns to the list.
- Nine e2e (end-to-end) tests and nine unit tests over `parseRoute` and
  `formatRoute`. No baseline changed and no existing spec needed an edit.

## Decisions

- The hash, not the History API, because GitHub Pages cannot rewrite paths.
  Details in [react-migration.md](../../.claude/context/react-migration.md).
- The review dialog is not a route. Its text is generated, so a link could not
  restore what the sender saw.
- **A group is addressed by its array position**, because the stored data has
  no id field. Deleting a group shifts the links after it, a CSV
  (comma-separated values) import can put another group at the same index, and
  `#/group/9999` opens a dialog for a group that is not there (since batch
  [10.2](p10-02-account.md) such an address shows the planner). The old batch
  6.1 planned a stable id; it was dropped on 2026-11-15
  ([6.0](p6-00-record-server-first.md)), so routes keep the index. See
  [storage-data-contract.md](../../.claude/context/storage-data-contract.md).

## Defects and lessons

- None.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
