# Batch DEF-066 — A hook that starts a database gets 60 seconds, not 10

DEF follow-up · [Plan home](README.md) · Defect: [DEF-066](def-registry.md) ·
Found in: [8.6c](p8-06c-replaced-on-another-device.md) (review round, finding 6,
C14) · Issue: none; the DEF row is the record

## Goal

The unit-test projects `api` and `scripts` give a `beforeAll` hook 60 seconds,
as long as the setup of a PGlite database can need on a busy machine. Before,
a hook had Vitest's default of 10 seconds while a test had 30, so a busy run
failed whole files in setup. The fix goes to `main` before the switch (pull
request #159), because `checks` is a required job and a failure by chance would
also delay a revert (owner, 2026-12-21, in chat: "Fix it first").

## Test basis

- **DEF-066** ([def-registry.md](def-registry.md)) and finding 6 of the review
  round of [8.6c](p8-06c-replaced-on-another-device.md).
- **`testTimeout: 30000`** in `api/vitest.config.ts`, set in batch 5.1a and
  explained in [backend.md](../../.claude/context/backend.md): the first PGlite
  database in a process costs 3794 ms, each later one about 1500 ms.
- **The required job.** Since 2026-12-21 `checks` is required on `main`,
  administrators included ([deployment.md](../../.claude/context/deployment.md)).
- **testing.md §2.5:** "Never fix an intermittent failure with a longer timeout
  before you print the state the test saw." The Results section does that.
- The 8.6c branch holds the same change (commit `b2cf982`). This batch takes its
  three files byte for byte, so that the later merge has nothing to resolve.

## Existing solutions

Read on 2026-12-21: the source of the installed Vitest 5.0.0 in `node_modules`
(`hookTimeout` is resolved there as `resolved.hookTimeout ??= browser ? 3e4 : 1e4`)
and the failure messages of the runs below. The question was which Vitest
setting controls the time of a hook, so no library is needed.

| Looked at                                                                                                            | What it says                                                                                                                     | Chosen                               |
| -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| Vitest 5.0.0 source: the option `hookTimeout` next to `testTimeout`                                                  | `hookTimeout` is a separate option for hooks. Its default is 10 seconds outside a browser, and `testTimeout` does not change it. | `hookTimeout: 60000` in both configs |
| The failure message of the unit run                                                                                  | "Hook timed out in 10000ms": the limit that fired is named in the message.                                                       | Evidence for the cause               |
| A per-file `beforeAll(fn, 60000)` argument, or `vi.setConfig`                                                        | Works for one file, but 13 files would each need it, and a new file would forget it.                                             | Not chosen                           |
| Fewer databases (one shared database per file is already the rule in [backend.md](../../.claude/context/backend.md)) | Already done; the first start of a file still costs seconds.                                                                     | Nothing to change                    |

## Product risks

| Risk                                                               | Likelihood | Impact | Risk level | Effect on testing                                                          |
| ------------------------------------------------------------------ | ---------- | ------ | ---------- | -------------------------------------------------------------------------- |
| A required check fails by chance and blocks a merge or a revert    | medium     | high   | high       | The limit is pinned by a test (C1) and shown under load (Results).         |
| A longer limit hides a hook that hangs                             | low        | low    | low        | A hang still fails, after 60 seconds. Shown by hand in Results.            |
| The two configs drift from the 8.6c branch and the merge conflicts | low        | low    | low        | Files taken byte for byte; `git diff b2cf982` of the three files is empty. |

## Entry criteria

- [x] No other batch is needed. The work starts from `main` at `3a4518b`.
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships. The
      test and the two configs are all it needs.

## Test conditions

| ID  | Test condition                                                                 | Test level | Test type                               | Technique              | Coverage items                                                    | File                            |
| --- | ------------------------------------------------------------------------------ | ---------- | --------------------------------------- | ---------------------- | ----------------------------------------------------------------- | ------------------------------- |
| C1  | A hook that starts a database gets at least a minute (the same as C14 of 8.6c) | component  | functional, white-box (configuration)   | error guessing         | 2: the `api` project and the `scripts` project                    | `scripts/hook-timeout.test.mjs` |
| C2  | A busy machine no longer fails whole files in setup                            | system     | non-functional (reliability), black-box | scenario-based testing | 1: the unit run under 96 busy loops on 10 cores, before and after | Results (by hand)               |

C1 reads the project configs themselves. It does not wait for a hook to time out,
so it takes milliseconds and cannot be flaky. It cannot say that 60 seconds is
enough; C2 shows that under one load.

## Tasks

- [x] Red: take `scripts/hook-timeout.test.mjs` from `b2cf982`; run it; record the failure.
- [x] Show the failure on `main`'s own code under load (Results).
- [x] Green: take `api/vitest.config.ts` and `scripts/vitest.config.mjs` from `b2cf982`.
- [x] Repeat the same load after the fix (Results).
- [x] Records: the DEF row, the hub row, the rule in testing.md and backend.md.
- [x] After the merge: the 8.6c branch comes onto `main`; its three files
      then match and drop out of its diff. (2026-12-31, by a merge, not a
      rebase; `git diff origin/main` of the three files is empty.)

## TDD log

| Step  | Commit    | Command                                        | Result                                                            |
| ----- | --------- | ---------------------------------------------- | ----------------------------------------------------------------- |
| Red   | `9a7a7e9` | `npx vitest run scripts/hook-timeout.test.mjs` | fails with: `expected 10000 to be greater than or equal to 60000` |
| Green | `0d8b60c` | `npx vitest run scripts/hook-timeout.test.mjs` | passes, 2 tests                                                   |

At the Red commit both tests fail on that message: neither config sets
`hookTimeout`, so the test reads Vitest's default of 10000.

## Acceptance criteria

- [x] **Given** a busy machine, **when** the unit tests run, **then** a file that
      starts a database in `beforeAll` is not failed in setup after 10 seconds.
- [x] **Given** a hook that never ends, **when** the unit tests run, **then** the
      hook still fails, with "Hook timed out in 60000ms".

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI.
- [x] Coverage: C1 2 / 2. C2 is one run by hand, before and after.
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row or an explanation on this page (see
      Results, "A second limit").
- [ ] Counts: `test:unit` and `test:e2e` from the CI run.

## Confirmation and regression testing

- **Confirmation testing:** C1 fails at the Red commit and passes at the Green
  commit. The same load that failed 13 files gives no "Hook timed out" after the
  fix (Results).
- **Regression testing:** only the limit of a hook changes. No test and no code
  of the app, the server or the scripts changes. The whole `npm run test:unit`
  run is the regression suite: it ran after the fix, without load, and under load.

## Fault seeding

| Defect put in on purpose                              | Result                          |
| ----------------------------------------------------- | ------------------------------- |
| `hookTimeout` absent from `api/vitest.config.ts`      | caught: 1 fails (C1, `api`)     |
| `hookTimeout` absent from `scripts/vitest.config.mjs` | caught: 1 fails (C1, `scripts`) |

Both rows are the state of the Red commit `9a7a7e9`: neither config had the
line, and both tests failed. The configs were not edited for this table. No
other seeding was done.

## Results

**Machine and load.** An Apple machine with 10 cores. The load was 96 busy shell
loops (`while :; do :; done`). A small shell script started them, ran
`npm run test:unit` and then stopped the loops by their process ids. On 2026-12-21, while the load ran, 24 more busy loops that another session
had left running (parent process 1) were also on the machine. They were not
touched. They were there in every run below, so they add load to all of them.

| Run                            | Config               | Files failed | "Hook timed out in 10000ms" | Tests passed / skipped | Wall time |
| ------------------------------ | -------------------- | ------------ | --------------------------- | ---------------------- | --------- |
| Before: 96 loops, at `9a7a7e9` | no `hookTimeout`     | 14           | 13 files                    | 1529 / 382             | 126 s     |
| After: 96 loops, at `0d8b60c`  | `hookTimeout: 60000` | 1            | 0                           | 1900 / 12              | 136 s     |
| After, again: 96 loops         | `hookTimeout: 60000` | 1            | 0                           | 1900 / 12              | 121 s     |

- **Before.** 13 test files failed in setup with "Hook timed out in 10000ms":
  12 in `api/` and `scripts/test-seed.test.mjs`. 382 tests were skipped.
  These are the 13 files of the two projects that start a PGlite database in
  `beforeAll` (counted with `grep`). The 14th failed file is
  `scripts/hook-timeout.test.mjs`, the Red test: it fails by design at `9a7a7e9`.
  This shows the cause on `main`'s own code; it is not only the claim of the
  8.6c branch (there: 15 files at 96 threads, 411 skipped).
- **After.** No file failed in setup, and 1900 tests passed. The 12 skipped
  tests are the ones that are `skip` or `fixme` in the code on every run.
- **A hook that never ends,** by hand: a temporary file in `scripts/` with
  `beforeAll(() => new Promise(() => {}))` failed after 60006 ms with
  "Error: Hook timed out in 60000ms", and its test was skipped. The file was
  deleted afterwards. A longer limit reports a hang later; it does not hide it.
- **Without load,** at the head of the branch before the push: `npm run test:unit`
  gives 56 files passed, 1901 tests passed, 12 skipped, in 45 s. (The 24 loops of
  the other session were still on the machine.) `format:check`, `lint`, the three
  typechecks and `check:pii` exit 0.

**A second limit, not part of this batch.** Both runs after the fix failed the
same test in the `app` project: `src/auth-client.http.test.ts`, "returns the JWT
of the set-auth-jwt header when the answer carries one", with
"Error: Test timed out in 5000ms". It passed in the run before the fix.
`hookTimeout` does not apply to a test, so this is the 5-second default of the
`app` project, not DEF-066. The reason it appeared only after the fix is not
known. A guess, not tested: with the 13 files no longer failing early, the
machine had more work at the same time. It is reported to the planning session
as a follow-up. The task said to change no other configuration, so it is not
changed here.

**What is not shown.** That 60 seconds is enough on every machine (it is enough
under this load). That the CI runner ever hit the 10-second limit: the runs
that are known failed on a local machine.

## Merge order and dependencies

Depends on nothing. It goes before the switch (#159) and before batch 8.6c. The
8.6c branch holds the same three files at `b2cf982`; after this batch merges,
rebasing that branch drops them from its diff. Deployable: yes. Only test
configuration changes, and the merge deploys the same app and API as before.

The pull request description links this page. There is no batch issue, so it
has no `Closes` line.
