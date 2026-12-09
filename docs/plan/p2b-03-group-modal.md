# Batch 2b.3 — Components: group modal with dialog semantics

Phase 2b · [Plan home](README.md) · Prev: [2b.2](p2b-02-toolbar-group-list.md) · Next: [2b.4](p2b-04-calendar-editor.md)

**Merged** on 2026-09-07 in #33 (`5f44e5d`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p2b-03-group-modal.md`.

## Goal

The group modal is a real dialog: focus moves in and stays in, Escape closes
it, and focus returns to the control that opened it. The other two dialogs got
the same.

## What landed

- `Dialog.tsx`, a shared shell of about 30 lines around `showModal()` on the
  native `<dialog>` element. All three dialogs use it.
- `showModal()` moves focus into the dialog, keeps Tab inside it, makes
  everything behind it inert, and sends Escape as the `cancel` event.
- What the browser did not give: React unmounts the dialog instead of closing
  it, so `Dialog.tsx` returns focus to the opener itself. `GroupList` now keys
  cards by position, not by `${name}-${index}`, so a rename does not replace
  the card that should get focus back.
- In Chromium the Tab cycle inside a modal makes one stop on `<body>`. The test
  allows that stop and asserts that no control behind the overlay is reached.
- One baseline moved on purpose: `group-dialog.png`, with a focus ring on the
  first control.
- Full e2e (end-to-end) suite: 330 passed with `--repeat-each=3`, 27 skipped. A
  keyboard-only spec opens, edits, saves and closes a group.

## Decisions

- The native `<dialog>` for all three dialogs at once, because DEF-023 is one
  defect. Recorded in
  [react-migration.md](../../.claude/context/react-migration.md).
- The green `.icon-button:focus` ring was 2.78:1, below the 3:1 that WCAG
  (Web Content Accessibility Guidelines) 2.2 AA 1.4.11 asks. It is overridden to
  `#0f172a` (17.85:1), so the app has one focus colour. This was found not from
  a failing test, but from a person looking at the regenerated screenshot.

## Defects and lessons

- DEF-023 fixed. Its `fixme` pin was removed in the same pull request.
- No lesson cites this batch.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
