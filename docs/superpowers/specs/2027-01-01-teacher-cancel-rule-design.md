# The teacher's late cancel and the free lesson — design

**Status:** draft of 2027-01-01, for the owner's approval. The **rule** is decided by the owner. **How the app stores it** is a proposal. Nothing is built. Three points at the end are open for the owner.
**Changes:** the teacher's row in "Cancelling: who pays" of the [design of 2026-12-17](2026-12-17-lessons-and-week-view-design.md), and some words of the [redesign](2026-12-31-app-redesign-design.md).
**Batch:** 8.11 in the [plan](../plans/2026-12-17-lesson-tracking.md).
**Words:** "she" is the teacher. "DM-n" is a rule in [data-modeling.md](../../../.claude/context/data-modeling.md). **(owner)** marks what the owner's words decide. **(approved)** marks what an approved design decides already. **(my call)** marks a choice of this design, with its reason. A **late cancel** in this page is a cancel by the teacher less than 24 hours before the lesson, unless it says "by the participants". The **lost lesson** is the lesson that she cancelled late. The **free lesson** is the compensation for it.

## Intent and why

When she cancels late, the participants get the lost lesson on another day, and one more lesson for free "as a compensation for the inconvenience". The app must remember both until she has given them, and no payment may change because of it.

Today the app cannot do this. Its rules postpone every lesson that the teacher cancels, at any time, and charge it once. No lesson can take place and cost nothing, except in a month whose price is 0. The teacher cannot cancel a lesson without a new day.

No screen uses these rules yet, and no screen can write a cancelled, postponed or moved lesson ([8.8a page](../../plan/p8-08a-lesson-rules.md)). So this is the cheapest moment for the change.

## The owner's words (2027-01-01)

The rule, as the owner typed it:

> If the teacher cancels the lesson less than 24 hours before the class, the lesson is not conducted and the next lesson is conducted for free as a compensation for the inconvenience. In case a student cancels the lesson less than 24 hours before the class, the lesson is considered as conducted and is charged from the student's balance. All the classes that are canceled or rescheduled by both parties more than 24 hours in advance are not charged and none of the classes are considered as compensational ones.

Answers on cards, for a June with 8 lessons at UAH 500 and a July with 8 lessons at UAH 500:

| Question                                        | Answer                                                                                                                                                                                                                                   |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What each person pays for June                  | "Still 4000. lessons are paid in advance"                                                                                                                                                                                                |
| What each person pays for July                  | "UAH 4,000", the option "Nothing comes off. The teacher gives the missing lessons on extra days instead, and adds those days herself."                                                                                                   |
| How the next payment message shows what is owed | "Only show it to her", the option "The message stays as today. The group's month only shows her what is owed (for example "1 cancelled by me, 1 free"), and she changes the amount in the message by hand."                              |
| The teacher cancels 24 hours or more before     | "Cancel or move (Recommended)", the option: "I cancelled" (the lesson is skipped and not paid; no new day is needed) and "Move to another day" (it takes place on the new day and is paid there, as a normal lesson). No lesson is free. |

The rule in one piece, which the owner confirmed with "Yes, this is the rule":

1. The TEACHER cancels less than 24 hours before: the lesson is not held, and no payment changes, in any month. The group is then owed 2 lessons: the one that was not held, and 1 free lesson as compensation. The group's card shows "Owed: 2 lessons" until she has given them. She adds the days herself, and a lesson that is given as owed costs nothing.
2. The teacher cancels 24 hours or more before: she chooses "I cancelled" (skipped and not paid) or "Move to another day" (held and paid there). No free lesson.
3. The PARTICIPANTS cancel: as today. Less than 24 hours before it stays paid; earlier it is not paid.
4. If the late cancel is the LAST lesson of June, the July message is NOT one lesson less; she adds an extra day in July that costs nothing.

**What the confirmed rule replaced.** The first text says "the next lesson is conducted for free", and the cards drew it so: "the lesson of 25 June is the free one", and 7 lessons take place. This picture is history. In the confirmed rule, the lesson of 25 June is an ordinary, paid lesson, and the free lesson is an extra one.

