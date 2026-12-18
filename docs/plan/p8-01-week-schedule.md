# Batch 8.1 — The week schedule on the main page, read only

Phase 8 · [Plan home](README.md) · [The whole plan](../superpowers/plans/2026-12-17-lesson-tracking.md) · Next: 8.2
· Issue: [#119](https://github.com/denysLystopadskyy/lesson-planner/issues/119)

## Goal

The main page shows the lessons of one week, across all groups, above the list of
groups. She can go to the week before and after. Nothing she stores changes.

## Test basis

- The teacher's wish: the schedule on the main page (owner, 2026-12-17).
- The [design](../superpowers/specs/2026-12-17-lessons-and-week-view-design.md):
  "What she sees", "Links", and step 1 of "Order of delivery".
- The code: `schedule.ts`, `route.ts`, `App.tsx`, `GroupList.tsx`.

**Not in this batch:** times, statuses, amounts, and buttons on a lesson. The data
for them does not exist yet.

## Product risks

| Risk                                                        | Likelihood | Impact | Risk level | Effect on testing                                                       |
| ----------------------------------------------------------- | ---------- | ------ | ---------- | ----------------------------------------------------------------------- |
| R12 A lesson is shown on the wrong day or in the wrong week | 2          | 3      | 6 high     | 3-value boundary values; time zones east and west of UTC; fault seeding |
| R7 A layout change hides or moves a control                 | 2          | 2      | 4 medium   | Accessibility snapshot, one geometry check, pixel baselines             |

## Entry criteria

- [x] The design is approved (done, 2026-12-17) and is on `main` (#118).
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships.

## Test conditions

| ID  | Test condition                           | Test level        | Test type                     | Technique                | Coverage items                                                                                                                        | File                                           |
| --- | ---------------------------------------- | ----------------- | ----------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| C1  | The Monday of a date                     | Component testing | Functional, black-box         | Boundary value analysis  | 8: Sunday before, Monday, Sunday, next Monday; the last week of 2026 from both years; leap day; clock change (in two real time zones) | `app/src/week.test.ts`                         |
| C2  | The title of a week                      | Component testing | Functional, black-box         | Equivalence partitioning | 3: inside one month, across two months, across two years                                                                              | `app/src/week.test.ts`                         |
| C3  | The lessons of a week                    | Component testing | Functional, black-box         | Boundary value analysis  | 7: day before, Monday, Sunday, day after; order by date, then by name; same name twice; no group                                      | `app/src/week.test.ts`                         |
| C4  | Today, on a machine east and west of UTC | Component testing | Functional, black-box         | Boundary value analysis  | 3: UTC, Warsaw and Los Angeles at 2026-12-20 23:30 UTC                                                                                | `app/src/week.test.ts`                         |
| C5  | The week in the address                  | Component testing | Functional, black-box         | Equivalence partitioning | 6: Monday, another day, a day that does not exist, a year outside 2000–2100, text, the round trip                                     | `app/src/route.test.ts`                        |
| C6  | Going through the weeks                  | System testing    | Functional, black-box         | State transition testing | 5: next, previous, this week, Back, a direct link                                                                                     | `e2e/features/week-schedule.spec.ts`           |
| C7  | What the section shows                   | System testing    | Functional, black-box         | Equivalence partitioning | 3: lessons in the week, no lesson in the week, no group at all                                                                        | `e2e/features/week-schedule.spec.ts`           |
| C8  | The week follows her edits and the clock | System testing    | Functional, black-box         | Scenario-based testing   | 3: a date added in the calendar; a dialog closed returns to the same week; midnight passes                                            | `e2e/features/week-schedule.spec.ts`           |
| C9  | Keyboard and screen reader               | System testing    | Non-functional: accessibility | Checklist-based testing  | 3: tab order, structure, axe scan with lessons in the week                                                                            | `group-card-keyboard`, `visual-layout`, `a11y` |
| C10 | A very long group name                   | System testing    | Non-functional: layout        | Error guessing           | 1: the page does not scroll sideways at 375 pixels                                                                                    | `e2e/features/week-schedule.spec.ts`           |

Coverage items: 42.

## Files

| File                                                                                                                                         | What it is responsible for                                |
| -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Create `app/src/week.ts`                                                                                                                     | Pure week arithmetic on date keys. No React, no storage   |
| Create `app/src/WeekView.tsx` and `WeekView.module.css`                                                                                      | Shows one week and three buttons. Holds no state          |
| Modify `app/src/route.ts`                                                                                                                    | The route `#/week/<date>`                                 |
| Modify `app/src/App.tsx`                                                                                                                     | Chooses the week, keeps "today" fresh, places the section |
| Create `e2e/ui/pages/week-view.ts`, `e2e/ui/screenplay/tasks/week-tasks.ts`, `questions/week-questions.ts`                                   | The page object and the Screenplay steps                  |
| Modify `smoke.spec.ts`, `group-card-keyboard.spec.ts`, `visual-layout.spec.ts`, `a11y.spec.ts`, `testid-contract.spec.ts`, `testing.md` §2.2 | Lists that name every control, and the two new test ids   |

## Tasks

### Task 1: Week arithmetic

**Produces** (in `app/src/week.ts`):

```ts
export type WeekLesson = {
  date: DateKey;
  groupName: string;
  groupIndex: number;
};
export const addDays: (date: DateKey, days: number) => DateKey;
export const mondayOf: (date: DateKey) => DateKey;
export const dateKeyOf: (now: Date) => DateKey; // the local date of the browser
export const isRealDate: (text: string) => boolean; // shape, calendar and year range
export const weekTitle: (monday: DateKey) => string;
export const dayLabel: (date: DateKey) => string; // "Mon 15 Jun"
export const lessonsInWeek: (groups: Group[], monday: DateKey) => WeekLesson[];
```

- [x] **Step 1: Add the module as a stub.** Every function throws
      `new Error("not implemented")`.
- [x] **Step 2: Write the failing tests** in `app/src/week.test.ts`:

```ts
describe("mondayOf — boundary value analysis", () => {
  it.each([
    ["2026-06-14", "2026-06-08"], // the Sunday before
    ["2026-06-15", "2026-06-15"], // a Monday is its own Monday
    ["2026-06-21", "2026-06-15"], // the Sunday of the same week
    ["2026-06-22", "2026-06-22"], // the next Monday
    ["2026-12-31", "2026-12-28"], // the last week of 2026, from 2026
    ["2027-01-03", "2026-12-28"], // the same week, from 2027
    ["2028-02-29", "2028-02-28"], // a leap day
    ["2027-03-28", "2027-03-22"], // the clocks change on this Sunday
  ])("%s belongs to the week of %s", (date, monday) => {
    expect(mondayOf(date)).toBe(monday);
  });
});

describe("weekTitle — equivalence partitioning", () => {
  it.each([
    ["2026-06-15", "15–21 Jun 2026"],
    ["2026-06-29", "29 Jun – 5 Jul 2026"],
    ["2026-12-28", "28 Dec 2026 – 3 Jan 2027"],
  ])("the week of %s is called %s", (monday, title) => {
    expect(weekTitle(monday)).toBe(title);
  });
});

describe("lessonsInWeek — boundary value analysis", () => {
  const group = (name: string, dates: string[]): Group => ({
    name,
    price: 100,
    currency: "UAH",
    dates,
    monthlyOverrides: {},
  });

  it("takes Monday to Sunday and nothing beside them", () => {
    const dates = ["2026-06-14", "2026-06-15", "2026-06-21", "2026-06-22"];
    expect(
      lessonsInWeek([group("A", dates)], "2026-06-15").map((l) => l.date),
    ).toEqual(["2026-06-15", "2026-06-21"]);
  });

  it("sorts by date, then by name, as the group list does", () => {
    const groups = [
      group("Group 10", ["2026-06-16"]),
      group("Group 2", ["2026-06-16", "2026-06-15"]),
    ];
    expect(lessonsInWeek(groups, "2026-06-15")).toEqual([
      { date: "2026-06-15", groupName: "Group 2", groupIndex: 1 },
      { date: "2026-06-16", groupName: "Group 2", groupIndex: 1 },
      { date: "2026-06-16", groupName: "Group 10", groupIndex: 0 },
    ]);
  });

  it("keeps two groups with the same name apart", () => {
    const groups = [group("A", ["2026-06-15"]), group("A", ["2026-06-15"])];
    expect(
      lessonsInWeek(groups, "2026-06-15").map((l) => l.groupIndex),
    ).toEqual([0, 1]);
  });

  it("is empty without groups", () => {
    expect(lessonsInWeek([], "2026-06-15")).toEqual([]);
  });
});

describe("dateKeyOf — boundary value analysis", () => {
  it.each([
    ["UTC", "2026-12-20"],
    ["Europe/Warsaw", "2026-12-21"],
    ["America/Los_Angeles", "2026-12-20"],
  ])("half past eleven on Sunday in UTC, read in %s, is %s", (zone, key) => {
    expect(
      inTimeZone(zone, () => dateKeyOf(new Date("2026-12-20T23:30:00Z"))),
    ).toBe(key);
  });
});
```

`inTimeZone` sets `process.env.TZ` and checks that it took effect. Copy the guard from
`monthNameIn` in `message.test.ts`.

- [x] **Step 3: Run them.** `npm run test:unit -- app/src/week.test.ts` fails with
      `not implemented`. Commit as `Red: week arithmetic`.
- [x] **Step 4: Implement.** Calculate with `Date.UTC` and whole days, so that a clock
      change cannot move a date. Only `dateKeyOf` reads local time. Sort names with the
      same `localeCompare` options as `GroupList.tsx`.
- [x] **Step 5: Run again, expect a pass.** Commit as `Green: week arithmetic`.

### Task 2: The week in the address

**Consumes:** `mondayOf`, `isRealDate`. **Produces:** the route
`{ view: "week"; monday: DateKey }`.

- [x] **Step 1: Write the failing tests** in `app/src/route.test.ts`:

```ts
describe("The week route — equivalence partitioning", () => {
  it("reads any day of a week as its Monday", () => {
    const week = { view: "week", monday: "2026-06-15" };
    expect(parseRoute("#/week/2026-06-15")).toEqual(week);
    expect(parseRoute("#/week/2026-06-21")).toEqual(week);
  });

  it("shows the main screen for a date that cannot be", () => {
    for (const hash of [
      "#/week/2026-02-30",
      "#/week/1999-12-31",
      "#/week/today",
      "#/week/",
    ]) {
      expect(parseRoute(hash), hash).toEqual(MAIN);
    }
  });
});
```

Add `{ view: "week", monday: "2026-06-15" }` to the list of the round-trip test.

- [x] **Step 2: Run.** `npm run test:unit -- app/src/route.test.ts` fails, because the
      route is `main`. Commit as `Red: the week route`.
- [x] **Step 3: Implement** in `parseRoute` and `formatRoute` (`#/week/<monday>`).
- [x] **Step 4: Run again, expect a pass.** Commit as `Green: the week route`.

### Task 3: The section on the main page

**Produces:** `WeekView` with the props
`{ groups: Group[]; monday: DateKey; today: DateKey; onShowWeek: (monday: DateKey) => void; onShowThisWeek: () => void }`.

What it renders, in this order:

- a `<section>` named by its heading, the `<h2>` "Week " + `weekTitle(monday)`, with
  `data-testid="week-title"`;
- three buttons with visible text: **Previous week**, **This week**, **Next week**;
- a `<ul>` with one `<li data-testid="week-lesson">` for each lesson: `dayLabel`, the
  group name, and the word "today" when the date is today;
- or the sentence "No lessons this week." when the list is empty.

Rules:

- With no group at all, the section is not shown. The empty state stays as it is.
- Do not put `data-date` on a row. That hook belongs to the calendar.
- `App` shows the week of the route, or the week of today. When a dialog is closed, she
  is back in the week she came from.
- `App` reads "today" again when the page becomes visible (`visibilitychange`).

- [x] **Step 1: Write the failing specs** in `e2e/features/week-schedule.spec.ts`,
      with the Screenplay layer, `signedIn: true` and the planner in `serverState`.
      The fixed clock is Monday, 15 June 2026. Group "Alpha" has 15, 17 and 22 June.
      Group "Beta" has 14, 17 and 21 June.

| Test (technique in the `describe`)                              | Then                                                                                                                 |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| This week, all groups, in order                                 | title `Week 15–21 Jun 2026`; rows `Mon 15 Jun Alpha today`, `Wed 17 Jun Alpha`, `Wed 17 Jun Beta`, `Sun 21 Jun Beta` |
| Next week, then Back                                            | `Week 22–28 Jun 2026` with one row `Mon 22 Jun Alpha` and the address `#/week/2026-06-22`; Back shows this week      |
| Previous week, then This week                                   | one row `Sun 14 Jun Beta`; then this week and the address `#/`                                                       |
| A direct link `#/week/2026-06-18`                               | `Week 15–21 Jun 2026`                                                                                                |
| A week with no lesson (`#/week/2026-07-06`)                     | `No lessons this week.`                                                                                              |
| No group at all                                                 | no week title; the empty state is visible                                                                            |
| A date added in the calendar (16 June for Alpha, then Done)     | a row `Tue 16 Jun Alpha`                                                                                             |
| A group opened and closed from next week                        | still `Week 22–28 Jun 2026`                                                                                          |
| The clock moves to 22 June, 00:05, and the page becomes visible | `Week 22–28 Jun 2026`                                                                                                |
| A group name of 120 letters without a space, 375 pixels wide    | `document.documentElement.scrollWidth` is not larger than the window                                                 |

- [x] **Step 2: Run.** `npm run test:e2e -- week-schedule.spec.ts` fails, because
      `week-title` is not found. Commit as `Red: the week on the main page`.
- [x] **Step 3: Implement** `WeekView`, its styles from the existing tokens, and the
      two lines in `App`.
- [x] **Step 4: Update the lists that name every control**, on purpose: the three new
      buttons come after "Sign in with Google" and before the first card
      (`smoke.spec.ts`, `group-card-keyboard.spec.ts`); the structure in
      `visual-layout.spec.ts`; the two new test ids in `testid-contract.spec.ts` and
      `testing.md` §2.2; one lesson in the fixed week for the main scan in
      `a11y.spec.ts`.
- [x] **Step 5: Run the whole suite.** Only pixel tests may fail. Commit as
      `Green: the week on the main page`.

### Task 4: Pictures, faults and records

- [x] **Step 1: New pixel baselines** for the six screens that show the main page:
      main-screen, group-dialog, group-edit-form, calendar-editor, template-editor and
      review-dialog. `empty-state` must **not** change. Linux: the loop in
      `testing.md` §2.6 with mode `changed`. macOS: `npm run test:update`. A person
      looks at every picture.
  - Note: the Linux `empty-state` rendered byte-identical, so it is not in the
    commit. The macOS `empty-state` file was replaced, because it was stale since
    batch 6.4 (see Anomalies), with the owner's yes. The owner looked at all 13
    changed pictures and said they are right: the main screen on macOS and Linux,
    the macOS group dialog and the macOS `empty-state` (old and new) on
    2026-12-17, and the other nine on 2026-12-18.
- [x] **Step 2: Fault seeding** (table below). Fill in the results.
- [x] **Step 3: Records:** the batch row and the counts on the plan hub.
  - Note: the plan hub has no count fields. Only the row of 8.1 changed ("In
    review, #134"). The counts are on this page (Exit criteria).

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
moves tests:

- `08c9997` — the clock-change rows of `mondayOf` and `addDays`, run inside
  `Europe/Warsaw` and `America/Los_Angeles`. These four rows are the test of
  C1's coverage item "clock change". The original row of Task 1 stays in the
  table for `mondayOf`, but it ran in the machine's own zone, so in UTC it did
  not test a clock change (task review). **Fault:**
  `addDays` and `mondayOf` rewritten to local-time arithmetic in milliseconds.
  The two autumn rows fail (Warsaw 2027-10-31, Los Angeles 2027-11-07). The
  spring rows alone did not fail: the clocks change at 02:00, so midnight plus
  24 hours still lands on the right day.
- `470e69a` — the week spec stores Beta before Alpha, and Beta's dates
  backwards. **Fault:** "Lessons are not sorted" (below). Before this commit it
  passed the spec, because the seed was already in order.
- `3e18c0f` — the pixel baselines (Task 4). A refresh of baselines is not a
  characterization test. The evidence that the pixel tests detect the new
  section is in the TDD log: at the Green commit `1ee26f9` the six main-page
  pixel tests (main-screen, group-dialog, group-edit-form, calendar-editor,
  template-editor, review-dialog) failed against the old baselines. The whole
  run of Task 3 was 298 passed and 7 failed, all pixel tests. The seventh was
  the stale macOS `empty-state`.
- `0e87f7b` — three tests of `week-schedule.spec.ts` move to the `describe` that
  names the technique of their condition (final review). No test body, name or
  assertion changed, so the faults above still apply to them. It also corrects a
  comment in `testid-contract.spec.ts`.

## Acceptance criteria

- [x] **Given** groups with lessons in this week, **When** she opens the planner,
      **Then** she sees them above the groups, in the order of the days.
      (`week-schedule.spec.ts` "This week lists every group's lessons in order";
      the geometry check in `visual-layout.spec.ts` "main-screen".)
- [x] **Given** the planner, **When** she chooses Next week and then This week,
      **Then** she sees the next week and then the current one. ("Next week, then
      Back", "Previous week, then This week".)
- [x] **Given** a lesson on Sunday, **When** she looks at the week, **Then** it is in
      the week that ends on that Sunday. (`week.test.ts` C1 and C3; the row
      `Sun 21 Jun Beta`.)
- [x] **Given** an account with no group, **When** she opens the planner, **Then** it
      looks as before. ("No group at all"; the Linux `empty-state` picture rendered
      byte-identical.)

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI. Locally on 2026-12-17 all
      exit 0. Before batch 7.1 was merged in, W2, W4 and W6 in
      `scripts/check-tdd-evidence.git.test.mjs` failed on this Mac only (#115);
      after the merge `test:unit` passes 920 of 920 here too.
- [x] Coverage: covered coverage items ÷ identified coverage items = 42 / 42
      (100%). C1 8, C2 3, C3 7, C4 3, C5 6, C6 5, C7 3, C8 3, C9 3, C10 1.
- [x] The TDD log is complete: three Red rows, three Green rows, and the `Test:`
      commits with their seeded faults.
- [x] Every new anomaly has a DEF row or an explanation on this page (Anomalies,
      below). The four defects that the final review found and the intermittent
      test have DEF rows: DEF-036 to DEF-040 (owner's decision, 2026-12-18).
- [x] Counts: `test:unit` 918 (879 before: +37 in `week.test.ts`, +2 in
      `route.test.ts`; 920 after `main` was merged in, because batch 7.1 adds 2), `test:e2e` 309 tests: 305 pass and 4 are skipped (294 before: +10 in
      `week-schedule.spec.ts`, +1 in `testid-contract.spec.ts`, and the 4
      `test.fixme` pins of DEF-036 to DEF-039, which Playwright reports as
      skipped).

**Tests beyond the 42 coverage items.** Task 1 added tests the conditions table
does not list, so that no function of `week.ts` is left without a direct test:
`isRealDate` (11 cases, boundary value analysis) and `addDays` and `dayLabel` (4,
equivalence partitioning). They are outside the count of 42. `isRealDate` is also
covered through C5. The four clock-change rows of `Test:` commit `08c9997` are
not in this list: they test C1's coverage item "clock change", so they are
inside the count of 42.

## Anomalies

- **The macOS pixel baselines were stale before this batch.** They were last
  made on 2026-09-17 (batch 5.3a). Batch 6.4 changed the toolbar (the Backup
  menu) and refreshed only the Linux pictures, so all seven macOS pixel tests
  failed on `main`. Not a product defect: CI compares the Linux pictures. This
  batch refreshes the six main-page pictures, and the `empty-state` picture too,
  with the owner's yes (2026-12-17). Its rendering does not change: the Linux
  `empty-state` rendered byte-identical.
- **`move-local-data.spec.ts` "Not now after a half-finished move opens her
  account as it really is" fails now and then: [DEF-040](def-registry.md).**
  Measured at `650feac` on 2026-12-18 with `--repeat-each 20`: 3 failures in 20
  runs, each the same assertion (`move-local-data.spec.ts:590`, the server's
  groups do not yet contain the new group right after "Saved"). The Task 3
  implementer reported 4 failures in 12 runs at the Red commit, which has no app
  code of this batch, and 2 in 8 on the branch. No log of those runs was kept, so
  these numbers are not verified. The cause is not analysed; it is not part of
  8.1. The final local run passed (305 of 305).
- **Four defects in the new section, found by the final review:**
  [DEF-036 to DEF-039](def-registry.md). Each has a `test.fixme` pin in
  `week-schedule.spec.ts` that describes the desired behaviour. Each pin was
  checked by setting its flag to `false`: all four failed for the stated reason
  (2026-12-18). They are not fixed in this batch.
- **`GroupCard.module.css` changed**, outside the files planned. C10 (a group
  name of 120 letters at 375 pixels) found that the group card itself was wider
  than the window. `overflow-wrap: anywhere` on the card's heading button fixes
  it. Normal names do not wrap differently, so no other picture changed.

## Confirmation and regression testing

The section stands on the main page, so every spec that opens it could be affected.
Two kinds are likely: lists that name every control (updated in Task 3), and locators
that find a group name anywhere on the page. If such a locator now finds two
elements, make the locator more exact. Do not change the section.

**Result (2026-12-17).** A read-only search of `e2e/` found no locator that now
finds two elements: the specs that find a group name by text seed groups with no
date in the fixed week, and no button or heading name holds "week". The lists
that name every control changed on purpose (`smoke`, `group-card-keyboard`, the
tab count in `a11y`, the structure in `visual-layout`, `testid-contract`). The
whole suite ran as regression testing: 305 of 305 pass locally.

## Fault seeding

Run on 2026-12-17. Each fault was put in, `app/src/week.test.ts` and
`week-schedule.spec.ts` ran, and the file was restored from git.

| Defect put in on purpose                      | Expected to fail | Result                                                                                                                                                                                                                                        |
| --------------------------------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The week starts on Sunday                     | C1, C6           | Caught. Unit: 12 of 37 fail (all 8 rows of C1 and the 4 clock-change rows). Spec: 8 of 10 fail, among them every C6 test                                                                                                                      |
| Sunday is left out of the week (`<` for `<=`) | C3, C7           | Caught. Unit: 1 fails (C3, Monday to Sunday). Spec: 3 fail (C7 "in order", C6 "Previous week, then This week", C8 "a date added")                                                                                                             |
| `dateKeyOf` uses the UTC date                 | C4               | Caught. Unit: 1 fails (C4, Warsaw). Los Angeles is the same date in both readings at that instant, so it passes. Spec: all pass, as expected: the browser runs in UTC                                                                         |
| Lessons are not sorted                        | C3, C7           | Caught after a fix. First run: unit 1 fails (C3), but the spec passed, because its seed was already in order. Commit `470e69a` stores the groups out of order. Second run: the spec fails 2 (C7 "in order", C8 "a date added"), as well as C3 |
| "Today" is read only once                     | C8               | Caught. Spec: 1 fails (C8, "the clock moves to the next Monday"). Unit: all pass, as expected: `App` is not under unit test                                                                                                                   |

All five faults are found by the tests the table expected. One needed a better
seed first, and that change is a `Test:` commit (see the TDD log).

## Results

Built on 2026-12-17 and 2026-12-18, pull request #134.

- Coverage 42 / 42. `test:unit` 920 pass; `test:e2e` 305 pass and 4 are
  skipped (the `test.fixme` pins), locally on macOS, pixel tests included. CI
  runs on the pull request.
- Fault seeding: all five faults are caught, one after the spec's seed was put
  out of order.
- Pictures: the owner looked at all 13 changed pictures and said they are right.
- Known defects, not fixed in this batch, each with a DEF row: after Next week
  and then Previous week the week does not move on at midnight (DEF-036, medium
  severity, medium priority); "today" is read again only on `visibilitychange`
  (DEF-037, medium, medium); "This week" on the main page adds a second `#/`
  history entry (DEF-038, low, low); a new week is not announced to a screen
  reader (DEF-039, medium, low); the intermittent `move-local-data.spec.ts` test
  (DEF-040, low, medium).

_The teacher has not seen it yet. The owner shows the page to the teacher and
writes down what she says._

## Merge order and dependencies

Depends on nothing. Deployable: yes. It only reads data that the app already has. After
the merge, delete the preview branch in Neon, with the owner's yes.
