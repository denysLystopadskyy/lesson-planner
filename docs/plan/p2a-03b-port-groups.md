# Batch 2a.3b — Port slice 2: groups

Phase 2a · [Plan home](README.md) · Prev: [2a.3a](p2a-03a-port-shell-storage.md) · Next: [2a.3c](p2a-03c-port-calendar-overrides.md)

**Merged** on 2026-09-06 in #21 (`3d12b76`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p2a-03b-port-groups.md`.

## Goal

Group create, open, edit and delete worked in the React app.

## What landed

- `GroupModal.tsx` and a `useLocalGroups` hook, in the one `<App>`.
- The ported specs use the same Screenplay tasks as the legacy ones
  (`addGroup`, `editGroupInfo`, `deleteGroup`, `openGroupCard`).
- 11 `@ported` specs pass; 94 pass in total across both projects.
- The dialog focuses the name field synchronously on open, so the 100 ms
  focus timer behind the flake of batch
  [1.10](p1-10-coverage-overrides-pricing.md) does not exist here.
- `planner-storage.ts` takes an optional prefix, and the `@ported` specs pass
  `PORTED_STORAGE_PREFIX`. Before that it read the production keys and
  reported "no data".

## Decisions

- Amendment: the full testid-contract spec could not pass against `/next/` in
  this batch, because ten of the fourteen frozen hooks were rendered by later
  slices. It is the same shape as the `TS18003` problem in batch
  [1.1](p1-01-toolchain-bootstrap.md). This slice asserts its own four hooks,
  and the full run moved to [2a.3d](p2a-03d-port-template-message-csv.md). It
  was done in [2a.3c](p2a-03c-port-calendar-overrides.md).

## Defects and lessons

- The port does not have **DEF-008**, **DEF-009** or **DEF-003**, because of
  the shape of the code. `ported-groups.spec.ts` asserts each one unpinned.
  The pins against the legacy app stayed until the cutover in
  [2a.4](p2a-04-cutover.md).
- No lesson cites this batch.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
