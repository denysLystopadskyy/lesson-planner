# Batch 7.6a — The `checks` job runs within its 5-minute limit

Phase 7 · [Plan home](README.md) · Prev: [7.6](p7-06-tests-start-signed-in.md) ·
Next: 7.7 (not written yet) · Issue: [#153](https://github.com/denysLystopadskyy/lesson-planner/issues/153) (closed)

**Merged** on 2026-12-19 in [#156](https://github.com/denysLystopadskyy/lesson-planner/pull/156)
at 11:21 UTC as squash commit `33e4988` (final pull request head `cde58e0`). Issue #153
closed with the merge. Shortened on 2026-12-19; the full text is
`cde58e0:docs/plan/p7-06a-ci-time.md`.

## Goal

The `checks` job in CI takes less than 5 minutes again (the limit in
[testing.md](../../.claude/context/testing.md) §2.11). It gets there with more
Playwright workers. The names of the CI jobs do not change.

## What landed

- `workers` is `"100%"` in CI, so Playwright runs one worker per core. The
  `checks` job prints the core count (`nproc`) and the worker count.
- Files: `playwright.config.ts`, `.github/workflows/ci.yml` and the documents.
  testing.md §2.11 records the result. No new test.

## Existing solutions

- **Cores:** GitHub's [runner reference](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)
  gives a public repository's `ubuntu-latest` 4 cores.
- **Playwright's advice:** its [CI guide](https://playwright.dev/docs/ci) recommends
  one worker for stability. Its [`workers`](https://playwright.dev/docs/api/class-testconfig#test-config-workers)
  setting accepts a percentage.
- **Chosen:** more workers than the guide advises, checked by measurement. Each
  browser test signs in as its own user (testing.md §2.9), and a test that passes
  only on a retry fails the run (`failOnFlakyTests`). **Not chosen:** splitting
  the job, because it changes the check names that
  [#101](https://github.com/denysLystopadskyy/lesson-planner/issues/101) depends on.

## Measured runs

Times from the GitHub API. The seven runs with 2 workers are the set that
testing.md §2.11 compares.

| Run           | Commit    | The whole `checks` job | The browser step | `npm ci` |
| ------------- | --------- | ---------------------- | ---------------- | -------- |
| `50387438744` | `a97ff11` | 5 min 4 s              | 2 min 32 s       | 58 s     |
| `50389215197` | `227958c` | 3 min 57 s             | 2 min 5 s        | 38 s     |
| `50398073858` | `02efbaf` | 4 min 21 s             | 2 min 10 s       | 45 s     |
| `50399546211` | `8a5da41` | 4 min 27 s             | 2 min 10 s       | 49 s     |
| `50469609700` | `ac3f666` | 5 min 12 s             | 2 min 26 s       | 61 s     |
| `50470957645` | `14fff42` | 4 min 2 s              | 2 min 1 s        | 42 s     |
| `50471439140` | `40adafb` | 4 min 33 s             | 2 min 12 s       | 48 s     |

With 4 workers (each run printed `nproc` 4 and `Running 296 tests using 4 workers`,
and no log holds `flaky` or `retry #`):

| Run           | Commit    | The whole `checks` job | The browser step | `npm ci` |
| ------------- | --------- | ---------------------- | ---------------- | -------- |
| `50478417028` | `76464fd` | **3 min 20 s**         | 1 min 17 s       | 43 s     |
| `50478921584` | `dbceb22` | **3 min 48 s**         | 1 min 26 s       | 48 s     |
| `50479326320` | `64c527d` | **3 min 44 s**         | 1 min 25 s       | 48 s     |
| `50479996491` | `dc5bc8c` | **4 min 24 s**         | 1 min 43 s       | 59 s     |

## TDD log

**Exception: configuration only.** No test can fail first for a CI setting.

## Exit criteria

- [x] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit` and `test:e2e` exit 0 in CI (runs `50478417028`,
      `50478921584`, `50479326320` and `50479996491`), and locally.
- [x] Coverage: 4 of 4 measured runs read for C1 and C2.
- [x] The TDD log is complete. No test was retried or flaky, so there is no new anomaly.
- [x] Counts in each measured run: `test:unit` 1557 passed and 10 skipped;
      `test:e2e` 291 passed and 5 skipped. The same as before the change.

## After the merge

- **CI on `cde58e0`** (run `50480517019`): green. The `checks` job took 3 min 56 s.
  From its logs: unit tests 1557 passed and 10 skipped; browser tests 291 passed
  and 5 skipped.
- **CI on `main` for `33e4988`** (run `50481177226`): passed.
- **Production**, asked before and after the merge: fifteen requests gave the
  same answers.
- **Neon:** the preview branches of #156 (`br-silent-credit-b143w8v4`) and #157 (`br-young-darkness-b1fba9ic`): both still existed on 2026-12-19 (the planning session listed the branches at about 11:40 UTC, and batch 8.6a again at about 13:40 UTC). The owner was asked about deleting them that day and had not answered. They are not deleted.

## Still open

- A signed-in save on production after these merges is not verified.
- **A rare intermittent test:** four runs cannot rule one out. A test that fails
  once and passes on a retry turns the job red and names the test.
- **3 workers** was not measured. **`baselines.yml`** was not run with the new
  worker count. It reads the same config.
