# Batch 8.1 — The week schedule on the main page, read only

Phase 8 · [Plan home](README.md) · [The whole plan](../superpowers/plans/2026-12-17-lesson-tracking.md) · Next: 8.2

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

- [ ] The design is approved (done, 2026-12-17) and is on `main`.
- [ ] The test basis above is written down.
- [ ] This batch can pass its own exit criteria with only what it ships.

## Test conditions

| ID  | Test condition                           | Test level        | Test type                     | Technique                | Coverage items                                                                                               | File                                           |
| --- | ---------------------------------------- | ----------------- | ----------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------- |
| C1  | The Monday of a date                     | Component testing | Functional, black-box         | Boundary value analysis  | 8: Sunday before, Monday, Sunday, next Monday; the last week of 2026 from both years; leap day; clock change | `app/src/week.test.ts`                         |
| C2  | The title of a week                      | Component testing | Functional, black-box         | Equivalence partitioning | 3: inside one month, across two months, across two years                                                     | `app/src/week.test.ts`                         |
| C3  | The lessons of a week                    | Component testing | Functional, black-box         | Boundary value analysis  | 7: day before, Monday, Sunday, day after; order by date, then by name; same name twice; no group             | `app/src/week.test.ts`                         |
| C4  | Today, on a machine east and west of UTC | Component testing | Functional, black-box         | Boundary value analysis  | 3: UTC, Warsaw and Los Angeles at 2026-12-20 23:30 UTC                                                       | `app/src/week.test.ts`                         |
| C5  | The week in the address                  | Component testing | Functional, black-box         | Equivalence partitioning | 6: Monday, another day, a day that does not exist, a year outside 2000–2100, text, the round trip            | `app/src/route.test.ts`                        |
| C6  | Going through the weeks                  | System testing    | Functional, black-box         | State transition testing | 5: next, previous, this week, Back, a direct link                                                            | `e2e/features/week-schedule.spec.ts`           |
| C7  | What the section shows                   | System testing    | Functional, black-box         | Equivalence partitioning | 3: lessons in the week, no lesson in the week, no group at all                                               | `e2e/features/week-schedule.spec.ts`           |
| C8  | The week follows her edits and the clock | System testing    | Functional, black-box         | Scenario-based testing   | 3: a date added in the calendar; a dialog closed returns to the same week; midnight passes                   | `e2e/features/week-schedule.spec.ts`           |
| C9  | Keyboard and screen reader               | System testing    | Non-functional: accessibility | Checklist-based testing  | 3: tab order, structure, axe scan with lessons in the week                                                   | `group-card-keyboard`, `visual-layout`, `a11y` |
| C10 | A very long group name                   | System testing    | Non-functional: layout        | Error guessing           | 1: the page does not scroll sideways at 375 pixels                                                           | `e2e/features/week-schedule.spec.ts`           |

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

- [ ] **Step 1: Add the module as a stub.** Every function throws
      `new Error("not implemented")`.
- [ ] **Step 2: Write the failing tests** in `app/src/week.test.ts`:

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

- [ ] **Step 3: Run them.** `npm run test:unit -- app/src/week.test.ts` fails with
      `not implemented`. Commit as `Red: week arithmetic`.
- [ ] **Step 4: Implement.** Calculate with `Date.UTC` and whole days, so that a clock
      change cannot move a date. Only `dateKeyOf` reads local time. Sort names with the
      same `localeCompare` options as `GroupList.tsx`.
- [ ] **Step 5: Run again, expect a pass.** Commit as `Green: week arithmetic`.

### Task 2: The week in the address

**Consumes:** `mondayOf`, `isRealDate`. **Produces:** the route
`{ view: "week"; monday: DateKey }`.

- [ ] **Step 1: Write the failing tests** in `app/src/route.test.ts`:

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

- [ ] **Step 2: Run.** `npm run test:unit -- app/src/route.test.ts` fails, because the
      route is `main`. Commit as `Red: the week route`.
