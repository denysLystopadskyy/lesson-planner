# Batch 2b.5 — Components: template and review modals

Phase 2b · [Plan home](README.md) · Prev: [2b.4](p2b-04-calendar-editor.md) · Next: [2b.6](p2b-06-svg-icons.md)

**Merged** on 2026-09-07 in #35 (`f8d990c`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p2b-05-template-review-modals.md`.

## Goal

Tests show that the template and review dialogs behave like the group dialog,
and the copy flow works without a mouse.

## What landed

- The dialog code itself came early, in [2b.3](p2b-03-group-modal.md):
  `Dialog.tsx` already gave both dialogs the focus trap, Escape, the backdrop
  click and the focus restore.
- `template-review-dialogs.spec.ts`, six tests, all passing the first time:
  - a backdrop click closes the template editor and keeps the stored template;
  - a backdrop click closes the review dialog and leaves the group dialog open;
  - the template editor opens with the caret in the text;
  - the whole copy flow by keyboard: the clipboard holds the message, and focus
    goes back to the row's copy button;
  - editing and saving the template by keyboard.
- Accessibility snapshots for both dialogs already existed in
  `template-editing.spec.ts` and `payment-messages.spec.ts`, since batches 1.4
  and 1.5.
- Full e2e (end-to-end) suite: 375 passed with `--repeat-each=3`, 27 skipped. No
  screenshot baseline changed.

## Defects and lessons

- None found. The review-dialog backdrop test covers the case behind DEF-018.
- No lesson cites this batch.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
