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
UTC, except the 23:59 partners of C3. So a browser that ignores the chosen zone
fails each test.

## Tasks

- [ ] Red: the two new spec files.
- [ ] Green: the fixture's default start, the time zone option, and the specs
      that need another start say so.
- [ ] Refactor: remove the `signedIn: true` and empty-browser lines.
- [ ] Fault seeding for C3 to C5.
- [ ] Compare the test titles; measure the suite; update the records.

## TDD log

| Step | Commit | Command | Result |
| ---- | ------ | ------- | ------ |

## Acceptance criteria

- [ ] **Given** a new spec that sets no option, **When** it opens the page,
      **Then** the planner of a signed-in user with an empty account shows.
- [ ] **Given** a spec that chose `Europe/Warsaw`, **When** it is Monday 00:00
      there and still Sunday in UTC, **Then** the page shows the week of that
      Monday.

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 (locally; CI on the pull
      request).
- [ ] Coverage: 15 / 15 coverage items.
- [ ] Every difference in the test titles has a reason.
- [ ] The TDD log is complete.
- [ ] Every new anomaly has a DEF row or an explanation on this page.

## Confirmation and regression testing

No defect is fixed here. The impact is on every browser test: the start of a
spec changed for all of them. The full suite, the title comparison and C1 are the
regression evidence. No file under `app/`, `api/`, `server/`, `shared/`, `db/`
or `scripts/` changes, so the app that deploys is the same.

## Results

Filled when the batch is done.

## Merge order and dependencies

Depends on 7.5. Deployable: yes — only tests and documents change.

The pull request description ends with `Closes #112` and `Closes #113`.
