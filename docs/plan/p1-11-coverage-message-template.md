# Batch 1.11 — Coverage: payment message, template, clipboard

Phase 1 · [Plan home](README.md) · Prev: [1.10](p1-10-coverage-overrides-pricing.md) · Next: [1.12](p1-12-coverage-csv.md)

**Merged** on 2026-09-06 in #14 (`ea9a422`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p1-11-coverage-message-template.md`.

## Goal

The payment message text was pinned byte for byte, and template editing and the
clipboard copy were covered.

## What landed

- `payment-message-golden.spec.ts` (golden contract and equivalence
  partitioning, 4 tests) and `clipboard-copy.spec.ts` (decision table, 3, one
  pinned).
- Golden files under `e2e/fixtures/`: neutral text, no personal data, checked
  by grep.
- The clipboard stub has three modes: `"off"`, `"working"` and `"failing"`.
- `Intl.NumberFormat` puts U+00A0 (a non-breaking space) between the currency
  code and the amount. The golden file holds the real byte, and the placeholder
  tests use the app's own `formatCurrency`. The golden compares with no
  trimming, trailing newline included.
- Unknown placeholders pass straight through: `{{student}}` is not replaced,
  and `{{Total}}` does not match `{{total}}`. Tested as current behaviour.
- `--repeat-each=3` exit 0; only `fixme` specs skip.

## Decisions

- The golden message is the contract the React port must reproduce.
- The clipboard is stubbed, not driven through the permissions API.

## Defects and lessons

- **DEF-011** pinned: with the clipboard rejecting, the button still shows
  "Copied!" and the dialog closes. The rejection appears only in the console.
- No lesson cites this batch.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).

## Open after the merge

- **Owner:** should the app check the template for unknown placeholders? The
  page added this to the questions of [1.8](p1-08-coverage-groups.md) and
  [1.10](p1-10-coverage-overrides-pricing.md). No answer is recorded.
