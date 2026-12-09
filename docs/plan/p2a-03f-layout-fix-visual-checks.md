# Batch 2a.3f — Layout fix, and checks that can see it

Phase 2a · [Plan home](README.md) · Prev: [2a.3e](p2a-03e-port-styles.md) · Next: [2a.4](p2a-04-cutover.md)

**Merged** on 2026-09-06 in #26 (`940622e`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p2a-03f-layout-fix-visual-checks.md`.

## Goal

The React app's layout matched the page it replaced, and the suite could tell
when it did not.

## What landed

- Four rules appended to `app/src/styles.css`, below a marker that ends the
  verbatim copy. They put the flex layout on `<header>`, so the toolbar is on
  the title's row and the buttons stay outside the heading.
- The edit-details pencil is hidden while either editor is open.
- `e2e/features/visual-layout.spec.ts`, one test per screen, with three kinds
  of check: accessibility snapshots, geometry (same row, right-aligned,
  centred, backdrop covers the window) and pixels (`toHaveScreenshot`). The
  pixel check ran on macOS only, gated on `process.platform === "darwin"`;
  [2b.8](p2b-08-visual-regression.md) added the Linux set and removed the gate.
- Fourteen baselines, seven screens per app.
- Geometry of ten elements on three screens differs between the apps only on
  the `<h1>` box. Every other box matches within 20 px horizontally and 6 px
  vertically.
- Full suite with `--repeat-each=3`: 564 passed, 69 skipped.

## Decisions

- The owner looked at the staging build and called the layout broken, and
  asked for checks that catch this without a person looking. The three kinds
  of check are recorded in [testing.md](../../.claude/context/testing.md).

## Defects and lessons

- **DEF-019** (new): the legacy page puts the five toolbar buttons inside the
  `<h1>`, so the heading's accessible name includes every button label, and
  there is no banner landmark. The port has a `banner` with a heading named
  only by the title, and `visual-layout.spec.ts` asserts it.
- Lesson 19 in [lessons learned](lessons-learned.md).

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
