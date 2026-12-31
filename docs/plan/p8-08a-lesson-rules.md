# Batch 8.8a — The rules to confirm, cancel, postpone, move and undo a lesson

Phase 8 · [Plan home](README.md) · Prev: [8.7](p8-07-lesson-times.md) · Next: 8.8b (the screens,
[#173](https://github.com/denysLystopadskyy/lesson-planner/issues/173), no page yet) · Issue:
[#126](https://github.com/denysLystopadskyy/lesson-planner/issues/126)

## Goal

The rules of a lesson's life exist as pure code with tests. "Use the saved version" after a
conflict no longer leaves half of a change behind. The teacher sees no difference: no screen
calls the new rules yet.

## Test basis

- The [design of 2026-12-17](../superpowers/specs/2026-12-17-lessons-and-week-view-design.md):
  "Cancelling: who pays", "The life of a lesson", "The payment message", "Two devices". It is
  binding for the rules.
- The [redesign note of 2026-12-31](../superpowers/specs/2026-12-31-app-redesign-design.md),
  Part 2. It decides only which screens will call the rules.
- [Issue #126](https://github.com/denysLystopadskyy/lesson-planner/issues/126) with its
  comments, and the plan, section 8.8a.
- DEF-052 to DEF-055 and DEF-071 in the [registry](def-registry.md).
- DM-5, DM-15, DM-18, DM-33 and DM-34 in
  [data-modeling.md](../../.claude/context/data-modeling.md).

### Question 1: where is a step refused that the design does not list?

**In the app only.** The design can be read two ways, so the owner was asked on a question card.

- "Every other combination is refused." It does not say where.
- "The browser calculates the saved price of a completed lesson. The server checks the form of
  the data, not the arithmetic: it is her own data."
- Keep mine, when the other device changed the same item: "My version replaces it". So a stored
  lesson may go from any state to any state in one save.
- The split comment on issue #126 says "in shared code and the API".

**The owner's answer on 2026-12-31, word for word:** "In the app only (Recommended)". The option
said: "The shared rules refuse the step before anything changes on screen, so nothing wrong is
sent. The server keeps today's checks: valid fields, one active lesson per group and day, a move
points to one lesson of the same group. […] No live route changes in this batch."

### Question 2: what is "late"?

**Her answer decides. The code only proposes one.** The design is clear, so nobody was asked:

- "The app selects yes or no from the time now. She can change it, because she may enter a
  cancellation later than it happened. For a lesson with no time she chooses."
- "Exactly 24 hours before is **not** late." "The 24 hours are fixed."

What follows:

- The step `cancel` takes `stillPaid`, her answer. The rule never looks at the clock for it.
- `isLateCancel(lesson, now)` gives the proposed answer: yes, no, or `null` when it cannot say.
  The tests at 23:59, 24:00 and 24:01 are tests of the proposal.
- A lesson with no start time gives `null`: she chooses.
- A time zone matters: the start is the local time in the zone of the lesson.
- **24 hours are hours that pass (the builder's call).** On the day after a clock change, 24
  hours before 17:00 is 16:00 or 18:00 on the clock. The design says "24 hours", not "the same
  time the day before". It changes only which answer is selected first.

## Existing solutions

| Question                                    | Looked at                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Chosen                                                                                                                                                                                                  |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A state machine                             | [XState](https://stately.ai/docs/xstate/v6/why-state-machines); its author's ["You don't need a library for state machines"](https://dev.to/davidkpiano/you-don-t-need-a-library-for-state-machines-k7h); [a comparison](https://swizec.com/blog/reader-question-usereducer-or-xstate/)                                                                                                                                                                    | A pure function over a small table. There are 5 states and no timers, no side effects and no nested states, which is what the library is for. The project's reducers have the same shape                |
| A conflict on rows that point to each other | [Dexie Cloud](https://dexie.org/docs/cloud/consistency): a transaction is synced as one unit, all or nothing. [ElectricSQL](https://legacy.electric-sql.com/docs/reference/integrity): "compensations" repair a link whose target is gone. [Salesforce Mobile SDK](https://developer.salesforce.com/docs/platform/mobile-sdk/guide/entity-framework-sync-related.html): a parent and its children are synced together. Read in search results, not in full | Both ideas. Changes that belong together are already sent as one unit (`unitsOf`, batch 8.5). What is dropped is now repaired by following the links (a compensation). No library fits our `409` answer |
| A local time as a moment                    | `Temporal.ZonedDateTime`: in Chrome 144 and Firefox 139, [not in stable Safari](https://caniuse.com/temporal), and not in Node 24, which the project runs. [temporal-polyfill](https://www.npmjs.com/package/temporal-polyfill): about 20 kB compressed                                                                                                                                                                                                    | One small function on `Intl`, with the rule that `Temporal` calls "compatible". 20 kB for one proposed answer is too much. Replace it when Safari and Node have `Temporal`                              |

## Design

### The rules (`shared/planner/lesson-life.ts`)

`applyAction(planner, lessonId, action, now)` gives the lessons after a step, or the reason of
the refusal. It changes nothing in place and reads no clock.

| Step         | From               | Refused when                                                                 | Leaves behind                                                                                                         |
| ------------ | ------------------ | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `add`        | (none)             | The day has an active lesson of the group                                    | A planned lesson, charged in the month of its day                                                                     |
| `changeTime` | planned            | The group has no usual time (rule of batch 8.7)                              | The new start time                                                                                                    |
| `complete`   | planned            | The date is after today; the group has no number of participants             | `completed`, the moment, and price × participants of now                                                              |
| `cancel`     | planned            | Still paid, and the group has no number of participants                      | `cancelled`; still paid: the moment and the amount too                                                                |
| `postpone`   | planned            | —                                                                            | `postponed`                                                                                                           |
| `move`       | planned, postponed | The new day has an active lesson of the group                                | `moved`, and a new planned lesson with the start time that the caller passes, **charged in the month of the old one** |
| `remove`     | planned            | —                                                                            | The lesson goes. A lesson that had moved to it becomes `postponed`                                                    |
| `undo`       | the other four     | The day has an active lesson; for a move also: the new lesson is not planned | `planned`; the saved amount goes; for a move the new lesson goes                                                      |

Every other pair of state and step is refused.

**Builder's calls**, changeable by the owner:

- The saved price is the price of the month that the lesson is **charged** in (the design, "The
  amounts").
- The new lesson of a move takes the length of its **group** and the zone of the **account**, as
  every new planned lesson does (DM-34).
- A postponed lesson can get its own old day again, because the table asks only for a day with
  no active lesson. A planned lesson cannot move to its own day: it holds that day itself.
- "The old day has no active lesson" does not count the new lesson of the move that is undone,
  because that lesson goes.
- The refusals are codes, not sentences. The words belong to 8.8b.
- `add` and `remove` are steps too, although the plan's sketch had only the other six. They are
  rows of the table.

### The redesign note against the life table

No conflict was found. Each line that the note needs is served:

| Line of the note                                                                          | Served by                                                                                 |
| ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| "A drop on another day and another time is a **Move** with the time of the drop"          | `move` takes `startTime`                                                                  |
| "In month view, and in the panel at first, a moved lesson keeps its time"                 | The caller passes the time of the lesson                                                  |
| "another time on the same day is **Change the start time**"                               | `changeTime`; a move of a planned lesson to its own day is refused                        |
| "Given, move, a new time and an added lesson happen at once", with **Undo**               | `undo` for given and move; a second `changeTime` for a time; `remove` for an added lesson |
| "a lesson of a group with no usual time cannot get a time of its own" (rule of batch 8.7) | `changeTime`, `move` and `add` refuse a **new** time. A moved lesson may keep its time    |

The last line needs a word. The row "Change time" of the life table has no condition ("—"). The
condition comes from the [editor design](../superpowers/specs/2026-12-31-group-editor-design.md)
that the owner approved on 2026-12-31, and the week has it already (`canChangeTime`). The rule
has it now too, so that a drag cannot go around it.

### "Use the saved version" on a whole unit (`app/src/use-saved.ts`)

A move is one change of two lessons. When one of the two goes back to its saved value, the other
one must fit it. The repair starts at each lesson whose change is dropped and follows the links:

1. The lesson takes its saved value, or goes when it was never saved.
2. Its saved move needs its target: the target comes back. Another unsaved move to that target ends.
3. A saved lesson that had moved to it goes back too, so that one lesson does not count twice.
4. The new lesson that **my** dropped move made goes, when nothing else moves to it.
5. My move to a lesson that is gone ends: a saved lesson goes back to its saved value, a new one
   is planned again.
6. One active lesson for each group and day: the saved one stays, and my unsaved one goes back
   or goes.

An unsaved change that none of these rules touches stays, for example a move to a lesson that is
still there (DEF-054).

**DEF-071.** When a group goes back to its saved version, a lesson goes back too if it still has
the usual time or length that my dropped change gave it. **A time that she set by hand stays,
and is sent.** One case cannot be told apart: a time set by hand that equals the new usual time.
A lesson that was never saved takes the usual values of the saved group. When the time zone goes
back, every lesson goes back to its saved zone; a lesson gets its zone in no other way.

### The month a lesson is charged in (`app/src/message.ts`)

- `isCharged`: planned, completed, postponed, and cancelled late. A moved lesson does not count,
  because its new lesson carries the same charged month.
- `paymentMessageOf` writes the message of a month from the planner's lessons.
- **The app does not call it yet.** The message that the teacher copies still comes from
  `generateMonthlyPaymentMessage`, whose result does not change. The two differ only for a
  planner with cancelled, postponed or moved lessons, and no screen can make one. The call is in
  `App.tsx`, which this batch must not change. **8.8b must switch it before its first button
  writes a state.**

## UI research, demo and approval

**No UI change.** No `.tsx` file, no CSS module, no `styles.css` and no pixel baseline changes.
The fix of DEF-071 (and of DEF-052 to DEF-055) is a defect fix that changes no look and no flow:
the conflict dialog has the same words and buttons.

## Product risks

| Risk                                                                                                                                                                                                | Likelihood | Impact | Risk level | Effect on testing                                                                                                                          |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------ | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| R1 — the payment message changes. It is the one feature the teacher uses                                                                                                                            | 1          | 3      | 3 medium   | A `Test:` commit before the code; differential testing on random planners; the golden e2e file; a release step                             |
| R16 (new) — **the fix of DEF-071 changes live behaviour.** "Use the saved version" after a conflict on a group can happen on production since batch 8.7. A wrong repair drops an edit that she made | 1          | 3      | 3 medium   | Decision table on what goes back and what stays; a property against the real server; a release step that says what one person cannot check |
| R17 (new) — a rule loses an amount or charges a lesson twice, and the screens of 8.8b show it                                                                                                       | 2          | 3      | 6 high     | All transitions; decision tables; a sum that must not change; fault seeding                                                                |

The ratings are the builder's. The owner has not rated them.

## Entry criteria

- [x] Batch 8.7 is merged (`4eba791`), and its closing records too (`bcb2d40`).
- [x] The test basis is written down, and both questions are answered.
- [x] This batch can pass its own exit criteria with only what it ships: every criterion below is
      met by component or component integration tests. Those that need a screen moved to 8.8b.

## Issue #126, "Done when": what is met here

| Line                                                                                                      | Met here                                                                                        | Moves to 8.8b (#173)                                                          |
| --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| No lesson is completed without her                                                                        | Component testing: only the step `complete` gives `completed` (C3); no code of the app calls it | System testing: only her click completes a lesson; time alone changes nothing |
| If the participants cancel less than 24 hours before, the lesson stays paid. Exactly 24 hours is not late | Component testing: the proposal (C5) and what each answer leaves behind (C4)                    | System testing: the question, its selected answer, and that she can change it |
| A lesson the teacher postpones is charged once, in its first month: 8 lessons at 500 stay 4,000           | Component testing (C7, C8)                                                                      | System testing: the message on screen. `App.tsx` must call `paymentMessageOf` |
| Every combination that the design does not list is refused                                                | Component testing, all transitions (C3). In the app only (owner)                                | System testing: a step that is not allowed is not offered                     |

### What issue #126 lists and this batch does not do

The issue's comments were written before the split. The task of this batch names five defects.
The app still writes no move and no state, so none of these can happen before 8.8b. **Each one
must be done before the first button of 8.8b writes a state:**

- **DEF-050 and DEF-051:** a `400` instead of a `409`. Both are on the server or in "keep mine".
  An earlier comment on the issue says they come first; the split comment and the plan name only
  the five. They stay open and pinned.
- **A database rule for DEF-046.** It needs a migration. The server check stays.
- **The five conditions from the review of batch 8.6b:** the calendar editor deletes a completed
  lesson without a word; the same for deleting a date or a group; a month whose lessons are all
  not held loses its price; "keep mine" on a taken day resets a completed lesson of the other
  device; a version 1 backup file resets every field that it cannot hold.
- `withScreenGroups` must use the rule of `remove`, so that a lesson whose new day is unticked
  becomes postponed.

## Test conditions

CT is component testing, CIT is component integration testing (the browser modules against the
real server code on PGlite). All are functional and black-box.

| ID  | Test condition                                                                                        | Test level | Technique                                           | Coverage items | File |
| --- | ----------------------------------------------------------------------------------------------------- | ---------- | --------------------------------------------------- | -------------- | ---- |
| C1  | The payment message of a planner with only planned lessons is the text of today                       | CT, CIT    | characterization: examples and differential testing | TODO           | TODO |
| C2  | "Use the saved version" on a move, on a followed usual time and on a followed zone leaves no half     | CT, CIT    | decision table testing, error guessing              | TODO           | TODO |
| C3  | Every state × every step                                                                              | CT         | state transition testing, all transitions           | TODO           | TODO |
| C4  | The condition and the result of each row of the life table                                            | CT         | decision table testing                              | TODO           | TODO |
| C5  | The proposed answer to "late?"                                                                        | CT         | 3-value BVA                                         | TODO           | TODO |
| C6  | A local time as a moment, with both clock changes                                                     | CT         | 3-value BVA                                         | TODO           | TODO |
| C7  | Which lesson is charged, and in which month                                                           | CT         | decision table testing                              | TODO           | TODO |
| C8  | A move changes no month and no sum                                                                    | CT         | metamorphic testing, scenario-based testing         | TODO           | TODO |
| C9  | The server accepts the result of every step                                                           | CIT        | scenario-based testing                              | TODO           | TODO |
| C10 | Two devices with random steps: after "use the saved version" no save is refused, no lesson is doubled | CIT        | random testing (property)                           | TODO           | TODO |

## Tasks

- [ ] Pin the payment message (`Test:`).
- [ ] The five defects: Red, Green.
- [ ] The rules of a lesson's life: Red, Green.
- [ ] The charged month: Red, Green.
- [ ] The rules and the repair against the real server; fault seeding.
- [ ] Records.

## TDD log

TODO
