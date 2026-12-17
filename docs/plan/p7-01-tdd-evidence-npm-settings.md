# Batch 7.1 — The TDD evidence tests pass on every machine

Phase 7 · [Plan home](README.md) · [Plan](../superpowers/plans/2026-12-17-lesson-tracking.md) ·
Issue: #115

## Goal

`npm run test:unit` passes on a machine whose own npm configuration sets
`allow-scripts`. The check `scripts/check-tdd-evidence.mjs` starts its child
processes without that setting. The app and the API do not change.

## Test basis

- **Issue #115.** Three tests of `scripts/check-tdd-evidence.git.test.mjs`
  (W2, W4, W6) fail on the maintainer's Mac with `npm error code EALLOWSCRIPTS`.
  They pass in CI.
- **The cause, found by a run with and without the variable.** `npx` and
  `npm run` pass the user's `allow-scripts` setting on as the environment
  variable `npm_config_allow_scripts`. The `npm ci` that the check starts in a
  scratch worktree reads it as a command-line option. npm refuses it in a
  project-scoped install. Without the variable all 13 tests of the file pass.
- **Observed with npm 11.19.1:** an empty value is accepted; a list of
  packages fails.
- [testing.md §1.5](../../.claude/context/testing.md#15-how-we-develop-tdd-and-bdd).

## Product risks

| Risk                                             | Likelihood | Impact | Risk level | Effect on testing                                          |
| ------------------------------------------------ | ---------- | ------ | ---------- | ---------------------------------------------------------- |
| A red suite on the maintainer's Mac hides faults | high       | medium | medium     | The test sets the variable itself, so it fails everywhere. |
| The fix removes too much of the environment      | low        | medium | low        | Only the one variable is removed; the other tests pass.    |

## Entry criteria

- [x] [The plan](../superpowers/plans/2026-12-17-lesson-tracking.md) is merged (#118).
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships.

## Test conditions

| ID  | Test condition                                               | Test level | Test type  | Technique                | Coverage items                                           | File                                      |
| --- | ------------------------------------------------------------ | ---------- | ---------- | ------------------------ | -------------------------------------------------------- | ----------------------------------------- |
| C1  | The check works for each value of `npm_config_allow_scripts` | component  | functional | equivalence partitioning | 3 partitions: E1 absent, E2 empty, E3 a list of packages | `scripts/check-tdd-evidence.git.test.mjs` |

E1 is every other test of the file, which runs without the variable. E2 and E3
are the two tests of the new `describe` group.

## Tasks

- [x] Red: a test that sets the variable to a list of packages (E3) and one that
      sets it to an empty value (E2).
- [x] Green: `childEnv()` in `scripts/check-tdd-evidence.mjs` removes the variable.
- [x] Record the TDD log and the hub row.

## TDD log

| Step  | Commit    | Command                                                        | Result                                       |
| ----- | --------- | -------------------------------------------------------------- | -------------------------------------------- |
| Red   | `f09e7a0` | `npm run test:unit -- scripts/check-tdd-evidence.git.test.mjs` | fails with: `not to contain 'EALLOWSCRIPTS'` |
| Green | `c5c8504` | `npm run test:unit -- scripts/check-tdd-evidence.git.test.mjs` | passes                                       |

At the red commit E3 fails; E2 passes, because npm accepts an empty value. E2
guards the fix against a wrong change that treats an empty value as a list.

## Acceptance criteria

- [x] **Given** a machine whose npm configuration sets `allow-scripts`, **When**
      the maintainer runs `npm run test:unit`, **Then** the TDD evidence tests pass.

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI.
- [x] Coverage: C1 3 / 3.
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row or an explanation on this page.
- [x] Counts: `test:unit` 881 on the maintainer's Mac (29 files). `test:e2e` is
      not run here; CI runs it.

## Confirmation and regression testing

The change touches the environment of every child process of the check (`git`,
`npm`, the batch command). The whole file `check-tdd-evidence.git.test.mjs`
runs them against real scratch repositories, and passes.

## Fault seeding

Not required. The change is one function; E3 fails without it (the red commit).

## Results

- On the Mac, with `allow-scripts` set in the user's npm configuration:
  `npm run test:unit` passes, 881 tests. Before the change W2, W4 and W6 failed.

## Merge order and dependencies

Depends on nothing. Deployable: yes — no file of the app or the API changes.
