# Batch 8.9b, rules — The counts of a month: no screen

Phase 8 · [Plan home](README.md) · Prev: [8.9a](p8-09a-amounts.md) · Next: the screens of 8.9b, after 10.4 ·
Issue: [#180](https://github.com/denysLystopadskyy/lesson-planner/issues/180) (stays open for the screens)

**Merged** on 2027-01-01 at 13:25 UTC in
[#188](https://github.com/denysLystopadskyy/lesson-planner/pull/188) as squash commit
`fae0510`, and live at about 13:27 UTC. The rules part is **closed**. It has no release steps
for the owner, because no screen uses the module. Shortened on 2027-01-01. Full text:
`fae0510:docs/plan/p8-09b-counts.md`.

**Replaced on 2027-01-01 by batch [8.11](p8-11-cancel-rule.md):** the counts below are those of the first version. The
counts of today are DM-40 in [data-modeling.md](../../.claude/context/data-modeling.md).

## Goal

Pure rules give, for one group and one month, how many lessons were given, cancelled in time, cancelled late and
rescheduled, and how many still wait for a new date. The teacher sees no difference, because nothing calls the rules yet.

**The split.** This is the rules part of batch 8.9b. The owner asked to do as much as possible in parallel, so the part
that needs no screen is built first. The screens of 8.9b stay in issue #180: both money figures and the counts on the
page of a group.

## What landed

- `shared/planner/counts.ts`: `countsOf(lessons, groupId, month)`, with the counts `given`,
  `cancelledInTime`, `cancelledLate`, `rescheduled` and `waiting`. The plan's block "Names that
  several batches share" holds the types. Only `app/src/counts.test.ts` imports the module.
- The data rules are in [data-modeling.md](../../.claude/context/data-modeling.md).

## The rules and their sources

The [redesign](../superpowers/specs/2026-12-31-app-redesign-design.md), Part 3, "Counts for
statistics", and the [design of 2026-12-17](../superpowers/specs/2026-12-17-lessons-and-week-view-design.md).
The owner was not asked.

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

## Test conditions

All in `app/src/counts.test.ts`, component testing. 89 coverage items, all covered. The full
text holds the techniques.

| ID  | Test condition                              | Items |
| --- | ------------------------------------------- | ----- |
| C1  | Which count a lesson is in                  | 29    |
| C2  | The counts after each step                  | 22    |
| C3  | The month is the charged month              | 13    |
| C4  | Nothing to count                            | 3     |
| C5  | The counts fit the payment message          | 10    |
| C6  | The counts agree with the money of 8.9a     | 8     |
| C7  | Every lesson counts, whatever else it holds | 4     |

## Fault seeding, checks and review

- The builder put in 38 faults, each alone, and all are caught by the tests at the head. The first
  runs had survivors, and new tests closed them.
- The review of #188, by an independent reader, found no blocker. Its two surviving mutants and one
  result that depended on the day of the run have tests now.
- `checks` and `tdd-evidence` passed on head `bf5ad17` (run 53135676841, 2027-01-01).
- `test:unit` 2693 passed, 12 skipped; `test:e2e` 425 passed, 11 skipped.
- **Not verified:** nobody has seen the counts on a screen. Node ran the tests; no browser has run
  the module.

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

**The way back:** `git revert` of #188; nothing is stored.

## TDD log

| Step  | Commit    | Command                                 | Result                                                                                                                   |
| ----- | --------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Red   | `3a3a4b7` | `npx vitest run app/src/counts.test.ts` | fails with: `not implemented` (81 failed; the one that passes counts the cells of the table)                             |
| Green | `4a997b6` | `npx vitest run app/src/counts.test.ts` | passes (82)                                                                                                              |
| Test  | `2bcdeb5` | `npx vitest run app/src/counts.test.ts` | Characterization of rules that were right already (C7). Passes at once (85); each new test fails on its own seeded fault |
| Test  | `bccc5f3` | `npx vitest run app/src/counts.test.ts` | Characterization (C3). Passes at once (86); the changed and new tests fail on the two faults that survived               |
| Test  | `4123203` | `npx vitest run app/src/counts.test.ts` | Review of #188 (C1, C2, C7). Passes at once (90); each new test fails on its own seeded fault                            |
