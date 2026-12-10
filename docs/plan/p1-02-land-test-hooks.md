# Batch 1.2 — Land the test-hook version of index.html

Phase 1 · [Plan home](README.md) · Prev: [1.1](p1-01-toolchain-bootstrap.md) · Next: [1.3](p1-03-scaffold-core.md)

**Merged** on 2026-09-05 in #3 (`5f91510`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p1-02-land-test-hooks.md`.

## Goal

The repository held the working copy of `index.html` (1,491 lines). It added
the test hooks the suite needs and one modal fix.

## What landed

- `index.html` committed byte for byte (`cmp` clean, 59,604 bytes, 1,491
  lines). The diff against the old file is exactly +30/−12.
- Exactly the 8 frozen `data-testid` values and the 6 dataset hooks from
  [testing.md](../../.claude/context/testing.md).
- The modal fix: closed modals carry `hidden`, so they leave the tab order and
  the accessibility tree. It landed untested; the smoke spec came in 1.3.
- The five-step manual smoke checklist ran twice in a real browser, on
  `http://localhost:4173` and on the deployed page. Both runs were green. With
  every modal closed, 5 of the 30 focusable controls are reachable by Tab (the
  toolbar), and 0 are inside a modal.
- #4 (`c66c6db`) recorded the live smoke result after the merge.
- Line numbers in the research reports refer to the old 1,473-line file.

## Decisions

- The fix for the side effect below belongs in its own batch, because the file
  is committed byte for byte.

## Defects and lessons

- **DEF-016** (new): the modal fade is gone. `hidden` is set in the same
  synchronous block as the `show` class, so the `opacity 0.2s` transition never
  runs. Cosmetic. The page planned a pin in 1.3; lesson 6 records why it has
  none.
- Step 3 could not read the clipboard contents; the clipboard write is covered
  by DEF-011.
- Lessons 4, 6, 8 and 9 in [lessons learned](lessons-learned.md).

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
