# Batch 8.12 — This lesson, or this and all later ones: the rules, no screen

Phase 8 · [Plan home](README.md) · Prev: [8.11](p8-11-cancel-rule.md) · Next: 8.13, the screens
([#200](https://github.com/denysLystopadskyy/lesson-planner/issues/200)) · Issue:
[#199](https://github.com/denysLystopadskyy/lesson-planner/issues/199)

**Status: in review.** Both fix rounds are done (2027-01-02). Round 1 followed two independent reviews of `08bbb7c`. Round 2 followed a
re-check of `f1b2d08` with no blocker, and changed documents only.

## Goal

The app knows how one change reaches a lesson and all later ones of the same group and weekday: a new weekday, a new time, or a
removal. No schedule change alters a payment message. Two devices lose no lesson that keeps its id. The teacher sees no difference: no screen
uses the new rules.

## Test basis

- The approved [design](../superpowers/specs/2027-01-02-calendar-like-lessons-design.md): "Part 1", "Worked example", "Data",
  "Drafts of the data rules" and "Two devices".
- The batch entry 8.12 in the [plan](../superpowers/plans/2026-12-17-lesson-tracking.md).
- The [cancel rule](../superpowers/specs/2027-01-01-teacher-cancel-rule-design.md) and its code of batch [8.11](p8-11-cancel-rule.md).
- The rule of batch [8.8a](p8-08a-lesson-rules.md) in [state-management.md](../../.claude/context/state-management.md): "Use the saved
  version" drops a whole edit.

## Existing solutions

[RP-19](../research/rp19-calendar-like-lessons.md) compared calendars, lesson products, the iCalendar rule and two libraries. The
result: this app stores each lesson, so "later" is a list of rows, and no library is needed. Inside the project the batch uses what
exists: `applyAction` for a late lesson, `isLateCancel` for the 24 hours, and `withoutDropped` for a conflict.

## UI research, demo and approval

No UI change. The screens are batch 8.13, with a demo first.

## Questions that the design left open

Questions 2 to 6 have the safest reading: no payment changes, and no lesson is lost. **The owner answered questions 1 and 7 on a question
card on 2027-01-02:**

- **Question 1 (DEF-099): "Repair it in 8.8b (Recommended)".** The option said: "The rule of your newer card wins: a conflict never removes a paid lesson. The repair is built and tested in batch 8.8b, before its first button that moves a lesson, together with three related defects (DEF-051, DEF-081, DEF-094)."
- **Question 7: "Her screen stays (Recommended)".** The option said: "As built: her new lesson stays on 1 July, and the phone's lesson goes back to Tuesday 29 June. June has 5 lessons and UAH 1,250, July 1 lesson and UAH 250. No lesson is lost. The usual day stays Thursday, and the dialog of batch 8.13 must tell her that one lesson went back." This is an answer for that case only.

1. **"Keep this screen" when the new day of a move is taken (DEF-099).** A move makes a new lesson. The approved design of 2026-12-17
   says that the other device's lesson takes the values of a new lesson. That is right when both devices added the same lesson. After a
   move it makes two paid lessons one. The design of 2027-01-02 says "no lesson is lost", but speaks only of a lesson that keeps its
   id. A late first lesson of a schedule change that she moves ("I did", "move it anyway") is such a move. **Not changed here:** the
   rule belongs to the moves of 8.8b, with DEF-051 and DEF-081. It is pinned. No screen can reach it today.
   **Answered: batch 8.8b repairs it.**
2. **A late lesson and no answer.** The step is refused. It is never taken as "in time", because then a free lesson would be missing
   without a word.
3. **An answer "who" for a lesson that is not late.** The step is refused, so a free lesson cannot come by mistake.
4. **Remove "this and all later Monday lessons", and the picked Monday is late.** That lesson stays, the later ones go, and Monday is no
   usual day any more.
   **A variant:** when today's late lesson is the only one left, no lesson goes and only the usual day does. The third choice, all of the
   group, has nothing to remove then.
5. **A new time on a weekday that is no usual day.** The weekday stays none, as for a new weekday. The design says it only there.
6. **"Use the saved version" when the conflict names one lesson of the change.** The design says "must take back the whole edit" and
   gives the example of the group. So the whole change goes here too, with the usual times.
7. **"Keep this screen", and the other device moved a lesson that I know to the day of my new lesson.** **Answered:** her screen stays.
   See the next section.

### Question 7, with an example

The approved card says: "Two devices change the same day: no lesson is lost. Hers stays on its old day, and the app says so."

**When her lesson is saved, this is built.** (Only the words in the dialog are missing: batch 8.13 owes them.) Hers goes back to its old
day, the other device's move stands, and both stay.
It does not matter if the other device added its lesson or moved it there. (The first version of this batch kept her screen when it knew
the other lesson. That was a choice and not a need. Fix round 1 took it back.)

**When her lesson is new, it has no old day.** Example, with the group of the design (UAH 250 for each person):

- June is planned on Tuesdays 1, 8, 15, 22 and 29 June. June is charged for 5 lessons.
- The phone moves the lesson of 29 June to Thu 1 July, with a schedule change. June still pays it.
- The laptop, which does not know this, adds a lesson on 1 July. She sees 29 June and 1 July, and presses "Keep this screen".

| What could happen                                                   | The lessons after it                     | June, for each person | July, for each person | What is lost                     |
| ------------------------------------------------------------------- | ---------------------------------------- | --------------------- | --------------------- | -------------------------------- |
| Theirs takes the values of mine (the code of `main`)                | 1, 8, 15, 22 June, 1 July                | 4 lessons, 1,000      | 1 lesson, 250         | The paid lesson of 29 June       |
| Hers goes, the move of the phone stands                             | 1, 8, 15, 22 June, 1 July (paid in June) | 5 lessons, 1,250      | 0                     | The lesson that she just added   |
| **My screen stays, the move goes back (built; the owner's answer)** | 1, 8, 15, 22, 29 June, 1 July            | 5 lessons, 1,250      | 1 lesson, 250         | No lesson. The move of the phone |

- **Why the random test lost a paid lesson.** The first version built the approved result for saved lessons only. A new lesson still took
  the older way, the first row. So that loss came from how I built it, and not from the approved result.
- **But the approved result does not fit a new lesson.** A group has one active lesson a day, and a new lesson has no other day to go
  back to. If the move stands, hers must go. That is the limit.
- **Why it was built so.** It loses no lesson and no payment, and the screen that she chose to keep is what she gets. The design of 2026-12-17
  says the same for one item that both devices changed: "My version replaces it".
- **What stays of the phone's change.** Only the lesson on that day goes back. The usual day stays Thursday 17:00.
- **With more lessons, one of them stands alone.** The phone moves all Tuesdays from 22 June, and 6 and 13 July are planned too. After "Keep
  this screen" only 29 June is on its Tuesday again. Her new lesson is on 1 July. The other lessons of the phone stay on Thursdays: 24 June,
  8 July and 15 July. June has 5 lessons and 1,250, and July 3 lessons and 750. **Nothing tells her yet** that one lesson stands on a
  Tuesday: batch 8.13 owes the words.

**The table is true only when the phone used a schedule change,** which keeps the lesson and gives it a new day. After an ordinary move of
one lesson on the phone, in time, 29 June is marked as moved, and a **new** lesson stands on 1 July. The laptop does not know that lesson.
So the older rule applies, and the result is the first row: June 4 lessons and 1,000, July 1 lesson and 250. **The paid lesson is lost,** as
on `main`. This is the reverse case of DEF-099. The re-check ran it for moves in time, by the participants and by the teacher. A late move on
the phone was not tried.

## Product risks

| Risk                                                                    | Likelihood | Impact | Risk level                     | Effect on testing                                                                               |
| ----------------------------------------------------------------------- | ---------- | ------ | ------------------------------ | ----------------------------------------------------------------------------------------------- |
| R1 A schedule change alters a payment message                           | TBD        | TBD    | High in the design             | Metamorphic testing on 1,000 random planners; the worked example to the last number             |
| New: a lesson moves that should stay, or the other way round            | TBD        | TBD    | High in the design             | Decision table testing, all 24 rules; each change of a lesson must be in the list that she sees |
| New: a late move brings no free lesson, or an early one brings one      | TBD        | TBD    | High in the design             | 3-value boundary value analysis at 24 hours; 4 answers × number of people known or not          |
| R13 Two devices keep half of a change, or lose a lesson                 | TBD        | TBD    | Medium; High in the older plan | Decision table testing; the real server; fault seeding                                          |
| R16 "Keep this screen" or "Use the saved version" changes for her today | TBD        | TBD    | Treated as high here           | Old and new code compared on random conflicts of today's edits                                  |

The owner has not rated likelihood and impact.

## Entry criteria

- [x] Batch 8.11 is merged (#197, `cebb25c`), and the design is on `main` (#198, `9181059`).
- [x] The test basis is written down.
- [x] The batch can pass its exit criteria with only what it ships.

## What is built

| File                                                       | Change                                                                                                                          |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `shared/planner/later-lessons.ts`                          | New: `laterLessonsOf`, `changeSchedule`, `removeLater`                                                                          |
| `app/src/planner-sync.ts`                                  | `resolve`: a saved lesson whose new day is taken goes back; a whole schedule change is dropped                                  |
| `app/src/use-saved.ts`                                     | `scheduleChangeOf` finds the parts of a schedule change; `withUsualTimesOf` puts the usual times back                           |
| `shared/planner/clock.ts`, `lesson-life.ts`                | The weekday and day helpers moved here from `app/src/`; three checks are exported                                               |
| `app/src/lesson-times.ts`, `week.ts`                       | They export the moved helpers, so no importer changes                                                                           |
| [data-modeling.md](../../.claude/context/data-modeling.md) | DM-51 and DM-52 are rules; DM-48 has its addition. The numbers were free on `main` at `9181059`. DM-53 stays a draft until 8.16 |

No `.tsx` file, CSS, route, migration, `db/` or `server/` file changed. The built entry `api/[...all].js` is the same.

### The three functions

- **`laterLessonsOf(planner, pickedId, now)`** gives the later lessons, or why "this and all later" is not there. The plan had no `now`.
  The rule "its day is today or later" needs it.
- **`changeSchedule(planner, pickedId, { to, startTime, late, newId }, now)`.** `late` is `teacher`, `count-as-completed`, `move-anyway`,
  `agreed-in-time` or `null`.
- **`removeLater(planner, pickedId, scope, now)`.** `scope` is `lesson`, `weekday` or `group`.
- **The two steps give back `groups`, `lessons` and `lines`,** or a reason. `groups` holds the new usual times. So 8.13 puts the result
  into the planner as one edit. **Undo** is the planner of before: nothing is changed in place.
- **`lines` has one line for each lesson** of the weekday (or of the group, for the third choice of Remove) from the picked day on:
  `moves`, `gets-new-time`, `is-called-off`, `is-counted-as-completed`, `goes`, or `stays` with the reason.

### The builder's calls

1. **"She changed the time" means: another time than the picked lesson has.** So a picked lesson at 19:00 that moves to Thursday at 19:00
   changes only the day, and the usual time 17:00 goes to Thursday.
2. **When she counts the late lesson as completed, its new day is not needed.** So it does not matter if that day is taken.
3. **A lesson that is already on the new weekday does not change,** also when it has no time. It is not in her list.
4. **An unknown time zone** gives no moment. Such a lesson counts as "no start time" for the question "is it late?".

## Two devices

| Case                                                                                                          | Before                                                     | Now                                                                                         |
| ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| "Keep this screen": a saved lesson got a new day, and another device added a lesson there, or moved one there | Theirs took my values, and my lesson was deleted           | Mine goes back to its saved day and time. Theirs keeps the day. My other lessons stay moved |
| The same for a saved lesson that was called off, and I undid that on its own day                              | The same loss                                              | It is called off again, and theirs keeps the day                                            |
| "Keep this screen": a lesson that was never saved                                                             | Theirs takes my values                                     | The same. See question 1                                                                    |
| "Keep this screen": my lesson is new, and the other device moved a lesson of my screen to its day             | It took my values, and one paid lesson was gone            | My screen stays: both lessons, each on my day. **Question 7**                               |
| "Use the saved version" on the group                                                                          | The usual times went back, the lessons stayed on Thursdays | Every lesson is on its saved day, also a late first lesson that I moved                     |
| "Use the saved version" on one lesson of the change                                                           | Only that lesson went back                                 | The whole change goes, with the usual times of these weekdays                               |

**What goes with it:**

- A lesson that goes back takes all of its saved version. A time that she set on the new day goes too.
- If she had put a new lesson on the old day, the saved one keeps that day and the new one goes. A day holds one active lesson.

- **With "Keep this screen" the usual times of her change stay,** also when every one of her lessons went back.
- **"Use the saved version" takes back other changes of the same group too:** a second schedule change, a new usual time of the same
  weekdays from the group form, and a separate call-off that looks like the late first lesson.

**Limits:**

- **DEF-099 and DEF-100** are pinned with skipped tests.
- **A change of only the time** looks the same as a new usual time in the group editor. If the conflict names one lesson, only that lesson
  goes back, as today. If it names the group, the whole change goes, as today (DEF-071).
- **A save of more than 500 items is split.** Then "Use the saved version" can leave a third half: what was saved before the conflict stays.
  A reviewer tried 560 lessons: 499 were on Thursday and 61 on Tuesday. The code of `main` left 1 on Tuesday.
- **A weekday that is no usual day, and a conflict on the group.** The moved lessons stay on their new day and are sent. Her change did not
  touch the group, so it is no part of that conflict.
- **"The app says so" is not built.** It needs words in the conflict dialog: with "Keep this screen", her lesson stays on its old day.
  Batch 8.13 owes it, and the plan says so.

### Can a live screen reach the changed code?

**Yes, and one case gave another result before fix round 1. Now she sees no change.**

- **The buttons run `resolve` today:** "Keep this screen" and "Use the saved version" in "Changed on another device".
- **This page said that no live screen can reach the new behaviour. That was false.** A reviewer found the steps, all possible today:
  1. The phone adds 18 January and saves. The laptop adds 18 January too, and its save goes out.
  2. Before the answer comes, she unticks 18 January in "Lesson dates" and saves, then ticks it again and saves.
  3. She presses "Keep this screen". The phone's lesson and her new one are now both on that day, on `main` too.
  4. The next save is a conflict again. On `main` the phone's lesson takes her values, and all is saved after 2 answers. The first version of
     this batch changed nothing, and the same question came back for ever.
- **The fix keeps today's result.** Her screen is kept only when the other lesson stands on **another** day there, or is called off there. A
  lesson on the same day takes her values, as on `main`. The steps are a test with the edit functions of the screens
  (`api/planner-sync.test.ts`, "a date is unticked and ticked again").
- **The other new branches** need a saved lesson with another day, or one that was called off. No live screen can make either
  (`api/planner-screen.test.ts`, C20 of 8.6b and C9 of 8.7).

**Old against new, on the final code, 2027-01-02.** The `resolve` of `main` (`360ae6b`) and of this batch got the same input at each answer.
Two devices, the real server code, up to 7 answers in a row, edits on both devices between the answers, both buttons compared each time.
Seed 812.

| Mode                                                                                  | Cases | Conflict answers | Comparisons | Differences |
| ------------------------------------------------------------------------------------- | ----- | ---------------- | ----------- | ----------- |
| Edits of today, with edits while the save is out                                      | 3,000 | 1,703            | 3,406       | 0           |
| The same with stored given, moved, owed, counted as completed and written off lessons | 3,000 | 1,451            | 2,902       | 0           |
| Her lesson is taken off while the save is out                                         | 3,000 | 4,490            | 8,980       | 0           |
| The date is unticked and ticked again while the save is out                           | 3,000 | 8,106            | 16,212      | 0           |

- **The comparison can find the defect:** with the code of `08bbb7c` the last mode gave 138 differences in 300 cases.
- **Some cases end with a `400`** (397 in the second mode, 20 in the last two). Both versions had given the same result until then. Most of
  the 397 come from unticking the new day of a moved lesson, which 8.8b must solve ("What later batches must know" of
  [8.8b](p8-08b-lists.md)).
- **The re-check of `f1b2d08` compared again, with a script of its own:** 30,000 runs, about 18,900 conflict answers, 0 differences. A fault that
  was put in on purpose was seen.

  | Mode of the re-check                                                | Runs   |
  | ------------------------------------------------------------------- | ------ |
  | Live edits, with edits during the save                              | 10,000 |
  | Stored completed, moved and owed lessons                            | 5,000  |
  | Her lesson taken off during the save                                | 5,000  |
  | The day unticked and ticked again during the save                   | 5,000  |
  | The day unticked and ticked again, with other edits during the save | 5,000  |

- **Neither script is in the repository.** Mine needs the old code beside the new one. The edit functions, the modes and the seed are named
  here, so that it can be written again.

## Test conditions

CT is component testing, CIT is component integration testing. All are functional and black-box.

| ID  | Test condition                                               | Test level | Technique                                                                | Coverage items                                                                                                                                                                                                                                                             | File                            |
| --- | ------------------------------------------------------------ | ---------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| C1  | "Keep this screen" on a taken day                            | CT         | Decision table testing                                                   | 13: saved on another day, also with a new time; the old day free, with a new lesson, with a moved one, with one changed elsewhere; undone; taken off during the save; never saved, also when theirs is on my screen already; theirs is one that I know (3); the older test | `app/src/planner-sync.test.ts`  |
| C2  | "Use the saved version" takes back a whole schedule change   | CT         | Decision table testing                                                   | 33: the group or a lesson in conflict × what changed; several groups; weekdays that are partly usual; which moved lesson belongs to it; what it does not touch; the edits of `changeSchedule`                                                                              | `app/src/use-saved.test.ts`     |
| C3  | A schedule change on two devices, and its undo               | CIT        | Scenario-based testing, with the real server                             | 8 scenarios: 7 of a schedule change, and the live case of the review                                                                                                                                                                                                       | `api/planner-sync.test.ts`      |
| C4  | Which lessons are later, and when the second choice is there | CT         | Decision table testing; boundary value analysis                          | 8 cases of the four conditions, the order, 10 reasons (each for all three functions), 3 days                                                                                                                                                                               | `app/src/later-lessons.test.ts` |
| C5  | A new weekday                                                | CT         | Decision table testing; 3-value boundary value analysis                  | 24 rules: time × what changed × day taken × placed by hand; usual times 9; 5, 6 and 7 days both ways; yesterday, today, tomorrow; midnight in the zone of the account; a machine west of Greenwich; ends of a month and a year; 8 refusals; the order of the list          | `app/src/later-lessons.test.ts` |
| C6  | A new time on the same day                                   | CT         | Decision table testing                                                   | 4 kinds of later lessons; 4 more cases                                                                                                                                                                                                                                     | `app/src/later-lessons.test.ts` |
| C7  | A late first lesson                                          | CT         | 3-value boundary value analysis; decision table testing                  | 24:01, 24:00, 23:59 and begun; no time on 3 days, each with 5 answers; a lesson in another zone; 4 answers × number of people known or not                                                                                                                                 | `app/src/later-lessons.test.ts` |
| C8  | No payment message changes                                   | CT         | Metamorphic testing, on random planners                                  | 1,000 random planners with up to 4 changes; every answer, kind of line and 5 refusals must be met                                                                                                                                                                          | `app/src/later-lessons.test.ts` |
| C9  | Remove                                                       | CT         | Decision table testing; equivalence partitioning; scenario-based testing | 3 choices; 12 kinds of lessons, with 23:59, 24:00 and 24:01 hours; the lesson of today; no lesson goes; 11 refusals; the months before and after                                                                                                                           | `app/src/later-lessons.test.ts` |
| C10 | Change, change again, undo                                   | CT         | State transition testing                                                 | 4 steps and their undo; there and back; twice; a lesson that stayed                                                                                                                                                                                                        | `app/src/later-lessons.test.ts` |
| C11 | The worked example of the design                             | CT         | Scenario-based testing                                                   | Every number of its table, July, and the late case                                                                                                                                                                                                                         | `app/src/later-lessons.test.ts` |
| C12 | Random schedule changes on two devices, with both buttons    | CIT        | Random testing, with the real server                                     | 200 random cases. No refused save, no endless question, every paid lesson still there in its month. At least 60 answers and 20 taken days must be met                                                                                                                      | `api/planner-life.test.ts`      |

**Every allowed step in C5 to C11 is also checked** as the server checks it: each lesson, each group, the set, and one active lesson for a
group and day.

## Tasks

- [x] Two devices first: the failing tests, then the repairs.
- [x] The helpers move to `shared/`.
- [x] The three functions: the failing tests, then the code.
- [x] Fault seeding. The comparison with the old code.
- [x] The records: the data rules, the state rules, the plan, the hub, the DEF registry.

## TDD log

| Step     | Commit    | Command                                                                                          | Result                                                                                                                                                  |
| -------- | --------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red      | `85dcc42` | `npx vitest run app/src/planner-sync.test.ts app/src/use-saved.test.ts api/planner-sync.test.ts` | fails with: `expected [ { kind: 'group', …(3) }, …(2) ] to deeply equal []` (27 failed)                                                                 |
| Green    | `8ccff19` | `npx vitest run app/src/planner-sync.test.ts app/src/use-saved.test.ts api/planner-sync.test.ts` | passes                                                                                                                                                  |
| Test     | `adde64f` | `npx vitest run api/planner-sync.test.ts`                                                        | Characterization: the server takes a new day for a saved lesson, its undo, and the undo of a removal. Passes at once (18); faults S1 to S3 make it fail |
| Refactor | `50a5019` | `npm run test:unit`                                                                              | passes (3,988): the helpers moved, and no test changed                                                                                                  |
| Red      | `3f29df8` | `npx vitest run app/src/later-lessons.test.ts`                                                   | fails with: `not implemented` (152 failed; 1 passes, the numbers before the change in C11)                                                              |
| Green    | `4ac1f79` | `npx vitest run app/src/later-lessons.test.ts`                                                   | passes                                                                                                                                                  |
| Test     | `452d129` | `npx vitest run app/src/use-saved.test.ts`                                                       | The edits that `changeSchedule` makes, with both buttons. Passes at once (55); faults D1, D2, D5 and D12 make these tests or their table fail           |
| Red      | `9c485b8` | `npx vitest run app/src/planner-sync.test.ts api/planner-sync.test.ts`                           | fails with: `expected [ …(3) ] to deeply equal [ …(4) ]` (3 failed: a lesson is missing)                                                                |
| Green    | `47f5d09` | `npx vitest run app/src/planner-sync.test.ts api/planner-sync.test.ts`                           | passes                                                                                                                                                  |
| Test     | `3f8883f` | `npx vitest run api/planner-life.test.ts`                                                        | C12. Passes at once (4); faults D1, D2 and D16 make it fail                                                                                             |
| Red      | `6f236c4` | `npx vitest run app/src/planner-sync.test.ts api/planner-sync.test.ts`                           | fails with: `expected 5 to be 2` (3 failed: the live case of the review, the same in a component test, and question 7 for a saved lesson)               |
| Green    | `2f5a14e` | `npx vitest run app/src/planner-sync.test.ts api/planner-sync.test.ts`                           | passes. The live case also passes with the code of `main`                                                                                               |
| Test     | `a358b2c` | `npm run test:unit`                                                                              | The gaps that the reviews found. Passes at once; each seeded fault of the reviews fails now                                                             |
| Test     | `44f53d1` | `npx vitest run app/src/planner-sync.test.ts`                                                    | One more case of C1, for fault X3. Passes at once                                                                                                       |

- **One merged test was changed on purpose** in the first Red commit. "day-taken when my lesson was saved and I moved it …, keep mine"
  (8.5) held the deletion of my lesson as the right result. The design calls that result wrong.
- **Some tests of the first Red commit passed at once.** They hold what must not change, such as a lesson that was never saved.
- **One test of the second Red commit had wrong data.** Its group already met on the Sunday that "6 days earlier" reaches. The Green
  commit repaired the data.

## Acceptance criteria

No screen changes, so a user can observe only one thing:

- [ ] **Given** the teacher's planner **When** the batch is live **Then** every group, lesson, amount and payment message is as before.

For the rules, by component tests:

- [x] **Given** June is planned on five Tuesdays **When** she moves 15 June and all later ones to Thursday **Then** the June message still
      says 5 lessons and 1,250, nothing is owed, and the usual time is Thursday 17:00.
- [x] **Given** the first lesson starts in 3 hours **When** she says "I did" **Then** the group is owed 2 lessons, and 1 has a day.
- [x] **Given** a lesson that starts in less than 24 hours **When** she removes this and all later ones **Then** that lesson stays.
- [x] **Given** another device took a new day **When** she keeps her screen **Then** no lesson is lost.

## Exit criteria

- [x] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`, `check:pii`, `test:unit` exit 0 locally. With `test:e2e` in
      CI: see the checks of the pull request.
- [x] Coverage: 12 / 12 test conditions, and each of their coverage items has a passing test.
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row: DEF-099 and DEF-100.
- [x] No screen calls the functions: no file of the app imports `later-lessons.ts`, except tests.
- [x] Both cases of two devices that the plan names are repaired, and no lesson is lost in them. Two others have a DEF row.
- [x] Counts: see "Results".

## Confirmation and regression testing

**Impact analysis.** `resolve` runs today after each conflict. The tests of batches 8.5 to 8.11 for it pass unchanged, except the one
named above. Among them are the random steps of two devices against the real server (`api/planner-life.test.ts`). The moved helpers are
held by the tests of 8.1 and 8.7, also unchanged.

No open defect is fixed here. DEF-051, DEF-079 to DEF-081, DEF-093 and DEF-094 stay open and pinned.

## Fault seeding

60 faults in the first version, each put in alone, all caught. The reviews seeded more, and those in the first two rows were not
caught. Fix round 1 added tests, and all are caught now, with 5 faults of its own. D17 is gone with its code.

| Faults                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Caught by                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| **The reviews, two devices, 8:** only the first group is looked at (P27); it stops at a deleted group (P28); every weekday must have changed (P29); the screen is not asked for my lesson (P4); the two weekdays the wrong way round (U14); an owed lesson with a day is part of it (U3); a move to a saved lesson too (U4); only the new weekday is compared (U7)                                                                                                                                                                                                                                                                                                        | C1, C2                     |
| **The reviews, rules, 5 and the clock:** "before today" in UTC; Remove refuses when no lesson goes; the list in stored order; no line for a called-off lesson on the picked day; "late" in the zone of the account; the weekday and `addDays` in local time                                                                                                                                                                                                                                                                                                                                                                                                               | C5, C7, C9, `week.test.ts` |
| **Fix round 1, 5:** the reviewed defect itself; a lesson that stands elsewhere takes my values; one that is called off on my screen too (X3, not caught at first, now a test); my saved lesson does not go back; the kept pair of weekdays the wrong way round                                                                                                                                                                                                                                                                                                                                                                                                            | C1 to C3, C12              |
| **S, 3:** an update keeps the old day (S1); stored lessons are not made neutral first (S2); a deleted lesson stays in the view (S3)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | C3                         |
| **D, 17 in `planner-sync.ts` and `use-saved.ts`:** theirs always takes my values (D1); my lesson does not go back (D2); a new lesson goes too (D3); the view of before is used (D4); a group in conflict takes no lessons back (D5), or takes them also when its usual times are the same (D6); a lesson in conflict leaves the rest (D7) or the usual times (D8); every conflict drops the change (D9); the new lesson of a late move is not part (D10); every move is part (D11), or none (D12); another group too (D13); every usual time goes back (D14); the usual times name no weekday (D15); a lesson that I know takes my values (D16), or sends mine back (D17) | C1 to C3, C12              |
| **L, 25 in `changeSchedule` and `laterLessonsOf`:** 5 or 7 days; placed by hand (two ways); yesterday, today and the zone; the weekday; no later lesson; before today; a usual day; the charged month; own time, no time, taken days (two ways); the usual times (four ways); a time taken away; no usual time; no change; no real date; a change in place                                                                                                                                                                                                                                                                                                                | C4 to C11                  |
| **L, 7 on a late lesson:** no answer is "in time"; an answer that nobody asked for; who, for a new time; tomorrow or the day after with no time; who is who; late is not stored                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | C7, C11                    |
| **L, 8 in `removeLater`:** a late lesson goes (two ways); one that is placed by hand goes; the usual day stays, or goes with the third choice; one weekday for the group; a past lesson with no time; lines before the picked day                                                                                                                                                                                                                                                                                                                                                                                                                                         | C9                         |

## Results

- **Locally, 2027-01-02:** the three typechecks, `lint`, `format:check`, `check:pii` and `node scripts/build-api.mjs --check` exit 0.
- **`test:unit`:** 4,173 passed, 19 skipped. Before the batch: 3,956 passed, 16 skipped.
- **Old against new `resolve`:** 15,750 conflict answers in four modes, no difference (see "Can a live screen reach the changed code?"). The
  first version was compared on 1,662 answers with one answer for each case, and so it missed the live case, which needs two.
- **A longer random run of C12** was done by hand: 2,000 cases, 1,218 of them with a conflict. The first try stopped at case 665 and
  found question 7. All passed after the repair, and again on the code of fix round 1.
- **The loop that did not end** (found by a review, with `addDays` in local time): it was in a test, `app/src/amounts.test.ts`, "the same weeks
  … for every day of 2027 and 2028". It added one day until the last day came. On a day of 25 hours a wrong `addDays` stands still. It has a
  fixed number of steps now, and `week.test.ts` fails at once. No loop of the app depends on `addDays`.
- **`addDays` with a text that is no date** throws now. Before it gave "NaN-NaN-NaN". No live caller can pass such a text.
- **Not run locally:** the browser suite. Another agent may use port 4173, so only CI runs it. No spec changed.
- **Not verified:** no browser has used the new rules, and nobody tried two real devices.

## Notes for a later batch

Both are from the re-check. No code was changed for them.

- **Her new lesson can still go after "Keep this screen".** The phone moves Wed 23 June to Thu 24 June and adds another lesson on Wed 23. The
  laptop adds a lesson on Thu 24 and keeps its screen. The question comes twice, and then her new lesson is gone. No stored lesson is lost,
  and it does not go on for ever.
- **An old and very rare refusal, the same on `main`.** In the state of the day that was unticked and ticked again, she also edits both lessons
  of that day. Then the server can answer `400`, "two active lessons of one group on one day". It came once in 5,000 forced runs.

## What 8.13 must know

- **The demo card must name** (also in the plan entry of 8.13):
  - "All later" with a new time does not reach extra lessons on a weekday that is no usual day. Wednesdays 16, 23 and 30 June were added by
    hand at 17:00. She picks the 16th and sets 18:30 for all later ones: only the 16th changes, because the others have a time of their own.
  - **Remove** on the only usual weekday leaves the group with no usual time. Then the group needs details again, and the time of an earlier
    lesson can no longer be changed (`no-usual-time`).
  - She cannot give the own time of the picked lesson to the later ones without changing it (`no-change`).
  - A new time that is already over today is accepted.
  - A later lesson whose new day is taken also keeps its old time.
  - "Use the saved version" takes back other changes of the same group too: a second schedule change, an edit in the group form, a separate
    call-off.
  - Her own new, unsaved lesson on the old day goes with "Keep this screen". The dialog must say it.
- **The rules do not check that `startTime` is a real time.** The server refuses a wrong one, so the screen must send a good one.
- **Ask `changeSchedule` itself.** `late-answer-missing` means: show the question "who". `already-a-usual-day` is the reason for
  "Beginners A already meets on Thursdays".
- **The third choice of Remove** is there when `removeLater` with `group` has more lines with `goes` than with `weekday`. An extra lesson
  with no later one of its weekday has no second choice, and can have the third.
- **Months before and after:** `paymentMessageOf` or `chargedLessons` on the lessons of before and of the result.
- **Holidays and overlaps are not in `lines`.** They come with 8.14 and 8.15.
- **Undo** must put `groups` and `lessons` back in one edit.
- **The conflict dialog owes her these words for "Keep this screen":**
  - her lesson stays on its old day, when it was saved and its new day was taken;
  - one lesson of the other device went back to its old day, when her lesson is new (question 7);
  - the usual day of the other device's change stays, for example Thursday 17:00;
  - the other lessons of that change stay on their new days, so one lesson stands alone on the old weekday.
- **DEF-099 is repaired in 8.8b,** before its first button that moves a lesson (the owner, 2027-01-02).

## Merge order and dependencies

Depends on 8.11 and #198, both merged. Deployable: yes. No screen calls the new module, and for every step of today `resolve` gives the
result of `main`. The way back is a revert: nothing stored changes its form.
