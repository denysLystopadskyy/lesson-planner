# Batch 2b.4 — Components: calendar editor, keyboard-operable

Phase 2b · [Plan home](README.md) · Prev: [2b.3](p2b-03-group-modal.md) · Next: [2b.5](p2b-05-template-review-modals.md)

**Merged** on 2026-09-07 in #34 (`d2a2587`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p2b-04-calendar-editor.md`.

## Goal

The calendar can be used without a mouse. This was the largest accessibility
gap in the app.

## What landed

- The WAI-ARIA (Web Accessibility Initiative – Accessible Rich Internet
  Applications) date-grid pattern: `#calendar-grid` is a `role="grid"`, the
  weekday row has seven named `columnheader`s, and each day is a `gridcell`
  with `aria-selected`, its full date as its name, and `aria-current="date"` on
  today.
- Week rows are `display: contents`, so they exist in the accessibility tree
  and no rendered pixel moved.
- One tab stop for the grid, with a roving tabindex. Arrows move ±1 or ±7 days
  and stay inside the month. Home and End go to the ends of the week; Ctrl+Home
  and Ctrl+End to the ends of the month. Page Up and Page Down change the month
  and keep the day number (31 March, Page Down, 30 April). Space or Enter
  toggles a date, or on a heading selects every date of that weekday.
- Opening the editor moves focus to the first selected date in the month, else
  today, else the 1st.
- The focus ring is `#0f172a`: 17.06:1 on the container and 6.42:1 on a
  selected day.
- `calendar-keyboard.spec.ts`. Full e2e (end-to-end) suite: 360 passed with
  `--repeat-each=3`, 27 skipped. No screenshot baseline changed.

## Decisions

- The grid pattern, and arrows that stay inside the month. Reasons in
  [react-migration.md](../../.claude/context/react-migration.md).
- The weekday headings are reached by ArrowUp from the top row, not by seven
  extra tab stops. Whether a screen-reader user can discover this was routed to
  [3.6](p3-06-a11y-verification.md), which owns the open item.

## Defects and lessons

- DEF-024 found here: a selected day is `#fff` on `#4caf50`, 2.78:1, where WCAG
  (Web Content Accessibility Guidelines) 2.2 AA 1.4.3 asks 4.5:1. Measured, not
  pinned. Fixed in [2b.7](p2b-07-styles-extraction.md).
- No lesson cites this batch.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
