# Batch T.3 — A CI check for TDD evidence

Phase T · [Plan home](README.md) · Prev: [T.2](pt-02-project-settings-hook.md) · Next: [T.4](pt-04-rewrite-phase-1.md)

**Merged** on 2026-10-17 in #86 (`c73d22e`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/pt-03-tdd-evidence-check.md`.

## Goal

CI (continuous integration) checks that a code batch has a red commit that
really fails for the stated reason, or names an exception. This batch followed
the red commit rule itself, and the check ran on its own red commits.

## What landed

- `scripts/check-tdd-evidence.mjs`: pure functions (`isProductionPath`,
  `findBatchPages`, `parseTddLog`, `parseCommand`, `decide`, `judgeRedRun`,
  `judgeGreenRun`) and a thin `main()` for git and processes. A command runs
  with no shell, from an allowlist of four prefixes.
- `scripts/check-tdd-evidence.test.mjs`: 80 component tests.
  `scripts/vitest.config.mjs` makes the scripts the third Vitest project.
  `test:unit` counted 454.
- `.github/workflows/ci.yml`: an advisory `tdd-evidence` job on pull requests,
  in the pinned container, on the branch head with full history.
- Test conditions: C1 production paths, C2 batch pages, C3 the TDD log, C4
  allowed commands, C5 the decision, C6 red and green runs, C7 the git layer
  (9 seeded branches, FS1 to FS9, each with the expected exit code), C8 the
  job on a real pull request.
- The first CI run failed with `fatal: detected dubious ownership`. Fixed in
  `a0224a7` with `git config --global --add safe.directory`. GitHub Actions
  run 39029747786 then passed in 1 min 30 s.
- **Changed later (DEF-031, 2026-11-16).** The rule "the red commit must be on
  the branch and not on the base" no longer fails a pull request that edits the
  page of a merged batch. The job runs only the Red rows of the branch's own
  commits and reports the others as skipped. The red rows below are this
  batch's evidence; after the merge they are skipped. See
  [DEF-031](def-031-tdd-evidence-merged-pages.md) and
  [testing.md §1.5](../../.claude/context/testing.md#15-how-we-develop-tdd-and-bdd).

## Decisions

- **Production code** is all of `app/` and `scripts/`, plus `api/` and `db/`,
  without tests, configuration, JSON, Markdown and `db/migrations/`. The plan
  was narrower; this batch's own code would have escaped it.
- **The fact check stays out of CI.** It means something only while a page is
  rewritten.
- A comment-only change to production code has no exception, so T.10's two
  comment fixes moved to a batch with a red commit. testing.md §1.5 marks the
  gap `TBD` for the owner.

## Defects and lessons

- None found in the app. The verify-red step found a weak test: 11 refusal
  tests expected any `toThrow()`; they now expect `command refused`.
- No lesson cites this batch.

## TDD log

| Step  | Commit    | Command                                                    | Result                                                                                       |
| ----- | --------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Red   | `6fcb167` | `npm run test:unit -- scripts/check-tdd-evidence.test.mjs` | fails with: `Error: not implemented`                                                         |
| Green | `3769a3e` | `npm run test:unit -- scripts/check-tdd-evidence.test.mjs` | passes, 79 tests                                                                             |
| Red   | `adff1ad` | `npm run test:unit -- scripts/check-tdd-evidence.test.mjs` | fails with: `expected { kind: 'invalid', …(1) } to deeply equal { kind: 'exception', …(1) }` |
| Green | `e33cb3e` | `npm run test:unit -- scripts/check-tdd-evidence.test.mjs` | passes, 80 tests                                                                             |

The first red commit adds the module as a stub whose exports throw
`not implemented`; the second cycle makes the parser read an exception only at
the start of a line.

## Open after the merge

- The TDD exception for a comment-only change to production code: `TBD`
  ([testing.md §1.5](../../.claude/context/testing.md#15-how-we-develop-tdd-and-bdd)).
  Owner.
