# Batch 2b.1 — Pure logic modules + two ADRs

Phase 2b · [Plan home](README.md) · Prev: [2a.4](p2a-04-cutover.md) · Next: [2b.2](p2b-02-toolbar-group-list.md)

**Merged** on 2026-09-06 in #31 (`2d177f2`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p2b-01-logic-modules-adrs.md`.

## Goal

The pure logic modules got unit tests. Two architecture decision records
(ADRs) decided how later batches handle CSS (Cascading Style Sheets) and icons.

## What landed

- Vitest for unit tests, recorded in
  [testing.md](../../.claude/context/testing.md). The modules themselves were
  extracted during the port, in 2a.3b, 2a.3c and 2a.3d.
- `npm run test:unit`: **209 tests across five modules**, 0.9 s. The suite runs
  in CI (continuous integration) and in the deploy's `verify` job.
- Each test file was written against the module, then mutation-verified: at
  least six wrong edits per module, each applied, run and reverted. So these
  tests came after the code, because the code already existed.

## Decisions

- **ADR 1 — CSS Modules for components, one global sheet for the base.** The
  global sheet keeps the `:root` custom properties and the element rules
  (`body`, `button`, `h1`, `textarea`). A CSS Module beside each component
  holds the rest. A module cannot scope an id, so eight id rules stay global.
  Implemented by [2b.7](p2b-07-styles-extraction.md). Details:
  [react-migration.md](../../.claude/context/react-migration.md).
- **ADR 2 — inline SVG (Scalable Vector Graphics) icon components.** One
  component per icon, `fill="currentColor"`, size in `em`, `aria-hidden="true"`
  with the name on the control, no icon font and no external request.
  Implemented by [2b.6](p2b-06-svg-icons.md). Details:
  [react-migration.md](../../.claude/context/react-migration.md).

## Defects and lessons

- Found here, by unit-testing code that had already shipped: DEF-020 (a price
  written `250,50` or `1 200` imports as 0), DEF-021 (a stored override without
  its `dates` array crashes the group dialog) and DEF-022 (a refused write
  escapes uncaught). Fixed in [3.2](p3-02-input-import-sanitation.md) and
  [3.1](p3-01-storage-guards.md).
- Nine registry defects are asserted as current behaviour, each with a comment
  naming the fixing batch: DEF-001, 002, 003, 005, 006, 007, 010, 013 and 015.
- No lesson in [lessons-learned.md](lessons-learned.md) cites this batch.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
