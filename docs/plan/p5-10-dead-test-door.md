# Batch 5.10 — Remove the dead test door (DEF-028)

Phase 5 · [Plan home](README.md) · Prev: [5.9](p5-09-review-and-records.md) · Next: [T.1](pt-01-test-strategy.md)

**Merged** on 2026-10-17 in #83 (`b177a9d`). Shortened on 2026-12-09; the full
page is `39106ad:docs/plan/p5-10-dead-test-door.md`.

## Goal

Make the code match the record. Batch 5.7's page said it removed the test-only
sign-in lines from `scripts/serve.mjs`; it did not
([DEF-028](def-registry.md), found by
[RP-11](../research/rp11-docs-process-review/records.md#one-false-record--def-028)).

## What landed

- `scripts/serve.mjs`: removed `AUTH_TEST_MODE = "1"`, the `E2E_EMAIL` export
  and the line that added it to `ALLOWED_EMAILS`, and one duplicated comment.
- Comments corrected in `api/[...all].ts` (the webhook) and `app/src/App.tsx`
  (who serves sign-in).
- Confirmation testing: `grep -rn AUTH_TEST_MODE scripts api app/src db` and
  `grep -rn planner-e2e@example.test scripts api` find nothing. DEF-028 is
  closed.
- Regression testing, 2026-10-17: typechecks and lint pass; `test:unit` 374
  passed in 14 files; CI passed (PR #83). On this Mac 198 end-to-end passed
  and 6 failed: the macOS pixel baselines.
- Anomaly: those 6 fail on unchanged `main` (`e1afb71`) too. The title's
  anti-aliasing changed on macOS 27.0.1; the baselines date from 2026-09-17.
  CI compares the Linux baselines and is not affected.

## Defects and lessons

- DEF-028, closed here.

## TDD log

**Exception: dead-code deletion.** The batch removes lines that no code reads
and changes comments. It adds no behaviour, so no test can fail before it and
pass after it. A test that read the source file for a string would be a fake
check, which CLAUDE.md forbids. The evidence is below instead.

The evidence is the confirmation testing and regression testing above.

## Open after the merge

- **Regenerate the macOS pixel baselines** on the maintainer's Mac, and a
  person looks at the result before it is committed. Maintainer.
