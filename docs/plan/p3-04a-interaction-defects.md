# Batch 3.4a — Interaction defects (fixes DEF-010, DEF-011, DEF-012, DEF-016, DEF-026)

Phase 3 · [Plan home](README.md) · Prev: [3.3](p3-03-json-backup.md) · Next: [3.4b](p3-04b-csv-clipboard-defects.md)

**Merged** on 2026-09-12 in #47 (`3bfc728`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p3-04a-interaction-defects.md`.

## Goal

Editing behaves honestly: Cancel cancels, Escape asks, "Copied!" is true, and a
price goes to the month the user is looking at.

## What landed

- **DEF-010:** `applyBulkPrice` takes the visible month key and writes only that
  month. It writes nothing when that month holds none of the selected dates.
- **DEF-011:** the clipboard write is awaited. On failure the button claims
  nothing, the dialog stays open, and the reason is shown.
- **DEF-012:** Escape during calendar editing asks before it discards, and only
  when there are unsaved dates.
- **DEF-026:** a group edit changes the app-wide default currency only when the
  select was changed. `store.ts` already stated this rule; the call site in
  `App.tsx` sent the settings every time.
- **DEF-016:** dialogs fade in with `@starting-style`, with no JavaScript. A
  `prefers-reduced-motion` guard turns it off. Checked by hand, not by a spec:
  the opacity rises `0 → 0.07 → 0.22 → 0.41 → 0.58 → … → 1`.
- The `test.fixme` pins of DEF-010, DEF-011 and DEF-012 were removed. Visual
  baselines unchanged.

## Decisions

- DEF-010: owner decision, 2026-09-11 — fix it, visible month only.
- Only the opening fades. React unmounts the dialog on close, and keeping it
  mounted would delay every `toBeHidden` in the suite.

## Defects and lessons

- DEF-010, DEF-011, DEF-012, DEF-016 and DEF-026 closed in the
  [registry](def-registry.md). DEF-008 and DEF-009, named on the old page, had
  closed with the cutover in [2a.4](p2a-04-cutover.md).
- No lesson cites this batch.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
