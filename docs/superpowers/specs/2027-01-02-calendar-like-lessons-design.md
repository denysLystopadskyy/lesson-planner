# Managing lessons like a calendar — design

**Status:** **approved by the owner** on 2027-01-02, on a question card ("Approve the design (Recommended)"). Batch 8.12 builds the rules of Part 1, with no screen ([page](../../plan/p8-12-later-lessons.md)); it lists the questions that it met.
**Research:** [RP-19](../../research/rp19-calendar-like-lessons.md).
**Pictures:** [Lesson Planner: manage lessons like a calendar](https://claude.ai/artifact/ErVmwhzVdM3g4JVGcjsGfb), 16 boards with invented data, private to the owner. The owner said "Right direction (Recommended)". They are the base of this design, and not the approval of a screen: each batch still shows a clickable demo. **Two boards changed after that answer,** because the check of the design found a gap: the late question has a fourth answer, and in **Plan July** a group with planned lessons starts with nothing chosen.
**Builds on:** [The cancel rule](2027-01-01-teacher-cancel-rule-design.md) (batch 8.11) and [The planner around a calendar](2026-12-31-app-redesign-design.md). **One rule of the cancel design gets an exception (owner):** a move asks who wanted it, but a schedule change asks only about a late lesson. Nothing else of the two designs changes.

**Words in this page**

- "She" is the teacher. "DM-n" is a rule in [data-modeling.md](../../../.claude/context/data-modeling.md).
- **(owner)** marks an answer of the owner. The table "What the owner decided" has the words. **(my call)** marks a choice of this design, with its reason.
- **Calling off** and **late** mean what the cancel rule says: a lesson does not take place on its day; less than 24 hours before it starts.
- **Schedule change** is the new word: this lesson **and all later ones** get another weekday or another time.
- **Placed by hand** means: a called-off lesson points to this lesson (`moved_to`), or it is a free lesson (`free_for`).

## Intent and why

The owner asked: "how to manage events/lessons similar way google calendar does : free slots - find time; moving of event is asking - if it is this only / all / future only; In future we will add participants - students; Etc."

**Our reading, shown to the owner on the first card and not corrected:** she should plan and change lessons directly on the calendar, without going back to tick days month by month.

What is missing today:

- **A new weekday reaches one lesson at a time.** A new usual time already reaches all planned lessons from today on (DM-33). A new weekday does not. It even takes the start time away from the lessons that stay on the old weekday.
- **Nothing says when she is free,** and nothing says that two groups are at the same time.
- **A month is planned group by group.** "Lesson dates" ticks a whole weekday with one tap on its heading, but she opens each group for it.

## What the owner decided

On question cards, in the night from 2027-01-01 to 2027-01-02. Each row has the chosen option word for word.

| About                                                        | The owner's answer                                  | What the option said                                                                                                                        |
| ------------------------------------------------------------ | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| The scope                                                    | "1 and 2, students later (Recommended)"             | Changing several lessons and finding a time are designed fully. For students only: nothing built now blocks them. No student data is stored |
| A group changes its weekday                                  | "Same lessons, new days (Recommended)"              | Each lesson moves and stays paid in its month. Nobody is asked "who", nothing is owed, no free lesson                                       |
| The first lesson of that change starts in less than 24 hours | "Cancel rule for that one (Recommended)"            | The app asks who wanted it, for that lesson only. The later ones move without a question                                                    |
| Repeating lessons, first card                                | "Fill a period in one step (Recommended)"           | **Replaced by the next row.** That card had a wrong number: it said 9 ticks for a month of one group, and it is 2 taps                      |
| Repeating lessons, corrected card                            | "A month for all groups (Recommended)"              | One step "Plan July", with a list of all groups. No "Repeat" in **Add lesson**. The app stores no repeating rule                            |
| What makes her busy                                          | "Her lessons only (Recommended)"                    | Lessons of all groups. No Google calendar, no blocked times                                                                                 |
| The hours                                                    | "Teaching hours in Account (Recommended)"           | From and to for each weekday, or no lessons. Filled in at first                                                                             |
| "Etc."                                                       | "Remove this and all later,Holidays for all groups" | Both were chosen. A note on a lesson was not                                                                                                |
| How the app knows the later lessons                          | "A. Group and weekday (Recommended)"                | No change to the database. A lesson placed by hand stays                                                                                    |
| The pictures                                                 | "Right direction (Recommended)"                     | The eight points of the card are the base of this design                                                                                    |
| This design                                                  | "Approve the design (Recommended)"                  | With ten of my calls, named on the card. See the end of this page                                                                           |
| The order of the batches                                     | "Before Phase 9 (Recommended)"                      | After 8.8c. 8.10 and 7.7 keep their place and can run beside them                                                                           |

## Goals, non-goals, anti-goals

- **Goals:** one sheet changes one lesson or also the later ones; the app proposes free times; one page plans a month for all groups; she always sees the list before something changes, and can undo it.
- **Non-goals:** a repeating rule; student names; reading her own Google calendar; blocked times; a note on a lesson; reminders, invitations and a booking page; an end or an archive for a group.
- **Anti-goals:**
  - a schedule change that changes what a month costs, or that brings a free lesson by mistake;
  - a late move that costs her nothing only because she pressed the other button;
  - a planned month that charges a lesson twice;
  - a lesson that moves or disappears and was not in the list she saw.

## Constraints

- **The payment message** counts lessons by the charged month (DM-35).
- **One active lesson for each group and day,** also in the database.
- **A group with no usual time at all gives no lesson a time** (rule of batch 8.7).
- **The length belongs to the group** (DM-34).
- **Only the app knows the steps of a lesson.** The server checks the form of a lesson, and accepts a new day for a lesson that keeps its id.
- **No action of the app gives a kept lesson another day today.** This design is the first one that does. See "Two devices".
- **The security policy and the library stay** ([RP-18](../../research/rp18-calendar-library.md)).

## Approaches

### How the app knows the later lessons

| Way                                           | For                                                                                                               | Against                                                                                                          |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| **A. From the group and the weekday** (owner) | No new data. Works for every stored lesson. A group has at most one lesson a day, so a weekday is never ambiguous | A lesson that she placed by hand on another weekday does not follow                                              |
| B. A series mark on each lesson               | It could follow a lesson that was placed by hand                                                                  | A change of the production database. The stored lessons have no mark, and every way to make a lesson must set it |
| C. A stored repeating rule with exceptions    | Lessons never run out                                                                                             | A month would have a price before she planned it. Exceptions are the hard part in every calendar                 |

### How a lesson gets its new day in a schedule change

| Way                                            | For                                                                                                                                                             | Against                                                                                                                                  |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **The same lesson with a new day (my call)**   | It is exactly the owner's "same lessons, new days". It keeps its id, its price and its charged month. Later data of a lesson, such as attendance, stays with it | The old day keeps no trace in the calendar. `row_history` has it for 90 days                                                             |
| A moved lesson and a new one, as in a call-off | It uses the step that exists                                                                                                                                    | The group's card would say "Owed: 3 lessons", and the counts would say that she called three lessons off. The owner decided the opposite |

### Where the hours and the holidays are stored

| Way                                    | For                                                                            | Against                                                                                              |
| -------------------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| **In the settings document (my call)** | Small, read and saved as one whole (DM-2), already in the backup. No migration | Two devices that change any setting at the same time get one conflict                                |
| A table for holidays                   | One row for each                                                               | A new kind of item in saving, conflicts, history, backup and the restore file, for a few rows a year |

## Part 1 — This lesson, or this and all later ones

### Which lessons are "later"

She starts from one lesson, the **picked** one. The later ones are the lessons that

1. are in the same group and on the same weekday,
2. are on a later day,
3. are **planned**, and
4. are not placed by hand.

**The second choice is offered only when** the picked lesson is planned, is not placed by hand, and its day is today or later. It is offered also when no later lesson is planned yet, if its weekday is a usual day of the group: then it changes the picked lesson and the usual day **(my call: else the last lesson of a planned month could not start a new schedule)**.

**The first choice is selected at first** **(my call: it changes less)**. The words name the weekday: "This and all later Tuesday lessons".

### A new weekday

She drags the lesson, or uses **Move to another day**. The sheet asks which lessons, and shows each one with its old and new day.

- **Every lesson moves by the same number of days.** From Tuesday to Thursday is 2 days later for each.
- **At most 6 days earlier or later.** A whole week or more is not a new weekday, so then only "Only this lesson" is there **(my call)**.
- **The first new day is today or later.**
- **The new weekday must not be a usual day of the group already.** Else "all later" is there but cannot be chosen, with the reason: "Beginners A already meets on Thursdays" **(my call)**.

| A later lesson                                | What happens                                                  |
| --------------------------------------------- | ------------------------------------------------------------- |
| Has the usual time, or no time                | The new day, and the new time if she chose one                |
| Has a time of its own                         | The new day. Its own time stays (DM-33)                       |
| Its new day has an active lesson of the group | It stays on its old day, and the list says so                 |
| Its new day is in a holiday                   | It moves, and the list says so **(my call: she may want it)** |
| Its new time overlaps another group           | It moves, and the list warns                                  |

- **The picked lesson** always takes the day and the time that she chose. **The others follow her change, and not her values:**

| She changed          | The later lessons                                               | The usual times                                                                                                  |
| -------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Only the day         | The new day. Every time stays                                   | The usual time goes with the day: Tue 17:00 becomes Thu 17:00, also when the picked lesson has a time of its own |
| The day and the time | The new day. Those with the usual time or none get the new time | The new weekday gets the new time                                                                                |

- **A weekday that is no usual day stays none (my call).** She added some Wednesdays by hand and moves them to Friday: the lessons move, and Friday does not become a usual day. Else **Plan July** would offer Fridays that nobody agreed on.
- **"All later" always has a time, or keeps what is there.** She can take the time away from one lesson only **(my call: a usual day without a time does not exist in the data)**.
- **The charged month stays.** A lesson of 29 June that lands on 1 July is still paid in June. The June message keeps its number, and July does not charge it. This is true in both directions.
- **Nothing is owed, no count of called-off lessons changes, and nobody is asked who wanted it (owner).**

**This must not go through the change of usual times in the group editor** (`withGroupTimes`). That function reaches every lesson from today on, also those before the picked one, and it would empty their time.

### When the picked lesson is late

The picked lesson starts in less than 24 hours, or has begun. Then **that one lesson** follows the cancel rule **(owner)**, and the app asks who wanted the new day. Nothing is selected at first.

| Her answer                              | The picked lesson                                                        | The later lessons   |
| --------------------------------------- | ------------------------------------------------------------------------ | ------------------- |
| I did                                   | Called off by the teacher, late, with the new day. 1 free lesson is owed | The schedule change |
| The participants, count it as completed | Counted as completed on its old day                                      | The schedule change |
| The participants, move it anyway        | Called off by the participants, late, with the new day. No free lesson   | The schedule change |
| It was agreed more than 24 hours before | Part of the schedule change, like the others                             | The schedule change |

- **The last answer is (my call).** The cancel rule lets her enter late what was agreed in time, so this sheet must let her too.
- **If the day of the picked lesson is today or tomorrow and it has no start time,** the app cannot know. It asks, as the cancel rule does.
- "Count it as completed" needs the number of people, as always.

### A new time on the same day

The same question comes when she changes only the start time.

- A new time on the same day is not calling off. So nobody is asked who, also when it is late (approved with the cancel rule).
- "All later": the picked lesson gets the new time, and so does every later one that has the old usual time or none. One with its own time stays, and the list says so.
- The usual time of that weekday becomes the new time.
- **The difference to the group editor:** the editor changes the lessons from today on, and this changes them from the picked lesson on. Both stay.

### Remove

A new button **Remove…** on a planned lesson. Removing is **planning:** the lesson is gone, nothing is owed, and its month costs less. Until now only **Lesson dates** could do it.

| Choice                            | It removes                                                                          | Usual times     |
| --------------------------------- | ----------------------------------------------------------------------------------- | --------------- |
| Only this lesson                  | The picked one                                                                      | Stay            |
| This and all later Monday lessons | The picked one and the later ones                                                   | The Monday goes |
| All later lessons of the group    | Every planned lesson of the group from the picked day on that is not placed by hand | Stay            |

- **The third choice is there only when it removes more than the second (my call).** With one weekday the words are "This and all later lessons".
- **The sheet shows what each month costs before and after,** in the numbers of the payment message: "June: 5 lessons → 2". A lesson on 1 July that is paid in June lowers June.
- **It says what to do when a month is already paid:** cancel the lessons, and the group still gets them.
- **Never a late lesson (my call).** Every lesson that starts in less than 24 hours, or has begun, stays, whichever choice she takes and whatever its weekday. So does a lesson of today or tomorrow with no start time, because the app cannot know. The sheet says: "Today's lesson stays. If it does not take place, cancel it." Else a late cancel could be hidden as planning. The owner's principle on the late move is the reason: the result depends on the notice, not on the button.
- **Not for a lesson placed by hand (my call).** It is owed. She can call it off.
- **Called-off and given lessons stay,** and so do owed lessons that wait. The list says how many lessons stay and why.

### After it

- **The bar with Undo** says what happened: "3 lessons of Beginners A moved to Thursday". **Undo** brings back every lesson and the usual times as they were. Removed lessons come back with the same ids.
- **Undo exists only in the bar.** A schedule change is no state of a lesson. Later she changes the schedule again **(my call)**.

## Part 2 — Find a time

### Where

- **Add lesson:** after the group is chosen. The sheet gets a start time too, filled with the usual time of that day.
- **Move to another day,** for one lesson or as the start of a schedule change.
- **Give a day** to an owed lesson or a free lesson. The step stays the one of the cancel rule. So a lesson that gets its day here is not charged again.

**It only fills in the day and the time.** What the step does, and what it asks, does not change. So a free time can never bring a free lesson or a new charge by itself.

### What is free

- **The days:** those on screen, for the week view and the day view. In the month view it takes the week of the lesson, or the current week **(my call)**. The arrows go to the next week.
- **A day is left out** when it is over, is a holiday, has no teaching hours, or has an active lesson of this group.
- **Busy** is every planned or given lesson with a start time, of **all** groups, also those that **Show** hides. The lesson that she moves is not busy.
- **Length:** that of the group. A free gap must hold the whole lesson.
- **Today** starts now.
- A lesson that goes past midnight is busy on the next day too.
- **A lesson with no start time** cannot be compared. The day says "1 lesson with no time".

### What it proposes

- **One start for each day,** the one nearest to the time that she knows: the time of the lesson that she moves; else the usual time of that weekday; else the first usual time of the group in the week. When two are equally near, the earlier one.
- **Possible starts:** each full and half hour in a gap, the first minute of a gap, and the time that she knows. Half hours are the steps of dragging.
- **The list also shows the free hours of the day,** so that she can answer "could we start at six?". **Type a day and a time** is always there, and takes any time.
- **A group with no usual time** sees the free hours, and instead of a proposal **Enter the usual times first**.
- **With nothing free** in the week: "No free 90 minutes this week" and the next week as a button.

**Example.** Teaching hours 09:00 to 21:00, a lesson of 90 minutes, usually at 17:00. On Wednesday another group is there from 18:00 to 19:30. Free are 09:00 to 18:00 and 19:30 to 21:00. The proposal is 16:30.

### Two lessons at one time

A warning, **never a stop (on the "Etc." card)**: "Teens Club is there from 17:30. You can still take this time." It comes in **Add lesson**, in a move, in a new time, in the list of a schedule change and in **Plan a month**. Lessons that only touch do not overlap: one ends at 18:30 and the next starts at 18:30.

A time outside the teaching hours or in a holiday gets a line of the same kind **(my call)**.

## Part 3 — Plan a month

A page, opened from **Groups** with the button **Plan July**. The month is the one that Groups shows. A month that is over has no button.

- **One row for each group:** a checkbox, the name, the usual days and times, one button for each day, the number of lessons and the amount for each person.
- **The days** are the usual weekdays of the group in that month, from today on.

| A usual day                                                         | In the row                                                              |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Free, and the group has no lesson that is charged in this month yet | Chosen. A tap leaves it out                                             |
| Free, and the group has such a lesson already                       | Not chosen. A tap chooses it, and the checkbox of the group chooses all |
| Has an active lesson of the group                                   | A tick: "planned already". It cannot be taken out here                  |
| **Has a lesson that was called off**                                | Not chosen, with the word. A tap chooses it **(my call)**               |
| In a holiday                                                        | Not in the row. The line at the top counts them                         |
| At the time of another group, stored or in this list                | Chosen, with a warning                                                  |

- **Why a called-off day is not chosen:** on Tue 6 July a lesson was called off and moved to Thursday. It is paid once. A new lesson on the 6th would charge the month once more.
- **Why a group that is planned already starts with nothing chosen (my call).** July is planned on four Tuesdays. In the middle of the month she moves the later ones to Thursdays. Now Thu 8 July is a usual day with no lesson. If the page chose it, one tap for the other groups would charge this group 5 lessons in place of 4. A lesson on 1 July that is paid in June does not count as planned for July.
- **The number and the amount** are those of the payment message after the step. So a lesson on 1 July that is paid in June has its tick, and does not count in July.
- **A group with no usual time** cannot be planned. Its row has **Enter details**.
- **The button names the number:** "Plan 15 lessons". The new lessons are ordinary ones: the usual time, the length of the group, and the month of their day as the charged month. **A month with no price of its own gets the price of the group, and it is stored,** as **Lesson dates** does today. So a later change of the group's price does not change a past month.
- **Undo** in the bar takes all of them out again.
- **Lesson dates stays** for one group. There a tap on a weekday heading leaves the holidays out, and a tap on one day still takes it **(my call)**.
- **A day that she took out of a month before** is offered again when she plans that month again, and it is not chosen. The app keeps no list of refused days **(my call)**.

## Part 4 — Teaching hours and holidays

Two parts on **Account**, each with its own save.

**Teaching hours**

- From and to for each weekday, or "No lessons". One range for a day **(my call: no lunch break; a second range can be added later)**.
- At first: Monday to Saturday, 09:00 to 21:00 **(the example on the owner's card)**.
- "To" is later than "from", on the same day.
- They limit **Find a time** only. She can still put a lesson at any time. The calendar shades the other hours.

**Holidays**

- A first and a last day, for all groups. One day is a range of one day. At most 100 ranges **(my call: a limit, as DM-2 asks)**.
- **Adding one never touches a lesson.** The app says "2 lessons stand on 12–18 July" and shows them. She moves, cancels or removes each one, because only she knows whether the month is paid.
- The calendar shows the word "Holiday" on the day.
- No title and no note, so nothing personal is stored **(my call)**.
- Public holidays of a country are not filled in.

## Worked example — a new weekday

Invented: Beginners A, 4 people, UAH 250 for each, Tuesdays at 17:00. June 2027 is planned: 1, 8, 15, 22 and 29 June. July is not planned. On 10 June she drags the lesson of Tue 15 to Thu 17 and chooses all later ones.

|                                 | Before                | After                             |
| ------------------------------- | --------------------- | --------------------------------- |
| Lessons                         | 1, 8, 15, 22, 29 June | 1, 8, **17, 24** June, **1 July** |
| Charged month of each           | June                  | June                              |
| June message, for each person   | 5 lessons, 1,250      | 5 lessons, 1,250                  |
| The usual time                  | Tue 17:00             | Thu 17:00                         |
| Owed, and free lessons          | none                  | none                              |
| Counts of June: "what happened" | none                  | none                              |
| If every lesson is given, June  | UAH 5,000             | UAH 4,000                         |
| If every lesson is given, July  | 0                     | UAH 1,000                         |

Then she plans July: the Thursdays are 1, 8, 15, 22 and 29 July. The 1st has a tick. She plans 4. The July message says **4 lessons, UAH 1,000** for each person.

**The same on Tue 15 June at 14:00.** The lesson starts in 3 hours. She answers "I did". That lesson is called off late by her and stands on 17 June. The card says "Owed: 2 lessons, 1 has a day": the moved one and the free one. The lessons of 22 and 29 June move as above. The June message still says 5 lessons.

## Data

**No table changes, and no migration.** Two optional fields in the settings document (DM-42):

| Field           | Holds                                                                                                            | Absent means                              |
| --------------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `teachingHours` | For "1" (Monday) to "7": a start and an end, such as 09:00 and 21:00. A weekday that is not there has no lessons | Monday to Saturday, 09:00 to 21:00        |
| `holidays`      | A list of ranges, each with a first and a last day                                                               | No holidays. An empty list means the same |

- **One function says what absence means:** `fullSettings`. Nothing is filled in at load.
- **The server checks both fields,** and refuses a wrong one.
- **A save that lacks a field keeps what is stored.** An open tab of the old version sends the settings without them, and must not delete her holidays. Batch 10.4 plans the same rule for its two fields of a group. So "no holidays" is saved as an empty list. This is for a save of changes only.
- **Replacing everything** (loading a backup, its Undo, Clear All) takes the settings as they are sent. So an older file without the fields brings back the first hours and no holidays, as it does for the price and the length of batch 10.2. Undo brings back exactly what was there **(my call)**.
- **Backup:** version 2 carries both fields. **CSV** does not carry them, so an import keeps hers.

### Drafts of the data rules

DM-47 to DM-50 belong to batch 8.11, which is merged. On 2027-01-02 these three are the next free numbers. **They are checked again when a batch makes them rules.**

- **DM-51 (draft). A schedule change gives a lesson a new day; calling off gives the group a new lesson.** In the first the lesson keeps its id and its charged month, nothing is owed, and nobody is asked who. In the second the old lesson says who called it off. A late lesson is called off, unless she says that the change was agreed in time. Never use one for the other.
- **DM-52 (draft). "Later lessons" are worked out, never stored:** the same group and weekday, planned, and not placed by hand.
- **DM-53 (draft). A lesson that was called off still holds its day when a month is planned.** A new lesson there is a second charge, so it needs a tap of hers.

DM-48 ("only planning changes what a month costs") gets one addition: a schedule change does not change it either.

## Two devices

A schedule change is the first action that gives a stored lesson another day. The records of DEF-052 to DEF-055 say that no action did that. So the rules batch repeats those cases.

- **All or nothing on the screen.** The lessons and the usual times are one edit. "Use the saved version" must take back the whole edit. Today it would not: for a new usual time it puts back the time and the length of the lessons that followed (DEF-071, `withoutFollowed` in `app/src/use-saved.ts`), but never their day. So the usual day would be Tuesday again, and the lessons would stay on Thursdays. Batch 8.12 repairs this.
- **"Keep this screen" on a taken day must lose no lesson.** The phone adds a lesson of the same group on Thu 24. The laptop moves Tue 22 there. Today the stored Thursday lesson takes the values of the laptop's lesson, and the next save **deletes** the Tuesday one (`resolveOne` in `app/src/planner-sync.ts`; tried with the real functions, not with the server). Two paid lessons become one, and June costs less. That answer was made for a **new** lesson. **The right result here (my call):** the other device's lesson keeps Thursday, hers stays on Tuesday, both are charged, and the app says so. Batch 8.12 starts with a test for it.
- **A day that is taken only when she saves** is a conflict, as today.
- **A change of more than 500 items** is split, as today. A schedule change of one group is far below that.

**Likelihood: low.** One teacher uses the app about once a month. So another case of two devices with no cheap repair gets a DEF row and a skipped test, and does not hold the batch. **The two cases above are not such cases:** the owner approved that no lesson is lost.

## Students, later

Nothing about students is stored **(owner)**. What was checked:

- **A lesson keeps its id in a schedule change.** So attendance for each student and lesson can point to it. The case of two devices above is the one that would break this today.
- **No rule here reads the number of people** except for the amounts that exist.
- **Find a time** takes a list of busy times. The busy times of a student can be added to that list.
- **Plan a month** makes ordinary lessons, so students of the group belong to them.

What a design for students must decide first:

1. What they are for: attendance, payments for each person, invitations, or a calendar for each.
2. Names are personal data of other people, perhaps of children. Who may see them, how long they stay, how they are deleted, and what the privacy page says.
3. Whether the number of people stays a field or is counted from the names.
4. Whether the cancel rule goes by the group or by each student. Products for tutors decide for each student (RP-19).
5. Issue [#102](https://github.com/denysLystopadskyy/lesson-planner/issues/102): a preview copies production data.

## Screens

Each batch shows a clickable demo first. The boards give the base.

| Place                                               | New                                                                            |
| --------------------------------------------------- | ------------------------------------------------------------------------------ |
| The panel of a lesson                               | **Remove…**. "Which lessons?" in **Move to another day** and in the start time |
| The sheet after a drop (batch 8.8c)                 | The same question, before "who"                                                |
| **Add lesson**, **Move to another day**, give a day | **Find a free time**, and the warning about an overlap                         |
| The calendar                                        | Shaded hours, "Holiday", and the free places while she looks for a time        |
| **Groups**                                          | **Plan July**                                                                  |
| **Account**                                         | Teaching hours, Holidays                                                       |

**For the demos to solve:** on a phone of 375 × 667 the sheet with the list covers about four fifths of the screen; a list of 12 or more lessons; and the steps "which lessons", "who" and "which day" in one flow with **Back**.

## Batches

Every batch is one pull request, and can go to production alone. The [plan](../plans/2026-12-17-lesson-tracking.md) has a section for each.

| Batch | What it delivers                                                        | Needs                  |
| ----- | ----------------------------------------------------------------------- | ---------------------- |
| 8.12  | The rules of a schedule change and of removing: no screen               | 8.11                   |
| 8.13  | The screens of 8.12, with the question after a drop                     | 8.12, 8.8b, 8.8c; demo |
| 8.14  | Teaching hours and holidays: settings, Account, shading in the calendar | 10.4; demo             |
| 8.15  | Find a time, and the warning about an overlap                           | 8.14, 8.8b; demo       |
| 8.16  | Plan a month                                                            | 8.14, 10.3, 10.4; demo |

**Their place (owner: "Before Phase 9 (Recommended)"):** after 8.8c and before Phase 9. 8.10 and 7.7 can run beside them. The rules of 8.12 can start now: 8.11 is merged, and they have no screen.

### What changes for the batches that are planned already

| Batch                  | Change                                                                                                                                                                              |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 8.11 (merged)          | None                                                                                                                                                                                |
| 10.3 (in review), 10.4 | None. **Add lesson** gets its start time and **Find a free time** in 8.15                                                                                                           |
| 8.8b                   | No change of scope. One request to its builder: the move sheet starts with the question "who", and 8.13 puts "Which lessons?" before it                                             |
| 8.8c                   | No change of scope. Until 8.13 a drop changes one lesson                                                                                                                            |
| 8.9b                   | None. A schedule change is in no count                                                                                                                                              |
| 8.10, 7.7              | None                                                                                                                                                                                |
| Phase 9                | One more row in "What students see" of the redesign: after a schedule change the entry stands on its new day, with no "Moved to" on the old one. Holidays are not shown to students |

## Product risks

For the test design. Techniques are ISTQB terms.

| Risk                                                          | Level  | Main technique                                                                                        |
| ------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------- |
| A schedule change alters a payment message                    | High   | Metamorphic testing: any schedule change, and the messages of every month stay the same byte for byte |
| A lesson moves that should stay, or the other way round       | High   | Decision table testing: state × placed by hand × own time × day taken                                 |
| A late move brings no free lesson, or an early one brings one | High   | Boundary value analysis at 24 hours, with decision table testing of the four answers                  |
| A planned month charges a lesson twice                        | High   | Decision table testing of the days of a row                                                           |
| A proposed time is not free                                   | Medium | Boundary value analysis of the gap and the length; both clock changes; a lesson past midnight         |
| Two devices keep half of a change                             | Medium | State transition testing with two devices                                                             |
| An old tab deletes her holidays                               | Medium | Equivalence partitioning: with and without the fields                                                 |

## Left to the builder

The names of types, steps and files; the exact words in B2 English; whether a free place is a background event or a button; how the list behaves with many lessons.

## Not verified

- The teacher has seen nothing of this. Nobody asked her how often a group changes its weekday.
- The number of taps to plan a month today, about 6 for each group, was counted from the code of the page and not in the app.
- The pictures were looked at in Chromium only.

**A known gap:** **Remove…** never takes a late lesson, but **Lesson dates** can still untick today's lesson as planning. The approved cancel design allows that, so this design does not change it.

## What the card of this design named

The owner approved the design with these calls in it:

1. A schedule change keeps the same lesson and gives it a new day. The old day shows no trace; Undo is in the bar only.
2. "All later" moves at most 6 days, and not to a weekday on which the group already meets. Lessons with their own time keep it.
3. Late change: a fourth answer, "It was agreed more than 24 hours before". No free lesson then.
4. Remove never takes a lesson that starts within 24 hours, or an owed one. She cancels those.
5. Find a time: one proposal a day, nearest to the usual time, starts at full and half hours. Hours at first: Monday to Saturday, 09:00 to 21:00, one range a day.
6. Plan July: a group that already has July lessons starts with nothing chosen, and a cancelled day is never chosen by itself.
7. Plan July stores the month's price, as Lesson dates does today.
8. A holiday is two dates without a name. It touches no lesson.
9. Hours and holidays go into the settings. No change of the production database.
10. Two devices change the same day: no lesson is lost. Hers stays on its old day, and the app says so.

The card also said what is not in it: an end or archive for a group that stopped. "Plan a month" keeps offering it until she deletes it.

## Seven smaller calls, confirmed after the approval

The card did not name these. The pull request listed them, and on 2027-01-02 the owner was asked in the chat "Are my seven smaller design choices, listed in pull request 198, fine with you?" The answer: "Go". This page reads it as a yes to all seven:

1. "Only this lesson" is selected at first.
2. When she changes only the day, every later lesson keeps its time.
3. Extra lessons on a weekday that is not a usual day can move together, and the new weekday does not become a usual day.
4. A lesson whose new day is in a holiday moves anyway, and the list says so.
5. Loading an older backup brings back the first teaching hours and no holidays.
6. At most 100 holidays.
7. In Lesson dates, a tap on a weekday heading leaves the holidays out.

The demo of each screen batch shows them again before any screen code.

## Six calls that no card named

They stay **(my call)** until the owner sees them. The demo card of the batch must name them:

- **8.13:** the second choice is offered also when no later lesson is planned yet, if the weekday is a usual day; "all later" always has a time, or keeps what is there; the third choice of **Remove…** is there only when it removes more than the second.
- **8.15:** in the month view, **Find a free time** takes the week of the lesson or the current week; a time outside the teaching hours or in a holiday gets a line.
- **8.16:** the app keeps no list of refused days.
