# Batch 7.6a — The `checks` job runs within its 5-minute limit

Phase 7 · [Plan home](README.md) · Prev: [7.6](p7-06-tests-start-signed-in.md) ·
Next: 7.7 (not written yet)
· Issue: [#153](https://github.com/denysLystopadskyy/lesson-planner/issues/153)

## Goal

The `checks` job in CI takes less than 5 minutes again, the limit in
[testing.md](../../.claude/context/testing.md) §2.11. It gets there with more
Playwright workers. The names of the CI jobs do not change.

## Test basis

- Issue [#153](https://github.com/denysLystopadskyy/lesson-planner/issues/153)
  and its three tasks.
- [testing.md](../../.claude/context/testing.md) §2.11: the limit is 5 minutes.
- The proposal on the [7.6 page](p7-06-tests-start-signed-in.md) ("Suite
  time").

## Existing solutions

- **Cores of the runner.** GitHub's
  [runner reference](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)
  gives `ubuntu-latest` 4 cores and 16 GB of memory for a public repository
  (2 cores and 8 GB for a private one). The job now prints `nproc`, so each run
  records what it really got.
- **Playwright's advice.** Its [CI guide](https://playwright.dev/docs/ci) says:
  "We recommend setting workers to "1" in CI environments to prioritize
  stability and reproducibility." For wider parallel runs it suggests several
  CI jobs (sharding). Its
  [parallelism page](https://playwright.dev/docs/test-parallel) shows 2 as a CI
  example.
- **The setting.**
  [`workers`](https://playwright.dev/docs/api/class-testconfig#test-config-workers)
  defaults to half of the logical cores. It accepts a percentage, such as
  `"50%"`.
- **Chosen: more workers than the guide advises, checked by measurement.** The
  project already ran 2 workers, not 1. Each browser test signs in as its own
  user ([testing.md](../../.claude/context/testing.md) §2.9), so two tests do
  not share rows on the server. The suite also fails when a test passes only on
  a retry (`failOnFlakyTests` in `playwright.config.ts`), so a retry cannot
  hide an intermittent test.
- **Not chosen here: splitting the job.** It changes the names of the checks,
  and [#101](https://github.com/denysLystopadskyy/lesson-planner/issues/101)
  depends on those names.

## Product risks

| Risk                                                          | Likelihood | Impact | Risk level | Effect on testing                                   |
| ------------------------------------------------------------- | ---------- | ------ | ---------- | --------------------------------------------------- |
| New: a browser test becomes intermittent with more workers    | medium     | medium | medium     | Read the flaky and retry lines of each measured run |
| New: the job stays over the limit, because runner speeds vary | medium     | low    | low        | Three measured runs, compared with the runs before  |

The ratings are this batch's own. The owner has not rated them.

## Entry criteria

- [x] [7.6](p7-06-tests-start-signed-in.md) is merged (#152).
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships.

## Test conditions

| ID  | Test condition                                  | Test level     | Test type                                     | Technique                             | Coverage items              | File              |
| --- | ----------------------------------------------- | -------------- | --------------------------------------------- | ------------------------------------- | --------------------------- | ----------------- |
| C1  | The `checks` job takes less than 5 minutes      | system testing | non-functional (performance: time behaviour)  | checklist-based testing (times of CI) | the three measured runs     | CI run, no script |
| C2  | No browser test is intermittent with more cores | system testing | non-functional (reliability), regression test | checklist-based testing (CI logs)     | flaky and retry lines, each | CI run, no script |

The check list for each run: the whole `checks` job, the browser step, the
line `Running N tests using N workers`, the `nproc` line, and every line that
says `flaky` or `retry #`.

## Tasks

- [x] Read the runner and Playwright documentation.
- [x] Set `workers` to `"100%"` in CI and print the cores in the job.
- [x] Measure three runs of the final configuration.
- [x] Record the result in testing.md §2.11.

## TDD log

**Exception: configuration only.** No test can fail first for a CI setting. The
change is `playwright.config.ts`, `.github/workflows/ci.yml` and documents.

## Acceptance criteria

- [x] **Given** a pull request, **when** CI runs, **then** the `checks` job
      finishes within 5 minutes. True in the four measured runs.
- [x] **Given** a CI run, **when** someone reads its log, **then** it shows the
      number of cores and of workers.

## Exit criteria

- [x] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI (runs `50478417028`,
      `50478921584`, `50479326320` and `50479996491`), and locally.
- [x] Coverage: 4 / 4 measured runs read for C1 and for C2 (three were planned).
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row or an explanation on this page. No test
      was retried and none was flaky, so there is no new anomaly.
- [x] Counts in each measured run: `test:unit` 1557 passed and 10 skipped;
      `test:e2e` 291 passed and 5 skipped. The same as before the change.

## Confirmation and regression testing

The browser suite itself is the regression test: the same tests run on more
workers. The pixel comparisons run in the same pinned image as before. The
`baselines.yml` workflow reads the same config, so it also renders with one
worker per core.

## Fault seeding

Not used: there is no new test.

## Results

### Before: 2 workers

Times from the GitHub API for runs of 2026-12-18 and 2026-12-19.

| Run           | Commit    | The whole `checks` job | The browser step | `npm ci` |
| ------------- | --------- | ---------------------- | ---------------- | -------- |
| `50387438744` | `a97ff11` | 5 min 4 s              | 2 min 32 s       | 58 s     |
| `50389215197` | `227958c` | 3 min 57 s             | 2 min 5 s        | 38 s     |
| `50398073858` | `02efbaf` | 4 min 21 s             | 2 min 10 s       | 45 s     |
| `50399546211` | `8a5da41` | 4 min 27 s             | 2 min 10 s       | 49 s     |
| `50469609700` | `ac3f666` | 5 min 12 s             | 2 min 26 s       | 61 s     |
| `50470957645` | `14fff42` | 4 min 2 s              | 2 min 1 s        | 42 s     |
| `50471439140` | `40adafb` | 4 min 33 s             | 2 min 12 s       | 48 s     |

The same code can differ by more than a minute between two runs. `a97ff11` and
`227958c` hold the same files (a pull request head and its squash commit). The
job took 5 min 4 s on the first and 3 min 57 s on the second.

### With 4 workers

Each run printed `4` for `nproc` and `Running 296 tests using 4 workers`.

| Run           | Commit    | The whole `checks` job | The browser step | `npm ci` | Flaky or retried |
| ------------- | --------- | ---------------------- | ---------------- | -------- | ---------------- |
| `50478417028` | `76464fd` | **3 min 20 s**         | 1 min 17 s       | 43 s     | none             |
| `50478921584` | `dbceb22` | **3 min 48 s**         | 1 min 26 s       | 48 s     | none             |
| `50479326320` | `64c527d` | **3 min 44 s**         | 1 min 25 s       | 48 s     | none             |
| `50479996491` | `dc5bc8c` | **4 min 24 s**         | 1 min 43 s       | 59 s     | none             |

- **The job:** 3 min 20 s to 4 min 24 s. The slowest run is 36 s under the
  limit. That run also had the slowest `npm ci`, which the workers do not
  change.
- **The browser step:** 1 min 17 s to 1 min 43 s, against 2 min 1 s to
  2 min 32 s with 2 workers.
- **Retries:** none. No log holds `flaky` or `retry #`. A retried test would
  also have made the run red (`failOnFlakyTests`).
- **The second step is not needed now.** The job is not split, so the names of
  the checks did not change.

### Not verified

- **A rare intermittent test.** Four runs cannot rule one out. A test that
  fails once and passes on a retry turns the job red and names the test.
- **3 workers** was not measured. 4 met the limit with no retry.
- **`baselines.yml`** was not run with the new worker count. It reads the same
  config.

## Merge order and dependencies

Depends on 7.6. Deployable: yes — only CI, test configuration and documents
change.
