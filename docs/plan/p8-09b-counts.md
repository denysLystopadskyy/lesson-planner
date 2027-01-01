# Batch 8.9b, rules — The counts of a month: no screen

Phase 8 · [Plan home](README.md) · Prev: [8.9a](p8-09a-amounts.md) · Next: the screens of 8.9b, after 10.4 ·
Issue: [#180](https://github.com/denysLystopadskyy/lesson-planner/issues/180) (stays open for the screens)

## Goal

Pure rules give, for one group and one month, how many lessons were given, cancelled in time, cancelled late and
rescheduled, and how many still wait for a new date. The teacher sees no difference, because nothing calls the rules yet.

**The split.** This is the rules part of batch 8.9b. The owner asked to do as much as possible in parallel, so the part
that needs no screen is built first. The screens of 8.9b stay in issue #180: both money figures and the counts on the
page of a group.

## Test basis

- **The redesign:** [The planner around a calendar](../superpowers/specs/2026-12-31-app-redesign-design.md),
  Part 3, "Counts for statistics". The owner's words there: "keep track of canceled event for statistics".
- **The rules of each lesson:** [Lessons and week view](../superpowers/specs/2026-12-17-lessons-and-week-view-design.md),
  "The life of a lesson" and "The payment message".
- The [plan](../superpowers/plans/2026-12-17-lesson-tracking.md), section 8.9b: "the counts of a month fit the payment
  message beside them".
- Issue #180, "Done when", the fourth line.
- [data-modeling.md](../../.claude/context/data-modeling.md): DM-4, DM-18, DM-35 and DM-39.

The owner was not asked. The specs name each count. For one case they say nothing: a cancellation whose charge does not
follow the 24 hours. The stored data allows one reading of it ("In time means not charged", below). The words on the
screen are the owner's to choose.

## Existing solutions

No function in this repository puts a lesson into these five groups.

- **`isCharged`** (`app/src/message.ts`) answers only "charged or not", so it joins planned, completed, postponed and late
  cancelled lessons. `shared/` also cannot import from the app. The test C5 compares the counts with `chargedLessons`.
- **`lessonRuleProblem`** (`shared/planner/changes.ts`) checks that a lesson can be stored. It counts nothing. It is why
  the rules can trust `stillPaid`: only a cancelled lesson can have it.
- **`amountsOf`** (`shared/planner/amounts.ts`) goes by the own date of a lesson, not by the charged month.
- A library: not needed for a count over one list.

## Design

`shared/planner/counts.ts`:

```ts
type MonthCounts = {
  given: number;
  cancelledInTime: number;
  cancelledLate: number;
  rescheduled: number;
  waiting: number; // still waits for a new date
};
const countsOf: (
  lessons: readonly LessonItem[],
  groupId: Id,
  month: MonthKey,
) => MonthCounts;
```

### Which month

**The charged month** (`chargedMonth`), not the month of the lesson's own date. The redesign, Part 3: "The month is the
charged month, so the counts fit the message beside them." `chargedLessons` (`app/src/message.ts`) selects the lessons of
a message by the same field (DM-35). A moved lesson and its new lesson have the same charged month.

### Which count

| The lesson is                          | Count             | Source                                                                                 |
| -------------------------------------- | ----------------- | -------------------------------------------------------------------------------------- |
| Planned, before or after its end       | none              | The note names no count for it. Time alone changes no status (design of 2026-12-17)    |
| Completed                              | `given`           | The redesign, "Words": "Given" is the status `completed`                               |
| Cancelled by the participants, in time | `cancelledInTime` | `stillPaid` is false (the life table)                                                  |
| Cancelled late, so still paid          | `cancelledLate`   | `stillPaid` is true (the life table)                                                   |
| Postponed, with no new date            | `waiting`         | The note: "how many still wait for a new date"                                         |
| Moved: the old lesson                  | `rescheduled`     | The note: "every lesson with the state moved, also one that was postponed first"       |
| The new lesson of a move               | by its own state  | It is a lesson like any other                                                          |
| Removed, or a step that was undone     | as it is now      | A removed lesson is gone. If it was the new lesson of a move, the old one is postponed |

### "In time" means not charged

`cancelledInTime` is a cancelled lesson that is not charged (`stillPaid` is false), and `cancelledLate` is one that is.
The design of 2026-12-17, "Cancelling", says of the 24 hours: "She can decide differently each time". Nothing else about
lateness is stored. So a late cancellation that she does not charge counts as "in time", and an early one that she charges
counts as "late". This also fits the payment message.

### What follows from the table

- **Each lesson item is in one count or in none.** No item is counted twice.
- **One lesson that moves twice counts 2 in `rescheduled`.** Two items have the state moved. This is the note's
  definition, word for word.
- **A moved lesson that is then given counts 1 in `rescheduled` and 1 in `given`.** The message charges it once.
- **So the sum of the five counts is not `{{lessons}}` of the message.** The relation is: `given` + `cancelledLate` +
  `waiting` + the planned lessons = the lessons of the message. `cancelledInTime` + `rescheduled` = the other lessons of
  that charged month.
- **"Given" means two things on the screen.** The money figure "Given" holds completed and late cancelled lessons. The
  count `given` holds completed lessons only. The screens of 8.9b must word the two so that she can tell them apart.

### The counts and the money of 8.9a

The money goes by the own date of a lesson (DM-39), the counts by its charged month (DM-35).

- **When no closed lesson left its charged month,** the lessons behind `givenMinor` of a month are the `given` and the
  `cancelledLate` lessons of that month, and those behind `givenNotHeldMinor` are the `cancelledLate` ones.
- **A closed lesson that moved into another month** is counted in the month it was first planned for, and its money is in
  the month of its date. So the two can differ for one month. Over all months they agree.

### Time zone

The module takes no clock and no time zone. It compares two stored months. The caller brings the month.

## UI research, demo and approval

No UI change.

## Product risks

| Risk                                                        | Likelihood | Impact | Risk level | Effect on testing                                           |
| ----------------------------------------------------------- | ---------- | ------ | ---------- | ----------------------------------------------------------- |
| A count is wrong, and nothing says so                       | 2          | 2      | 4 medium   | Decision table, every step of the life table, fault seeding |
| The counts do not fit the payment message beside them       | 2          | 2      | 4 medium   | A comparison with `chargedLessons` for each group and month |
| R1 of the design of 2026-12-17: the payment message changes | 1          | 3      | 3 medium   | Nothing calls the new module; the golden messages stay      |

The numbers are the builder's; the owner has not rated them.

## Entry criteria

- [x] Batches 8.8a (`efc6240`, #183) and 8.9a (`ae06422`, #186) are merged.
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships.

## Test conditions

The lessons are made by the steps of the life table (`applyAction`), and each one passes `lessonProblem` and
`lessonSetProblem`. One test of C3 changes a charged month by hand. `T` is `app/src/counts.test.ts`.

| ID  | Test condition                              | Test level        | Test type             | Technique                        | Coverage items                                                                                                                 | File |
| --- | ------------------------------------------- | ----------------- | --------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ---- |
| C1  | Which count a lesson is in                  | Component testing | Functional, black-box | Decision table testing           | 29: 6 states × of the month × of the group; a planned lesson a week before and after its end; two of each state; 2001 and 2099 | T    |
| C2  | The counts after each step                  | Component testing | Functional, black-box | State transition testing         | 22: every row of the life table, the same day chosen again, the states of a new lesson of a move, two moves                    | T    |
| C3  | The month is the charged month              | Component testing | Functional, black-box | Boundary value analysis, 3-value | 13: both ends of months of 28, 29, 30 and 31 days; 6 moves across a month end; two moves; other years; a stored move           | T    |
| C4  | Nothing to count                            | Component testing | Functional, black-box | Equivalence partitioning         | 3: no lessons; a group with no lessons; a month with no lessons                                                                | T    |
| C5  | The counts fit the payment message          | Component testing | Functional, black-box | Metamorphic testing              | 10: the counts of a mixed planner; 2 groups × 4 months; the example of the design (8 lessons, one moved)                       | T    |
| C6  | The counts agree with the money of 8.9a     | Component testing | Functional, black-box | Metamorphic testing              | 8: one more lesson of each of 6 states; a month with no move; a move into another month                                        | T    |
| C7  | Every lesson counts, whatever else it holds | Component testing | Functional, black-box | Equivalence partitioning         | 4: two lessons of a group on one day, in two states and in one; no start time; another time zone and length                    | T    |

89 coverage items.

**A limit of C3.** `countsOf` never reads a day. The boundary values act on the charged month that `add` gives a lesson.
The moves are the tests that part the charged month from the own date.

## Tasks

- [x] Red: the stub and the tests.
- [x] Green: the rules.
- [x] Fault seeding.
- [x] Records: the plan block, the hub, data-modeling.md.

## TDD log

| Step  | Commit    | Command                                 | Result                                                                                                                   |
| ----- | --------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Red   | `3a3a4b7` | `npx vitest run app/src/counts.test.ts` | fails with: `not implemented` (81 failed; the one that passes counts the cells of the table)                             |
| Green | `4a997b6` | `npx vitest run app/src/counts.test.ts` | passes (82)                                                                                                              |
| Test  | `2bcdeb5` | `npx vitest run app/src/counts.test.ts` | Characterization of rules that were right already (C7). Passes at once (85); each new test fails on its own seeded fault |
| Test  | `bccc5f3` | `npx vitest run app/src/counts.test.ts` | Characterization (C3). Passes at once (86); the changed and new tests fail on the two faults that survived               |
| Test  | `4123203` | `npx vitest run app/src/counts.test.ts` | Review of #188 (C1, C2, C7). Passes at once (90); each new test fails on its own seeded fault                            |

## Acceptance criteria

The fourth line of issue #180. No screen shows the counts yet, so it is met here at component level.

- [x] **Given** lessons of a group in every state **When** its month is counted **Then** each given, cancelled and
      rescheduled lesson is in one count. (C1, C2)
- [x] **Given** the same group and month **When** the counts stand beside the payment message **Then** they fit the
      lessons that the message charges. (C5)
- [x] **Given** a lesson that was moved into another month **When** both months are counted **Then** it is counted in the
      month it was first planned for. (C3)

## Exit criteria

- [x] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`, `check:pii`, `test:unit`, `test:e2e` exit 0
      in CI.
- [x] Coverage: 89 / 89 coverage items.
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row or an explanation on this page. None was found.
- [x] Counts: `test:unit` 2693 passed, 12 skipped (90 new). `test:e2e` 425 passed, 11 skipped; no spec changed.

## Confirmation and regression testing

No defect is fixed here. **Impact analysis:** only `app/src/counts.test.ts` imports `shared/planner/counts.ts`
(`git grep`), so the app and the built API entry are the same as before. The full suites run as regression testing.

## Fault seeding

38 faults, each put into `counts.ts` alone. All are caught by the tests at the head.

| Defects put in on purpose                                                                                                                                                                                                                                                                         | Caught by        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| **Group and month, 6 faults:** the group ignored; the month ignored; the month of the own date; the charged month or the own date; the charged month and the own date; the month of any year                                                                                                      | C1, C3 to C6     |
| **One state by the month of its own date, 5 faults:** given; cancelled in time; cancelled late; rescheduled; waiting                                                                                                                                                                              | C3, C5, C6       |
| **Which count, 13 faults:** completed not counted; late counted as given, in given too, or in time too; planned counted as given or waiting; a past planned lesson waits; `stillPaid` flipped; every cancellation in time, or late; postponed as rescheduled; moved as waiting; moved not counted | C1 to C7         |
| **Moves, 6 faults:** moved only while the new lesson is planned; moved only within its month; a chain counted once; the new lesson of a move also rescheduled, or in no count; rescheduled counted on the new lesson and not the old one                                                          | C1 to C3, C5, C6 |
| **The sums, 2 faults:** counts kept between calls; each count at most 1                                                                                                                                                                                                                           | C1 to C7         |
| **Other fields, 3 faults:** one lesson for each day; only lessons with a start time; only lessons of one time zone                                                                                                                                                                                | C7               |
| **The review, 3 faults:** in the last table below                                                                                                                                                                                                                                                 | C1 to C7         |

**Survivors, and the tests added for them.**

- The first run of 29 faults had 3 survivors: "Other fields". Each test lesson had its own day, a start time and one time
  zone. C7 was added.
- A second run added 6 faults and had 2 survivors: rescheduled counted on the new lesson, and waiting by the month of its
  own date. No test had a postponed lesson dated outside its charged month, or a move whose two lessons differ in it. The
  rows of C3 were changed.
- **The review of #188** (an independent reader, at `a84395c`) ran 23 mutants: 21 were killed and 2 survived. It also
  found that one test result depended on the day the suite runs. After the three new tests, these faults were put in
  again, alone, and all are **killed**:

| Fault of the review                       | Before           | Killed now by                                        |
| ----------------------------------------- | ---------------- | ---------------------------------------------------- |
| One lesson counted for each day and state | survived         | C7 "counts two lessons of the same state on one day" |
| A move to the same day is not counted     | survived         | C2 "postpone, then choose the same day again"        |
| `given` only when its day has come        | killed by chance | C1 "counts each state the same for lessons of 2099"  |

The third was killed before only because every test lesson was still to come on the day of the run. Its mirror, `given`
only while its day is still to come, is killed by the same test for 2001.

## Results

- **Review of #188** at `a84395c`, by an independent reader who changed the rules by hand and ran 400 random lesson
  histories: no blocker. `counts.ts` matches the note and the life table. The relation with the payment message held in
  every history, and the one with the money in all 2,868 cases with no closed lesson across months. Fix round 1 changed
  tests, records and one comment in `counts.ts`; no logic.
- `checks` and `tdd-evidence` passed on head `bf5ad17` (run 53135676841, 2027-01-01). The last commit there that changes
  code or a test is `57623ca`; later commits change records only. `tdd-evidence` ran the red commit again: it failed with
  the stated message, and the same command passed at the head.
- **Not verified:** nobody has seen the counts on a screen. Node ran the tests; no browser has run the module.

## What later batches must know

- **The screen passes `planner.lessons` without their versions,** as for `amountsOf`.
- **The owner decides the words on the screen** for the two counts of cancelled lessons, for example "cancelled, not
  paid" and "cancelled, still paid". "In time" and "late" can be wrong when she decided the charge herself. This is noted
  on issue #180.
- **Readings for the owner to confirm with the demo:**
  - A lesson moved twice counts 2 in `rescheduled`. The figure counts moves, not lessons.
  - A cancellation by the teacher shows as `waiting` or `rescheduled`, never as cancelled.
- **There is no `planned` count.** A screen gets it as the number of `chargedLessons` minus `given`, `cancelledLate` and
  `waiting`. It does not classify the lessons again.
- **Word "given" twice.** See "What follows from the table".
- **This module trusts the check of a lesson.** A completed lesson counts also without `earned`; `lessonRuleProblem` and
  the database refuse such a lesson.

## Merge order and dependencies

Depends on 8.8a and 8.9a. Deployable: yes. The live app does not load the new module. **The way back:** `git revert`;
nothing is stored.

The pull request says `Part of #180`, so the merge does not close the issue.
