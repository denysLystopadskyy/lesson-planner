# Batch 1.7 — CI (advisory)

Phase 1 · [Plan home](README.md) · Prev: [1.6](p1-06-eslint.md) · Next: [1.8](p1-08-coverage-groups.md)

**Merged** on 2026-09-05 in #10 (`7f02d8b`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p1-07-ci-advisory.md`.

## Goal

Continuous integration (CI) ran the format check, lint, typecheck and the e2e
suite on every pull request and on pushes to `main`. It was advisory.

## What landed

- A GitHub Actions workflow with the job `checks`: install, `format:check`,
  `lint`, `typecheck` and `playwright test`. Each check runs under
  `if: !cancelled()`, so one push reports every problem.
- Browsers are cached on the resolved Playwright version.
- Traces, video and screenshots are uploaded on failure; the JUnit report
  always.
- Measured: the whole job with a cold cache took 58 s; the suite alone, locally,
  about 8 s; `--repeat-each=3`, locally, about 19 s.
- A deliberately failing spec uploaded `playwright-artifacts` (1.07 MB) and
  `junit`. The spec was then removed.

## Decisions

- Node is pinned to 24, and the deploy workflow must use the same major
  ([deployment.md](../../.claude/context/deployment.md)).
- The budget: investigate if a CI job passes five minutes
  ([testing.md](../../.claude/context/testing.md)).
- Artifacts are safe to keep only because every template-rendering spec seeds
  its own template ([security-auth.md](../../.claude/context/security-auth.md)).

## Defects and lessons

None.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).

## Open after the merge

- **Owner:** make `checks` a required status check for `main` (Settings →
  Branches → rule for `main` → Require status checks to pass). Until then CI is
  advisory and a red run does not block a merge. The hub lists this as the CI
  gate, `TBD` in [deployment.md](../../.claude/context/deployment.md).
