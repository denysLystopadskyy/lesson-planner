# Batch 7.6 — Browser tests start signed in and can choose a time zone

Phase 7 · [Plan home](README.md) · Prev: [7.5](p7-05-signed-out-planner-goes.md) ·
Next: 7.7
· Issues: [#112](https://github.com/denysLystopadskyy/lesson-planner/issues/112),
[#113](https://github.com/denysLystopadskyy/lesson-planner/issues/113)

## Goal

A spec that says nothing starts signed in, with an empty account and a clean
browser. A spec that needs another start says so. A spec can choose its time
zone, as it can already choose the time. Week tests run in `Europe/Warsaw`.

## Test basis

- The [plan](../superpowers/plans/2026-12-17-lesson-tracking.md): "Global
  Constraints" and section 7.6.
- Issues #112 and #113.
- [testing.md](../../.claude/context/testing.md) §2.3, §2.4, §2.9 and §2.11.
- The [7.5 page](p7-05-signed-out-planner-goes.md): what it left for this batch.
- The week rules of batch [8.1](p8-01-week-schedule.md): a week runs from Monday
  to Sunday, and "today" is the date on the teacher's own clock (`app/src/week.ts`).

## Existing solutions

Looked at before writing our own code, on 2026-12-18.

- **A time zone for a spec.** Playwright has a built-in
  [`timezoneId`](https://playwright.dev/docs/emulation#locale--timezone) option.
  Our `context` fixture read it from the project's settings only, so a spec
  could not change it. **Chosen: pass the built-in option through**, and let
  `configureTest` set it. No new option and no new dependency.
- **A signed-in start.** Playwright suggests
  [stored sign-in state](https://playwright.dev/docs/auth) that tests share.
  Shared state means one user, and parallel tests would then share rows.
  **Chosen: keep the token minted for each test** (testing.md §2.9).
- **The clock changes.** The instants come from `Intl.DateTimeFormat` with
  `timeZone: "Europe/Warsaw"`, run in Node: 29 March 2026 at 01:00 UTC
  (02:00 becomes 03:00) and 25 October 2026 at 01:00 UTC (03:00 becomes 02:00).
  The tests hold them as literals.
- **The real `pg` type conversion** (#113, third task). Batch 8.3 added it:
  `api/planner-open.test.ts`, test condition C14. It runs the type parsers of
  [`pg-types`](https://github.com/brianc/node-pg-types), which `pg` uses, on
  the text of every column, and compares the rows with PGlite's. **It meets the
  task; no second test is added.** Its limit: the text comes from PGlite, not
  from a Neon server over a `pg` connection. The test also shows that no date or
  time column leaves a query as anything but text, so the machine's time zone
  cannot change a value.

## Rulings

1. **"Through the local test sign-in"** (the plan) means the token from the
   local server and a stubbed session, not the three sign-in routes of batch
   7.5. Those routes have **one fixed user**, so parallel tests would share
   rows. testing.md §2.9 decided this in batch 7.5. `local-sign-in.spec.ts`
   stays the one spec that walks those routes. _Cost if wrong:_ none for the
   app; the suite would need one user for each test in `local-sign-in.mjs`.
2. **The default account is empty** (no document). A spec that needs data passes
   `serverState`, and the fixture writes it through the API.
3. **The default browser is clean.** The `plannerState` option is renamed to
   `oldBrowser`, for the specs that seed an old browser on purpose. Before, every
   browser started with two planner keys, also in the tests that said "nothing
   stored".
4. **The default time zone stays UTC**, the zone of CI. A spec chooses another.

## Product risks

| Risk                                                                                      | Likelihood | Impact    | Risk level | Effect on testing                                         |
| ----------------------------------------------------------------------------------------- | ---------- | --------- | ---------- | --------------------------------------------------------- |
| R2: a lesson is shown on a wrong day or in a wrong week                                   | TBD        | TBD       | TBD        | Treated as medium: 2-value boundary values, fault seeding |
| A spec runs from another start than it expects, and still passes (this batch, test tools) | not rated  | not rated | not rated  | A guard spec for the default start; title comparison      |

## Entry criteria

- [x] Batch 7.5 is merged (`8f4eb71`).
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships.

## Test conditions

| ID  | Test condition                                                                                  | Test level     | Test type  | Technique                                                   | Coverage items                                                                 | File                                  |
| --- | ----------------------------------------------------------------------------------------------- | -------------- | ---------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------- |
| C1  | A spec that says nothing gets the default start                                                 | System testing | Functional | Checklist-based testing                                     | 4: signed in; empty account; no planner key in the browser; UTC                | `e2e/features/test-start.spec.ts`     |
| C2  | A spec chooses its time zone                                                                    | System testing | Functional | Equivalence partitioning                                    | 1: a chosen zone (the partition "no choice" is C1)                             | `e2e/features/test-start.spec.ts`     |
| C3  | In Warsaw, the week and "today" change at local midnight from Sunday to Monday, in an open page | System testing | Functional | Boundary value analysis (2-value); state transition testing | 6: 23:59 and 00:00 in summer, after the spring change, after the autumn change | `e2e/features/week-time-zone.spec.ts` |
| C4  | In Warsaw, one week holds 31 December and 1 January                                             | System testing | Functional | Boundary value analysis (2-value)                           | 2: 23:59 on 31 December and 00:00 on 1 January                                 | `e2e/features/week-time-zone.spec.ts` |
| C5  | In Warsaw, moving a week over a clock change lands on the right week                            | System testing | Functional | Error guessing (arithmetic in local time)                   | 2: back over the spring change; forward over the autumn change                 | `e2e/features/week-time-zone.spec.ts` |

Every instant in C3 to C5 lies where the date in Warsaw differs from the date in
UTC, except the 23:59 partners of C3 and the 23:59 start of C4. So a browser that ignores the chosen zone
fails each test.

## Tasks

- [x] Red: the two new spec files.
- [x] Green: the fixture's default start, the time zone option, and the specs
      that need another start say so.
- [x] Refactor: remove the `signedIn: true` and empty-browser options.
- [x] Fault seeding for C2 to C5.
- [x] Compare the test titles; measure the suite; update the records.

## TDD log

No file of production code changes, so the `tdd-evidence` job passes without
running these rows. The results below were seen locally.

| Step     | Commit                                     | Command                                                         | Result                                                                                                                                                                             |
| -------- | ------------------------------------------ | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red      | `2fdd1c953eab322dbe6efeb0573f77b8b9b93fbb` | `npm run test:e2e -- week-time-zone.spec.ts test-start.spec.ts` | 8 of 9 fail. C1, C3, C4, C5: `element(s) not found`, because the page starts signed out. C2: `Expected: "Europe/Warsaw"`, `Received: "UTC"`. "runs in UTC" passes at Red by nature |
| Green    | `c12deb3bfe3c7cc7ff95e08893207e2fdd61bd48` | `npm run test:e2e`                                              | passes: 291, 5 skipped                                                                                                                                                             |
| Refactor | `7afdddf77eedf2847b61d20faec56428c6c5c593` | `npm run test:e2e`                                              | passes: 291, 5 skipped                                                                                                                                                             |

**What Red could not show.** C3 to C5 fail at Red at the signed-out start,
before they reach the time zone. That they depend on the zone is shown by the
first seeded fault below. They test week rules that the app already had, so each
one is also proven by a fault in the app.

## Acceptance criteria

- [x] **Given** a new spec that sets no option, **When** it opens the page,
      **Then** the planner of a signed-in user with an empty account shows.
- [x] **Given** a spec that chose `Europe/Warsaw`, **When** it is Monday 00:00
      there and still Sunday in UTC, **Then** the page shows the week of that
      Monday.

## Exit criteria

- [x] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0, locally and in CI on
      `e5ac2a0`. CI on the final head `a97ff11` also passed (see
      [After the merge](#after-the-merge)).
- [x] Coverage: 15 / 15 coverage items.
- [x] Every difference in the test titles has a reason.
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row or an explanation on this page.

Counts on `a97ff11` (CI run `50387438744`): browser suite 296 tests, 291
passed, 5 skipped. Unit tests 1069 in 39 files, all passed.

## Confirmation and regression testing

No defect is fixed here. The impact is on every browser test: the start of a
spec changed for all of them. The full suite, the title comparison and C1 are the
regression evidence. No file under `app/`, `api/`, `server/`, `shared/`, `db/`
or `scripts/` changes, so the app that deploys is the same.

## Results

### Test titles, before and after

Compared with `npx playwright test --list`, with line numbers removed. Before:
`7849a7b`, **287 tests in 47 files**. After: **296 tests in 49 files**.

- **Removed: none. Renamed: none.** So no test is lost.
- **Added: 9.** All are new tests of this batch: 3 in `test-start.spec.ts`
  (C1, C2) and 6 in `week-time-zone.spec.ts` (C3 to C5).

The same titles can still hide a changed start. What changed in the start of the
old tests:

- A spec with `signedIn: true` now says nothing: the same start.
- The signed-out specs now say `signedIn: false`: `sign-in-screen`, `sign-in`,
  `testid-contract`, `visual-layout` and `storage-contract`. The same start.
- `api-documents`, `api-health`, `auth-webhook` and part of `response-headers`
  only send requests, so they open no page. `local-sign-in` opens its own page
  with no stub.
- **One real change:** a browser is now clean unless a spec says otherwise.
  Before, it held an empty planner in two `localStorage` keys. The app reads
  neither, and the whole suite passes.

No pixel baseline changed.

### Fault seeding

Each fault was put in by a script, the two new spec files ran, and the file was
restored with git.

| Fault put in on purpose                                        | Result                                           |
| -------------------------------------------------------------- | ------------------------------------------------ |
| The fixture ignores the chosen zone (the context stays in UTC) | 7 of 9 fail: C2, C3 (three weeks), C4, C5 (both) |
| `dateKeyOf` reads the date in UTC (`app/src/week.ts`)          | 6 fail: C3 (three weeks), C4, C5 (both)          |
| `addDays` counts days of 24 hours from local midnight          | 2 fail: C5 over spring and over autumn           |
| `weekTitle` leaves out the first year                          | 1 fails: C4                                      |

The third fault is the one a UTC suite cannot find: in UTC no day has 23 or 25
hours.

### Suite time

CI run 50386043447 on `e5ac2a0` passed, both jobs. Browser suite: 296 tests,
291 passed, 5 skipped, 2 workers. Locally it takes about 58 s.

| Measured in CI         | `main` at `7849a7b` | This batch at `e5ac2a0` |
| ---------------------- | ------------------- | ----------------------- |
| The browser suite step | 2 min 32 s          | 2 min 31 s              |
| The whole `checks` job | 5 min 2 s           | **5 min 4 s**           |

**The job is over the limit of 5 minutes** (testing.md §2.11) by 4 seconds. It
was already over it on `main` before this batch. The five runs on `main` before
that one, the same day, took 3 min 31 s to 4 min 38 s. The job at `e5ac2a0`:
container 23 s, `npm ci` 60 s, format and lint 22 s, typechecks 11 s, unit
tests 31 s, browser suite 151 s.

**Proposal, not done here.** In a change of its own, run Playwright in CI with
more than 2 workers and measure three runs. If that is not enough, or a test
becomes intermittent, split the job into two parallel jobs. The split changes
the names of the checks, so it must happen before
[#101](https://github.com/denysLystopadskyy/lesson-planner/issues/101) makes
them required, or update that setting with it.

### Review

A review of the branch on Claude Opus (2026-12-18, read only) found no high or
medium defect. It found three low ones, all statements that were no longer
true: comments left by removed constants, the sentence about which instants
differ from UTC, and two old rules in testing.md §2.9. All three are fixed
(`85cdbff`).

### After the merge

Merged on 2026-12-18 at 21:11 UTC as squash commit `227958c`, pull request
#152. The final head was `a97ff11`. Issues #112 and #113 closed with the merge.

- CI on `a97ff11` (run `50387438744`): `checks` and `tdd-evidence` passed.
- The browser suite on that run: 296 tests, 291 passed, 5 skipped.
- The unit tests on that run: 1069 tests in 39 files, all passed.
- No test was lost. CI on `main` at `7849a7b` ran 287 tests, and CI on
  `a97ff11` ran 296. All 287 ran again, 9 are new, and the 5 skipped tests are
  the same.
- CI on `main` for `227958c` passed.
- The `checks` job took 5 min 4 s, over the 5-minute limit in testing.md
  §2.11. It is tracked as issue #153. The TBD in testing.md stays.
- Production, asked just before and just after the merge, gave the same
  answers:
  - documents: `401` with no token and with a made-up token;
  - `404` for an unknown API path, the test sign-in path, the test-only route,
    and `POST /api/planner/open`, with and without a token header;
  - the page: `200`, with the same script name.
- Health reported `227958c`. One reading during the switch still showed
  `7849a7b`.
- The Neon preview branch of #152 (`br-lingering-voice-b1thy4kk`) was deleted
  on 2026-12-18, with the owner's yes. Neon then held `production` only.
- Not verified: a signed-in load on production after this merge.

## Merge order and dependencies

Depends on 7.5. Deployable: yes — only tests and documents change.

The pull request description ends with `Closes #112` and `Closes #113`.