## Goals, non-goals, anti-goals

- **Goals:** she cancels late with one step; the app knows what each group is owed until she has given it; an owed lesson never adds to a payment message; every step can be taken back.
- **Non-goals:** a record of payments or a balance for each person; a free lesson without a late cancel; a message to the participants; a limit in time for what is owed.
- **Anti-goals:**
  - a payment message that changes because of a late cancel or an owed lesson;
  - something owed that disappears without a step of hers;
  - a lesson on her calendar on a day when there was none.

## Constraints

- **The payment message** is the one thing that leaves the app. For a planner with no late cancel it stays the same, byte for byte.
- **The merged rules** of batches 8.8a, 8.9a, 8.8b and 8.9b stay the base. Where they can stay as they are, they do.
- **The data rules:** every fact once (DM-4), links that the database checks (DM-8), a migration that only adds (DM-22), and a new optional field with one meaning for its absence (DM-42).
- **Old files and old tabs.** The check of a lesson wants "none missing, none more". A field that is required would make every backup file of today "damaged", and every open tab of today would be refused.
- **One teacher uses the app, about once a month.** So the app must show what is owed without being asked. She will not remember it, and a rare case may cost one more tap.

## Approaches

| Way                                                                                             | How it stores what is owed                                                                                                                                             | For                                                                                                                                                                                                      | Against                                                                                                                                                                                                                                                                                                                                                                        |
| ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **A. A number on the group**                                                                    | `owed_lessons` goes up by 2, and down with each lesson given                                                                                                           | One column                                                                                                                                                                                               | It stores a total that the lessons already say (DM-4), so the two can differ. Undo cannot know which cancel it belongs to. **The extra lesson itself still needs a mark**, or the July message charges it: 9 lessons, UAH 4,500                                                                                                                                                |
| **B. Each owed lesson is a lesson that waits for a day** (the orchestrating session's proposal) | The lost lesson is postponed, as today. A second lesson, marked free, is made with the cancel and waits too                                                            | One list of things that wait; the step "move" gives both a day                                                                                                                                           | The free lesson needs a day at once, because a lesson cannot be stored without one. It would take the day of the lost lesson, on which it never was. Every reader must then leave it out: the calendar, the counts ("waiting", then "rescheduled"), the question before a group is deleted, and later the students' calendar. Undo on it would plan a second lesson on 18 June |
| **C. A mark on the lost lesson, and a link on the free one** (my recommendation)                | The lost lesson is postponed, as today, with the mark "a free lesson is owed for this". The free lesson is made when she gives it a day, and points to the lost lesson | Nothing invented is stored. A late cancel changes one lesson, and so does its undo. "She adds the days herself" is the step "add" that exists. If the free lesson is removed, it is owed again by itself | Two columns instead of one. The list "To reschedule" gets a second kind of line: a free lesson that has no lesson item yet                                                                                                                                                                                                                                                     |

**I recommend C.** B and C are equal for the lost lesson. They differ only in the free lesson before it has a day, and there B must hide an invented lesson in at least five places. One forgotten place shows her a lesson that never was.

**A second point against the proposal.** It counts "owed" as the lessons that wait for a day. The owner's words are "until she has **given** them". So a lesson that has a day, but was not given yet, is still owed.

## The design

### Who cancels, when, and what follows

| Who                                | When                        | What happens                     | Is it paid?                                                         | What is owed                       |
| ---------------------------------- | --------------------------- | -------------------------------- | ------------------------------------------------------------------- | ---------------------------------- |
| The participants                   | Less than 24 hours before   | Skipped                          | Yes, it stays paid. It is in the message and in "Earned"            | Nothing                            |
| The participants                   | 24 hours before, or earlier | Skipped                          | No. See "Paid in advance"                                           | Nothing (open point 1)             |
| The teacher                        | Less than 24 hours before   | Not held. It waits for a new day | No payment changes, in any month. It is paid once, in its own month | 2 lessons: this one and 1 free one |
| The teacher, "I cancelled"         | 24 hours before, or earlier | Skipped                          | No. See "Paid in advance"                                           | Nothing (open point 1)             |
| The teacher, "Move to another day" | 24 hours before, or earlier | Held on the new day              | Once                                                                | Nothing                            |

All five rows are **(owner)**. The sheet of the participants also has "The participants cancelled, no charge" for less than 24 hours **(owner)**. It does the same as the second row.

**Move into another month.** The lesson stays charged in the month it was first planned for (DM-35) **(approved)**. "Paid there" in the rule then means: held on the new day, and paid once. The owner on 2027-01-01, on [issue #173](https://github.com/denysLystopadskyy/lesson-planner/issues/173#issuecomment-8284280519): "They pay once, always". A move of the charge to July would charge people who paid June in advance a second time.

### What "24 hours" compares, and who decides

- The start of the lesson, in its own time zone, with the time now. Exactly 24 hours before is not late. A lesson that has begun is late. This is `isLateCancel`, and it does not change **(approved)**.
- **The app proposes, and her step counts** **(approved)**. The rules take her answer, as `stillPaid` does today. So a cancel that she enters one day later than it happened can still be entered as it was.
- **A lesson with no start time:** she chooses **(approved)**. The approved sheet then shows the buttons of "less than 24 hours" if the lesson is today or tomorrow.
- **The sheet needs a way to say "I cancelled, but earlier than 24 hours before"** when she enters it late. The participants have such a button ("no charge"), and the teacher's side has none yet. The demo of the screens decides its form **(my call: the rules allow both, so that the demo is free)**.

### The states

No new status is needed.

| Step                                       | From      | To                                                               | Condition                                                                                                       |
| ------------------------------------------ | --------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Cancel late: the teacher                   | planned   | postponed, with the mark "owes a free lesson"                    | None. The number of people is not needed, because nothing is earned yet                                         |
| Cancel in time: the teacher, "I cancelled" | planned   | cancelled, not paid: the state of the participants' early cancel | As today                                                                                                        |
| Move: the teacher, in time                 | planned   | moved, and a new planned lesson                                  | As today                                                                                                        |
| Give the lost lesson a day                 | postponed | moved, and a new planned lesson                                  | As today. The mark stays on the lost lesson                                                                     |
| Give the free lesson a day                 | —         | a new planned lesson that points to the lost lesson              | The lost lesson has the mark, and no free lesson for it is there yet. The day has no active lesson of the group |
| Complete an owed lesson                    | planned   | completed                                                        | As today                                                                                                        |

- **The early "I cancelled" is the state "cancelled, not paid" that exists** **(my call: both sides have the same effect; open point 3 asks whether the app should remember who it was)**.
- **The step "postpone" goes.** She either knows the new day and moves the lesson, or she cancels it. "Later" of the design of 2026-12-17 had its place when she could not cancel **(my call, from "she chooses")**. The state "postponed" stays: a late cancel makes it, and so does a moved lesson whose new day is removed.
- **A late cancel of an owed lesson follows the same rule.** That lesson waits again, and one more free lesson is owed **(my call: the rule says "the lesson" and names no exception)**.
- **If the participants cancel an owed lesson late, it is used up.** The lesson counts as held: "considered as conducted". A free one is worth 0 **(owner, for a lesson in general; my call for an owed one)**.
- **If an owed lesson that has a day is cancelled in time,** by either side, it waits for a day again and stays owed. This is open point 2.

### What a group is owed

"Owed" is worked out when it is shown, and never stored (DM-4). For one group it is the number of:

1. lessons that wait for a new day (postponed);
2. planned lessons that are a free lesson, or the new day of a lost lesson, also after more than one move;
3. lost lessons whose free lesson has no day yet.

So "Owed: 2 lessons" stays 2 when she gives them days, and goes down when she gives the lessons **(owner: "until she has given them")**. The rule also returns how many of them have no day yet, so that a screen can ask for it **(my call)**.

A postponed lesson with no late cancel is in point 1 too, because it is paid and was not held **(my call)**.

### Undo

| She undoes                       | What happens                                                                     | Refused when                                                                                     |
| -------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| The late cancel                  | The lesson is planned again on its day. The mark goes, so it leaves nothing owed | There is a lesson item of its free lesson: she removes that first. Or the day is taken, as today |
| A day for the lost lesson        | The new lesson goes, and the lost lesson **waits again**. It stays owed          | The new lesson is no longer planned, as today                                                    |
| A day for the free lesson        | The free lesson is removed, so it is owed again. This is the step "remove"       | It is no longer planned                                                                          |
| "It was given" on an owed lesson | It is planned again, and owed again                                              | As today                                                                                         |
| "I cancelled", in time           | The lesson is planned again                                                      | The day is taken, as today                                                                       |

**The second row differs from the merged rule.** Undo of a move always gives a planned lesson today. For a lost lesson that would take back the late cancel too, and the free lesson with it, without a word.

**One limit stays.** An owed lesson had a day, that day was cancelled in time, and she gave it another one. Undo of this last step gives a lesson that is planned on the cancelled day, as the merged rule does for every move. It stays owed.

### Lessons postponed under the old rule

There should be none: no screen can postpone a lesson yet, and the move of her data made every lesson planned. This is from the records; production was not read for this design. So nothing stored has to change. A lesson that is postponed without the mark, for example in a file that somebody edited, waits for a day and brings no free lesson.

### The payment message and the amounts

- **The message does not change** **(owner)**. The lost lesson stays charged in its month, while it waits and on its new day, as the merged rule does.
- **A free lesson is in no message, in any state.** This is new: the merged rule `isCharged` charges every planned lesson.
- **"Earned" for the lost lesson:** nothing while it waits. When she gives it, its price × people, in the month of its new day **(approved: "A moved lesson counts in the week it moved to, when it is completed there")**. "Costs nothing" in the rule means that the participants pay nothing more for it.
- **"Earned" for the free lesson: 0.** The same in "If every lesson is given" **(owner: "costs nothing")**. This is also true when the group has no number of people, so such a lesson does not make the app say that a figure is too low **(my call)**.

### The counts of a month

- A lost lesson is in a new count, **cancelled by the teacher**, and no longer in "waiting" or "rescheduled". So each lesson stays in one count or in none (DM-40), and "1 cancelled by me" stays true after she has given the new day **(owner for the words "cancelled by me"; my call for the rest)**.
- A free lesson is in a new count, **free**, once it is given, or cancelled late by the participants. It is in no other count **(my call)**.
- Both belong to the month of the lost lesson. So June says all of it: "8 given, 1 cancelled by me, 1 free" **(my call)**.
- The early "I cancelled" is in "cancelled, not paid" (open point 3).
- The batch page of 8.9b tells a screen to get the number of planned lessons by a subtraction. That no longer works. The rule gives a count of the planned lessons instead **(my call)**.

### The example with every amount

The prices are the owner's. The group of 4 people is invented. The late cancel is on 18 June. All ordinary lessons are given, the lesson of 25 June too. She gives both owed lessons on extra days in July. "Earned" is for the whole group, and the amount for one person is in brackets.

|                               | Nothing cancelled    | After the cancel, at the end of June | At the end of July, the lost lesson given | And the free lesson given          |
| ----------------------------- | -------------------- | ------------------------------------ | ----------------------------------------- | ---------------------------------- |
| The group's card              | —                    | **Owed: 2 lessons**                  | **Owed: 1 lesson**                        | nothing owed                       |
| June message, for each person | 8 lessons, UAH 4,000 | 8 lessons, UAH 4,000                 | 8 lessons, UAH 4,000                      | 8 lessons, UAH 4,000               |
| July message, for each person | 8 lessons, UAH 4,000 | 8 lessons, UAH 4,000                 | 8 lessons, UAH 4,000                      | 8 lessons, UAH 4,000               |
| Lessons held in June          | 8                    | 7                                    | 7                                         | 7                                  |
| Lessons held in July          | 8                    | —                                    | 9                                         | 10                                 |
| Earned in June                | UAH 16,000 (4,000)   | UAH 14,000 (3,500)                   | UAH 14,000 (3,500)                        | UAH 14,000 (3,500)                 |
| Earned in July                | UAH 16,000 (4,000)   | UAH 0                                | UAH 18,000 (4,500)                        | UAH 18,000 (4,500)                 |
| Counts of June                | 8 given              | 7 given, 1 cancelled by me           | 8 given, 1 cancelled by me                | 8 given, 1 cancelled by me, 1 free |
| Counts of July                | 8 given              | —                                    | 8 given                                   | 8 given                            |

- **Over both months "Earned" is UAH 32,000 (8,000) in the first and the last column.** It is the sum of the two messages.
- If she gives the free lesson first, "Owed" is 1 and "Earned" in July is UAH 16,000. It is UAH 18,000 after the lost one.
- If she gives both on extra days in June, "Earned" in June is UAH 16,000.
- **The last lesson of June** gives the same table: July stays at 8 lessons **(owner)**.

### Paid in advance: a cancel that is "not paid"

The owner: "lessons are paid in advance". So when a lesson is cancelled in time, its month may be paid already. This is true for both sides.

**What the merged rules do.** The lesson leaves the message of its month. An example: everybody has paid June, UAH 4,000. On 10 June the lesson of 18 June is cancelled. From then on:

- the app shows 7 lessons and UAH 3,500 for June, and a June message that she copies again says the same;
- the July message says 8 lessons and UAH 4,000;
- nothing says that each person has paid UAH 500 more than June now costs.

**The owner's words do not decide what she should see.** "Not charged" says that the UAH 500 is not hers. "Only show it to her" was the answer about lessons that are owed after a late cancel. The app does not know whether June was paid, because it records no payments. This is open point 1.

## Data

Two new columns in `lessons`. No row changes. `planners`, `groups` and the settings do not change.

| Column      | Type                             | Meaning                                                                 | On which lesson                                            |
| ----------- | -------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------- |
| `owes_free` | `boolean not null default false` | The teacher cancelled it late, so a free lesson is owed for it          | The lost lesson, while it waits and after it has a new day |
| `free_for`  | `uuid`, may be empty             | This is the free lesson for that lost lesson. Empty: an ordinary lesson | The free lesson, and its copy after a move                 |

**The database checks** (names are the builder's):

- `owes_free` is true only when the status is postponed or moved;
- `free_for` points to a lesson of the same user (DM-8), has an index (DM-9), is `restrict` (DM-10), and is not the lesson itself;
- a free lesson has a saved price of 0 or none.

**The server checks, for a whole set of lessons,** beside the checks for moves:

- a free lesson points to a lesson of its own group that has the mark;
- a lost lesson has at most one free lesson that is not "moved";
- when a free lesson moves, its new lesson points to the same lost lesson.

A unique index cannot do the second check: for a moment, a save can hold the old and the new lesson of a move. DEF-046 was solved on the server too.

**In the app,** a lesson gets two optional fields, `owesFree?: true` and `freeFor?: Id`. **A field is there only when it says something** **(my call)**. The server does not send an empty one and refuses a `false` or a `null`. So a planner without a late cancel looks exactly as today, in the answers, in a backup file and in its checksum.

**The free lesson is charged in no month.** Its `charged_month` cannot be empty, so it holds the month of the lost lesson, and the counts use it.

### Drafts of the data rules

Pull request 192 holds DM-45 and DM-46 and is not merged. **These numbers are checked again at the merge.**

- **DM-47 (draft). A lesson that is given as compensation says so itself.** `free_for` points to the lesson that the teacher cancelled late. Such a lesson is worth 0 and is in no payment message, in any state. A move copies the link.
- **DM-48 (draft). What a group is owed is worked out, never stored.** It is what waits for a day, what has a day but was not given yet, and the free lessons that have no lesson item yet.
- **DM-49 (draft). A free lesson is stored only when it has a day.** Until then the mark `owes_free` on the lost lesson is the only record. Never store a lesson with an invented day.

### Backup, CSV, runbooks and the way to production

- **Backup:** version 2 stays. The file carries the two fields when they are there. A file of today loads as before. A tab from before the batch refuses a file that has one of them, and says that the file is damaged. A reload helps **(my call: version 3 would stop old tabs also for files with no late cancel)**.
- **CSV:** the six columns stay. A CSV file holds planned and completed dates, so a free lesson comes back as an ordinary, charged lesson, and what is owed is lost. The question before an import should say so (my call).
- **`db/runbooks/restore-planner.sql`** gets both columns, in part A and part B. An old version of a row has no `owes_free`, so the runbook must read that as `false`. Part A's list of checks by hand gets the free lessons.
- **`db/runbooks/return-to-documents.sql`** does not change. It refuses a planner with a postponed or moved lesson, and a free lesson cannot be there without one.
- **The migration needs the owner's yes.** The orchestrating session runs it: a trial on a temporary branch of Neon, then production. It comes **before** the code that reads the columns is deployed. It comes after the migration of pull request 192, `0003`.
- **The way back:** until a screen writes the first mark, `git revert` is safe, and the columns can stay.

## Effects on the merged modules

| Module                                            | What changes                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `shared/planner/types.ts`                         | Two optional fields on `LessonItem`. No new status                                                                                                                                                                                                                                                                                                                                                                               |
| `shared/planner/lesson-life.ts`                   | "Postpone" is replaced by "the teacher cancels late", which sets the mark. "Add" can make the free lesson of a lost lesson. "Move" copies the link. "Complete" and the late cancel by the participants save the price 0 for a free lesson. "Undo" follows the table above. An early cancel of an owed lesson puts it back to waiting (open point 2). New refusals: no free lesson is owed here; the free lesson is there already |
| `shared/planner/amounts.ts`                       | One line in `lessonValueOf` of pull request 192: a planned free lesson has the value 0, also with no number of people. `amountsOf` adds these values, so it stays. A given free lesson has the saved price 0 already                                                                                                                                                                                                             |
| `shared/planner/lesson-lists.ts`                  | `lessonLists` also returns the lost lessons whose free lesson has no day. `stepsOf` gets the new steps and loses "postpone". `hasEnded`, `completeAll` and `lockedDays` do not change. A new rule gives what a group is owed; its file is the builder's choice                                                                                                                                                                   |
| `shared/planner/counts.ts`                        | Three new counts: cancelled by the teacher, free, and planned. Lost lessons leave "waiting" and "rescheduled"                                                                                                                                                                                                                                                                                                                    |
| `app/src/message.ts`                              | **`isCharged` gives "no" for a free lesson.** Without this line the July or the June message has one lesson too many                                                                                                                                                                                                                                                                                                             |
| `shared/planner/changes.ts` and `server/planner/` | The check of a lesson allows the two optional fields and checks their rules. The set checks above are new. `store.ts` and `save.ts` read and write the columns, and the step that makes stored lessons neutral clears them too                                                                                                                                                                                                   |
| `app/src/planner-sync.ts`                         | A free lesson and its lost lesson travel in one request when both changed                                                                                                                                                                                                                                                                                                                                                        |
| The backup (`app/src/planner-backup.ts`)          | No change of its own: it uses the server's checks. Tests show that an old file still loads                                                                                                                                                                                                                                                                                                                                       |

**Conflicts between two devices** ("Keep this screen", "Use the saved version") must treat the lost and the free lesson as one edit. Batch 8.8b already has a list of such repairs for moves, before its first button writes a state (DEF-050, DEF-051, DEF-080, DEF-081). This one joins that list.

## Screens

This design names the places. Each screen batch shows a demo first, and the owner approves it.

| Place                                                   | What changes                                                                                                                      | Batch   |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------- |
| The cancel sheet, less than 24 hours before             | "I cancelled" says that the lesson is not held, and that the group is owed this lesson and 1 free one. It needs no new day        | 8.8b    |
| The cancel sheet, 24 hours or more before               | "I cancelled" says skipped and not paid. It said "The lesson moves to another day". "Move to another day" is the second choice    | 8.8b    |
| The panel with "To reschedule"                          | A line for each owed lesson, the free ones too, with a way to choose a day                                                        | 8.8b    |
| A free lesson in the calendar and in its panel          | A word that says that it is free. Its amount is 0                                                                                 | 8.8b    |
| The group's card on **Groups**, and the page of a group | "Owed: 2 lessons", until they are given                                                                                           | 8.8b    |
| The counts of a month                                   | "1 cancelled by me" and "1 free", beside "given", "cancelled, not paid", "cancelled, still paid" and "rescheduled"                | 8.9b    |
| Dragging                                                | A planned owed lesson can be dragged like any other. Its link stays                                                               | 8.8c    |
| The students' calendar                                  | A free lesson is "Lesson", like any other. The words for a lost lesson are decided there; the table has "Postponed: Lesson" today | Phase 9 |

**A trap for the screens of 8.8b.** If she ticks an extra day in **Lesson dates**, or uses **Add lesson**, the app makes an ordinary lesson, and the message of that month charges it. An owed lesson must get its day from the line that says it is owed. The demo must show how she finds this.

## Left to the builder

The names of types, steps, refusals and checks; the file of the rule for "Owed"; the exact words in B2 English, in the demo of each screen.

## Open points for the owner

**1. A lesson is cancelled in time, and the month is paid already. What should the app show her?** Example: everybody has paid June, UAH 4,000. On 10 June the lesson of 18 June is cancelled and not paid.

| Option                                                    | June in the app, and a June message copied again | July message                                                | What tells her about the UAH 500                           |
| --------------------------------------------------------- | ------------------------------------------------ | ----------------------------------------------------------- | ---------------------------------------------------------- |
| A. As the merged rules                                    | 7 lessons, UAH 3,500                             | UAH 4,000                                                   | Only the count "1 cancelled, not paid"                     |
| **B. The same, and the month names the amount (my pick)** | 7 lessons, UAH 3,500                             | UAH 4,000. She changes it to 3,500 by hand if June was paid | June says "1 cancelled, not paid: UAH 500 for each person" |
| C. The app takes it off the next message                  | 7 lessons, UAH 3,500                             | UAH 3,500                                                   | The July message itself                                    |
| D. The month stays as it was paid                         | 8 lessons, UAH 4,000                             | UAH 4,000                                                   | "Owed: 1 lesson": she gives it on another day              |

Why B: it follows "Only show it to her", and it needs no new data. The app cannot know whether June was paid, so it names the amount, and she decides. C needs a record of payments. D does not fit "not charged". With B, batch 8.11 gives the amount, and the screen of 8.9b shows it.

**2. An owed lesson has a new day, and that day is cancelled 24 hours or more before. Is the lesson still owed?** Example: the free lesson has the day 9 July, and the participants cancel it on 5 July.

- **A. Yes, it waits for a day again (my pick).** "Owed" stays as it was, and no payment changes. It fits "until she has given them".
- B. No, it is gone. Rule 3 says "earlier it is not paid", and a skipped lesson is not given again. If it is the lost lesson, its month then goes down by UAH 500.

**3. Should the app remember that it was the teacher who cancelled in time?** The payment is the same for both sides. Only the count of a month differs.

- **A. No: one count, "2 cancelled, not paid" (my pick).** No screen asks for more, and no column is needed.
- B. Yes: "1 cancelled, not paid, 1 cancelled by me, not paid". This needs one more column in the same migration. It cannot be added later for lessons that are cancelled before then.
