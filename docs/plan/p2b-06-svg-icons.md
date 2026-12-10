# Batch 2b.6 — Replace emoji icons with SVG components

Phase 2b · [Plan home](README.md) · Prev: [2b.5](p2b-05-template-review-modals.md) · Next: [2b.7](p2b-07-styles-extraction.md)

**Merged** on 2026-09-07 in #36 (`63dba10`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p2b-06-svg-icons.md`.

## Goal

The emoji are gone, so every machine draws the same icons. The month arrows
got accessible names.

## What landed

- `app/src/icons.tsx`: SVG (Scalable Vector Graphics) icons drawn in this
  repository for the calendar, receipt, pencil, clipboard and arrow glyphs. No
  licence to record. They were redrawn with fewer, heavier shapes after the
  rendered screenshot showed them unreadable at 16 px. The title icon is 1.1em
  with an 8px gap.
- `#prevMonthBtn` and `#nextMonthBtn` carry `aria-label="Previous month"` and
  `"Next month"`. Before, a screen reader read the glyph's name.
- The emoji were part of five accessible names, so five specs changed:
  `smoke.spec.ts`, `group-card-keyboard.spec.ts`, `visual-layout.spec.ts`,
  `group-management.spec.ts` and `schedule-editing.spec.ts`.
- All fourteen baselines regenerated — seven macOS locally, seven Linux through
  `baselines.yml` — and reviewed before the commit. Only the text font still
  differs between the two platforms.
- A `grep` for the emoji code points over `app/src` returns nothing.

## Decisions

- The icon shape is ADR (architecture decision record) 2 in
  [2b.1](p2b-01-logic-modules-adrs.md). Removing the emoji was a user decision
  of 2026-08-20, recorded in
  [react-migration.md](../../.claude/context/react-migration.md).
- [2b.8](p2b-08-visual-regression.md) ran first. A pinned container image made
  the emoji stable, so this batch no longer blocked it.

## Defects and lessons

- None found.
- Named in lesson 6 of [lessons-learned.md](lessons-learned.md).

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
