# Batch 3.6 — Accessibility verification (WCAG 2.2 AA)

Phase 3 · [Plan home](README.md) · Prev: [3.5](p3-05-pii-template-cleanup.md) · Next: [3.7](p3-07-cleanup.md)

**Merged** on 2026-09-12 in #50 (`664028a`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p3-06-a11y-verification.md`.

## Goal

The finished interface was checked against WCAG (Web Content Accessibility
Guidelines) 2.2 AA — by automated checks where possible and by a recorded manual
checklist where not — and what the checks found was fixed.

## What landed

- Seven findings of the axe scan and of measurement, all fixed: the
  `role="status"` region moved out of `role="grid"`; `aria-label` on
  `#monthSelect`, `#yearInput`, `#templateTextarea` and `#reviewTextarea`;
  `#calendar-summary` from 4.4:1 to `var(--text-secondary)` at 7.24:1; the
  toolbar wraps, so there is no horizontal scroll at 320px;
  `#selectedDatesPriceInput` is at least 24px tall.
- `app/src/contrast.test.ts` computes every ratio from `styles.css` and asserts
  it. The batch asked for "computed ratios for all tokens recorded"; a test
  replaces a table. A completeness guard fails on any colour token in no checked
  pair, unless it is in `EXEMPT` with a reason (one: `--border-subtle`). It runs
  under `npm run test:unit`.
- **The manual checklist:** 43 criteria, each with a result and a method (axe,
  measured, tree, code, or AT — assistive technology). 31 Pass, 10 N/A,
  1 Open (3.1.2), 1 Partly (4.1.3). The full table is at the commit above.
- `npx playwright test --grep @a11y`: 10 tests. All checks exit 0 — 180 passed,
  0 skipped.

## Decisions

- AA is not claimed by automation alone. Each checklist row names its method,
  and a claim that needs a real screen reader is recorded as unverified.

## Defects and lessons

- DEF-025 closed: `--border-control` is `#868f9e`, 3.26:1 on a panel and 3.12:1
  on the page.
- DEF-027 registered (open, see below). No lesson cites this batch.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).

## Open after the merge

- **DEF-027 — WCAG 3.1.2 Language of parts.** The document is `lang="en"` and
  the teacher's data is Ukrainian, so a screen reader reads it with English
  sounds. Needs an owner decision: a language setting, per group, or detection.
  Owed by the owner.
- **Three screen-reader checks, never verified** (4.1.3): that the calendar's
  ArrowUp route to the weekday headings ([2b.4](p2b-04-calendar-editor.md)) can
  be discovered; that the `role="status"` message after a bulk weekday selection
  is read; and that the placeholder and storage notices are announced at the
  right moment. Owed by a person with VoiceOver or NVDA; nobody is named.
