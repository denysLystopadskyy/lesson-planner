# Batch 8.8b, rules — The lists to confirm: no screen

Phase 8 · [Plan home](README.md) · Prev: [8.9b, rules](p8-09b-counts.md) · Next: the screens of 8.8b, after 10.4 ·
Issue: [#173](https://github.com/denysLystopadskyy/lesson-planner/issues/173) (stays open for the screens)

**Merged** on 2027-01-01 at 15:12 UTC in
[#190](https://github.com/denysLystopadskyy/lesson-planner/pull/190) as squash commit
`89c073c`, and live at 15:14 UTC. The rules part is **closed**. It has no release steps for the
owner, because no screen uses the module. Shortened on 2027-01-01. Full text:
`89c073c:docs/plan/p8-08b-lists.md`.

**Changed on 2027-01-01 by batch [8.11](p8-11-cancel-rule.md):** `stepsOf` has the steps of the cancel
rule, `lessonLists` also gives the free lessons with no day, and `groupDeletionOf` says what is owed.

## Goal

Pure rules say which lessons wait to be confirmed, what "Mark all as completed" does, which steps one lesson can take,
which days "Lesson dates" locks, and what the question before a group is deleted names. The teacher sees no difference,
because nothing calls the rules yet.

**The split.** This is the rules part of batch 8.8b. The owner asked to do as much as possible in parallel, so the part
that needs no screen is built first. The screens stay in issue #173.

## What landed

- `shared/planner/lesson-lists.ts`: `startOfConfirming`, `hasEnded`, `lessonLists`, `completeAll`,
  `stepsOf`, `lockedDays` and `groupDeletionOf`. The plan's block "Names that several batches share"
  holds the types. Only `app/src/lesson-lists.test.ts` imports the module.
- Data rules DM-43 and DM-44 in [data-modeling.md](../../.claude/context/data-modeling.md).
- Review Focus 4 of the [plan](../superpowers/plans/2026-12-17-lesson-tracking.md) is reworded: a
  lesson ends in its own time zone.

## The rules and their sources

The [design of 2026-12-17](../superpowers/specs/2026-12-17-lessons-and-week-view-design.md), the
[redesign](../superpowers/specs/2026-12-31-app-redesign-design.md), Part 2, and the approved demo
on [issue #179](https://github.com/denysLystopadskyy/lesson-planner/issues/179). The owner was not
asked. Where the specs say nothing, the call is the builder's and is marked **(builder)**.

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

## Test conditions

All in `app/src/lesson-lists.test.ts`, component testing. 303 coverage items, all covered. The
full text holds the techniques.

| ID  | Test condition                 | Items |
| --- | ------------------------------ | ----- |
| C1  | Which list a lesson is in      | 23    |
| C2  | Whether a lesson has ended     | 42    |
| C3  | The start of confirming        | 27    |
| C4  | The order of a list            | 8     |
| C5  | Mark all as completed          | 10    |
| C6  | The steps of one lesson        | 176   |
| C7  | The locked days                | 10    |
| C8  | The question before a deletion | 7     |

## Fault seeding, checks and review

- The builder put 95 faults into the module, each alone, and all are caught by the tests at the head.
- The review of #190, by an independent reader, found no blocker. It found two faults that no test
  caught; each has a test now (`68f55cf`). The one fix round changed tests, comments and records, and
  no rule.
- `checks` and `tdd-evidence` were green on the merged head `28a16d7`
  ([issue #173](https://github.com/denysLystopadskyy/lesson-planner/issues/173)).
- `test:unit` 3006 passed, 12 skipped. This batch changed no end-to-end spec.
- **Not verified:** nobody has seen the lists on a screen. Node ran the tests; no browser has run the
  module.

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

**The way back:** `git revert` of #190; nothing is stored.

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
