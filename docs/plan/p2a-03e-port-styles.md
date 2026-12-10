# Batch 2a.3e — Port slice 5: the stylesheet, verbatim

Phase 2a · [Plan home](README.md) · Prev: [2a.3d](p2a-03d-port-template-message-csv.md) · Next: [2a.4](p2a-04-cutover.md)

**Merged** on 2026-09-06 in #24 (`5147655`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p2a-03e-port-styles.md`.

## Goal

The React build had the legacy stylesheet, so the cutover would not replace the
teacher's app with an unstyled page. The batch was not in the plan.

## What landed

- `app/src/styles.css`: the `<style>` block of `index.html`, copied verbatim
  and imported from `main.tsx`. It is excluded from Prettier, and it differs
  from its source only by the header comment and the removed indentation.
- The ported markup gained the class names and wrappers the rules expect (for
  example `primary`, `danger`, `group-info-container`, `form-actions`,
  `#calendar-container`). Inline styles were copied as inline styles.
- The overlay-click test in `group-form-exits.spec.ts` is tagged `@ported` and
  passes against both apps; the overlay is now a full-screen backdrop.
- `GroupModal.enterEditMode()` waits for the name field to take focus. A
  second focus timer, `setTimeout(() => groupNameInput.focus(), 0)` in
  `enterGroupInfoEdit`, broke the price cascade under four workers.
- `npx playwright test` exit 0 across both projects with `--repeat-each=3`.

## Decisions

- Owner decision, 2026-09-06: bring the styles forward from
  [2b.7](p2b-07-styles-extraction.md) rather than ship the regression. The
  copy stays verbatim; 2b.7 does the real styling work.
- The page left the toolbar below the title on purpose. The owner called that
  layout broken, and [2a.3f](p2a-03f-layout-fix-visual-checks.md) reversed it.

## Defects and lessons

- Lesson 19 in [lessons learned](lessons-learned.md). No DEF.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
