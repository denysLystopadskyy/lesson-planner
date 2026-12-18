# Batch 8.1 — The week schedule on the main page, read only

Phase 8 · [Plan home](README.md) · [The whole plan](../superpowers/plans/2026-12-17-lesson-tracking.md) · Next: 8.2
· Issue: [#119](https://github.com/denysLystopadskyy/lesson-planner/issues/119) (closed 2026-12-18)

**Merged** on 2026-12-18 in #134 (`dc688e0`, pull request head `28459cc`).
Shortened on 2026-12-18; the full page is
`dc688e0:docs/plan/p8-01-week-schedule.md`. That text also holds the code and
test listings of the four tasks.

## Goal

The main page shows the lessons of one week, across all groups, above the list of
groups. She can go to the week before and after. Nothing she stores changes.
Not in this batch: times, statuses, amounts and buttons on a lesson (the data
does not exist yet).

## What landed

- **Files:** `app/src/week.ts` (pure week arithmetic on date keys, no React, no
  storage); `app/src/WeekView.tsx` and `WeekView.module.css` (one week and three
  buttons, no state); the route `#/week/<date>` in `app/src/route.ts`; `App.tsx`
  chooses the week, keeps "today" fresh and places the section; the page object
  and Screenplay steps `e2e/ui/pages/week-view.ts`,
  `e2e/ui/screenplay/tasks/week-tasks.ts` and `questions/week-questions.ts`.
  Lists that name every control were updated on purpose (`smoke`,
  `group-card-keyboard`, `visual-layout`, `a11y`, `testid-contract`, and
  testing.md §2.2).
- **`GroupCard.module.css` changed**, outside the planned files. C10 found the
  group card itself wider than the window for a name of 120 letters at 375
  pixels. `overflow-wrap: anywhere` on the card's heading button fixes it;
  normal names do not wrap differently, so no other picture changed.
- **Risks:** R12, a lesson on the wrong day or in the wrong week (6, high: 3-value
  boundary values, time zones east and west of UTC, fault seeding); R7, a layout
  change hides or moves a control (4, medium: accessibility snapshot, one
  geometry check, pixel baselines).
- **Design:** [the design](../superpowers/specs/2026-12-17-lessons-and-week-view-design.md),
  "What she sees", "Links", and step 1 of "Order of delivery".

## Test conditions

42 coverage items, all covered.

| ID  | Test condition                           | Level / type                          | Technique                | Items                                                                                                                             |
| --- | ---------------------------------------- | ------------------------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| C1  | The Monday of a date                     | component, functional                 | Boundary value analysis  | 8: Sunday before, Monday, Sunday, next Monday; last week of 2026 from both years; leap day; clock change (in two real time zones) |
| C2  | The title of a week                      | component, functional                 | Equivalence partitioning | 3: inside one month, across two months, across two years                                                                          |
| C3  | The lessons of a week                    | component, functional                 | Boundary value analysis  | 7: day before, Monday, Sunday, day after; order by date then name; same name twice; no group                                      |
| C4  | Today, on a machine east and west of UTC | component, functional                 | Boundary value analysis  | 3: UTC, Warsaw and Los Angeles at 2026-12-20 23:30 UTC                                                                            |
| C5  | The week in the address                  | component, functional                 | Equivalence partitioning | 6: Monday, another day, a day that does not exist, a year outside 2000–2100, text, the round trip                                 |
| C6  | Going through the weeks                  | system, functional                    | State transition testing | 5: next, previous, this week, Back, a direct link                                                                                 |
| C7  | What the section shows                   | system, functional                    | Equivalence partitioning | 3: lessons in the week, no lesson in the week, no group at all                                                                    |
| C8  | The week follows her edits and the clock | system, functional                    | Scenario-based testing   | 3: a date added in the calendar; a dialog closed returns to the same week; midnight passes                                        |
| C9  | Keyboard and screen reader               | system, non-functional: accessibility | Checklist-based testing  | 3: tab order, structure, axe scan with lessons in the week                                                                        |
| C10 | A very long group name                   | system, non-functional: layout        | Error guessing           | 1: the page does not scroll sideways at 375 pixels                                                                                |

C1 to C5 are in `app/src/week.test.ts` and `app/src/route.test.ts`; C6 to C8 and
C10 in `e2e/features/week-schedule.spec.ts`; C9 in `group-card-keyboard`,
`visual-layout` and `a11y`. Outside the 42 items, `isRealDate` (11 cases,
boundary value analysis) and `addDays` and `dayLabel` (4, equivalence
partitioning) have direct tests, so that no function of `week.ts` has none.

## TDD log

The `tdd-evidence` job reads only rows whose step is exactly `Red` or `Green`, so
the task stands in the result.

| Step  | Commit                                     | Command                                      | Result                                                                                                                                                                                                    |
| ----- | ------------------------------------------ | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red   | `794b9bc0f9fb6fb05ec9fbeca250c830d71a2332` | `npm run test:unit -- app/src/week.test.ts`  | Task 1. Fails with `not implemented`: 33 of 33 tests fail, because every function of the stub throws                                                                                                      |
| Green | `ce9544055cc92bd5a3398dd91f3bc9c65b402b5d` | same command                                 | Task 1. Passes: 33 of 33                                                                                                                                                                                  |
| Red   | `86190b21d1232826b8f09d41da30c42150dd5f84` | `npm run test:unit -- app/src/route.test.ts` | Task 2. Fails with `to deeply equal { view: 'week', monday: '2026-06-15' }`: 2 of 12 fail. The route is `main`, and the round trip fails with a `TypeError`, because `formatRoute` has no week case yet   |
| Green | `7a9ef32eb19611386f42fd2082c3ecd95042eb2a` | same command                                 | Task 2. Passes: 12 of 12                                                                                                                                                                                  |
| Red   | `51ffd92cbeb4cd4de57345783430943401ddee78` | `npm run test:e2e -- week-schedule.spec.ts`  | Task 3. Fails with `getByTestId('week-title')`: element(s) not found. 9 of 10 fail. "No group at all" passes at Red by nature: it asserts that the section is absent, and before the feature it is absent |
| Green | `1ee26f9908b3079af74e5be3271b0572cb7b4766` | same command                                 | Task 3. Passes: 10 of 10. The whole suite: only the seven pixel tests fail (six screens with the new section, and `empty-state` on macOS, whose baseline was stale before this batch — see Anomalies)     |

**`Test:` commits** (testing.md §1.5). The first two are characterization tests,
and each is proven by a seeded fault. The other two are not characterization
tests, so they have no seeded fault: one is a baseline refresh, and one only
moves tests.

- `08c9997` — the clock-change rows of `mondayOf` and `addDays`, run inside
  `Europe/Warsaw` and `America/Los_Angeles`. These four rows are the test of
  C1's item "clock change". The original row of Task 1 ran in the machine's own
  zone, so in UTC it did not test a clock change (task review). **Fault:**
  `addDays` and `mondayOf` rewritten to local-time arithmetic in milliseconds.
  The two autumn rows fail (Warsaw 2027-10-31, Los Angeles 2027-11-07). The
  spring rows alone did not fail: the clocks change at 02:00, so midnight plus
  24 hours still lands on the right day.
- `470e69a` — the week spec stores Beta before Alpha, and Beta's dates
  backwards. **Fault:** "Lessons are not sorted". Before this commit it passed
  the spec, because the seed was already in order.
- `3e18c0f` — the pixel baselines (Task 4). A refresh is not a characterization
  test. The evidence that the pixel tests detect the new section: at the Green
  commit `1ee26f9` the six main-page pixel tests (main-screen, group-dialog,
  group-edit-form, calendar-editor, template-editor, review-dialog) failed
  against the old baselines. The whole run of Task 3 was 298 passed and 7
  failed, all pixel tests; the seventh was the stale macOS `empty-state`.
- `0e87f7b` — three tests of `week-schedule.spec.ts` move to the `describe` that
  names the technique of their condition (final review). No test body, name or
  assertion changed, so the faults still apply to them. It also corrects a
  comment in `testid-contract.spec.ts`.

**Fault seeding** (2026-12-17): five defects put in on purpose, all caught — the
week starts on Sunday (unit 12 of 37 fail, spec 8 of 10); Sunday left out of the
week (unit 1, spec 3); `dateKeyOf` uses the UTC date (unit 1, Warsaw; Los
Angeles has the same date in both readings at that instant; the spec passes
because the browser runs in UTC); lessons not sorted (caught only after
`470e69a`); "today" read only once (spec 1).

## Criteria

- **Acceptance** (all four met, as in the full text): groups with lessons in this
  week appear above the groups, in the order of the days; Next week then This
  week shows the next week and then the current one; a lesson on Sunday is in
  the week that ends on that Sunday; an account with no group looks as before
  (the Linux `empty-state` picture rendered byte-identical).
- **Exit criteria.** Coverage 42 / 42; the TDD log is complete; every anomaly has
  a DEF row or an explanation (below). Counts: `test:unit` 920 (879 before: +37
  in `week.test.ts`, +2 in `route.test.ts`, +2 from batch 7.1 after `main` was
  merged in); `test:e2e` 309 tests: 305 pass and 4 are skipped (294 before: +10
  in `week-schedule.spec.ts`, +1 in `testid-contract.spec.ts`, and the 4
  `test.fixme` pins of DEF-036 to DEF-039, which Playwright reports as skipped).
- [x] **`format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit` and `test:e2e` exit 0 in CI.** The box was still
      open in the full text. Evidence, checked on 2026-12-18: CI on the pull request head `28459cc` (run 50227464477): `checks`
      and `tdd-evidence` passed; the log shows `test:unit` 920 passed in 30 files,
      Playwright 305 passed and 4 skipped, and the personal-data check passed. CI on
      `main` for `dc688e0` (run 50231486922): `checks` passed; `tdd-evidence` was
      skipped. The live site answered `/api/health` with commit `dc688e0` on
      2026-12-18. The 4 skipped tests are the four `fixme` pins of
      `week-schedule.spec.ts` (four `withGroups.fixme` calls, 2026-12-18); the CI
      log gives only the number.
- **Pictures:** the owner looked at all 13 changed pictures and said they are
  right: the main screen on macOS and Linux, the macOS group dialog and the
  macOS `empty-state` (old and new) on 2026-12-17, and the other nine on
  2026-12-18. The macOS `empty-state` file was replaced with the owner's yes,
  because it was stale since batch 6.4.
- **Regression:** a read-only search of `e2e/` on 2026-12-17 found no locator that
  now finds two elements. The whole suite ran: 305 of 305 pass locally.

## Anomalies and known defects

- **The macOS pixel baselines were stale before this batch.** Last made on
  2026-09-17 (batch 5.3a); batch 6.4 changed the toolbar and refreshed only the
  Linux pictures. Not a product defect: CI compares the Linux pictures.
- **Four defects in the new section, found by the final review:** DEF-036 to
  DEF-039 in the [registry](def-registry.md): after Next week and then Previous
  week the week does not move on at midnight (DEF-036, medium severity, medium
  priority); "today" is read again only on `visibilitychange` (DEF-037, medium,
  medium); "This week" on the main page adds a second `#/` history entry
  (DEF-038, low, low); a new week is not announced to a screen reader (DEF-039,
  medium, low). Each has a `test.fixme` pin that describes the desired
  behaviour, and each pin was checked by setting its flag to `false`: all four
  failed for the stated reason (2026-12-18). Not fixed in this batch. Issue
  [#139](https://github.com/denysLystopadskyy/lesson-planner/issues/139).
- **An intermittent test, [DEF-040](def-registry.md):** `move-local-data.spec.ts`
  "Not now after a half-finished move opens her account as it really is" fails
  now and then. Measured at `650feac` on 2026-12-18 with `--repeat-each 20`: 3
  failures in 20 runs, each the same assertion (`move-local-data.spec.ts:590`).
  The Task 3 implementer reported 4 failures in 12 runs at the Red commit, which
  has no app code of this batch, and 2 in 8 on the branch; no log was kept, so
  **those numbers are not verified.** The cause is not analysed. Issue
  [#140](https://github.com/denysLystopadskyy/lesson-planner/issues/140).

## Open

- [#139](https://github.com/denysLystopadskyy/lesson-planner/issues/139): fix
  DEF-036 to DEF-039. [#140](https://github.com/denysLystopadskyy/lesson-planner/issues/140):
  find the cause of DEF-040 before batch 7.5.
- **The teacher has not seen it yet.** The owner shows the page to the teacher and
  writes down what she says: [#141](https://github.com/denysLystopadskyy/lesson-planner/issues/141).

**Done: the preview branch in Neon.** The full text says "delete the preview
branch in Neon, with the owner's yes". The branch was
`preview/claude/p8-01-week-schedule-a5a76b` (`br-old-violet-b1cu7d49`). The
planning session deleted it on 2026-12-18 at 08:56 UTC, with the owner's yes in
the chat ("Delete the four"). This is the planning session's word; it was not
read from Neon. Old branches are in
[#116](https://github.com/denysLystopadskyy/lesson-planner/issues/116).

Depends on nothing. Deployable: yes; it only reads data that the app already has.
