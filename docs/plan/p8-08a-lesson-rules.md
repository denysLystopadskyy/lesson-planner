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

No line of the note asks for a rule that the approved table forbids, so no rule was changed. Each
line that the note needs is served. **Undo of a move has three limits that 8.8b must show**, because the note gives
every move an **Undo** bar. All follow the table:

- A lesson that was **postponed** and then moved is **planned** after the undo, not postponed.
- The undo is **refused** (`day-taken`) when the old day has another active lesson by then.
- The undo is **refused** (`new-lesson-not-planned`) when the new lesson is no longer planned: she marked it
  as given, cancelled or postponed it, or moved it on. She must undo that step first.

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
4. The new lesson that **my** dropped move made goes, when nothing else moves to it. After "Keep this
   screen" on a taken day, that is the other device's lesson with my values: it gets its own values back.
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
  `generateMonthlyPaymentMessage`, whose result does not change. The call is in `App.tsx`, which this
  batch must not change. **8.8b must switch it before its first button writes a state.**
- **Where the two differ:** a planner with cancelled, postponed or moved lessons, which no screen can
  make yet; and a month that has lessons but **no price of its own**. The old function has no message
  for such a month. The new one takes the price of the group (the builder's call). The calendar always
  gives such a month a price, but "Add lesson" of the redesign may not.
- Searched on 2026-12-31: `applyAction`, `isLateCancel`, `chargedLessons` and `paymentMessageOf` are
  named only in their own modules and in tests. No screen, store or server file uses them.

## UI research, demo and approval

**No UI change.** No `.tsx` file, no CSS module, no `styles.css` and no pixel baseline changes.
The fix of DEF-071 (and of DEF-052 to DEF-055) is a defect fix that changes no look and no flow:
the conflict dialog has the same words and buttons.

## Product risks

| Risk                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Likelihood | Impact | Risk level | Effect on testing                                                                                                                                                                                                     |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------ | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1 — the payment message changes. It is the one feature the teacher uses                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | 1          | 3      | 3 medium   | A `Test:` commit before the code; differential testing on random planners; the golden e2e file; a release step                                                                                                        |
| R16 (new) — **the repair changes live behaviour.** "Use the saved version" can be pressed on production today. Three things change there: (1) DEF-071, the lessons that followed **her** new usual time, length or time zone go back; (2) a date that she took off and put on again, while another device changed that lesson: the saved lesson keeps the day and her new one goes, where a second question or a refused save came before; (3) a lesson date that she added takes the usual time and length of the saved group, **also when she only renamed the group** and the other device changed the usual values. A wrong repair would drop an edit of hers. "Keep this screen" does not change | 1          | 3      | 3 medium   | Decision table on what goes back and what stays; properties against the real server; **the old and the new code compared on 1,486 conflicts of today's edits**; a release step that says what one person cannot check |
| R17 (new) — a rule loses an amount or charges a lesson twice, and the screens of 8.8b show it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | 2          | 3      | 6 high     | All transitions; decision tables; a sum that must not change; fault seeding                                                                                                                                           |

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
- **The five conditions from the review of batch 8.6b:** the calendar editor deletes a completed
  lesson without a word; the same for deleting a date or a group; a month whose lessons are all
  not held loses its price; "keep mine" on a taken day resets a completed lesson of the other
  device; a version 1 backup file resets every field that it cannot hold.
- `withScreenGroups` must use the rule of `remove`, so that a lesson whose new day is unticked
  becomes postponed.
- `App.tsx` must take the payment message from `paymentMessageOf`, and the month rows must count the
  charged lessons.
- **Earlier, in batch 10.4:** a month with no price of its own ("The month a lesson is charged in"). The approved
  plan gives 10.4 **Add lesson** and **Payment messages**, before 8.8b. "Add lesson" can make such a month, and the old
  function has no message for it. So 10.4 must use `paymentMessageOf`, or give the month a price.
- **DEF-080:** "Keep this screen" on a lesson that the other device **moved** leaves the other device's new
  lesson, so one lesson becomes two. The conflict does not show that lesson, so the screen cannot remove it:
  the answer of the server must carry it, as DEF-051 needs too.
- **DEF-081:** "Keep this screen" on a taken day, and then "Use the saved version" of the other device's lesson:
  the lesson that she had moved stays "moved" to it and is charged in no month.
- The **Undo** of a move has three limits ("The redesign note against the life table"): it gives `planned` also
  for a lesson that was postponed; it is refused when the old day is taken; it is refused when the new lesson is no
  longer planned.

Not a condition: **a database rule for DEF-046.** It needs a migration, and the server check does the
work.

## Test conditions

CT is component testing, CIT is component integration testing (the browser modules against the
real server code on PGlite), ST is system testing. All are functional and black-box.

| ID  | Test condition                                                                                                                                                                                                           | Test level | Technique                                                                                  | Coverage items                                                                                                                                                              | File                                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| C1  | The payment message of a planner with only planned lessons is the text of today, for the function that the app calls and for the new one                                                                                 | CT         | Characterization: equivalence partitioning and differential testing                        | 6: 4 kinds of month; 2 properties on 200 random planners                                                                                                                    | `api/planner-message.test.ts`                                                           |
| C2  | "Use the saved version" on a move, on a followed usual time and on a followed zone leaves no half behind; neither choice deletes a lesson of the other device that she never saw                                         | CT, CIT    | Decision table testing, error guessing                                                     | 40: 16 rules for moves and days, 3 for two answers in a row, 10 for usual values and the zone, the 9 tests that were pinned, 2 for a lesson taken off while the save is out | `app/src/use-saved.test.ts`, `app/src/planner-sync.test.ts`, `api/planner-sync.test.ts` |
| C3  | Every state × every step                                                                                                                                                                                                 | CT         | State transition testing, all transitions                                                  | 48: 12 allowed and 28 refused cells; 8 steps on a lesson that is not there                                                                                                  | `app/src/lesson-life.test.ts`                                                           |
| C4  | The condition and the result of each row of the life table                                                                                                                                                               | CT         | Decision table testing; 3-value BVA on the date; differential testing with the time dialog | 83                                                                                                                                                                          | `app/src/lesson-life.test.ts`                                                           |
| C5  | The proposed answer to "late?"                                                                                                                                                                                           | CT         | 3-value BVA                                                                                | 15: 24:01, 24:00 and 23:59 on 4 lessons (a common day, both days of a clock change, another zone); after the start; no time; an unknown zone                                | `app/src/lesson-life.test.ts`                                                           |
| C6  | A local time as a moment                                                                                                                                                                                                 | CT         | Equivalence partitioning on the zone; 3-value BVA on both clock changes                    | 16                                                                                                                                                                          | `app/src/clock.test.ts`                                                                 |
| C7  | Which lesson is charged, and in which month                                                                                                                                                                              | CT         | Decision table testing, equivalence partitioning                                           | 10                                                                                                                                                                          | `app/src/message-charged.test.ts`                                                       |
| C8  | A postponed or moved lesson changes the cost of no month                                                                                                                                                                 | CT         | Scenario-based testing (the design's example); metamorphic testing on random planners      | 5: 4 scenarios; 1 property, 300 walks that reach all 7 kinds of step                                                                                                        | `app/src/message-charged.test.ts`                                                       |
| C9  | The server accepts the result of every step                                                                                                                                                                              | CIT        | Scenario-based testing                                                                     | 17 steps of one lesson, each saved and read back                                                                                                                            | `api/planner-life.test.ts`                                                              |
| C10 | Two devices with random steps. "Use the saved version": no save is refused, and no lesson becomes two. "Keep this screen" and then "Use the saved version": the same, and no lesson of the other device keeps her values | CIT        | Random testing                                                                             | 2 properties, 150 cases each; random testing has no coverage criterion                                                                                                      | `api/planner-life.test.ts`                                                              |
| C11 | DEF-071 in two windows, the path that is live                                                                                                                                                                            | ST         | Scenario-based testing                                                                     | 1                                                                                                                                                                           | `e2e/features/use-saved-usual-time.spec.ts`                                             |

## Tasks

- [x] Pin the payment message (`Test:`).
- [x] The five defects, and DEF-078: Red, Green.
- [x] The rules of a lesson's life: Red, Green.
- [x] The charged month: Red, Green.
- [x] The rules and the repair against the real server; fault seeding.
- [x] Records.

## TDD log

| Step     | Commit               | Command                                                                                          | Result                                                                                                                                                                                                                                          |
| -------- | -------------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Test     | `7e8f254`            | `npx vitest run api/planner-message.test.ts`                                                     | C1, characterization. Passes on the code of `e41744a`; four seeded faults are caught                                                                                                                                                            |
| Red      | `f60996a`            | `npx vitest run app/src/use-saved.test.ts app/src/planner-sync.test.ts api/planner-sync.test.ts` | fails with: `ApiError: a lesson moves to a lesson that is not in its group` (29 failed: the 9 that were pinned and 20 new ones). The other four new tests pass at once: they say what must stay                                                 |
| Green    | `970d1a7`            | the same                                                                                         | passes                                                                                                                                                                                                                                          |
| Refactor | `59b717b`            | `npx vitest run app/src/lesson-times.test.ts`                                                    | `todayIn` moves to `shared/`; passes                                                                                                                                                                                                            |
| Red      | `2d6df72`            | `npx vitest run app/src/clock.test.ts app/src/lesson-life.test.ts`                               | fails with: `not implemented` (154 failed; the one that passes counts the cells of the table)                                                                                                                                                   |
| Green    | `3a7679e`            | the same                                                                                         | passes                                                                                                                                                                                                                                          |
| Red      | `24b5fd8`            | `npx vitest run app/src/message-charged.test.ts api/planner-message.test.ts`                     | fails with: `not implemented` (16 failed)                                                                                                                                                                                                       |
| Green    | `c4e72d7`            | the same                                                                                         | passes                                                                                                                                                                                                                                          |
| Test     | `468e3c8`, `97d2d07` | `npx vitest run api/planner-life.test.ts`                                                        | C9 and C10. C10 fails on `planner-sync.ts` of `e41744a` (one lesson became two)                                                                                                                                                                 |
| Test     | `dbc401b`            | `npx playwright test e2e/features/use-saved-usual-time.spec.ts`                                  | C11. Fails on `planner-sync.ts` of `e41744a`: the lessons show 18:00, not 17:00                                                                                                                                                                 |
| Red      | `3502120`            | `npx vitest run app/src/planner-sync.test.ts`                                                    | fails with: `AssertionError: expected [ { …(12) } ] to deeply equal [ { …(12) }, { …(12) } ]` (1 failed). It passes on `e41744a`: the first Green of this branch had broken it                                                                  |
| Green    | `1a179ba`            | the same                                                                                         | passes                                                                                                                                                                                                                                          |
| Test     | `67d03b7`            | `npx vitest run app/src/use-saved.test.ts api/planner-life.test.ts`                              | C10 also edits while the save is out; a date taken off and put on again                                                                                                                                                                         |
| Red      | `7d9f461`            | `npx vitest run app/src/use-saved.test.ts`                                                       | Fix round 1. fails with: `AssertionError: expected [ { …(12) }, { …(12) }, { …(12) } ] to deeply equal [ { …(12) }, { …(12) } ]` (2 failed). The new test "I only renamed the group" passes at once: it covers behaviour that `970d1a7` brought |
| Green    | `d0fd36c`            | the same                                                                                         | passes                                                                                                                                                                                                                                          |
| Test     | `6288fac`            | `npx vitest run api/planner-life.test.ts app/src/message-charged.test.ts`                        | C10, second property; the February test of C8 reaches February                                                                                                                                                                                  |
| Test     | `5aee4c5`            | `npx vitest run api/planner-sync.test.ts`                                                        | Round 2. DEF-081, pinned with `it.skip`. Without the skip it fails with `expected { …(12) } to deeply equal { …(12) }`: the lesson is still `moved`, not `planned`                                                                              |

## Acceptance criteria

- [x] **Given** a planner that holds only planned lessons, **when** she copies a payment message,
      **then** it is the text of before this batch, byte for byte.
- [x] **Given** two windows, and a group renamed in the first, **when** she changes the usual time in
      the second and takes the saved version, **then** the group and its lessons have the old time.
- [x] **Given** 8 lessons at 500 in one month, **when** the teacher postpones one and gives it a day
      in the next month, **then** the first month costs 4,000 and the next month nothing for it.
      Shown on the rules, not on a screen.

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`, `check:pii`,
      `test:unit`, `test:e2e` exit 0 in CI.
- [x] **The payment message is unchanged:** for a planner that holds only planned lessons it is the
      same text, byte for byte, before and after this batch (C1, and the golden e2e file).
- [x] Coverage: 243 / 243 coverage items.
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row: DEF-078 (fixed), DEF-079, DEF-080 and DEF-081 (open, pinned).
- [x] No `.tsx` file, no CSS module, no `styles.css`, no pixel baseline, no route, no migration and
      no server file changed. `npm run build:api` changes nothing.
- [x] Counts, on the builder's machine: `test:unit` 2387 passed and 12 skipped; `test:e2e` 398 passed and
      12 skipped.

## Confirmation and regression testing

- **Confirmation testing:** the nine skipped tests of DEF-052 to DEF-055 and DEF-071 run and pass.
  DEF-050 and DEF-051 stay skipped, and DEF-079, DEF-080 and DEF-081 are new pins.
- **What else could break:** every conflict dialog, because `resolve` changed. The suites of the save
  loop, the store and the two-tab specs cover it, and no expected result in them changed. The payment
  message, because its text is now filled in by a shared function: C1, `message.test.ts` and the golden
  file. "Today", because `todayIn` moved: `lesson-times.test.ts` and `week.test.ts`.

## Fault seeding

Each fault was put in alone, and the named tests were run. 4 + 37 faults, all caught by a component test.
The faults of C2 and C10 were repeated on the final code.

| Defect put in on purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Result                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Message (C1):** one lesson too many; the last `{{total}}` not filled; a message for a month with no lesson; the price of the group and not of the month                                                                                                                                                                                                                                                                                                                                                                             | 3, 3, 2 and 2 tests fail                                                                                                                                                                                     |
| **Use the saved version (C2), 14 faults:** a dropped move keeps its new lesson; a saved move does not get its target back; two moves to one lesson stay; the old lesson of a restored one stays undone; a move to a gone lesson stays; the day is not checked; the days of all groups count as one; a move to a lesson that stays is cut; a hand-set time goes back; a hand-set usual time goes back; the length stays; lessons of other groups follow; every lesson gets the saved zone; the lesson of the other device is not shown | 1 to 7 tests fail for each                                                                                                                                                                                   |
| **Keep this screen (C2), 1 fault:** the lesson of the other device is not shown when hers is gone                                                                                                                                                                                                                                                                                                                                                                                                                                     | 1 test fails                                                                                                                                                                                                 |
| **The life table (C3 to C5), 14 faults:** a step too many; a lesson of tomorrow can be completed; a lesson of today cannot; "today" in the zone of the lesson; the amount from the price of the group; a moved lesson charged in its new month; undo keeps the amount; undo ignores the day; undo of a move whose new lesson is given; undo keeps the new lesson; remove leaves the old lesson moved; exactly 24 hours is late; a late cancel saves no amount; a move gives a time in a group with none                               | 1 to 7 tests fail for each                                                                                                                                                                                   |
| **Moments (C6), 2 faults:** the offset after the change first; no look at the other side of the change                                                                                                                                                                                                                                                                                                                                                                                                                                | 2 and 4 tests fail                                                                                                                                                                                           |
| **Charged month (C7, C8), 3 faults:** postponed not charged; moved charged too; counted by the day                                                                                                                                                                                                                                                                                                                                                                                                                                    | 3, 6 and 5 tests fail                                                                                                                                                                                        |
| **Fix round 1, 3 faults:** a kept lesson keeps her values; a new lesson follows the saved group only when she changed the usual values; the amount from the price of the second month                                                                                                                                                                                                                                                                                                                                                 | 2, 1 and 1 tests fail                                                                                                                                                                                        |
| **The property (C10):** five of the faults of C2 again, seen only by the random walk                                                                                                                                                                                                                                                                                                                                                                                                                                                  | four are caught. **"The day is not checked" is not:** the walk does not add a lesson on the right day at the right moment in 150 cases. Four rules of C2 and the two tests of DEF-053 on the server catch it |

The second property of C10 catches the first fault of round 1. Its first form did not reach the case at all, so
it now counts the cases that do, and starts from the three steps that they need.

The first form of C10 missed two of these faults. Its random steps now start from a saved move, on
four days, and prefer moves and undos.

## Results

- **DEF-078 was found by reading `resolveOne`** beside the five defects, and is fixed here. It is the
  one of them that the server would not refuse: a lesson is charged twice, without a word.
- **The first repair broke "Keep this screen", and the tests did not see it.** She takes a date off
  while its save is out, and the day was taken elsewhere: the next save would have deleted the other
  device's lesson. No test had edits made while a save is out. An advisor's reading named the case; a
  test showed it (`3502120`). Now such edits are part of C10.
- **The old and the new `resolve` were compared by hand on today's edits** (dates off and on, one time,
  usual values, the zone, a rename; also while the save is out), against the real server code: 1,486
  conflicts, 359 with a difference. "Keep this screen": no difference. "Use the saved version": every
  difference is one of the three of risk R16. The date put on again is in 84 of them. In 38 a new lesson
  took the usual values of the saved group although she had not changed any. The comparison needs the
  old file, so it is not in the suite. It was run again after fix round 1, with the same 359.
- **The independent review found that DEF-078 was not fixed completely:** two answers in a row, first "Keep this
  screen", still made one lesson two. C10 had never answered "keep" first.
- **DEF-080 was found while that was fixed,** by letting C10 answer "keep" first. The code on `main` does
  the same. It is not contained: the repair needs a lesson that the conflict does not name.
- **C10 was run wider by hand,** with four other seeds each time: 4,800 cases in its first form, 3,600 from a
  saved move, and 3,600 with edits while the save is out. Both properties of its final form ran 1,600 cases each. No save was refused, no lesson became two.
  DEF-050 did not come up in these runs. **That is not a proof that it cannot.** The second reader of the review ran
  another mix of steps and got four `400` answers, all right after "Keep this screen" and the same in the old and the
  new code: three with the message of DEF-051 and one with the message of DEF-050.
- **C10 cannot see DEF-081:** its second property skips every lesson that another one has moved to, and in DEF-081 the
  other device's lesson is such a target. The second reader found the case.
- **Not verified:** anything on production; two real devices at the same time; Safari and Firefox
  (`Intl` is asked for the offset of a zone, and only Node and Chromium ran it).

## Release steps for the owner

The deployment happens with the merge. Use **your own account** and the **test group**. Write no price
and no message into an issue: the repository is public.

| #   | Test case                                                                                                                                               | Steps                                                                                                                                                                                                                                                                                                                                                                                                  | Expected result                                                                                                                        |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | **Before the merge:** keep one payment message                                                                                                          | 1. Open the site. 2. Open a group that has lessons in January. 3. In the row of January press **Copy Payment Message**. 4. Copy the text from the window that opens. 5. Paste it into a private note.                                                                                                                                                                                                  | The note holds the whole message                                                                                                       |
| R2  | **After the deployment:** the message is the same                                                                                                       | 1. Reload the site. 2. Copy the same message again, as in R1. 3. Paste it under the first one. 4. Compare month, number of lessons, total and text.                                                                                                                                                                                                                                                    | Both texts are equal                                                                                                                   |
| R3  | The planner opens and saves                                                                                                                             | 1. Open the test group. 2. Change its name and save. 3. Reload the page.                                                                                                                                                                                                                                                                                                                               | The new name is there. The top of the page says "Saved" with a time                                                                    |
| R4  | "Use the saved version" takes back a whole edit (DEF-071). Needs a test group with a usual time and a lesson with that time in this week or a later one | 1. Open the site in **two windows side by side**. Keep both visible. 2. In the left window rename the test group and save. Wait for "Saved". 3. Do **not** reload the right window. Open the test group there, press **Edit**, change its usual time and save. 4. The right window asks "Changed on another device". Press **Use the saved version**. 5. Look at the lessons of the group in the week. | The group has the new name and the **old** usual time. Its lessons have the **old** time too. Before this batch they kept the new time |

**What one person with one device can check:** R1 to R4. Two windows are two devices for the server, so
R4 is the real case of DEF-071. The same two windows can also show the other two changes of risk R16; they are
rare, and tested, so they are not steps here.

**What nobody can check on production yet:** DEF-052 to DEF-055 and DEF-078, the life table, the 24
hours and the charged month. No screen can move, cancel, postpone or confirm a lesson. They are checked
by the tests of this page, and on screen in 8.8b.

**The way back:** `git revert` of the pull request. Nothing stored changes its form, so a revert is
safe at any time before 8.8b.

## Merge order and dependencies

Depends on 8.7. Deployable: yes. No route, table or screen changes, and the message that the teacher
copies is the same text. 8.8b needs this batch.
