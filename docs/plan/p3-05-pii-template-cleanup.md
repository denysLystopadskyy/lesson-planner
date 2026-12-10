# Batch 3.5 — Personal-data cleanup in the default template (closes DEF-015)

Phase 3 · [Plan home](README.md) · Prev: [3.4b](p3-04b-csv-clipboard-defects.md) · Next: [3.6](p3-06-a11y-verification.md)

**Merged** on 2026-09-12 in #49 (`6fe2933`) and #52 (`cc5628c`). Shortened on
2026-12-09; the full page is `39106ad:docs/plan/p3-05-pii-template-cleanup.md`.

## Goal

The shipped app holds none of the owner's bank or tax identifiers, a build check
keeps it that way, and the teacher is told which placeholders she must fill.

## What landed

- The template editor names the placeholders still present (`<recipient>`,
  `<account>`) and updates as she types. The review dialog warns too, for a
  teacher who never opened the editor. Neither shows for her own template.
- `npm run check:pii` runs `scripts/check-no-personal-data.mjs` over `app/src`,
  `e2e` and `scripts`. It fails on an IBAN (International Bank Account Number)
  shape (`XX00` plus 11–30 letters or digits) or a run of ten or more digits.
  It never contains the values it guards.
- `--self-test` checks four shapes it must catch and six it must not, on every
  run. The check also failed as intended on a planted probe.
- The check walks the file system instead of calling `git ls-files`, because in
  the CI (continuous integration) container git refused with "dubious
  ownership". Checked with `git` removed from `PATH`; 119 files either way.
- #52 added `npm run typecheck:app` and `npm run check:pii` to CI, after the
  token got the `workflow` scope on 2026-09-12. Before that, CI never
  type-checked `app/src`.
- All checks exit 0 — 170 passed, 0 skipped. Visual baselines unchanged.

## Decisions

- Priority low (user decision, 2026-08-20): the values are treated as already
  public. See [security-auth.md](../../.claude/context/security-auth.md).
- Git history is not cleaned. That needs a history rewrite and a force push,
  and it is the owner's separate, optional decision, recorded in
  [security-auth.md](../../.claude/context/security-auth.md).
- The review-dialog warning was added beyond the task list.

## Defects and lessons

- DEF-015 stays closed (working tree only); its registry note names the check.
  Both old acceptance criteria were already met by [2a.4](p2a-04-cutover.md)
  and [2a.3d](p2a-03d-port-template-message-csv.md), so the page was rewritten.
- No lesson cites this batch.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