- [ ] **Step 3: Implement** in `parseRoute` and `formatRoute` (`#/week/<monday>`).
- [ ] **Step 4: Run again, expect a pass.** Commit as `Green: the week route`.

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

- [ ] **Step 1: Write the failing specs** in `e2e/features/week-schedule.spec.ts`,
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

- [ ] **Step 2: Run.** `npm run test:e2e -- week-schedule.spec.ts` fails, because
      `week-title` is not found. Commit as `Red: the week on the main page`.
- [ ] **Step 3: Implement** `WeekView`, its styles from the existing tokens, and the
      two lines in `App`.
- [ ] **Step 4: Update the lists that name every control**, on purpose: the three new
      buttons come after "Sign in with Google" and before the first card
      (`smoke.spec.ts`, `group-card-keyboard.spec.ts`); the structure in
      `visual-layout.spec.ts`; the two new test ids in `testid-contract.spec.ts` and
      `testing.md` §2.2; one lesson in the fixed week for the main scan in
      `a11y.spec.ts`.
- [ ] **Step 5: Run the whole suite.** Only pixel tests may fail. Commit as
      `Green: the week on the main page`.

### Task 4: Pictures, faults and records

- [ ] **Step 1: New pixel baselines** for the six screens that show the main page:
      main-screen, group-dialog, group-edit-form, calendar-editor, template-editor and
      review-dialog. `empty-state` must **not** change. Linux: the loop in
      `testing.md` §2.6 with mode `changed`. macOS: `npm run test:update`. A person
      looks at every picture.
- [ ] **Step 2: Fault seeding** (table below). Fill in the results.
- [ ] **Step 3: Records:** the batch row and the counts on the plan hub.

## TDD log

| Step           | Commit | Command                                      | Result            |
| -------------- | ------ | -------------------------------------------- | ----------------- |
| Red (Task 1)   |        | `npm run test:unit -- app/src/week.test.ts`  | `not implemented` |
| Green (Task 1) |        |                                              |                   |
| Red (Task 2)   |        | `npm run test:unit -- app/src/route.test.ts` |                   |
| Green (Task 2) |        |                                              |                   |
| Red (Task 3)   |        | `npm run test:e2e -- week-schedule.spec.ts`  |                   |
| Green (Task 3) |        |                                              |                   |

## Acceptance criteria

- [ ] **Given** groups with lessons in this week, **When** she opens the planner,
      **Then** she sees them above the groups, in the order of the days.
- [ ] **Given** the planner, **When** she chooses Next week and then This week,
      **Then** she sees the next week and then the current one.
- [ ] **Given** a lesson on Sunday, **When** she looks at the week, **Then** it is in
      the week that ends on that Sunday.
- [ ] **Given** an account with no group, **When** she opens the planner, **Then** it
      looks as before.

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI.
- [ ] Coverage: covered coverage items ÷ identified coverage items = _N_ / 42.
- [ ] The TDD log is complete.
- [ ] Every new anomaly has a DEF row or an explanation on this page.
- [ ] Counts: `test:unit` _N_ (879 before), `test:e2e` _N_ (294 before).

## Confirmation and regression testing

The section stands on the main page, so every spec that opens it could be affected.
Two kinds are likely: lists that name every control (updated in Task 3), and locators
that find a group name anywhere on the page. If such a locator now finds two
elements, make the locator more exact. Do not change the section.

## Fault seeding

| Defect put in on purpose                      | Expected to fail | Result |
| --------------------------------------------- | ---------------- | ------ |
| The week starts on Sunday                     | C1, C6           |        |
| Sunday is left out of the week (`<` for `<=`) | C3, C7           |        |
| `dateKeyOf` uses the UTC date                 | C4               |        |
| Lessons are not sorted                        | C3, C7           |        |
| "Today" is read only once                     | C8               |        |

## Results

_Filled when the batch runs. The owner shows the page to the teacher and writes down
what she says._

## Merge order and dependencies

Depends on nothing. Deployable: yes. It only reads data that the app already has. After
the merge, delete the preview branch in Neon, with the owner's yes.
