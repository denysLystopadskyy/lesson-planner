# Batch 2b.2 — Components: toolbar and group list

Phase 2b · [Plan home](README.md) · Prev: [2b.1](p2b-01-logic-modules-adrs.md) · Next: [2b.3](p2b-03-group-modal.md)

**Merged** on 2026-09-07 in #32 (`cfa6922`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p2b-02-toolbar-group-list.md`.

## Goal

The toolbar and the group grid are their own components, and a group card can
be reached and opened with the keyboard.

## What landed

- `Toolbar`, `GroupList` and `GroupCard` components. The header keeps the shape
  from [2a.3f](p2a-03f-layout-fix-visual-checks.md): a `<header>` with an
  `<h1>` and a `.toolbar`, so the heading's name does not include the button
  labels (DEF-019).
- The card is still a `<div>` with its three dataset hooks. The group name
  inside its `<h2>` is now a real `<button>`, so the browser gives Tab, Enter
  and Space.
- `all: unset` on that button, so the global `button` rule does not draw a box
  around each group name.
- `group-card-keyboard.spec.ts`: tab order, Enter, Space without scrolling, the
  focus ring on the focused card only, a click in the card's corner, and the
  `#groupList` accessibility snapshot.
- No screenshot baseline changed. All seven still match.

## Decisions

- The card shape is a `<button>` inside the existing `<h2>`, not
  `role="button"` and not a card-wide button. Reasons in
  [react-migration.md](../../.claude/context/react-migration.md).
- No list semantics. `role="list"` on `#groupList` would change the frozen body
  snapshot, and the grid is a set of headed regions. Left for 2b.4 or later.
- No CSS (Cascading Style Sheets) Modules yet: ADR (architecture decision
  record) [1](p2b-01-logic-modules-adrs.md) gives that to
  [2b.7](p2b-07-styles-extraction.md).

## Defects and lessons

- DEF-023 found here: an open dialog neither takes focus nor keeps it. Pinned
  with a `fixme` in `group-card-keyboard.spec.ts`, fixed in
  [2b.3](p2b-03-group-modal.md).
- No lesson cites this batch.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
