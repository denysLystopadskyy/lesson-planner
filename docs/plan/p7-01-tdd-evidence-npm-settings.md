# Batch 7.1 — The TDD evidence tests pass on every machine

Phase 7 · [Plan home](README.md) · [Plan](../superpowers/plans/2026-12-17-lesson-tracking.md) ·
Issue: [#115](https://github.com/denysLystopadskyy/lesson-planner/issues/115) (closed 2026-12-17)

**Merged** on 2026-12-17 in #129 (`6d063e7`). Shortened on 2026-12-18; the full
page is `6d063e7:docs/plan/p7-01-tdd-evidence-npm-settings.md`.

## Goal

`npm run test:unit` passes on a machine whose own npm configuration sets
`allow-scripts`. The check `scripts/check-tdd-evidence.mjs` started its child
processes without that setting. The app and the API did not change.

## What landed

- **The cause** (issue #115): `npx` and `npm run` pass the user's `allow-scripts`
  setting on as the environment variable `npm_config_allow_scripts`. The `npm ci`
  that the check starts in a scratch worktree reads it as a command-line option,
  and npm refuses it in a project-scoped install (`EALLOWSCRIPTS`). W2, W4 and W6
  of `scripts/check-tdd-evidence.git.test.mjs` failed on the maintainer's Mac and
  passed in CI. Seen with npm 11.19.1: an empty value is accepted; a list of
  packages fails.
- **The fix:** `childEnv()` in `scripts/check-tdd-evidence.mjs` removes that one
  variable.
- **C1** (component testing, functional, equivalence partitioning): the check
  works for each value of `npm_config_allow_scripts`. 3 / 3 partitions: E1
  absent (every other test of the file), E2 empty, E3 a list of packages. E2 and
  E3 are the two tests of the new `describe` group.
- **Risks:** a red suite on the Mac hides faults (medium; the test sets the
  variable itself, so it fails everywhere); the fix removes too much of the
  environment (low; only one variable goes, and the other tests pass).
- **Fault seeding:** not required. E3 fails without the fix (the red commit).

## TDD log

| Step  | Commit    | Command                                                        | Result                                       |
| ----- | --------- | -------------------------------------------------------------- | -------------------------------------------- |
| Red   | `f09e7a0` | `npm run test:unit -- scripts/check-tdd-evidence.git.test.mjs` | fails with: `not to contain 'EALLOWSCRIPTS'` |
| Green | `c5c8504` | `npm run test:unit -- scripts/check-tdd-evidence.git.test.mjs` | passes                                       |

At the red commit E3 fails; E2 passes, because npm accepts an empty value. E2
guards the fix against a wrong change that treats an empty value as a list.

## Acceptance and exit criteria

- **Acceptance:** on the Mac, with `allow-scripts` set in the user's npm
  configuration, `npm run test:unit` passes (881 tests in 29 files). Before the
  change W2, W4 and W6 failed.
- **Exit criteria, coverage, TDD log, anomalies:** C1 3 / 3; the log is complete;
  no new anomaly. The box "all commands exit 0 in CI" was still open in the full
  text, because the page was written before CI finished. Checked on 2026-12-18:
  - CI on the pull request head `ffeed4c` (run 50167423856): `checks` passed,
    with `npm ci`, `format:check`, `lint`, `typecheck`, `typecheck:app`,
    `typecheck:api`, `check:pii`, `test:unit` (881 passed in 29 files) and
    Playwright (294 passed) each succeeding; `tdd-evidence` passed.
  - CI on `main` for `6d063e7` (run 50172496727): `checks` passed;
    `tdd-evidence` was skipped (the job did not run on that push).
- **Confirmation and regression testing:** the change touches the environment of
  every child process of the check (`git`, `npm`, the batch command). The whole
  file `check-tdd-evidence.git.test.mjs` runs them against real scratch
  repositories, and passes.

## Open

Nothing. Depends on nothing. No file of the app or the API changed.
