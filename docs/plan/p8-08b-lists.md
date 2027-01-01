# Batch 8.8b, rules — The lists to confirm: no screen

Phase 8 · [Plan home](README.md) · Prev: [8.9b, rules](p8-09b-counts.md) · Next: the screens of 8.8b, after 10.4 ·
Issue: [#173](https://github.com/denysLystopadskyy/lesson-planner/issues/173) (stays open for the screens)

## Goal

Pure rules say which lessons wait to be confirmed, what "Mark all as completed" does, which steps one lesson can take,
which days "Lesson dates" locks, and what the question before a group is deleted names. The teacher sees no difference,
because nothing calls the rules yet.

**The split.** This is the rules part of batch 8.8b. The owner asked to do as much as possible in parallel, so the part
that needs no screen is built first. The screens stay in issue #173.

## Test basis

- **The rules of each lesson:** [Lessons and week view](../superpowers/specs/2026-12-17-lessons-and-week-view-design.md),
  "What she sees", "The life of a lesson", "The lessons from before this feature" and "Groups".
- **The redesign:** [The planner around a calendar](../superpowers/specs/2026-12-31-app-redesign-design.md),
  Part 2: the line of lessons that wait, and the panel's lists.
- **The approved demo:** "The calendar, the actions and the money", described on
  [issue #179](https://github.com/denysLystopadskyy/lesson-planner/issues/179). The owner's answer on it, word for
  word: "Approve as shown" (2027-01-01).
- The [plan](../superpowers/plans/2026-12-17-lesson-tracking.md), section 8.8b and "Names that several batches share".
- [data-modeling.md](../../.claude/context/data-modeling.md): DM-4, DM-34, DM-35, DM-36 and DM-38.

The owner was not asked. Each rule has a source below. Where the specs say nothing, the call is the builder's and is
marked **(builder)**.

## Existing solutions

| Question                       | Answered by                                      | Here                                                                     |
| ------------------------------ | ------------------------------------------------ | ------------------------------------------------------------------------ |
| Is a step allowed?             | `applyAction` (`shared/planner/lesson-life.ts`)  | Asked for each step. The life table is not written again                 |
| When does a local time happen? | `momentIn` (`shared/planner/clock.ts`, DM-36)    | Reused                                                                   |
| Which date is today?           | `todayIn` (`shared/planner/clock.ts`)            | Reused                                                                   |
| The Monday of a week           | `periodOf` (`shared/planner/amounts.ts`)         | Reused. `mondayOf` of `app/src/week.ts` cannot be imported from `shared` |
| What is a given lesson worth?  | `amountsOf` (`shared/planner/amounts.ts`, DM-38) | Reused, over every day. No second "price × people"                       |
| The order of lessons           | `lessonsInWeek` (`app/src/week.ts`)              | Not reused: app code, and it puts lessons with no time last              |
| Groups that still need details | The start card of batch 8.7 (`SetupCard.tsx`)    | Not needed: it asks about groups, not about lessons                      |

A library: none is needed to filter and sort one list.

## Design

`shared/planner/lesson-lists.ts`. `planner` is `{ timeZone, groups, lessons }`, the input of `applyAction`.

```ts
const startOfConfirming: (
  confirmFrom: DateKey | null,
  now: Date,
  timeZone: string,
) => DateKey;
const hasEnded: (lesson: LessonItem, now: Date) => boolean;
const lessonLists: (
  planner,
  confirmFrom: DateKey | null,
  now: Date,
) => {
  toConfirm: LessonItem[];
  earlier: LessonItem[];
  toReschedule: LessonItem[];
};
const completeAll: (
  planner,
  lessonIds: readonly Id[],
  now: Date,
) => {
  lessons: LessonItem[];
  completed: Id[];
  refused: { lessonId: Id; reason: Refusal }[];
  sums: Record<string, number>; // minor units, by currency
};
const stepsOf: (
  planner,
  lessonId: Id,
  now: Date,
) => Record<LessonStep, Refusal | null>;
const lockedDays: (lessons, groupId: Id, month: MonthKey) => DateKey[];
const groupDeletionOf: (
  planner,
  groupId: Id,
) => {
  lessons: number;
  given: number;
  cancelledStillPaid: number;
  lostByCurrency: Record<string, number>;
};
```

### Which lessons wait

| Rule                                                                                           | Source                                                                        |
| ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| A lesson waits to be confirmed when it is planned and has ended                                | Design of 2026-12-17, line 74                                                 |
| It has ended when its date, time and length are before now, **in the time zone of the lesson** | Design of 2026-12-17, line 85                                                 |
| A lesson with no time ends when its day ends                                                   | The same, line 87                                                             |
| The length is the lesson's own, not the group's                                                | DM-34                                                                         |
| The length is time that passes, also when the clocks change **(builder)**                      | As the 24 hours of a cancellation (`isLateCancel`)                            |
| In a zone that this browser does not know, a lesson ends when its day ends **(builder)**       | `momentIn` gives no moment there; `todayIn` then takes the date of the device |
| The lists hold all weeks, and do not follow **Show**, so a caller passes every group           | Redesign, line 78; the approved demo                                          |
| A group with no number of people stays in the list                                             | Design of 2026-12-17, line 151; the demo                                      |
| "Needs a new date" holds every postponed lesson, whenever it was                               | Redesign, line 92; the demo, call (10) on issue #179                          |
| A lesson whose group is not in the planner is in no list **(builder)**                         | As `amountsOf`                                                                |

**Which time zone ends a lesson.** The task of this batch said "the time zone of the account". So did Review Focus 4 of
the plan for "to confirm", until this batch rewrote that line. The design says "the time zone of the lesson" (line 85),
and "today" is the date in the zone of the account (line 144). A new zone of the account goes to the planned lessons from
today on, and "Other lessons keep their copy" (line 269; DM-15). So:

- When she travels with her laptop, nothing changes: a lesson's zone is a copy of the account's, never the laptop's.
- The two zones differ for a lesson that kept its zone after the zone of the account changed. That is an older lesson,
  and also one that was completed before the change and then undone: **undo keeps the old zone**.

### The order of a list

Oldest date first. On one day, lessons with no start time come first, then by time. The approved demo shows both: its
calendar has the row "No time" above the hours, and its list sorts such a lesson first. The week list of today puts them
last; batch 10.4 removes it. Then the group name, as the group list compares names, then the position of the group, then
the id **(builder)**: a total order. Names compare in the locale of the browser.

### The start of confirming

- The first day is the Monday of the week of the first start (design of 2026-12-17, line 157; the plan, 8.8b). The week is
  the week of **today in the time zone of the account** (line 144).
- **The first start** is the first `open` by a version of the app that sends `confirmFrom`, while the server has none.
- A saved `confirmFrom` never changes (line 158).
- While none is saved, `startOfConfirming` gives this week's Monday **(builder)**. That is also the value to save.
- A lesson that waits is "earlier" when **its own date** is before that day, and listed from that day on (line 159).

### Mark all as completed

- One `complete` step of `applyAction` for each id, in the order given. Each closed lesson saves its price and the number
  of people (DM-5): the price of its charged month and the people of today (line 165).
- A refused lesson stays as it is and is reported with its reason. The others are completed (line 150: groups with no
  number "stay in the list"). Reasons that can happen: `no-participants`; `after-today`, for a lesson that has ended in
  its own zone on a day that is still to come for the account; `not-from-here`, for a lesson that is no longer planned.
- The same call answers the question (line 149: the number of lessons and the sum for each currency) and does the step.
  A screen passes **the ids that the question showed** **(builder)**, so a lesson that started to wait in between is not
  confirmed without being asked.
- A second run with the same ids completes nothing: a double click counts once.

### The steps of one lesson

`stepsOf` asks `applyAction` for each step and gives the refusal, or `null`. The screen needs the reason: for example
`no-participants` leads to **Enter details** in the demo. `cancel` is asked twice, because only a cancellation that stays
paid needs a number of people. `move` means that a day can be chosen. It is tried on the lesson alone, so that no other
lesson can take the probe's day. `remove` is reported, but the demo's panel has no such button: "Lesson dates" removes.

### The locked days of "Lesson dates"

The days of the month with a **completed** lesson of the group (design of 2026-12-17, line 145; the demo). The reason is
always the same: the lesson of that day was given. The editor ticks planned and completed days, and `remove` refuses only
the completed one. The month is the month of the lesson's own date, as the calendar of the editor shows it.

### The question before a group is deleted

Line 190 of the design: the question names the number of completed lessons and says that past totals will change. The
demo says: "Its 12 lessons and its prices are deleted too. … 2 of them are given. Your past totals go down by …".

- `lessons` counts every lesson item of the group, as the demo does. A moved lesson counts 2: the old day and the new
  one. Both are on her calendar.
- `given` counts completed lessons. The group has given lessons when it is not 0.
- `lostByCurrency` is what "Given" loses. It also holds lessons cancelled late (DM-38), so `cancelledStillPaid` counts
  them. The demo shows the money line also when only such lessons exist; the words for that case are the screen's.

## UI research, demo and approval

No UI change.

## Product risks

| Risk                                                        | Likelihood | Impact | Risk level | Effect on testing                                           |
| ----------------------------------------------------------- | ---------- | ------ | ---------- | ----------------------------------------------------------- |
| A lesson that waits is in no list, and nothing says so      | 2          | 3      | 6 high     | Decision table; boundary values at each edge; fault seeding |
| "Mark all" completes a lesson that she was not asked about  | 2          | 3      | 6 high     | State transitions; the ids are the caller's                 |
| A screen offers a step that is then refused                 | 2          | 2      | 4 medium   | Decision table, and a comparison with `applyAction` itself  |
| R1 of the design of 2026-12-17: the payment message changes | 1          | 3      | 3 medium   | Nothing calls the new module; the golden messages stay      |

The numbers are the builder's; the owner has not rated them.

## Entry criteria

- [x] Batches 8.8a (`efc6240`, #183), 8.9a (`ae06422`, #186) and 8.9b rules (`fae0510`, #188) are merged.
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships.

## Test conditions

`T` is `app/src/lesson-lists.test.ts`. The expected values are written by hand from the sources above.

| ID  | Test condition                 | Test level        | Test type             | Technique                        | Coverage items                                                                                                                                                       | File |
| --- | ------------------------------ | ----------------- | --------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| C1  | Which list a lesson is in      | Component testing | Functional, black-box | Decision table testing           | 23: 6 states × before the start, from it, still to come; no number of people; no such group; years before; two lessons on a day; one still running                   | T    |
| C2  | Whether a lesson has ended     | Component testing | Functional, black-box | Boundary value analysis, 3-value | 42: 11 ends × 3 (lengths, midnight, summer time, both changes, three zones, no time); far past and future; unknown zone; lesson and account zones, also with no time | T    |
| C3  | The start of confirming        | Component testing | Functional, black-box | Boundary value analysis, 3-value | 27: 5 Mondays × 3 moments; 3 weeks of other years; 3 days at the split; a saved Monday; a saved Wednesday; none saved; another account zone; another moment          | T    |
| C4  | The order of a list            | Component testing | Functional, black-box | Equivalence partitioning         | 8: each of the 7 ties in both lists and both input orders; the earlier lessons                                                                                       | T    |
| C5  | Mark all as completed          | Component testing | Functional, black-box | State transition testing         | 10: completed; each refusal; saved values; sums; the money of 8.9a; a second run; an empty list; a part; the list after; two zones                                   | T    |
| C6  | The steps of one lesson        | Component testing | Functional, black-box | Decision table testing           | 176: 22 columns (state and condition) × 8 steps, each also compared with the step itself                                                                             | T    |
| C7  | The locked days                | Component testing | Functional, black-box | Decision table testing           | 10: 6 states; agreement with `remove`; the month by the lesson's date; the group; an empty month                                                                     | T    |
| C8  | The question before a deletion | Component testing | Functional, black-box | Equivalence partitioning         | 7: a mixed group; another group; nothing given; only late cancellations; price 0; two lessons on a day; no lessons                                                   | T    |

303 coverage items.

## Tasks

- [x] Red: the stubs and the tests.
- [x] Green: the rules.
- [x] Fault seeding, and tests for what survived.
- [x] Records: the plan, the hub, data-modeling.md.

## TDD log

| Step     | Commit    | Command                                       | Result                                                                                                        |
| -------- | --------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Red      | `9044b83` | `npx vitest run app/src/lesson-lists.test.ts` | fails with: `not implemented` (120 failed; the 7 that pass check the test data and count the table)           |
| Green    | `9488840` | `npx vitest run app/src/lesson-lists.test.ts` | passes (127)                                                                                                  |
| Test     | `e06fa84` | `npx vitest run app/src/lesson-lists.test.ts` | Characterization of rules that were right already. Passes at once (136); closes the gaps of the fault seeding |
| Refactor | `59577a5` | `npx vitest run app/src/lesson-lists.test.ts` | passes (136)                                                                                                  |
| Test     | `f558034` | `npx vitest run app/src/lesson-lists.test.ts` | Characterization (C1, C8). Passes at once (139); each new test fails on its fault                             |
| Refactor | `45a2a35` | `npx vitest run app/src/lesson-lists.test.ts` | passes (139); a comment only                                                                                  |
| Test     | `68f55cf` | `npx vitest run app/src/lesson-lists.test.ts` | Characterization (C2, C3), from the review of #190. Passes at once (141); faults named below                  |
| Refactor | `514db6e` | `npx vitest run app/src/lesson-lists.test.ts` | passes (141); comments only                                                                                   |

## Acceptance criteria

From issue #173, at component level. No screen shows them yet.

- [x] **Given** lessons that have ended **When** the lists are made **Then** each is listed, or counted as earlier. (C1,
      C2, C3)
- [x] **Given** a lesson in any state **When** its steps are asked **Then** exactly the steps of the life table are
      allowed. (C6)
- [x] **Given** a list **When** it is marked as completed twice **Then** each lesson is completed once. (C5)
- [x] **Given** a given lesson **When** "Lesson dates" is shown **Then** its day is locked. (C7)
- [x] **Given** a group with given lessons **When** it is to be deleted **Then** the question can name them. (C8)

## Exit criteria

- [x] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`, `check:pii`, `test:unit`, `test:e2e` exit 0
      in CI.
- [x] Coverage: 303 / 303 coverage items.
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row or an explanation on this page. None was found.
- [x] Counts: `test:unit` 3006 passed, 12 skipped, with `main` at `fd944b4` merged in (141
      new). `test:e2e`: no spec changed by this batch.

## Confirmation and regression testing

No defect is fixed here. DEF-050, 051, 079, 080 and 081 are faults of the server or of `app/src`, not of a pure rule
under `shared/planner/` (below). **Impact analysis:** only `app/src/lesson-lists.test.ts` imports the new module, and no
existing file of the code changed, so the app and the built API entry are the same as before.

## Fault seeding

95 faults, each put into `lesson-lists.ts` alone. All are caught by the tests at the head.

| Defects put in on purpose                                                                                                                                                                                                                                                                               | Caught by |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| **Start of confirming, 8:** the saved date moved to its Monday in the lists; the saved date ignored; today, not Monday; the first day of the month; the Sunday; the week of the UTC date; a day early; always Warsaw                                                                                    | C1, C3    |
| **Has ended, 11:** no time judged in the account's zone; the end itself counts; the start; always 90 minutes; the day itself; the UTC date; the day only; UTC; the account's zone; wall-clock arithmetic; an unknown zone read as UTC                                                                   | C2        |
| **Order, 12:** newest first; date or time or name or position or id ignored; no time last; names as text, or by case; time before date; by month then time; no order                                                                                                                                    | C4        |
| **Lists, 17:** the saved date moved to its Monday after it is read; one lesson for each day; an earlier one before its end; other states wait or need a new date; before the end; the split one day off, gone, or by charged month; unknown groups kept; groups with no number left out; the real clock | C1 to C3  |
| **Mark all, 10:** the real clock; stops at a refusal; each step from the first lessons; refusals lost or all one reason; all reported done; the sum of every completed lesson; all or nothing; the planned value; no change returned                                                                    | C5        |
| **Steps, 19:** a step asks another one or is always allowed (8); the two cancellations swapped (2); `changeTime` (2); the probe of a move (5); the real clock; a move always allowed                                                                                                                    | C6        |
| **Locked days, 7:** planned or late cancelled too; every group; every month or year; by charged month; not in order                                                                                                                                                                                     | C7        |
| **Delete question, 9:** one lesson for each day; every group; only counted lessons; moved left out; late cancellations as given or not counted; every cancellation paid; money of given only, or of planned too                                                                                         | C8        |
| **The money over every day, 2:** from 2002; to 2098                                                                                                                                                                                                                                                     | C5, C8    |

**Survivors of the first run of 82 faults, and the tests added for them** (`e06fa84`):

- **Names by case.** The lower-case name also had the lower position, so both ways gave one order. The positions were
  swapped.
- **The probe of a move on the whole planner.** No test had a lesson on the probe's day, 1 January 2000. A case was added.
- The same commit closed gaps that were seen while the survivors were read: one account zone, dates close to the real
  day of the run, and no pair with a later time on an earlier day. The six faults added with it are in the counts above.

**A second reading** found gaps that no fault had tried: two lessons of a group on one day, in the lists and in the
delete question; an earlier lesson that has not ended yet; and the clock of "Mark all". Four faults and three tests were
added (`f558034`), and all four are caught.

**The review of #190** found two faults that no test caught. Each now has a test that fails on it (`68f55cf`):

| Fault of the review                                   | Test that fails on it                                                   |
| ----------------------------------------------------- | ----------------------------------------------------------------------- |
| The saved start is moved to the Monday of its week    | C3 "uses a saved start as it is, also in the middle of a week"          |
| A lesson with no time is judged in the account's zone | C2 "keeps a lesson with no time out of the list until its own day ends" |

The fault of the saved start was put in at two places, in `startOfConfirming` and in `lessonLists`.

## Results

- **Review of #190** at `38be1cc`, by an independent reader: no blocker, and every exported function does what the design
  says. Of 59 faults of the reader's own, 55 were caught, 2 change no behaviour and 2 were the gaps above. Fix round 1
  changed tests, comments and records; no rule.
- `checks` and `tdd-evidence` passed on head `0a2b524` (run 53150505474, 2027-01-01). `tdd-evidence` ran the red commit
  again. Later commits change records only.
- **Not verified:** nobody has seen the lists on a screen. Node ran the tests; no browser has run the module.

## What the screens of 8.8b must know

**To settle first: which lessons "1 lesson to confirm" counts.** This batch does not decide it. `lessonLists` gives
`toConfirm` and `earlier` apart, so either answer needs no new rule. The screens batch settles it, with the owner if the
design does not.

| Source                                                      | What it says about the earlier lessons                                                                    |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| The redesign, line 78 ("my call" in that note)              | In the number: "It counts **all** past lessons that wait, not only those of the period"                   |
| The plan, 8.8b, and issue #173                              | Reads as left out: they are "one line", and without it "the line would count every lesson she ever saved" |
| The approved demo (its pictures; the card does not name it) | Left out: the line says "3 lessons to confirm" while 4 earlier lessons wait                               |

- **Pass every group, also hidden ones,** to `lessonLists`, `completeAll`, `stepsOf` and `groupDeletionOf`. A lesson of a
  group that is left out is in no list, and the delete question of such a group loses no money.
- **Undo keeps the old zone.** For example: a lesson of 13 January is completed in `Pacific/Auckland`, the account changes
  to `America/Los_Angeles`, then she undoes it. It is listed to confirm, but `completeAll` refuses it with `after-today`
  until 13 January begins in Los Angeles. The screen needs words for that refusal.
- **The button is "Mark all as given".** The owner approved it with the demo: call (9) on
  [issue #179](https://github.com/denysLystopadskyy/lesson-planner/issues/179#issuecomment-8280297292), "Approve as shown".
  The older texts say "Mark all as completed". The function keeps its name.
- **`confirmFrom` does not reach the app yet.** `PlannerItems` does not hold it, and no code sends it with `open`. The
  server saves it only when it has none. **One point is open:** the account's time zone is known only after an `open`,
  so the first request cannot take the Monday from it.
- **Before the first button writes a state,** the list "What issue #126 lists and this batch does not do" on the
  [8.8a page](p8-08a-lesson-rules.md#what-issue-126-lists-and-this-batch-does-not-do) is still open: DEF-050 and DEF-051
  (server), DEF-080 (the server's answer and `app/src`), DEF-081 (`app/src/use-saved.ts`), the five conditions of the
  review of 8.6b, the rule `remove` in `withScreenGroups`, and `paymentMessageOf` in `App.tsx`. DEF-079 is open too, in
  `app/src/planner-sync.ts`, with no batch.
- **Call `completeAll` with the ids of the question,** not with a new list.
- **Undo of a move has three limits** (8.8a page). `stepsOf` gives `new-lesson-not-planned` and `day-taken`; the third,
  that a postponed lesson comes back as planned, has no refusal.
- **A panel shows no Remove button** for `remove`.
- The comment on `OpenRequest` in `shared/planner/types.ts` says "from batch 8.9 on". It is batch 8.8b.

## Merge order and dependencies

Depends on 8.8a and 8.9a. Deployable: yes. The live app does not load the new module. **The way back:** `git revert`;
nothing is stored.

The pull request says `Part of #173`, so the merge does not close the issue.
