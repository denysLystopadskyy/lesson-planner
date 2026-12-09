# Batch 2a.3d — Port slice 4: template, message, CSV

Phase 2a · [Plan home](README.md) · Prev: [2a.3c](p2a-03c-port-calendar-overrides.md) · Next: [2a.3e](p2a-03e-port-styles.md)

**Merged** on 2026-09-06 in #23 (`1be4189`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p2a-03d-port-template-message-csv.md`.

## Goal

Every remaining feature worked in the React app, and the full suite passed
against both apps.

## What landed

- `app/src/csv.ts` (`escapeCsvValue`, `parseCsv`, `normalizeMonthKey`,
  `serializeCsv`, `deserializeCsv`) and `app/src/message.ts`
  (`generateMonthlyPaymentMessage` and the default template).
  `parseCsv` is ported statement for statement.
- `TemplateModal.tsx` and `ReviewModal.tsx`. `App.tsx` gained export, import,
  clear-all and the unload warning; no toolbar control is `disabled` now.
- Both projects: 170 passed, 23 skipped, exit 0, also with `--repeat-each=3`.
  `npm run typecheck`, `npm run typecheck:app`, `npm run lint` and
  `npx prettier --check .` are clean.
- Storage reads take the `storagePrefix` fixture; new helper
  `storedTemplate(page, prefix)`. Structure snapshots are taken at the dialog
  panel (`#groupModal .modal`), so both apps give the same tree; each modal
  page object gained `panel`.
- Four specs stayed legacy-only on purpose; `ported-shell.spec.ts` gained the
  write-back assertion.

## Decisions

Four deliberate divergences, each written down at the site:

- The default template has no personal data (neutral placeholders), as
  [security-auth.md](../../.claude/context/security-auth.md) requires. This was
  a cutover item for [2a.4](p2a-04-cutover.md).
- The bulk price applies on input, not on blur, like the legacy `oninput`.
- Raising the default price cascades on Save (`cascadeDefaultPrice` in
  `schedule.ts`), so DEF-008 is not inherited.
- Escape closes the topmost dialog only.

The blank-name fallback is not a divergence: the port keeps the legacy split.
The question is open on [1.8](p1-08-coverage-groups.md).

## Defects and lessons

- Nine pins run against the port too, each verified at `/next/` by removing
  the flag: DEF-002, DEF-004, DEF-005, DEF-006, DEF-007, DEF-010, DEF-011,
  DEF-012 and DEF-013.
- **DEF-018** (new, found while porting, not by a test): with the review
  dialog open over the group dialog, Escape in the legacy app closes the group
  dialog. The port has no pin, because it does not reproduce it.
- Lesson 16 in [lessons learned](lessons-learned.md) cites this batch; lesson
  17 describes the bulk-price event found here.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
