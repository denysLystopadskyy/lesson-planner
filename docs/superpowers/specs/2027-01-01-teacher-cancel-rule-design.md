# The cancel rule: owed lessons and the free lesson — design

**Status:** the rule and this design are **approved by the owner** (2027-01-01, about 22:00 UTC: "Approve the design (Recommended)"). Batch 8.11 built its rules and data ([page](../../plan/p8-11-cancel-rule.md)); the screens come later. No question is open. The change of the production database (migration `0004`) ran on 2027-01-01, with the owner's yes.
**This text replaces the version of commit `e0ba87e`.** That version followed a rule of the same afternoon: a lesson cancelled in time was "skipped and not paid", and a cancel was not the same as a move. The owner then wrote a new rule and confirmed it at about 20:04 UTC. The approach is judged again below.
**The picture of the rule:** [Cancel and reschedule rules](https://claude.ai/artifact/T2iymnbXB4CMm6E9iMXsVN), with eight cases and the states of one lesson. The owner confirmed it.
**Changes:** "Cancelling: who pays", "The life of a lesson" and "The payment message" of the [design of 2026-12-17](2026-12-17-lessons-and-week-view-design.md), and three places of the [redesign](2026-12-31-app-redesign-design.md): "Undo instead of questions" (a move happens at once), "Counts for statistics", and the table of what students see.
**One exception, added on 2027-01-02 (owner):** a move of **this and all later lessons** is a schedule change. It asks "who?" only when the first lesson is late, and for that lesson only. The others keep their id and their charged month, and nothing is owed: [Managing lessons like a calendar](2027-01-02-calendar-like-lessons-design.md).
**Batch:** 8.11 in the [plan](../plans/2026-12-17-lesson-tracking.md).

**Words in this page**

- "She" is the teacher. "DM-n" is a rule in [data-modeling.md](../../../.claude/context/data-modeling.md).
- **(owner)** marks what the owner's words decide. **(approved)** marks what an earlier approved design decides. **(owner, on the card of the design)** marks what the approval card named in words, or what one of its two questions decided. **(my call)** marks a choice of this design, with its reason. The owner approved the design with these in it, but the card did not name them.
- **Called off** means: cancelled or moved. The two are one thing, so this page needs one word for them **(my call)**.
- **Late** means less than 24 hours before the lesson starts. **In time** means 24 hours before, or earlier.
- **Owed** means: the group still gets this lesson.
- **The free lesson** is the extra lesson after a late cancel or a late move by the teacher.

## Intent and why

Lessons are paid in advance, for a whole month. So when a lesson does not take place on its day, the money stays and the lesson is still due. The app must remember which lessons each group still gets, until she has given them.

Today the app works differently. Its rules take a lesson that the participants cancel in time out of the month, so the amount of a paid month goes down. They know no lesson that takes place and costs nothing. They do not store who called a lesson off, or when.

No screen uses these rules yet, and no screen can write a cancelled, postponed or moved lesson ([8.8a page](../../plan/p8-08a-lesson-rules.md)). So this is the cheapest moment for the change.

## The rule

The owner confirmed this on 2027-01-01 at about 20:04 UTC: **"Yes, this is the rule"**. The example: a month has 10 lessons, paid in advance.

1. "Cancelled" and "rescheduled" are the same thing. "Rescheduled" means that the new day is chosen at once. "Cancelled" means that it is chosen later.
2. No payment ever changes.
3. The participants, less than 24 hours before: the lesson counts as completed, stays paid and is not given again.
4. The teacher, less than 24 hours before, cancelled or moved: the lesson takes place on another day, and the group gets 1 free lesson. That is 11 lessons: 10 paid, 1 free.
5. Anyone, 24 hours or more before: the lesson takes place on another day, in most cases. No free lesson. If it never gets a new day, it stays owed until she writes it off.

The owner's other words that decide something here, all of 2027-01-01:

| Time (UTC)     | About                                                                       | The owner's words                                                                                                                                                                                                                                                        |
| -------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| about 16:45    | The amount of a month in which a lesson was cancelled                       | "Still 4000. lessons are paid in advance"                                                                                                                                                                                                                                |
| about 16:50    | The payment message                                                         | "Only show it to her". The option: "The message stays as today. The group's month only shows her what is owed …"                                                                                                                                                         |
| about 17:58    | An owed lesson has a new day, and that day is cancelled in time             | "Yes, still owed (Recommended)"                                                                                                                                                                                                                                          |
| about 17:58    | She moves a lesson late                                                     | "Like a late cancel (Recommended)". The option also says: if the move was agreed earlier and she only enters it late, she can say so, and then nothing is owed                                                                                                           |
| about 17:58    | A group never takes its owed lessons                                        | "She can write it off (Recommended)". The option: a step "No longer owed", which she can undo; no payment changes                                                                                                                                                        |
| about 18:05    | Must the app remember who cancelled in time?                                | "Yes, two counts"                                                                                                                                                                                                                                                        |
| 19:52 to 19:55 | The teacher cancels late (a reply on the picture)                           | "lesson is rescheduled and done for free. It was 10 lessons, 1 rescheduled <24h, so basically for teacher would be 11 lessons - 10 paid, 1 free"                                                                                                                         |
| 19:52 to 19:55 | A cancel in time by the participants (a reply on the picture)               | "In most cases it leads to rescheduling"                                                                                                                                                                                                                                 |
| about 20:04    | The participants move a lesson late, and she holds it on the new day anyway | "She chooses each time (Recommended)". The option: "When the participants cancel or move late, the app asks her: "Count it as completed" (paid, not given again) or "Move it anyway" (held on the new day and paid once, as a favour). No new kind of lesson is needed." |

**What this replaced.** Two answers of the same day are no longer true: a cancel in time is not "skipped and not paid", and the next month's message is never one lesson less because of a free lesson.

## Goals, non-goals, anti-goals

- **Goals:** one step calls a lesson off, with the new day now or later; the app knows what each group is owed; no cancel, move or free lesson changes a payment message; every step can be taken back.
- **Non-goals:** a record of payments, or a balance for each person; a free lesson for any other reason; a message to the participants; a time limit for what is owed.
- **Anti-goals:**
  - an amount of a month that changes because a lesson was called off;
  - something owed that disappears without a step of hers, or without a word;
  - a lesson on her calendar on a day when there was none.

## Constraints

- **The payment message** is the one thing that leaves the app. For a planner in which nothing was called off, it stays the same, byte for byte.
- **The app stores no payments.** It cannot know whether a month was paid, or whether its message was sent.
- **The data rules:** every fact once (DM-4), links that the database checks (DM-8), a migration that only adds (DM-22), and a new optional field with one meaning for its absence (DM-42).
- **Old files and old tabs.** The check of a lesson (`fieldProblem` in `changes.ts`) wants "none missing, none more". A new field that is required would make every backup file of today "damaged", and every open tab would be refused.
- **Old history.** `row_history` holds lessons without the new columns for up to 90 days. The runbook that restores them must still work.
- **One teacher uses the app, about once a month.** The app must show what is owed without being asked. A rare case may cost one more tap.

## Approaches

### What the existing states already do

Most of the new rule fits states that are merged:

| The rule                        | Stored today as                                                 | Is it charged today? |
| ------------------------------- | --------------------------------------------------------------- | -------------------- |
| Cancelled: the new day is later | `postponed`                                                     | Yes, in its month    |
| Rescheduled: the new day is now | `moved`, and a new `planned` lesson with the same charged month | Yes, once            |
| Counts as completed             | `cancelled` with `still_paid`                                   | Yes                  |
| Moved anyway, as a favour       | `moved`, and a new `planned` lesson                             | Yes, once            |

So four facts are missing: **who** called it off and whether it was **late**; **the free lesson**, which costs nothing; and that a lesson was **written off**. Each approach must hold all four, and "written off" must work for a free lesson that never had a day.

### Three ways

| Way                                                                        | How it works                                                                                                                                                                                                                                           | For                                                                                                                                                                                                                                                 | Against                                                                                                                                                                                                                                                                                                                                                                                               |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A. Two numbers on the group**                                            | `owed` and `owed_free` go up and down with each step                                                                                                                                                                                                   | Two columns. A write-off is "minus one"                                                                                                                                                                                                             | It stores a total that the lessons already say (DM-4), so the two can differ. Undo cannot know which lesson a number belongs to. Who and when have no place, so the two counts need columns on the lesson anyway. The free lesson still needs a mark, or its month charges it                                                                                                                         |
| **B. The free lesson is a lesson from the start**                          | A late cancel or move by her also makes a second, free lesson that waits for a day                                                                                                                                                                     | Every owed lesson is a waiting lesson: one list, one step "give it a day", one step "No longer owed"                                                                                                                                                | A lesson cannot be stored without a day, so the free one would take a day on which it never was. The calendar, the counts of moves, the question before a group is deleted and the students' calendar must all hide it. One forgotten place shows her a lesson that never was. A late cancel then changes two lessons, and two devices can keep one half each (the kind of DEF-050, DEF-051, DEF-080) |
| **C. Say on the lesson what happened, and link the free lesson (my pick)** | The lesson that leaves its day says who called it off and whether it was late. "The teacher, late" **is** the fact that a free lesson is due. The free lesson is stored when it gets a day, and points to that lesson. A new state means "written off" | Nothing invented is stored, and nothing twice. One column holds the four cases of the rule and serves the free lesson and the two counts. A late cancel without a day changes one lesson. If the free lesson is removed, it is owed again by itself | A free lesson that never had a day has no row, so its write-off needs one more mark on the lesson that she called off. The list of owed lessons has two kinds of lines                                                                                                                                                                                                                                |

**I choose C again, but not in its old form.** The owner approved it with the design. The old version had a mark `owes_free` on the lesson that she called off, and the link `free_for`. The mark is too little now: it cannot give the two counts, and there was no place for a write-off. The new column `called_off` replaces it and says more with one field. The link stays.

**What counts against C, said openly.** With the new rule, B became better than it was: "No longer owed" is one step there, and C needs it in two places. I still prefer C. Its extra mark is one yes-or-no value, checked by the database. The price of B is an invented day that every later screen must know about.

A fourth way, a table of its own for owed lessons, was not followed up. It needs a new kind of item in saving, conflicts, history and backups, and the lessons can already say it.

## The states of one lesson

The picture's diagram, with what is stored:

| In the picture            | Stored status             | Other fields                                                       | In the message of its month | It ends there?         |
| ------------------------- | ------------------------- | ------------------------------------------------------------------ | --------------------------- | ---------------------- |
| Planned                   | `planned`                 | —                                                                  | Yes                         | No                     |
| Owed, waits for a new day | `postponed`               | `called_off`                                                       | Yes                         | No                     |
| (the old day of a move)   | `moved`                   | `called_off`, `moved_to`                                           | No: its new lesson is       | The new lesson goes on |
| Planned on a new day      | `planned`                 | A moved lesson points to it, with the same `charged_month`         | Yes, in the first month     | No                     |
| Given                     | `completed`               | The saved amount, as today                                         | Yes                         | Yes                    |
| Counts as completed       | `cancelled`, `still_paid` | `called_off` = `participants-late`, and the saved amount, as today | Yes                         | Yes                    |
| No longer owed            | `written_off` (**new**)   | `called_off`, and the saved amount                                 | Yes: it stays paid          | Yes                    |
| 1 free lesson owed        | No lesson yet             | `called_off` = `teacher-late` on the lesson that she called off    | No                          | No                     |
| The free lesson           | Any state above           | `free_for` points to the lesson that she called off                | **Never**                   | As any lesson          |

### Every step

"Who" is who takes the decision. She enters every step.

| From                          | Step                                         | Who and when                       | To                                      | Condition                                                                                                                                                                        |
| ----------------------------- | -------------------------------------------- | ---------------------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| planned                       | Call it off, the new day later ("cancelled") | Anyone in time; the teacher late   | postponed                               | —                                                                                                                                                                                |
| planned                       | Call it off, the new day now ("rescheduled") | Anyone in time; the teacher late   | moved, and a new planned lesson         | The new day has no active lesson of the group                                                                                                                                    |
| planned                       | Count it as completed                        | The participants, late             | cancelled, still paid                   | The group has a number of people, as today                                                                                                                                       |
| planned                       | Move it anyway                               | The participants, late; she agrees | moved, or postponed while it has no day | As the two rows above. No free lesson                                                                                                                                            |
| planned                       | It was given                                 | She                                | completed                               | As today                                                                                                                                                                         |
| postponed                     | Give it a day                                | She                                | moved, and a new planned lesson         | The new day is free, as today                                                                                                                                                    |
| postponed                     | No longer owed                               | She                                | written off                             | The group has a number of people                                                                                                                                                 |
| called off late by her        | Give the free lesson a day                   | She                                | a new planned lesson with `free_for`    | No lesson is there for it yet, it is not written off, and the day is free                                                                                                        |
| called off late by her        | The free lesson is no longer owed            | She                                | the same state, with `free_written_off` | No lesson is there for it yet                                                                                                                                                    |
| any state that ended or waits | Undo                                         | She                                | See "Undo"                              | See "Undo"                                                                                                                                                                       |
| planned                       | Remove, in **Lesson dates**                  | She                                | The lesson is gone                      | As the merged step "remove". If it was a new day, the lesson waits again. If it was the free lesson, that is owed again. **Lesson dates does not use this step yet:** batch 8.8b |

- **Calling off is one step,** with three answers: who, late or in time, and the new day or "later". It replaces the steps "cancel", "postpone" and "move from planned" **(owner, on the card of the design)**.
- **So a move asks "who?" too, also in time and after a drag.** Late, the answer decides everything. In time, it only feeds the two counts. Without it, a lesson that the participants moved would be missing from their count, although it is the same thing as a cancel. It costs one tap for each move, and for a move it replaces "happens at once" of the redesign **(owner, on the card of the design)**.
- **A new start time on the same day is not calling off.** The rule speaks of another day. It stays the step "change the start time" **(my call)**.
- **The rule has no exception for a lesson that was called off before, or for a free lesson.** If she calls it off late again, one more free lesson is owed **(owner, on the card of the design)**. If the participants call it off late and she counts it as completed, it is used up.
- **"Move it anyway" may have no day yet.** Point 1 makes the two the same **(my call)**.

### Late or in time: who decides

- The 24 hours compare the start of the lesson, in its own time zone, with the time now. Exactly 24 hours before is not late. A lesson that has begun is late. This is `isLateCancel`, and it does not change **(approved)**. For a move, the start is that of the **old** day **(my call: the notice is for the lesson that does not take place)**.
- **The app proposes, and her answer counts (owner for a move by the teacher; approved for a cancel).** So she can enter late what was agreed in time. It is then stored as in time, by whoever it was, and there is no free lesson.
- **The same is true for the participants** **(owner, on the card of the design)**. They told her two days before, and she enters it today: that is in time, so the lesson is owed.
- For a lesson with no start time the app proposes nothing, and she chooses **(approved)**.

### The participants are late: she chooses each time

The app asks, and nothing is chosen for her **(owner)**:

- **Count it as completed.** The lesson is paid, is in "Earned", and is not given again.
- **Move it anyway.** It is held on the new day and paid once. There is no free lesson, and it is in neither count of cancels in time. That is why "late" is stored here too.

She can take back the first answer with Undo and then choose the second.

## What a group is owed

"Owed" is worked out when it is shown, and never stored (DM-4). For one group it is the number of:

1. lessons that wait for a new day (`postponed`);
2. planned lessons on a new day: a moved lesson points to them, or they have `free_for`;
3. free lessons with no day: `called_off` is `teacher-late`, the free lesson is not written off, and no lesson has `free_for` to it.

- The group's card shows **"Owed: 2 lessons"** until she has given them. The confirmed picture says that a lesson ends when it is given, counts as completed or is written off, and: "Until then an owed lesson stays on the group's card" **(owner)**. So N counts every owed lesson until it is given, also one that has a day. No demo changes that.
- **A lesson that was moved in time is in N too.** Stored, it is the same as a lesson that was cancelled and then got a day, and point 1 of the rule says that the two are one thing **(owner, on the card of the design)**.
- **The rule also says how many of the N have a day** (line 2) **and how many have none** (lines 1 and 3) **(my call)**. How the card words the two, for example "Owed: 2 lessons, 1 has a day", is for the demo of 8.8b.

An owed lesson ends in one of these ways:

| What happens                                                      | Then                                                                              |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| She gives it                                                      | It is not owed any more                                                           |
| The participants call it off late, and she counts it as completed | It is not owed any more                                                           |
| She writes it off: **No longer owed**                             | It is not owed any more. No payment changes. Undo makes it owed again **(owner)** |
| Its new day is called off in time, by anyone                      | It is **owed again (owner)**. No free lesson                                      |
| Its new day is called off late by her                             | It is owed again, and 1 more free lesson                                          |

Only a lesson with no day can be written off. If it has a day, she calls that day off first **(owner, on the card of the design)**.

## The free lesson

- **It is made** by a late cancel or a late move by the teacher, and only by that. Nobody enters it. "Called off by the teacher, late" says that it is due.
- **It is stored only when she gives it a day.** Then it is a planned lesson with `free_for`. A move copies the link, so the free lesson stays free on every day.
- **Giving it works as for any lesson,** so the group needs a number of people first, as today. The saved price is 0.
- **It costs nothing (owner).** It is in no payment message, in any state. Its value is 0 in "Earned" and in "If every lesson is given", also when the group has no number of people.
- **Its `charged_month`** cannot be empty, so it holds the charged month of the lesson that she called off. Only the counts read it: "1 free" stands beside "1 late by me" **(my call)**.
- **If the late step is undone,** a free lesson with no day is not owed any more. The button must say so first. If the free lesson has a lesson item, in any state, the undo is **refused**: she takes that lesson back first. There is always a way: she undoes what happened to it until it is planned, and then removes it in **Lesson dates**. So nothing disappears without a word **(my call)**.

## Undo

| She undoes                    | Result                                                                        | Refused when                                                     |
| ----------------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| A cancel (it waits)           | Planned on its day. `called_off` and `free_written_off` are cleared           | The day is taken, as today. Or its free lesson has a lesson item |
| A move                        | Planned on its **first** day, and the new lesson goes. The fields are cleared | The same, or the new lesson is no longer planned, as today       |
| "Count it as completed"       | Planned on its day                                                            | The day is taken, as today                                       |
| "No longer owed"              | It waits for a day again                                                      | —                                                                |
| "No longer owed", free lesson | The free lesson is owed again                                                 | —                                                                |
| "It was given"                | Planned, and owed again if it was owed                                        | As today                                                         |

**One limit is there by design.** A lesson that was cancelled and then got a day looks the same as one that was moved at once. So Undo on the old lesson always takes back the whole thing: cancel and move. To take away only the new day, she removes the new lesson, and the old one waits again. The merged step "remove" in `lesson-life.ts` does this. **Lesson dates does not use it yet:** `withScreenGroups` in `planner-screen.ts` only deletes the lesson, and the old one would still point to it. Batch 8.8b changes that, as the [8.8a page](../../plan/p8-08a-lesson-rules.md) lists. The bar with **Undo**, right after she gave a day, uses that step **(my call: it needs no new field)**.

## "No payment ever changes"

### What the app does

- **The message of a month counts the lessons that were planned for it.** A lesson that is called off stays in that number in every state: waiting, on a new day, given, counted as completed or written off. Exactly one lesson item is charged for each paid lesson.
- **A new day in another month changes neither month.** The new lesson keeps the `charged_month` of the first one (DM-35). Example: a lesson of June is held in July. The June message still says 10 lessons, and the July message does not count it. The panel of that lesson can say "Paid in June".
- **`amountsOf` goes by the day of the lesson (DM-39), and this stays.** So "Earned" for that lesson is in July. A lesson that waits is in no amount.

### Before or after the message was sent

The app stores no payments and does not know whether the message was sent. **So it does the same in both cases:** the month keeps its number, and the lesson is owed.

- **After the message:** this is what the owner decided. The month is paid, and it stays as paid.
- **Before the message:** the message that she copies later still says 10 lessons, UAH 5,000, and the group is owed 1.
- **If she wants the month to have 9 lessons,** because nobody has paid yet, she does not call the lesson off. She takes its day out in **Lesson dates**. That is planning, and it lowers the month, as today. It leaves nothing owed.

**So only planning changes what a month costs:** days added or taken out, and the price. Calling off, a new day, a write-off and their undo never do **(owner, on the card of the design)**. There is one exception: the undo of an old "cancelled, not paid" lesson, which was stored under the old rules. The month counts it again. The sheet can give a hint when the month of the lesson has not begun: "To plan June without this lesson, use Lesson dates" **(my call; the demo decides)**.

### How many people count in "Earned"

**As today:** the saved amount takes the group's number of people at the moment she presses the button. For "It was given" the card named it **(owner, on the card of the design)**. "Count it as completed" and "No longer owed" follow the same rule **(my call)**. This is `close` in `lesson-life.ts` (DM-38). The price is that of the charged month. Reasons: the approved rule saves the people at the close of every lesson already; a group that changes its size between the paid month and the day of an owed lesson is rare; and no new column is needed.

**A known limit.** June is paid by 4 people, and the group has 5 in July. The June lesson is given on 2 July. "Earned" gets 5 × 500 = UAH 2,500, although UAH 2,000 was paid for it.

**A written-off lesson counts in "Earned"** **(owner, on the card of the design)**. It counts in the month of its own date (DM-39): the last day it was planned for, not the day of the button. So a write-off in August of a lesson of 18 June raises "Earned" of June, a month that is over. It uses the number of people of August **(my call for the month and the number of people)**. Its undo lowers June again.

### What she sees instead of a changed amount

"Only show it to her" **(owner)**: the group's card says what is owed, and the month says what happened. The text of the message does not change, and she can still edit it by hand.

## The counts of a month

The merged rule puts each lesson in one count or in none, by its status (DM-40). That no longer works: a lesson that was cancelled in time changes its status when it gets a day, and would leave its count. So there are two groups of counts. The card named the second group and "free" **(owner, on the card of the design)**. The first group is **(my call)**: it fits the message, and the merged counts have most of it. Both go by the charged month, as today.

**Where the paid lessons are.** Each paid lesson is in exactly one, and the sum is the number in the payment message:

- planned; given; counted as completed; waiting for a day; written off.

**What happened.** Each time that a lesson is called off counts once, also when it got a day later, and also for a free lesson:

- **in time, by the teacher**;
- **in time, by the participants** **(owner: "Yes, two counts")**;
- late, by the teacher;
- late, by the participants: both those that she moved anyway and those that count as completed.

**Free** is a count of its own: free lessons that were given or used up.

**The two groups answer two questions, so one lesson can be in both (my call).** A paid lesson that the participants call off late and that she counts as completed is in "counted as completed" and in "late, by the participants". A free lesson of that kind is in "free" and in "late, by the participants".

- A lesson that is called off twice counts twice, as "rescheduled" does today.
- **The count "rescheduled" goes.** It named every move, and a move is now the same thing as a cancel. The four lines above say more **(owner, on the card of the design)**.
- A lesson from before this rule has no "who", so it is in none of the four lines.

## Worked examples

The group of 4 people and the price of UAH 500 are invented. June and July have 10 lessons each, paid in advance: each person pays **UAH 5,000** for each month. One lesson is worth UAH 2,000 for the group. The lesson that is called off is that of 18 June. All other lessons are given.

### The teacher is late: 11 lessons, 10 paid and 1 free

She gives the lesson on 30 June and the free lesson on 7 July.

|                               | Nothing called off | After the late cancel, the other 9 given | 30 June: the lesson is given | End of July, the free lesson given |
| ----------------------------- | ------------------ | ---------------------------------------- | ---------------------------- | ---------------------------------- |
| The group's card              | —                  | **Owed: 2 lessons**                      | **Owed: 1 lesson**           | nothing owed                       |
| June message, for each person | 10 lessons, 5,000  | 10 lessons, 5,000                        | 10 lessons, 5,000            | 10 lessons, 5,000                  |
| July message, for each person | 10 lessons, 5,000  | 10 lessons, 5,000                        | 10 lessons, 5,000            | 10 lessons, 5,000                  |
| Held for the June money       | 10                 | 9                                        | 10                           | **11**                             |
| Earned in June, the group     | 20,000             | 18,000                                   | 20,000                       | 20,000                             |
| Earned in July, the group     | 20,000             | —                                        | —                            | 20,000                             |
| Counts of June                | 10 given           | 9 given, 1 waits; 1 late by me           | 10 given; 1 late by me       | 10 given; 1 late by me; 1 free     |

**A late move is the same in one step.** On 18 June she moves the lesson to 30 June. The card says "Owed: 2 lessons, 1 has a day" at once. Every other number is as in the table.

### The other cases, when everything is over

| Case                                                      | June message | July message | Held in June  | Held in July | Earned in June                           | Earned in July | Counts of June                                              |
| --------------------------------------------------------- | ------------ | ------------ | ------------- | ------------ | ---------------------------------------- | -------------- | ----------------------------------------------------------- |
| **The participants are late**, counted as completed       | 10, 5,000    | 10, 5,000    | 9 (1 counted) | 10           | 20,000, of it 2,000 for the one not held | 20,000         | 9 given, 1 counted as completed; 1 late by the participants |
| The participants are late, she moves it to 30 June anyway | 10, 5,000    | 10, 5,000    | 10            | 10           | 20,000                                   | 20,000         | 10 given; 1 late by the participants                        |
| **In time**, by the participants, new day 30 June         | 10, 5,000    | 10, 5,000    | 10            | 10           | 20,000                                   | 20,000         | 10 given; 1 in time by the participants                     |
| **In time**, by the teacher, **new day 2 July**           | 10, 5,000    | 10, 5,000    | 9             | **11**       | 18,000                                   | 22,000         | 10 given; 1 in time by me                                   |
| The teacher is late, both lessons given in July           | 10, 5,000    | 10, 5,000    | 9             | 12           | 18,000                                   | 22,000         | 10 given; 1 late by me; 1 free                              |
| In time, never a new day, written off                     | 10, 5,000    | 10, 5,000    | 9             | 10           | 20,000, of it 2,000 for the one not held | 20,000         | 9 given, 1 written off; 1 in time                           |

- **With the new day in July,** both months together earn 40,000. That is the two messages for 4 people: (5,000 + 5,000) × 4. This is true as long as the group keeps its number of people.
- "Held in July: 11" and "July message: 10" are both right. The eleventh is paid in June.

## Data

Three new columns in `lessons` and one new status. `planners`, `groups` and the settings do not change.

| Column             | Type                             | Meaning                                                                                                                                      | Empty or false means                                                                     |
| ------------------ | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `called_off`       | `text`, may be empty             | Who called the lesson off its day, and when: `participants`, `participants-late`, `teacher` or `teacher-late`. The short ones mean "in time" | It was not called off. On a lesson that is no longer on its day: nobody knows who it was |
| `free_for`         | `uuid`, may be empty             | This is the free lesson for that lesson                                                                                                      | An ordinary lesson                                                                       |
| `free_written_off` | `boolean not null default false` | The free lesson for this one never got a day, and is no longer owed                                                                          | It is owed, given or not due: the other fields say which                                 |

**One column for who and late (my call).** The rule has four cases, and the column has four values. Two columns would allow "late, by nobody".

**The database checks** (names are the builder's):

- `called_off` is empty or one of the four values. It is empty on a planned or completed lesson. On a cancelled one it is empty or `participants-late`, and then `still_paid` is true.
- `free_written_off` is true only when `called_off` **is not distinct from** `teacher-late`. A plain `=` gives "unknown" for an empty value, and a check lets that pass.
- `free_for` points to a lesson of the same user (DM-8), has an index (DM-9), is `restrict` like `moved_to` (DM-10), and is not the lesson itself.
- A free lesson has a saved price of 0 or none.
- The list of statuses gets `written_off`. The check on the saved amount asks for it there too.

**The server checks, for a whole set of lessons,** beside the checks for moves (`movesProblem`):

- a free lesson points to a lesson of its own group that is `teacher-late` and has no `free_written_off`;
- a lesson has at most one free lesson that is not `moved`;
- a moved lesson and its new lesson have the same `free_for`.

A unique index cannot do the second check, because a save can hold both lessons of a move for a moment. DEF-046 was solved on the server too.

**In the app** a lesson gets three optional fields: `calledOff`, `freeFor` and `freeWrittenOff`. **A field is there only when it says something** **(my call)**. The server sends no empty one, and refuses `null` and `false`. So a planner in which nothing was called off looks exactly as today: in the answers, in a backup file and in its checksum.

**Why a new status, and not a fourth mark (my call).** "Written off" is an end of its own in the picture. With a mark on `postponed`, every list of waiting lessons would have to remember to leave it out. With a new status, the compiler finds the `switch` statements that do not know it, such as `isCharged` and `countOf`.

### The migration, and the lessons that are stored already

- It is migration `0004`, the next free number on `main`. It adds three columns, one link, one index and the checks. **It changes no row.**
- **Two checks are replaced by wider ones:** the list of statuses, and the check on the saved amount. Every row that passes the old check passes the new one. So this is still "only adds" in the sense of DM-22: the old code can run on the new tables.

**What the rule means for a stored lesson.** The records say that no screen can write a cancelled, postponed or moved lesson yet. So there should be none. **This is from the records. Production was not read for this design.** The rule below holds if there is one, and for a backup file that somebody edited **(my call for the whole table: no stored lesson changes, and no month changes)**:

| Stored under the old rules          | Under the new rules                                                                                                                                                                  |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Planned, completed                  | Nothing changes                                                                                                                                                                      |
| Postponed                           | It is owed and stays charged, as before. No free lesson: nobody knows whether it was late. It is in no count of "what happened"                                                      |
| Moved                               | The same. Its new lesson is owed until it is given                                                                                                                                   |
| Cancelled, still paid               | It counts as completed. Nothing changes                                                                                                                                              |
| **Cancelled, not paid** ("skipped") | **It stays as it is:** in no message, not owed, in no count. To make it owed would raise the amount of a month that may be paid. She can undo it, and then the month counts it again |

No step makes "cancelled, not paid" any more. The database and the server still accept it, or an old backup file would be refused.

### Backup, CSV, runbooks and the way to production

- **Backup:** version 2 stays. The file carries the fields when they are there, and a file of today loads as before. A tab from before the batch refuses a file with a new field or the new status, and says that the file is damaged. A reload helps **(my call: version 3 would stop old tabs for every file)**.
- **CSV** (the table file with one row for each group and month): its six columns stay. It holds the dates of planned and completed lessons only. So after an import nothing is owed, a free lesson comes back as an ordinary, charged one, and a lesson is charged in the month of its new day. The question before the import says so **(owner, on the card of the design)**. Batch 8.8b changes its words.
- **`db/runbooks/restore-planner.sql`:** parts A and B get the three columns. An old version of a row has none of them, so `free_written_off` needs `coalesce(…, false)`. The checks by hand after part A get the free lessons.
- **`db/runbooks/return-to-documents.sql`** does not change. It refuses a planner with any lesson that is not planned, and a free lesson cannot be there without one.
- **The migration needs the owner's yes.** The orchestrating session runs it: a trial on a temporary branch of Neon, then production. It comes **before** the code that reads the columns is deployed.
- **The way back:** until a screen writes the first new value, `git revert` is safe, and the columns can stay.

### Drafts of the data rules

DM-45 and DM-46 are taken by batch 10.4. DM-47 and up were free on `main` at `05d94b9`. **Batch 8.11 checks the numbers again at its merge.**

- **DM-47 (draft). A lesson that leaves its day says who called it off, and whether it was late.** A cancel and a move are one thing, so both store it in `called_off`. Empty on such a lesson means "not known", never "the teacher".
- **DM-48 (draft). Only planning changes what a month costs.** Days added or removed in "Lesson dates", and the price. Calling a lesson off, giving it a day, a write-off and their undo never change a payment message. One exception: the undo of a "cancelled, not paid" lesson from before this rule puts it back into its month.
- **DM-49 (draft). A free lesson says so itself.** `free_for` points to the lesson that the teacher called off late. It is worth 0 and is in no payment message, in any state. A move copies the link.
- **DM-50 (draft). What a group is owed is worked out, never stored.** A free lesson is stored only when it has a day. Never store a lesson with an invented day.

## What changes in the merged work

### Data rules

| Rule                                | Change                                                                                                                  |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| DM-35                               | Stays. One addition: a free lesson holds the charged month of the lesson it is for, and is charged in none              |
| DM-38, DM-45                        | Stay. Two additions: a free lesson is worth 0, and a lesson that was written off is worth its saved amount              |
| DM-40                               | **Rewritten:** two groups of counts, no "rescheduled", and "in time" means in time. Today "in time" means "not charged" |
| DM-41 to DM-44, DM-46, DM-37, DM-39 | No change                                                                                                               |

### Modules

| Module                                            | What changes                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `shared/planner/types.ts`                         | Three optional fields and the status `written_off`                                                                                                                                                                                                                                                                                                                                                                                                                |
| `shared/planner/lesson-life.ts`                   | One step "call off" replaces `cancel`, `postpone` and `move` from planned. New steps: count as completed, give it a day, give the free lesson a day, no longer owed (for both kinds). `undo` follows the table above. New refusals: no free lesson is due here; the free lesson has a lesson item. `isLateCancel` does not change                                                                                                                                 |
| `app/src/message.ts`                              | `isCharged` gives "no" for a free lesson in any state, and "yes" for a written-off one. **Without the first, a month has one lesson too many in its message**                                                                                                                                                                                                                                                                                                     |
| `shared/planner/amounts.ts`                       | `lessonValueOf` gives 0 for a planned free lesson, also with no number of people. `givenNotHeldMinor` gets the written-off lessons. `amountsOf` stays otherwise                                                                                                                                                                                                                                                                                                   |
| `shared/planner/counts.ts`                        | `MonthCounts` and `countOf` are replaced by the two groups of counts and "free"                                                                                                                                                                                                                                                                                                                                                                                   |
| `shared/planner/lesson-lists.ts`                  | `lessonLists` also gives the free lessons that have no day. `stepsOf` gets the new steps. `groupDeletionOf` also says how many lessons are owed, so that the question can name them. **Its `cancelledStillPaid` must leave out the written-off lessons:** it is every lesson with a saved amount minus the given ones, so it would report them as cancelled late. A new rule gives what a group is owed. `hasEnded`, `completeAll` and `lockedDays` do not change |
| `shared/planner/changes.ts`, `server/planner/`    | The check of a lesson allows the three optional fields and the new status, and checks their rules. The set checks above are new, in `lessonSetProblem` and in `decide`. `store.ts` and `save.ts` read and write the columns. `neutralLessons` clears them, or its rows break a check                                                                                                                                                                              |
| `app/src/planner-sync.ts`, `app/src/use-saved.ts` | **Batch 8.8b, not 8.11.** See "Two devices" below                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `app/src/planner-screen.ts`                       | **Batch 8.8b, not 8.11.** `withScreenGroups` must use the step "remove", so that a lesson whose new day is taken out waits again                                                                                                                                                                                                                                                                                                                                  |
| `api/[...all].js`                                 | The built API entry. It is in git, so the batch builds it again                                                                                                                                                                                                                                                                                                                                                                                                   |
| `app/src/planner-backup.ts`                       | No change of its own: it uses the server's checks                                                                                                                                                                                                                                                                                                                                                                                                                 |

**`App.tsx` still makes the message with `generateMonthlyPaymentMessage`,** which counts the days on the screen. With it, a lesson that waits would leave its month, and a free lesson would be charged. It must use `paymentMessageOf` before the first button writes a state. The list on the [8.8a page](../../plan/p8-08a-lesson-rules.md) has this already, for 8.8b.

### Two devices, and the pair of a free lesson and its lesson

Three cases pass the check of the versions and then break a set check:

1. the phone gives the free lesson a day, and the laptop undoes the late step;
2. the phone gives it a day, and the laptop presses "No longer owed" for it;
3. both devices give it a day, with two ids.

**Batch 8.11 builds no new conflict answer (my call).** The server answers `400`, as `movesProblem` does today, so nothing wrong is stored. Batch 8.11 pins the three cases with a DEF row and a `test.fixme`. Reasons: no screen can write these states before 8.8b, and one teacher rarely uses two devices at once.

**The pair joins the repair list of batch 8.8b** (DEF-050, DEF-051, DEF-080, DEF-081), which is done before its first button writes a state. For that list:

- Her undo of the late step is refused while the free lesson has a lesson item, **also when another device placed it**. The refusal must reach the screen as words that she can act on.
- "Use the saved version" treats the two halves of a move as one edit (`withoutDropped` in `use-saved.ts`), and must do the same for this pair.
- "Keep this screen" does not: it works item by item (`resolveOne` in `planner-sync.ts`), and DEF-080 is open because of it. It needs a repair for moves and for this pair.
- The pair must travel in one request when both changed, as the two halves of a move do (`touchedBy` in `planner-sync.ts`).

### Tests that become wrong

They are right for the old rule. Batch 8.11 changes them in its Red commit. Beside the tests below, every test that sends the step `cancel`, `postpone` or `move` must send the new one, also where its result stays right.

| File                              | What is wrong then                                                                                                                                                                                                                                                                                                                                                                                   |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/src/lesson-life.test.ts`     | C3, the table of 40 cells: other steps and one more state. C4 "cancel and postpone, who pays": "the participants, in time: not paid, nothing saved", and "the teacher: postponed" for any time. C4 "move": it has no "who"                                                                                                                                                                           |
| `app/src/message-charged.test.ts` | C8, "the participants cancel one late, and one in time": it expects 7 lessons and UAH 3,500 after a cancel in time. The new answer is 8 and UAH 4,000. The random steps of C8 use the old steps. They must now take in the new ones, the write-offs too. They start from planned lessons, because the undo of an old "cancelled, not paid" lesson does change its month: that gets a test of its own |
| `app/src/counts.test.ts`          | C1 to C7: the counts themselves change, and the tests send the old steps. C7 too: it expects `cancelledInTime` and `cancelledLate`                                                                                                                                                                                                                                                                   |
| `app/src/lesson-lists.test.ts`    | C1: one more state. C6: the list of steps                                                                                                                                                                                                                                                                                                                                                            |
| `api/planner-life.test.ts`        | C9 and C10: they send the old steps                                                                                                                                                                                                                                                                                                                                                                  |

Tests that stay right and get new rows: `amounts.test.ts`, `lesson-value.test.ts`, C7 of `message-charged.test.ts`, C3 of `api/planner-changes.test.ts`, C6 of `api/planner-schema.test.ts`, C23 and C24 of `api/planner-history.test.ts`. "Cancelled, not paid" stays in them as an old row. This list comes from reading the files. No test was run against new code.

### Old behaviours that stop

1. A cancel in time by the participants takes the lesson out of its month, and the amount goes down.
2. Such a lesson is skipped, and nothing is owed.
3. She "postpones" a lesson at any time, without saying when or why.
4. A move asks nothing, and a late move by her brings nothing.
5. "Still paid: yes or no" is her choice about the payment. Now it is a choice about the lesson: count it, or move it anyway.
6. "Rescheduled" is a count of its own, and a cancel by the teacher is never counted as a cancel.

**Approved words that are no longer true.** The demos of the screen batches must replace them:

- "cancelled, not paid" as a count and as a word on a lesson (8.9b, and the approved calendar demo);
- the button "The participants cancelled, no charge" on the cancel sheet. **Move it anyway** takes its place;
- "One tap … the app asks nothing" when the participants cancel: this stays possible in time. Late, she chooses;
- "Given, move, a new time and an added lesson happen at once" in the redesign, for a move: the question "who?" comes first, in time and late;
- readings 1, 2 and 3 in "The demo and the rules of the counts" on the [10.4 page](../../plan/p10-04-calendar.md).

## Screens

This design names the places. Each screen batch shows a demo first, and the owner approves it.

| Place                                                   | What it must show                                                                                                                             | Batch   |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| The sheet that calls a lesson off                       | Who; late or in time, proposed by the app; the new day, or later. Late by the participants: the two choices. Late by her: "and 1 free lesson" | 8.8b    |
| The panel with "To reschedule"                          | A line for each lesson that waits and for each free lesson with no day. Each can get a day, or "No longer owed"                               | 8.8b    |
| A lesson in the calendar and in its panel               | That it is free, or that it is paid in another month                                                                                          | 8.8b    |
| The group's card on **Groups**, and the page of a group | "Owed: 2 lessons"                                                                                                                             | 8.8b    |
| The question before a group is deleted                  | How many lessons the group is still owed                                                                                                      | 8.8b    |
| The question before a CSV import                        | That owed lessons are lost, and free ones come back as charged                                                                                | 8.8b    |
| The counts of a month                                   | The two groups of counts, and "free"                                                                                                          | 8.9b    |
| Dragging                                                | A drop on another day calls the lesson off, with that day as the new one. It always asks who                                                  | 8.8c    |
| The students' calendar                                  | The word for a lesson that waits is "Postponed: Lesson" in the redesign. A written-off lesson has no word yet                                 | Phase 9 |

**A trap for the screens of 8.8b.** If she ticks an extra day in **Lesson dates**, or uses **Add lesson**, the app makes an ordinary lesson, and the message of that month charges it. An owed lesson must get its day from the line that says it is owed. The demo must show how she finds this.

## Left to the builder

The names of types, steps, refusals and checks; the file of the rule for "Owed"; the exact words in B2 English, in the demo of each screen; the form of the question "who?" after a move or a drag.

## Decided by the owner on the card of the design

The owner answered on 2027-01-01 at about 22:00 UTC. The design itself: **"Approve the design (Recommended)"**.

**1. She writes off a paid lesson that was never held. Does its money count in "Earned"?** Example: June has 10 paid lessons. One was cancelled in time and never got a new day. She presses **No longer owed**. The group has 4 people and the price is UAH 500, so the lesson is worth UAH 2,000. The payment message does not change in either case.

- **A. Yes.** Earned in June is UAH 20,000, and the line for lessons that did not take place says UAH 2,000. The reason: the money stays with her. An approved rule already counts a late cancel by the participants "because it stays paid".
- B. No. Earned in June stays at UAH 18,000. "Earned" then means lessons that were given, or counted as completed, and nothing else.

**The owner: "Yes, it counts (Recommended)". This is option A.** A written-off **free** lesson is worth 0.

**2. She moves a lesson in time, for example from Tuesday to Thursday. Must the app ask who wanted it?** Late, it must always ask, because the free lesson depends on it. In time, the answer changes no money and nothing that is owed. It only feeds the two counts. The approved redesign said that a move happens at once, with no question.

- **A. Yes, always.** One more tap for each move, also after a drag. The two counts are complete: "in time: 1 by me, 2 by the participants". A cancel and a move are the same thing.
- B. No, only for a cancel. A move in time happens at once. The month then says "3 moved in time" as a third number, and the two counts hold only the lessons that were cancelled first.

**The owner: "Ask always (Recommended)". This is option A.**

## What the owner's card named

The card named these consequences in words, and the owner approved them with the design:

1. One step calls a lesson off: she says who, late or in time (the app proposes it from the clock, and she can correct it), and the new day or "later".
2. A group's card shows "Owed: 2 lessons" until they are given. A lesson that is moved and has a day counts too, until it is given.
3. Only planning changes what a month costs: days in Lesson dates, and the price. A cancel before the message was sent also keeps the month at 10 lessons; to make it 9, she takes the day out in Lesson dates.
4. A free lesson costs nothing in every month. If she calls a moved lesson or a free lesson off late again, 1 more free lesson is owed.
5. "No longer owed" writes off a lesson that has no day, and Undo brings it back.
6. The counts of a month become: in time by me, in time by the participants, late by me, late by the participants, and free. The count "rescheduled" goes.
7. "Earned" for a lesson that is given later uses the group's number of people on that day, as today.
8. Words from the approved demos change: "cancelled, not paid" and the button "The participants cancelled, no charge" go.
9. A CSV import loses what is owed; the question before the import will say so.
