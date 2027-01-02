# Batch 10.4 — The calendar and the money of the period

Phase 10 · [Plan home](README.md) · Prev: 10.3
([#178](https://github.com/denysLystopadskyy/lesson-planner/issues/178)) · Next: 8.8b
([#173](https://github.com/denysLystopadskyy/lesson-planner/issues/173)) · Issue:
[#179](https://github.com/denysLystopadskyy/lesson-planner/issues/179)

**Status (2027-01-02): Part A is merged and live** (2027-01-01 at 17:31:08 UTC,
[#192](https://github.com/denysLystopadskyy/lesson-planner/pull/192), squash commit `9bcabc1`), and its two columns are on
production (migration `0003`, 2027-01-01, about 17:49 UTC). **Part B is built and reviewed, and the owner approved
its real screens** (2027-01-02). It waits for its merge. It is
[#208](https://github.com/denysLystopadskyy/lesson-planner/pull/208), a pull request of its own.

**This page has two parts, and each is a pull request of its own.** The owner wants as much work in parallel as possible.

- **Part A, "Batch 10.4, rules",** has no screen: rules with tests, two database columns as a file, and the research. It is
  the first pull request. She sees nothing new.
- **Part B** is the screens and the saving of the two new fields. It waits until batch 10.3 is on `main`, and it stays in
  issue #179.

**Does Part A read or write the two new columns on production? No.** No code that runs on production names
`groups.color` or `groups.letters`: only `db/schema.ts`, the tests and the restore file do, and the deployment holds none
of them. The build runs no migration, so the merge does not create the columns either. **So Part A
can merge before the migration has run.** One file needs the columns: `db/runbooks/restore-planner.sql`, which a maintainer
runs by hand. Its head says so, and names what to do until then. Part B reads the columns, so there the order is: review,
the columns on production with the owner's yes, then the merge.

## Goal

The main page is a calendar with day, week and month, and the money for the period on screen. Until batch 8.8b the money
is one figure, "If every lesson is given".

## Test basis

- Issue #179, "Done when", and its comments.
- [The planner around a calendar](../superpowers/specs/2026-12-31-app-redesign-design.md), Part 2, without the actions of 8.8b.
- The [design system](../superpowers/specs/2026-12-31-design-system.md): "Group colours", "Group badge and chip", "Lesson".
- The [plan](../superpowers/plans/2026-12-17-lesson-tracking.md), section 10.4, with the two changes below.
- The approved demo and its 13 calls, below.
- [data-modeling.md](../../.claude/context/data-modeling.md): DM-4, DM-5, DM-11, DM-12, DM-22, DM-35, DM-38 and DM-39.
- The code that exists: `amounts.ts`, `lesson-life.ts`, `clock.ts`, `message.ts`, `WeekView.tsx`, `LessonDialog.tsx`.

## Two changes of the plan

Stage 1 found both. They are in the [plan](../superpowers/plans/2026-12-17-lesson-tracking.md) and in the hub since the pull request of Part A.

1. **The bar with Undo comes with this batch,** for an added lesson and for a new start time. The plan had the bar in
   8.8b. Batch 8.8b then adds its own actions to it. Source: call 1 of the approved demo.
2. **This batch changes the database.** A group gets two columns, `color` and `letters`. The plan's section named no
   database change. Source: call 4 of the approved demo. By the rule of [backend.md](../../.claude/context/backend.md)
   the columns reach production before the merge, with the owner's yes.

## Existing solutions

- **The calendar:** FullCalendar 7.2.0. The research, the trial and the verdict are
  [RP-18](../research/rp18-calendar-library.md). The next section has its limits.
- **The value of a lesson:** `amountsOf` had the rule inside. It is now one exported function, and `amountsOf` uses it.
- **The sign of a group:** no function exists here. `groupsToSetUp`, `screenGroupsOf` and the others know no colour. A
  library for initials is not needed for two letters, and none that we know compares Latin and Cyrillic shapes. We did
  not search for one: **our own rule, about 60 lines**.
- **The last view:** one value in `localStorage`. No library.

### The seven limits of the library

| #   | Limit                                                                          | What this batch does                                                                                      |
| --- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| 1   | The end of its range does not belong to the range                              | The app keeps the view and one date. Title, money and lists come from `periodOf`                          |
| 2   | A lesson that ends after midnight is also drawn on the next day                | The library gets an end of 23:59:59 on the lesson's own day                                               |
| 3   | On a phone its week is unreadable, and its list leaves out the empty days      | On a phone the week is our own list and the month our own small grid. The library draws the day           |
| 4   | The focus is lost when a lesson moves to another day                           | The app puts the focus back after an action                                                               |
| 5   | The keyboard cannot reach an empty day, and a click on one needs `interaction` | **Add lesson** is a button and asks for the day. The click is an extra, and `interaction` is in the build |
| 6   | Dragging has no keyboard form, and Escape does not stop a drag                 | Batch 8.8c. The panel can do the same, and Undo takes a drop back                                         |
| 7   | Five lessons at the same time are each 34 pixels wide in a week on a laptop    | At most 3 side by side, then "+2"                                                                         |

**Two traps for the tests.** With Playwright's fake clock the library writes a wrong label at 01:00. In WebKit a
screenshot by Playwright itself breaks the security policy, so a test counts violations before it takes a screenshot.

## UI research, demo and approval

- **Research:** [RP-18](../research/rp18-calendar-library.md) and [RP-15](../research/rp15-app-redesign/rp15-app-redesign.md).
- **Demo:** [The calendar, the actions and the money](https://claude.ai/artifact/NwTPjcG7oc2jd5kBQHwsjQ) in Claude
  design. Private to the owner, invented data only. Each board names its batch: 10.4, 8.8b, 8.9b or 8.8c.
- **Both answers are from 2027-01-01,** on two question cards. They are also on
  [issue #179](https://github.com/denysLystopadskyy/lesson-planner/issues/179#issuecomment-8280297292).

**Question 1, word for word:**

> Do you approve the demo of the calendar, the actions and the money (https://claude.ai/artifact/NwTPjcG7oc2jd5kBQHwsjQ) for batches 10.4, 8.8b, 8.9b and 8.8c, with the moves below and the calls listed under "Approve as shown"?
>
> "Before" is the Calendar page that you approved for 10.3.
>
> PHONE, 375 × 667
>
> - New above the lessons: arrows with the dates, Day/Week/Month, Today, + Add lesson, and the money (134 pixels high with two currencies).
> - So the first lesson of the week moves down by 128 pixels: from 211 to 339 in 10.4, to 367 in 8.8b and to 415 in 8.9b.
> - Whole lessons in view without a scroll: all 6 before; 5 of 7 in 10.4; 4 of 7 in 8.8b and 8.9b. She scrolls 134 pixels for the rest in 10.4, and 210 in 8.9b. With one currency it is less. At 375 × 812, 10.4 needs no scroll.
> - A lesson row grows from 28 to 44 pixels, and the whole row opens the lesson.
> - Previous week, This week and Next week become arrows and Today.
> - Month: Payment messages ends at 370 (446 in 8.9b), above the bar at 609. The last week of the month needs a scroll. A tap on a day scrolls its list into view.
> - A lesson opens as a sheet from below, over half to two thirds of the screen.
>
> LAPTOP, 1280 × 720
>
> - The list becomes a calendar with hours, from 273 down. A normal week fits without a scroll.
> - A lesson opens at the right, 324 pixels wide, and the calendar gets narrower.
>
> COPY MESSAGE
>
> - 3 taps through Groups, 4 through the month. No scroll on the small phone.

**The text of the option "Approve as shown": the 13 calls.**

> My calls: (1) The bar with Undo comes with 10.4 already, for an added lesson and a new time; the plan has it in 8.8b. (2) Until 8.8b a past lesson has no "To confirm". (3) Badge letters are 13 pixels. (4) Colour and letters are saved with the group: two new database columns, and I ask you again before production. She changes the letters in Edit. (5) Only hours with lessons are drawn, at least 9 (6 in Day); the row "No time" shows when needed. (6) At most 3 lessons side by side, then "+2"; it lies over the third one. (7) On a phone, week and month are our own drawing; Show is a sheet. (8) Amounts are 22 pixels, her default currency first. (9) "Mark all as given" replaces "as completed". (10) Lessons that need a new date stand in the list of lessons to confirm; on a phone the line names only those to confirm. (11) Late cancellations read "In 'Given': UAH 1,800.00 for cancelled lessons". (12) A drag moves in 30-minute steps; Escape does not stop it, Undo takes it back. (13) The phone test will hold the first lesson at 339 and Payment messages above the bar.

The other option was "Change something". **The owner's answer, word for word:** "Approve as shown"

**Question 2, word for word:**

> Has the teacher seen this demo: the calendar, the actions on a lesson, and the money (https://claude.ai/artifact/NwTPjcG7oc2jd5kBQHwsjQ)? The plan says that she sees it before batch 10.4 is built. The demo is private to you, so you would show it to her yourself. If she said something, please write it in the notes, without her name.

The options were "Not yet" and "Yes, she has seen it". **The owner's answer, word for word:** "Yes, she has seen it". The
answer has no note about what she said.

### Two numbers on the card that were not exact

- **"All 6 before; 5 of 7".** The two demos do not have the same lessons. The new one has one more in that week, to show
  two lessons side by side.
- **"A lesson row grows from 28 to 44 pixels".** 28 was the button with the time. The row around it was about 37.

### In the demo, but not named on the card

These points come back on the card that compares the real screens with the demo.

- The bar with Undo stands at the bottom, on a phone above the three places. It covers nothing and has no timer.
- After **Add lesson** the calendar goes to the day of the new lesson.
- A cell of the month holds at most 3 lessons, then "2 more". That button and "+2" open the list of the day in the panel.
- On a phone every day of the week is in the list, with "No lessons" on an empty one.
- The sign of a group is also on Groups and on the page of the group.
- **Enter it** opens the number of people and the times of the first group that needs them, then goes on to the next.
- In 8.8b, "I did" in the cancel question has two ways: a new day now, or "Later. It waits in Lessons to confirm".
- A price and a number of people stand in the panel only for a lesson that counts.

## The demo and the rules of the counts

The review of [8.9b, rules](p8-09b-counts.md) left four readings for the owner (issue #180). The note that asked for them
on the card came at 11:53 UTC, after the approval at 11:47. **So no card has named them.** None of them touches the
screens of this batch.

"On a board" means that a picture of the approved demo shows it. "In the demo" means that the demo does it after some
clicks, and no board shows it.

| #   | The rule                                                                                        | What the approved demo says                                                                                                                                                                                                                                                                                                        | Where                                                                                                                                | Fits?                                                                                               |
| --- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| 1   | "In time" and "late" mean not paid and paid. Nothing else about lateness is stored              | On a lesson: "Cancelled, still paid", and "Cancelled, not paid" in its panel. On the month of a group: "1 cancelled in time · 1 cancelled late". The cancel question asks "Less than 24 hours before the lesson?" with "Yes, it stays paid" and "No, it is not paid". The panel then says "less than 24 hours before" or "in time" | On boards: `s3`, `s3group`, `s2cancel`. The sentences of the panel: in the demo                                                      | **No.** To charge differently she must give a false answer about the time, and the month repeats it |
| 2   | "Rescheduled" counts moves. A lesson moved twice counts 2                                       | The month line counts the same way                                                                                                                                                                                                                                                                                                 | In the demo: open Beginners A. No board shows the word, and no board has a lesson that moved twice                                   | Yes, but never shown                                                                                |
| 3   | A cancellation by the teacher is never "cancelled"                                              | "I did" leads to "Move the lesson" or "Postpone the lesson". The month line then says "rescheduled" or "waiting for a new date"                                                                                                                                                                                                    | The question is on the boards `s2cancelI` and `s2cancelLater`. The month line: in the demo                                           | Yes, the line is never shown                                                                        |
| 4   | The count "given" holds completed lessons only. The money "Given" also holds late cancellations | The same word for both: "2 given" on the month of a group, and the figure "Given" with the line "In 'Given': UAH 1,800.00 for cancelled lessons"                                                                                                                                                                                   | The figure is on the board `s3`. The count: in the demo, open Beginners A. The only board of a month, `s3group`, has no given lesson | **No**                                                                                              |

**Points 1 and 4 went back to the owner on 2027-01-01,** with new boards: section 10 of the demo. The month of one group
there has all five counts, and one lesson that moved twice.

## The second round of cards (2027-01-01)

The whole record, with every answer in its order, is on the issues:
[#173](https://github.com/denysLystopadskyy/lesson-planner/issues/173#issuecomment-8284280519),
[#180](https://github.com/denysLystopadskyy/lesson-planner/issues/180#issuecomment-8284281005) and
[#179](https://github.com/denysLystopadskyy/lesson-planner/issues/179#issuecomment-8284281397).

| What                                                                                                                                  | The owner, word for word                                                                                        | What follows                                                                                                                        | Batch                        |
| ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| The colour and the letters of a group: a free colour is used again; TC, T2, T3; a Latin "AB" and a Cyrillic "АВ" are the same letters | "Accept all three"                                                                                              | Built here as it is                                                                                                                 | 10.4                         |
| The word over the money                                                                                                               | "Money says "Earned""                                                                                           | **Earned** beside **If every lesson is given**. A lesson and the count keep "Given"                                                 | 8.9b                         |
| The cancel sheet, when the participants cancel                                                                                        | "Approve, with exception"                                                                                       | One tap. The 24 hours decide, and the app asks nothing about them. The counts say "cancelled, not paid" and "cancelled, still paid" | 8.8b, 8.9b                   |
| The teacher cancels less than 24 hours before                                                                                         | "the lesson is not conducted and the next lesson is conducted for free as a compensation for the inconvenience" | **A new rule. No batch has built it.** It waits for its own question, with amounts                                                  | 8.8b and the rules behind it |

- **Decided by the design, so not asked:** "rescheduled" counts moves, so one lesson that moved twice gives 2.
- **None of this changes a screen of 10.4.** This batch shows one figure, "If every lesson is given", and it cancels nothing.

## The card after the two reviews (2027-01-02)

The first build of the screens was reviewed at `7b282e5`. It worked, but it did not look like the approved demo, and this
page did not say so. The owner saw five pictures, each with the demo beside the build, and three questions. **The owner,
word for word:**

| Question                                                                                                                                                                                 | The answer                            |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| "Should I change the build to the approved demo before the final approval card? It is fix round 1 of 2." The card named six differences on a phone and five on a laptop                  | "Like the demo (Recommended)"         |
| The bar with **Undo** lies over the lowest lessons until she scrolls or closes it, and could hide the lesson that she has just changed. "What should it do?"                             | "Keep, show the lesson (Recommended)" |
| She changes a start time and presses Cancel, Escape or the cross: the app asks "Discard what you typed?". The small dialog of before closed without a question. "Which one do you want?" | "Ask first (Recommended)"             |

The option "Keep, show the lesson" says: "The bar stays at the bottom and can lie over other lessons. The page scrolls so
that the lesson she changed is always in view above the bar."

## The approval of the real screens (2027-01-02)

The owner saw eight pictures with invented data: the Calendar of `main` and the new screens at 320 × 568, 375 × 667, 375 × 812,
768 × 1024, 1280 × 720 and 1280 × 800, and the demo beside the build on a phone and on a laptop. **The owner, word for word:**

| The question on the card                                                                              | The answer                       |
| ----------------------------------------------------------------------------------------------------- | -------------------------------- |
| On a phone: "You chose \"Like the demo\", and the build now has that look. Do you approve it?"        | "Approve (Recommended)"          |
| On a laptop and a tablet: "Do you approve the look?"                                                  | "Approve (Recommended)"          |
| How it behaves: "The demo left these points open, and the builder decided them. Do you approve them?" | "Approve (Recommended)"          |
| What stays open: "Is it all right to merge with these points?"                                        | "Merge with these (Recommended)" |

**What the card named,** each with its number:

- **Phone, 375 × 667:** the first lesson from 194 to 335, 5 of 7 lessons in view, the money at 193 to 323, the end of **Payment
  messages** at 370, and the days of the month from 387. After an import from 284 to 425, after a refused save from 368 to
  509, under "Sign in to save" from 392 to 533. At 375 × 812 all seven are in view; at 320 × 568 from 246 to 335.
- **Groups, Edit and Account:** the names 36 pixels to the right, the name field 84 narrower, nothing up or down.
- **Laptop, 1280 × 720:** the first lesson from 183 to 301, the money at 128 to 220, the panel at 88 to 445. After an import
  from 249 to 367, after a refused save from 277 to 395, and then 3 or 4 of 7 lessons whole in view.
- **Tablet, 768 × 1024:** the first lesson from 195 to 375, and a lesson as a sheet from below.
- **Every difference from the demo** and the points of the list "What the page and the card left open" below, except two: the
  wider column of the name on Groups between a phone and a laptop, and that two groups keep the same letters after a restore.
- **What stays open:** DEF-106 (for batch 8.8b), DEF-107, the larger script (145 to 237 kB, compressed), the one question of
  an old tab, the small targets, and what nobody checked: a real phone with its keyboard, a screen reader, Firefox, two real
  devices, and Safari on an iPhone.

## Design, Part A

### The value of one lesson

`lessonValueOf(group, lesson)` in `shared/planner/amounts.ts`:

- `null` when the lesson is in no amount: cancelled and not paid, postponed, moved.
- Else the price, the currency, the people and the value. `participants` and `valueMinor` are `null` when the number of
  people is not known. So the panel can say "No number of people" and never multiplies.
- `amountsOf` adds these values. Fault V6 shows it: one fault in the function fails the tests of both.
- **One output differs from before, for a lesson that cannot be stored:** a planned lesson with `earned`. It was in "given",
  and now it is only in "if every lesson is given". `lessonProblem` and the database refuse such a lesson. The review compared
  the old and the new `amountsOf` on 3,000 random planners and found no difference.

### The colour and the letters of a group

`shared/planner/group-signs.ts`: `lettersOf(name)` and `withSigns(groups)`.

- **Colour:** the first of the eight colours that the fewest groups have. So groups 1 to 8 get colours 1 to 8, group 9
  gets colour 1 again, and a new group takes a colour that a deleted group left free. **The demo did it differently:** it
  numbered the groups and never used the number of a deleted one again. So with groups 1 to 3, after group 2 goes, a new
  group gets colour 4 in the demo and colour 2 here. The reason: with the demo's way a colour can be there twice while
  another is free. The owner accepted the rule of this page on a second card.
- **Letters:** the first letters of two words, or the first two letters of one. Spaces and commas part words. A hyphen does
  not. Small letters become capital ones, and a stress mark goes. A name with no letter and no digit gives "??".
- **Two groups with the same letters:** the later one gets its first letter and a number: TC, T2, T3. After 9 come letters
  (TA, TB). For groups that get
  their signs together, later means the position on the screen, then the id.
- **Cyrillic:** the same rule: "Ранкова група" gives "РГ". A Latin "AB" and a Cyrillic "АВ" look the same on a badge, so
  they count as the same letters.
- **What a group has is never changed.** Letters that she gave are reserved first, also for a later group.

**Accepted by the owner on 2027-01-01** ("Accept all three"): the free colour, T2 and T3, and the look-alike pairs. **The
builder's calls** where the design system is silent: the comma and the hyphen, "??", and the letters after 9.

### "Not set", and a colour for life

Both columns can be empty, and empty means "not given yet". A group from before this batch has an empty sign.

**A sign that is only worked out is not for life.** It depends on the other groups. If group 1 goes, group 2 would become
colour 1. So the sign must be saved before the list of groups can change.

- **No migration fills it.** The rule for letters would then exist twice, in SQL and in TypeScript.
- **Part B fills it at her first edit:** every edit of the planner takes the groups through `withSigns` first and saves
  them with the edit. Before that edit nothing can have changed, so the signs on the screen are already the ones it saves.
- **An import** fills the signs in the same way, for a backup file from before this batch.
- **`null` and a missing field mean the same:** not given yet. The database gives `null`, and a saved item lacks the field.
- **34 groups with one first letter get 34 signs.** The next one gets the plain letters again. This is accepted.
- **The limit:** a group that an old tab adds, deletes or moves in between. The next edit of the new version then gives the
  missing signs as they are at that time.

### The two columns

`groups.color integer` and `groups.letters text`, both with no default. `groups_color_check` allows 1 to 8.
`groups_letters_check` allows one or two characters with no space at the ends. `isGroupColor` and `isGroupLetters` in
`shared/limits.ts` hold the same limits for the app. The app refuses every kind of space, and the database only the
plain one.

### The days that the library shows

`periodOfRange` in `app/src/calendar-range.ts` turns `currentStart` and `currentEnd` into the first and the last day. **The
money does not use it.** It is for the check that the library and `periodOf` show the same days.

`calendar-range.recorded.json` holds 54 ranges that FullCalendar 7.2.0 gave in Chromium on 2027-01-01. They are recorded,
not written by hand. **How:** the page of the trial in RP-18 went to each date in each view, once for each time zone of an
account, and a script saved `currentStart` and `currentEnd` of the view. The three time zones of the browser gave the same file.
The script is not in the repository. **The file is fixed, so it cannot notice a new version of the library.** The live check is
C16, in Part B. The 5,976 cases of stage 1 ran in the trial and are **not** part of this suite.

### The view that she used last

`app/src/calendar-view.ts`, with the key `lessonCalendarView` in `localStorage`. It holds `day`, `week` or `month`. Any
other value, no value, or a browser that blocks its storage gives the week. The name starts like none of the old planner
keys, so the checks of batch 7.5 stay true. It holds nothing of the planner.

## Design, Part B

- **One date and one view.** `App` keeps them from the address. The title, the money and the lists come from `periodOf`. The
  library gets the same date and draws, and it never says which period it is.
- **The signs are given in the reducer,** from the groups before the edit. The server fills a missing one from what it
  holds.
- **A sign that the app gave asks nothing, on either device.** The first edit gives every group a new version, so an open
  tab on her other device met "Changed on another device" at its next change. Two cases need no choice (`withoutNewSigns`):
  - **there only the sign is new:** her change goes again, on the new version, and the stored sign stays;
  - **here only the sign is new:** their change stays, also when they deleted the group. The first build forgot this case.
    She was asked about a group that she did not touch, and **Keep this screen** took back a saved price (review 1, F1).
    `withStoredSigns` keeps what she changed field by field, and takes the rest from the server. A group that both devices
    changed still asks, and so does a deleted group that got a new lesson here.
- **The same letters twice, for life:** both groups keep them, and she can change one in **Edit**. This answers the
  "To decide" below.

### What the page and the card left open, and what the builder chose

Each line says what she sees. **The owner approved them on the card with the real screens** (2027-01-02, above).

- **A lesson that is not on its day** stands on the day that it has in the planner, with a word: "Cancelled", "Cancelled,
  still paid", "Needs a new date", "Moved" or "Did not take place". No button makes one yet; a backup can hold one.
- **Another view** opens on today when the period on screen holds today, else on its first day.
- **Free hours** are added before the lessons. An empty week shows 9:00 to 18:00, an empty day 9:00 to 15:00.
- **Under 1024 pixels** a lesson opens as a sheet from below, also on a tablet.
- **In a narrow column** fewer than three lessons stand side by side: 44 pixels for each.
- **The month on a phone:** a day with three or more lessons shows one sign and "+2", because two signs and a number do not
  fit 49 pixels. At 320 pixels a day with two lessons shows one sign and "+1". Today is chosen at first.
- **The dates say "Jun",** where the demo says "June". A lesson says "19:00, 60 minutes", and the demo "19:00–20:00".
- **What closes a panel is the word "Close" at the top right,** as in the demo. The owner answered on the card of the UI rules
  (2027-01-02): "Icon later, with others (Recommended)".
- **The day on a phone** has hours of 44 pixels (the demo: 40), so that a lesson of an hour is as high as any other control
  there. At 375 × 667 both lessons of an evening are in view.
- **The month on a phone leaves the days of the next month empty.** The demo shows their numbers in grey, and their signs.
- **The letters in Edit** have the label "Letters", with no help and no sign beside them. The demo has "Two letters in the
  calendar" and the sign.
- **The sheet of a lesson** has rows: day, time, state and price. The head of the day view says "Tuesday 16", and the demo
  "Tue 16".
- **An empty week on a phone** says "No lessons this week." and then "No lessons" for each day.
- **Add lesson** starts with "Choose a group", and with today or the first day of the period.
- **A lesson added to a hidden group** shows the group again.
- **The bar with Undo** lies over the lowest lessons until she scrolls or closes it, and never over the lesson of the step
  (owner, above). At the end of the page it covers nothing. It waits while she is on Groups.
- **A period with no lesson** says 0.00 in her currency. Only lessons of unknown value give words.
- **Payment messages** lists every group, also a hidden one.
- **The letters** stand beside the name in **Edit**, so the name field is 84 pixels narrower. They become capitals, and
  letters that look like those of another group are refused.
- **A sheet takes no press in its first half second,** so that a double tap does nothing by mistake.
- **Change the start time** is a step inside the panel. **Cancel, Escape and the cross ask "Discard what you typed?"** when the
  time was changed (owner, above).
- **The sentence about the usual length** of the old dialog is gone. The panel says "17:00, 90 minutes".
- **Between 640 and 735 pixels, and between 864 and 959,** the column of the name on Groups is wider than before.

## Part B: what waits for 10.3

Reading and saving the sign also waits for Part B. That code needs the columns on production, and Part A must be able to
merge without them.

1. **Saving the sign.** `GroupItem` gets `color?` and `letters?`. Both are optional, as 10.2 does for its new fields.
   - **A missing field means "keep what is stored".** `groupProblem` refuses a group that lacks a field today. If the two
     were required, an open tab of the old version could not save a group. If a missing one meant "empty", that tab would
     take the sign away.
   - `GROUP_COLUMNS`, `groupOf` and `writeGroups` in `server/planner/` read and write them, with `coalesce`.
   - `alreadySaved` compares whole values. A repeated save of an old tab, which lacks the two fields, must not become a
     conflict.
   - `groupItemOf` and `sameGroup` in `app/src/planner-screen.ts` build a group from named fields. They must carry both, or
     every edit loses them.
   - After a revert of the code, a tab of this version is refused by the old server ("not a field the planner holds"),
     until she reloads. Batch 8.6c had the same limit.
2. **Notes of the review of Part A, for the builder of Part B:**
   - **Check an imported sign before `withSigns`.** A stored colour that is not 1 to 8 does not disturb the other groups, but
     `withSigns` leaves it as it is, and the database refuses it.
   - **`isGroupLetters` looks only at the length and at spaces.** It accepts U+0000 and half of a surrogate pair. The check of
     a group must also call `isStorableText`, as it does for the name.
   - **The same letters twice, for life:** group "TC" is deleted, a new group takes "TC", and then the old one comes back, by
     Undo, by an import or by the restore file. **To decide:** do both keep "TC", or does one get new letters?
   - **For the owner's card with the real screens:** the numbers can mislead. "Group 1", "Group 10" and "Group 2" give G1, G2
     and G3. "B1 Monday", "B1 Morning" and "B2 Evening" give BM, B2 and BE, so a B1 group shows "B2". "Anna B" and "Анна В"
     give AB and А2. These pairs look alike and are not caught: Ё and Ë, Ї and Ï, and the letters "ТЗ" beside "T3".
3. **The screens:** everything in the test conditions C14 to C32.
4. **The dependency:** `@fullcalendar/react` 7.2.0 and `temporal-polyfill` 1.0.9.
5. **Clean up:** `mondayOf` and `addDays` of `app/src/week.ts` go with the old week list. One test of `amounts.test.ts`
   uses them.

## Product risks

R1, R2 and R7 are in [testing.md §1.8](../../.claude/context/testing.md#18-product-risks) and the owner has not rated them,
so they count as medium. The numbers of the other rows are the builder's.

| Risk                                                                            | Likelihood | Impact | Risk level | Effect on testing                                                                  |
| ------------------------------------------------------------------------------- | ---------- | ------ | ---------- | ---------------------------------------------------------------------------------- |
| The money does not fit the period on screen (the main risk of the design)       | 2          | 3      | 6 high     | 3-value boundary values, both ends of each period, fault seeding, the live library |
| R1: the payment message is wrong, now also for a month with no price of its own | 2          | 3      | 6 high     | The golden messages; `paymentMessageOf` for the new month                          |
| R4: an edit is lost or refused, because an old tab does not know the two fields | 2          | 3      | 6 high     | Old tab × new server and new tab × old server; fault seeding                       |
| The new version runs before the columns exist: every planner route answers 500  | 1          | 3      | 3 medium   | The release steps, in this order; the suite with the columns alone                 |
| R7: a control leaves the first screen of a phone                                | 2          | 2      | 4 medium   | Measured positions at 375 × 667 and 375 × 812                                      |
| A group changes its colour or letters                                           | 2          | 1      | 2 low      | Metamorphic testing over every deleted group                                       |
| The library breaks the security policy                                          | 1          | 3      | 3 medium   | A count of violations in each view, with a planted one that must be found          |

## Entry criteria

- [x] Batch 8.9a (`ae06422`) is merged.
- [x] The test basis above is written down.
- [x] The owner approved the demo, and the teacher has seen it.
- [x] Batch 10.2 (`fd944b4`, #189) is merged.
- [x] Batch 10.3 ([#178](https://github.com/denysLystopadskyy/lesson-planner/issues/178)) is merged (#193, `a52ba4c`). Part B needs it.
- [x] Part A can pass its own exit criteria with only what it ships: no code of it needs the columns on production.

## Test conditions

**Part A. All are covered.** `V` is `app/src/lesson-value.test.ts`, `G` `app/src/group-signs.test.ts`, `R`
`app/src/calendar-range.test.ts`, `W` `app/src/calendar-view.test.ts`, `S` `api/planner-schema.test.ts` and `H`
`api/planner-history.test.ts`.

| ID  | Test condition                                   | Test level                    | Test type             | Technique                        | Coverage items                                                                                                                                                                          | File |
| --- | ------------------------------------------------ | ----------------------------- | --------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| C1  | The value of one lesson                          | Component testing             | Functional, black-box | Decision table testing           | 15: 6 states × number of people known or not; another charged month; a free lesson; the dearest lesson                                                                                  | V    |
| C2  | The value is the lesson's part of the period     | Component testing             | Functional, black-box | Metamorphic testing              | 4: planned, charged in another month, completed, cancelled and still paid                                                                                                               | V    |
| C3  | The letters that a name gives                    | Component testing             | Functional, black-box | Equivalence partitioning         | 20: words, digits, spaces, signs, Cyrillic, letters in two parts, ß, emoji, letters above 65,536                                                                                        | G    |
| C4  | Two groups never get the same letters            | Component testing             | Functional, black-box | Equivalence partitioning         | 22: the second, the third, the order, the same position, letters of her own, look-alike letters, 20 groups; saved look-alike letters; each of the 13 look-alike pairs; 34 and 35 groups | G    |
| C5  | The colour of a group                            | Component testing             | Functional, black-box | Boundary value analysis, 3-value | 13: 0, 1, 7, 8, 9 and 17 groups; groups 1 and 9; a free colour; the colour with the fewest groups; beside a stored 0, 9, 10 and 1.5                                                     | G    |
| C6  | A group keeps its sign for life                  | Component testing             | Functional, black-box | Metamorphic testing              | 15: nine groups, each one deleted; another order; new names; a new first group; the same object; nothing given is changed                                                               | G    |
| C7  | The limits of a colour and of the letters        | Component testing             | Functional, black-box | Boundary value analysis, 3-value | 22: 9 colours, 13 letters                                                                                                                                                               | G    |
| C8  | The days that the library shows are `periodOf`'s | Component testing             | Functional, black-box | Boundary value analysis          | 57: 3 zones × 3 views × 6 dates, recorded; 2 device zones; one week worked out by hand                                                                                                  | R    |
| C9  | The view that she used last                      | Component testing             | Functional, black-box | Equivalence partitioning         | 15: 3 views; the first time; only the last one; 6 wrong values; a refused read and write; the name of the key, and that it is no old key                                                | W    |
| C10 | The checks of the two columns, and the app's     | Component integration testing | Functional, black-box | Boundary value analysis, 3-value | 18: 7 colours and 11 letters, in the database and in `limits.ts`                                                                                                                        | S    |
| C11 | The code of before works with the columns        | Component integration testing | Functional, black-box | Equivalence partitioning         | 5: an old row, today's insert and update, a saved group keeps its sign, a replaced planner has none                                                                                     | S, H |
| C12 | The restore file brings the sign back            | Component integration testing | Functional, black-box | State transition testing         | 8: part A and part B × a history with and without the columns; in part B a group unchanged, changed and deleted                                                                         | H    |
| C34 | An empty value of the database is no sign        | Component testing             | Functional, black-box | Equivalence partitioning         | 5: both empty; only the letters empty; only the colour empty; only a colour; only letters                                                                                               | G    |

**219 coverage items, all covered.** C34 came with the review.

**Part B. All are covered** (C33 by the release steps). A test of a browser can hold more than one item.

| ID  | Test condition                                                | Test level                                       | Test type                              | Technique                        | Coverage items                                                                                                                                                                                                                                                                        | File                                                                                             |
| --- | ------------------------------------------------------------- | ------------------------------------------------ | -------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| C13 | The sign is saved, and an old tab cannot lose it              | Component integration testing; component testing | Functional, black-box                  | Decision table testing           | 42: sent or missing × stored or empty × new group, changed group or replacement; a repeated save; wrong colours and letters; the history; another device that only gave the first sign, in 7 cases and in the save loop; another sign than the stored one, and letters that she typed | `api/planner-signs.test.ts`, `app/src/planner-sync.test.ts`, `app/src/planner-save-loop.test.ts` |
| C14 | Every edit saves the missing signs first                      | Component testing                                | Functional, black-box                  | State transition testing         | 15: first and second edit; one of two groups with the same letters deleted; Undo of the first edit; imports with and without signs; the pages that edit                                                                                                                               | `app/src/store-signs.test.ts`                                                                    |
| C15 | The money fits the period on screen                           | Component testing; system testing                | Functional, black-box                  | Boundary value analysis, 3-value | 35: 3 views × the first and last day and the days beside them; arrows, Today and a change of view; days of another month; two currencies; no number of people; **Enter it**                                                                                                           | `period.test.ts`, `money-of-period.test.ts`, `calendar-views.spec.ts`                            |
| C16 | The live library shows the days of `periodOf`                 | System testing                                   | Functional, black-box                  | Boundary value analysis          | 12: 5 weeks, 5 months and 2 days at their ends, at the ends of a year and at both clock changes                                                                                                                                                                                       | `calendar-views.spec.ts`                                                                         |
| C17 | The calendar opens in the view used last, on today            | Component testing; system testing                | Functional, black-box                  | State transition testing         | 28: the addresses at the ends of the period of today; the first time; each view, then a reload; a period without today; Back; the day of the account before and after midnight                                                                                                        | `calendar-route.test.ts`, `period.test.ts`, `calendar-views.spec.ts`                             |
| C18 | Each lesson stands at its own day and time                    | Component testing; system testing                | Functional, black-box                  | Equivalence partitioning         | 22: with a time; with none; an end after midnight; another zone of the device; the night when the device has no 02:30; each state                                                                                                                                                     | `calendar-lessons.test.ts`, `calendar-views.spec.ts`                                             |
| C19 | Lessons at the same time                                      | System testing                                   | Functional, black-box                  | Boundary value analysis, 3-value | 8: 1 to 5 at once in the week; 3, 4 and 5 in a cell of the month; "+2" and "2 more" open the day                                                                                                                                                                                      | `calendar-views.spec.ts`                                                                         |
| C20 | The hours that are drawn                                      | Component testing                                | Functional, black-box                  | Boundary value analysis, 2-value | 15: no lesson; 8, 9 and 10 hours; 5, 6 and 7 in Day; 00:00 and 23:30                                                                                                                                                                                                                  | `calendar-lessons.test.ts`                                                                       |
| C21 | **Add lesson** keeps one active lesson a group and day        | Component testing; system testing                | Functional, black-box                  | Decision table testing           | 16: the day free or taken × with or without usual times × from the button or from a day; a wrong day; the calendar goes to the new lesson                                                                                                                                             | `lesson-steps.test.ts`, `calendar-lesson.spec.ts`                                                |
| C22 | The panel changes the start time                              | Component testing; system testing                | Functional, black-box                  | Equivalence partitioning         | 14: a new time; no time; half a time; no usual times; a closed lesson; the price in its three forms; an old link; the ways out with something typed                                                                                                                                   | `lesson-steps.test.ts`, `calendar-lesson.spec.ts`                                                |
| C23 | The bar with Undo                                             | Component testing; system testing                | Functional, black-box                  | State transition testing         | 16: add, Undo; new time, Undo; a second step; another place; another edit; closed by her; a change from another device (DEF-062); nothing stays under the bar, on two sizes                                                                                                           | `lesson-steps.test.ts`, `calendar-lesson.spec.ts`                                                |
| C24 | The payment message through the month                         | Component testing; system testing                | Functional, black-box                  | Scenario-based testing           | 5: 3 taps through Groups and 4 through the month, on both sizes; a month with no price of its own; a moved lesson in its charged month                                                                                                                                                | `lesson-steps.test.ts`, `calendar-groups.spec.ts`                                                |
| C25 | **Show** hides a group                                        | Component testing; system testing                | Functional, black-box                  | State transition testing         | 13: one, all, shown again; "3 of 4 groups"; a reload; a lesson added to a hidden group                                                                                                                                                                                                | `calendar-lessons.test.ts`, `money-of-period.test.ts`, `calendar-groups.spec.ts`                 |
| C26 | The letters in **Edit**                                       | Component testing; system testing                | Functional, black-box                  | Boundary value analysis, 3-value | 15: 0, 1, 2 and 3 characters; small letters; a space; letters of another group; a new name keeps them                                                                                                                                                                                 | `letters.test.ts`, `calendar-groups.spec.ts`                                                     |
| C27 | The security policy holds with the library                    | System testing                                   | Non-functional: security               | Checklist-based testing          | 6: 3 views on two sizes, the panel, "+2", and a planted violation that must be found                                                                                                                                                                                                  | `calendar-groups.spec.ts`                                                                        |
| C28 | Keyboard, and the size of what she presses                    | System testing                                   | Non-functional: accessibility          | Checklist-based testing          | 15: each view on two sizes: every lesson reached and opened, the focus back; each view at 3 widths: 24 × 24 pixels                                                                                                                                                                    | `calendar-lesson.spec.ts`, `calendar-phone.spec.ts`                                              |
| C29 | Screen reader, as far as a tool can tell                      | System testing                                   | Non-functional: accessibility          | Checklist-based testing          | 14: axe in each view and each panel, on two sizes; the name of a lesson; a new period is announced                                                                                                                                                                                    | `calendar-groups.spec.ts`                                                                        |
| C30 | The phone                                                     | System testing                                   | Non-functional: usability              | Checklist-based testing          | 10: the first lesson and the buttons in 4 states at 375 × 667; a row of 44; all seven days; the month; 375 × 812 and 1280 × 720 with no scroll; 320 × 568                                                                                                                             | `calendar-phone.spec.ts`, `calendar-views.spec.ts`                                               |
| C31 | The look, and the size of the app                             | System testing                                   | Non-functional: usability, performance | Checklist-based testing          | 9: 8 new pictures on both platforms, one at 768; the compressed size, measured by hand                                                                                                                                                                                                | `visual-layout.spec.ts`; Results                                                                 |
| C32 | Only the view is in `localStorage`                            | System testing                                   | Non-functional: security               | Checklist-based testing          | 2: before and after a change of view                                                                                                                                                                                                                                                  | `calendar-groups.spec.ts`                                                                        |
| C33 | The columns on Neon                                           | System integration testing                       | Functional, black-box                  | Checklist-based testing          | Done by the orchestrating session on 2027-01-01: see the release steps                                                                                                                                                                                                                | —                                                                                                |
| C35 | Only a sign is new here, and another device changed the group | Component testing                                | Functional, black-box                  | Decision table testing           | 8: their new price with and without a sign; they deleted it; she added a lesson to it; she changed it too; she goes on while the answer is out; a deletion that meets a new lesson; letters that she typed, and a deletion there                                                      | `app/src/planner-save-loop.test.ts`                                                              |
| C36 | The approved look                                             | System testing                                   | Non-functional: usability              | Checklist-based testing          | 22: thirteen on a phone, six on a laptop, one long sheet, two for the word **Close**; the planner of the boards, where two groups have no number of people                                                                                                                            | `calendar-look.spec.ts`                                                                          |
| C37 | The lesson of the last step is in view                        | System testing                                   | Functional, black-box                  | State transition testing         | 7: a new time on two sizes; a lesson added from the month in this month and the next; the chosen day in **Add lesson** and behind an address; back from Groups; **Today** in the month of a phone                                                                                     | `calendar-after-step.spec.ts`                                                                    |
| C38 | The focus on a laptop after a step                            | System testing                                   | Non-functional: accessibility          | State transition testing         | 5: a new lesson in the week and the month; a lesson behind "2 more"; a lesson of the next month; the bar closed by the keyboard                                                                                                                                                       | `calendar-after-step.spec.ts`                                                                    |
| C39 | Each press of Back does something                             | System testing                                   | Functional, black-box                  | State transition testing         | 3: a change of view; a panel beside a lesson; Undo of an open lesson. Back with an open sheet is DEF-106, two tests `test.fixme`; an old address after Forward is DEF-107, one                                                                                                        | `calendar-after-step.spec.ts`                                                                    |
| C40 | Groups that need details                                      | System testing                                   | Functional, black-box                  | Scenario-based testing           | 4: **Enter it** with two groups; **Enter details** from a lesson; the names on Groups at 320 and 375                                                                                                                                                                                  | `calendar-after-step.spec.ts`                                                                    |
| C41 | Another device saves while a panel is open                    | System testing                                   | Functional, black-box                  | State transition testing         | 2: no load comes in under the panel; **Use the saved version** closes it and ends Undo                                                                                                                                                                                                | `calendar-after-step.spec.ts`                                                                    |

**366 coverage items, all covered.** C35 to C41 came with the reviews. C18 and C24 got six more: the line of "now" in
another zone, a month with a price of its own, a hidden group in **Payment messages**, the same look of the message as on
Groups on two sizes, and the pages that it may stand on.

**Not covered by any row:** a real phone and a real screen reader. A person must try them.

## Tasks

- [x] Stage 1: the research, the demo and the approval.
- [x] Part A: the value of a lesson, the signs, the range, the last view, the columns and the restore file.
- [x] Part B, from `main` at `8e9362d`: save the sign (C13, C14), then the screens.
- [x] The release steps for the columns (2027-01-01).
- [x] Records of Part A: the plan, the hub, `data-modeling.md`, `backend.md` and the list of research reports.
- [x] Records of Part B: the seven context files below, the plan, the hub and the DEF registry.

## TDD log

| Step  | Commit    | Command                                                                       | Result                                                                                                   |
| ----- | --------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Red   | `6407c77` | `npx vitest run app/src/lesson-value.test.ts`                                 | fails with: `not implemented` (19 failed)                                                                |
| Green | `dce4fba` | `npx vitest run app/src/lesson-value.test.ts`                                 | passes (19)                                                                                              |
| Red   | `541648e` | `npx vitest run app/src/group-signs.test.ts`                                  | fails with: `not implemented` (73 failed)                                                                |
| Green | `59d09fd` | `npx vitest run app/src/group-signs.test.ts`                                  | passes (73)                                                                                              |
| Red   | `b7b56fe` | `npx vitest run app/src/calendar-range.test.ts app/src/calendar-view.test.ts` | fails with: `not implemented` (70 failed, 2 passed)                                                      |
| Green | `32930db` | `npx vitest run app/src/calendar-range.test.ts app/src/calendar-view.test.ts` | passes (72)                                                                                              |
| Red   | `3e1d813` | `npx vitest run api/planner-schema.test.ts`                                   | fails with: `to have a length of 4 but got 3` (20 failed)                                                |
| Red   | `3e1d813` | `npx vitest run api/planner-history.test.ts`                                  | fails with: `column "color" of relation "groups" does not exist` (4 failed)                              |
| Green | `c62b0ef` | `npx vitest run api/planner-schema.test.ts`                                   | passes (97)                                                                                              |
| Green | `c574620` | `npx vitest run api/planner-history.test.ts`                                  | passes (24)                                                                                              |
| Red   | `fb648e4` | `npx vitest run app/src/group-signs.test.ts`                                  | fails with: `Cannot read properties of null (reading 'replace')` (4 failed, 76 passed)                   |
| Green | `04163f0` | `npx vitest run app/src/group-signs.test.ts`                                  | passes (80)                                                                                              |
| Test  | `bd99ada` | `npx vitest run app/src/group-signs.test.ts app/src/calendar-view.test.ts`    | Characterization from the review. Passes at once (112); each test fails on its own fault, N1 to N7       |
| Test  | `8d6f9b6` | `npx vitest run api/planner-history.test.ts`                                  | Characterization (C11). Passes at once (26). One test fails on fault S1, the other on the default colour |

**Part B:**

| Step  | Commit    | Command                                                                                                                                                       | Result                                                                                                         |
| ----- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Red   | `b11d782` | `npx vitest run app/src/store-signs.test.ts api/planner-signs.test.ts api/planner-history.test.ts`                                                            | fails with: `color, letters is not a field the planner holds` (36 failed, 41 passed)                           |
| Green | `46a7dce` | `npx vitest run app/src/store-signs.test.ts api/planner-signs.test.ts api/planner-history.test.ts`                                                            | passes (77)                                                                                                    |
| Red   | `75eb9c8` | `npx vitest run app/src/period.test.ts app/src/calendar-lessons.test.ts app/src/money-of-period.test.ts app/src/lesson-steps.test.ts app/src/letters.test.ts` | fails with: `not implemented` (115 failed)                                                                     |
| Green | `a351fe5` | `npx vitest run app/src/period.test.ts app/src/calendar-lessons.test.ts app/src/money-of-period.test.ts app/src/lesson-steps.test.ts app/src/letters.test.ts` | passes                                                                                                         |
| Red   | `8e26e83` | `npx playwright test --max-failures=3 calendar-views`                                                                                                         | fails with: `getByTestId('period-title')` (19 failed when all run)                                             |
| Red   | `8ede8f7` | `npx playwright test --max-failures=3 calendar-lesson calendar-groups`                                                                                        | fails with: `getByTestId('period-title')` (34 failed when all run)                                             |
| Green | `f11ea29` | `npx playwright test calendar-views calendar-lesson calendar-groups`                                                                                          | passes (53)                                                                                                    |
| Red   | `701fe83` | `npx vitest run app/src/planner-sync.test.ts app/src/planner-save-loop.test.ts`                                                                               | fails with: `expected { kind: 'items', …(1) } to be null` (3 failed)                                           |
| Green | `f3f01a5` | `npx vitest run app/src/planner-sync.test.ts app/src/planner-save-loop.test.ts`                                                                               | passes                                                                                                         |
| Green | `f8ba407` | `npx playwright test look-of-controls`                                                                                                                        | passes. The sign made names break at 640 and 864; the two tests of batch 10.3 found it                         |
| Test  | `05a41ab` | `npx playwright test calendar-phone`                                                                                                                          | Characterization (C28, C30). Passes at once (10); the faults P1 to P4 make it fail                             |
| Red   | `f8f2500` | `npx playwright test calendar-phone`                                                                                                                          | fails with: `Expected: 720` (1 failed; the week was 22 pixels too high for a laptop of 1280 × 720)             |
| Green | `28ea6b5` | `npx playwright test calendar-phone`                                                                                                                          | passes                                                                                                         |
| Red   | `8b4337d` | `npx playwright test calendar-phone`                                                                                                                          | fails with: `"Conversation",` (1 failed; a word broken at 320 pixels)                                          |
| Green | `80bf2f2` | `npx playwright test calendar-phone`                                                                                                                          | passes (11)                                                                                                    |
| Red   | `b0b3d30` | `npx vitest run app/src/planner-save-loop.test.ts`                                                                                                            | fails with: `another sign than the one that is stored` (2 failed; the tab's own sign went over the stored one) |
| Green | `da3f612` | `npx vitest run app/src/planner-save-loop.test.ts`                                                                                                            | passes                                                                                                         |
| Red   | `9471c80` | `npx vitest run app/src/planner-save-loop.test.ts`                                                                                                            | fails with: `expected { kind: 'items', …(1) } to be null` (4 failed)                                           |
| Green | `d5f2271` | `npx vitest run app/src/planner-save-loop.test.ts`                                                                                                            | passes                                                                                                         |
| Red   | `3b0f0cf` | `npx playwright test --max-failures=3 calendar-look`                                                                                                          | fails with: `Expected: <= 339` (13 of 14 failed when all run)                                                  |
| Red   | `3b0f0cf` | `npx playwright test --max-failures=3 calendar-after-step`                                                                                                    | fails with: `Expected: focused` (16 of 17 failed when all run)                                                 |
| Green | `9c264cc` | `npx playwright test calendar-look calendar-after-step`                                                                                                       | passes (31)                                                                                                    |
| Test  | `8cca449` | `npx playwright test calendar-groups calendar-after-step`                                                                                                     | Characterization from review 1 (C18, C24, C41). Passes at once; the faults E2, E4, E5, E6 and U13 make it fail |
| Red   | `04fcbc4` | `npx playwright test --max-failures=4 calendar-look`                                                                                                          | fails with: `Expected: "Close"` (4 failed)                                                                     |
| Green | `cfc00eb` | `npx playwright test calendar-look calendar-groups`                                                                                                           | passes (33)                                                                                                    |
| Test  | `9083df7` | `npx playwright test calendar-groups`                                                                                                                         | Characterization (C24): the message has the same title and buttons as from Groups. Passes at once (2)          |
| Red   | `e442f4f` | `npx playwright test --max-failures=4 calendar-look calendar-after-step`                                                                                      | fails with: `Expected: <= 609` (4 failed)                                                                      |
| Green | `85b95f0` | `npx playwright test calendar-look calendar-after-step`                                                                                                       | passes                                                                                                         |
| Test  | `790e6df` | `npx vitest run app/src/planner-save-loop.test.ts app/src/places.test.ts`                                                                                     | Characterization from the second look (C24, C35, C37). Passes at once; the faults N1, N13 and U22 make it fail |
| Red   | `1e04580` | `npx playwright test calendar-look -g label`                                                                                                                  | fails with: `Expected: <= 339` (1 failed)                                                                      |
| Green | `29124f5` | `npx playwright test calendar-look -g label`                                                                                                                  | passes                                                                                                         |
| Test  | `65c4c64` | `npx playwright test calendar-lesson`                                                                                                                         | Characterization (C23): the bar with Undo has its own room at the end of the page. Passes at once (2)          |

- **Red `8e26e83` and `8ede8f7`** fail in every test on the first thing that only the new page has. While the page was
  built, five of these tests were corrected, because the test was wrong and not the page: a label, a count of lessons, a
  rounding of 0.1 pixel, a lesson taken by its place and not by its name, and a scan during the fade of a sheet.
- **Red `b0b3d30`** came from a second look at the code before the pull request.
- **Red `9471c80` and `3b0f0cf`** came from the two reviews (fix round 1). In each, the tests that pass already are guards.
- **Red `04fcbc4` and `e442f4f`** came from the second look and from the audit on issue #179 (fix round 2). Two of their
  faults were made by round 1: amounts that left the card with large text, and a hidden evening lesson in the day view.
  Red `1e04580` came from the final measurement of round 2. Its test was corrected later: it measured the line under the
  amounts too, which is longer on Linux. The fault of the Red still makes it fail.
- **`--max-failures`:** in CI each test that must fail runs three times, and two rows alone used 12 of the 16 minutes of
  `tdd-evidence`. A Red run may stop early: its first failures have the stated message. The run at the head stays whole,
  and it keeps its retries.
- **`calendar-route.test.ts` has no Red of its own.** Its 17 tests came with the page in `f11ea29`; the Red of C17 in the
  browser (`8e26e83`) covers the same addresses.
- **The list of test hooks in `testing.md` §2.2 changed in a later commit than `testid-contract.spec.ts`,** not in the same
  one, as the rule asks. Both are in this pull request.
- **Red `701fe83`** came from the suite: two specs of two tabs, older than this batch, met a question that nobody needs.
- **The specs of the old week list** (`week-schedule`, `week-time-zone`, `lesson-times`, `account-time-zone` and others) read
  the calendar now. Their days, times and "today" are the same as before.

- **Red `6407c77`, `541648e` and `b7b56fe`:** new modules and functions as stubs. In the last one two tests pass: one counts
  the recorded cases, and one reads the name of the key.
- **Red `3e1d813`:** 20 tests of the schema and 4 of the history fail, each because a column or the migration is missing.
- **Red `fb648e4`:** the three empty values of C34, and a stored colour 10. The other three wrong colours (0, 9 and 1.5) pass
  there already.
- **`main` was merged three times** into the branch, and nothing was rebased, so every commit above keeps its name.
- **The columns alone, `c62b0ef`:** the whole unit suite ran there. 2,877 tests passed and 3 failed: the three tests of the
  restore file that the next commit makes pass. So today's server works with the columns. The fourth new test of the
  restore file, "a version from before the columns leaves the group its colour and letters", passes there already: the
  old file does not touch the columns. Faults B2 and B3 make it fail.
- **`8d6f9b6`, the test of a replacement,** pins what the server of today does. C13 decides whether it stays: when the new
  version sends the signs, a replacement keeps them.
- **`8951f59`** changes only an id in a test of C11. The check for personal data read the old one as a bank number.

## Acceptance criteria

From issue #179.

- [x] **Given** lessons of four groups **When** she opens the app on a wide screen **Then** she sees them in the day, the
      week or the month, the ones with no time in a row of their own, and two at the same time side by side.
- [x] **Given** a phone **When** she opens the week **Then** it is a list of all seven days.
- [x] **Given** any view and any period **When** she looks at the money **Then** it is the sum of the lessons of exactly
      that period, for each currency.
- [x] **Given** groups with a colour and letters **When** she deletes, adds or renames a group **Then** every other group
      keeps its colour and its letters.
- [x] **Given** a group with a lesson on a day **When** she adds another lesson there **Then** the app refuses and says why.
- [x] **Given** a planned lesson **When** she changes its start time in the panel **Then** the lesson stands at the new
      time, and **Undo** takes it back.
- [x] **Given** the month of a group **When** she wants the payment message **Then** she has it after 3 taps through
      Groups, or 4 through the month.

## Release steps for the columns

**The orchestrating session runs these steps, and only with the owner's yes.** The builder ran nothing on Neon.

**Done on 2027-01-01,** about 17:49 UTC, with the owner's yes for each step. The results are on
[#179](https://github.com/denysLystopadskyy/lesson-planner/issues/179).

**When.** Before the merge of **Part B**, because its code will answer `500` without the columns. Any time after the merge of
Part A is right. **Best before the push of Part B:** a
preview gets a copy of production at its first build, so a preview from before the columns has no working planner.

**Step 1. Read the fingerprint of today.** Keep both values.

```sql
select count(*) as groups,
  md5(string_agg((to_jsonb(g) - 'color' - 'letters')::text, '|' order by g.user_id, g.id)) as fingerprint
from groups g;
```

**Step 2. The statements,** exactly as in `db/migrations/0003_group_signs.sql`. First on a temporary branch of production,
then on production.

```sql
ALTER TABLE "groups" ADD COLUMN "color" integer;
ALTER TABLE "groups" ADD COLUMN "letters" text;
ALTER TABLE "groups" ADD CONSTRAINT "groups_color_check" CHECK ("groups"."color" between 1 and 8);
ALTER TABLE "groups" ADD CONSTRAINT "groups_letters_check" CHECK (char_length("groups"."letters") between 1 and 2
        and btrim("groups"."letters") = "groups"."letters");
```

They change no row and no value. The columns can be empty and have no default, so Postgres does not write the table again.
Each `check` reads the table once, and a save waits for that moment.

**Step 3. Read back.** On PGlite, with two invented groups, the answers were:

```sql
select column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public' and table_name = 'groups' and column_name in ('color', 'letters')
order by column_name;
-- color, integer, YES, null
-- letters, text, YES, null

select conname, convalidated, pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid = 'public.groups'::regclass
  and conname in ('groups_color_check', 'groups_letters_check')
order by conname;
-- groups_color_check, true, CHECK (((color >= 1) AND (color <= 8)))
-- groups_letters_check, true, CHECK ((((char_length(letters) >= 1) AND (char_length(letters) <= 2)) AND (btrim(letters) = letters)))

select count(*) as groups, count(color) as with_color, count(letters) as with_letters from groups;
-- with_color 0, with_letters 0
```

**Step 4. Run step 1 again.** Both values must be the same as before, if nobody saved in between.

**Step 5. Use the live app of before once:** open it and save one change of a group. It must save as always.

**The way back:** `git revert` of the code, and the columns stay. She then reloads every open tab. Do not drop the columns:
a migration only adds (DM-22), and her letters would be lost.

**`db/runbooks/restore-planner.sql` needs the columns from this commit on.** On a database without them it stops with an
error and changes nothing.

## Release steps for the screens (Part B)

The columns are on production, and there is no other step on the database.

1. **Before the merge:** `checks` and `tdd-evidence` are green on the head, and the owner has approved the real screens.
2. **After the merge:** the live site answers, and the Calendar opens with the owner's account.
3. **She reloads every tab that was open before the release.** An old tab beside a new one can ask "Changed on another device"
   once, for a group that she edits there. **Use the saved version** would drop that one edit. The code of an old tab cannot be
   changed any more.

**The way back** is the one of the columns above: `git revert`, the columns stay, and she reloads every open tab.

## Texts for the context files

Part A records its own decisions: DM-45 and DM-46 in `data-modeling.md`, the columns in `backend.md`, and the key of the last
view in `storage-data-contract.md`, as prepared. These texts go in
with Part B, because nothing of them is true before. **They are in, with more:** `data-modeling.md` (DM-54), `backend.md`,
`storage-data-contract.md`, `react-migration.md`, `state-management.md`, `ui-design.md` and `testing.md` §2.2.

- **data-modeling.md:** _A save that does not name a new field keeps what is stored. Only a value replaces a value._
- **storage-data-contract.md:** the key `lessonCalendarView` is then in use.
- **backend.md:** the two limits about old tabs above.
- **react-migration.md or the file that the owner names for dependencies:** FullCalendar 7.2.0, with a link to RP-18.
- **The plan:** the two fields of `GroupItem` in "Names that several batches share".

## Exit criteria

**Part A:**

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`, `check:pii`, `test:unit`, `test:e2e` exit 0
      in CI.
- [x] Coverage: 219 / 219 coverage items (C1 to C12 and C34).
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row or an explanation on this page. None was found.
- [x] No code that runs on production names the two columns, and the pull request adds no dependency.
- [x] Counts: `test:unit` 3,220 passed, 12 skipped (214 new). `test:e2e` 545 passed, 11 skipped; no spec changed.

**Part B:**

- [x] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`, `check:pii`, `test:unit`, `test:e2e` exit 0
      locally. CI runs them again on the pull request.
- [x] Coverage: 366 / 366 coverage items (C13 to C32 and C35 to C41), and C33 by the release steps.
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row or an explanation on this page: see "Results, Part B".
- [x] Counts: `test:unit` 4,372 passed, 19 skipped. `test:e2e`: in "Results, Part B".
- [x] **The owner's card that compares the real screens with the demo,** before the merge (2027-01-02).

## Confirmation and regression testing

**Part B fixes four known defects,** because the new page has one address for the period of today, reads the day again when
the window gets the focus, and says the period: DEF-036, DEF-037, DEF-038 and DEF-039. Their tests in
`week-schedule.spec.ts` lost `test.fixme` and pass (confirmation testing).

**Impact analysis of Part B:**

- **Every edit now also saves signs** (C14), so a spec that compares a saved planner can fail. One did
  (`account-page.spec.ts`), and it names the two fields now.
- **The first edit gives every group a new version.** So two devices could meet a question that nobody needs (see Design,
  Part B). The specs of two tabs found it.
- **All messages come from `paymentMessageOf` now.** The golden messages (`payment-message-golden.spec.ts`) pass unchanged.
- **Groups has a sign before each name.** The tests of batch 10.3 for the widths between a phone and a laptop found names
  that broke. At 375 pixels nothing on Groups or on the page of a group moved up or down, in any of five states.

**Part A fixes no defect. Impact analysis of Part A:**

- **`amountsOf` was rewritten inside.** Its 119 tests pass unchanged, and no screen calls it yet.
- **`shared/limits.ts` has two new functions.** The app and the server use this file. `npm run build:api` gives the same
  `api/[...all].js` as before, byte for byte.
- **The new columns** reach every test on PGlite and the local server of the browser suite. Both suites ran whole.
- **The restore file** changed for every group. Its older tests pass unchanged.

## Fault seeding

59 faults, each put in alone on 2027-01-01. All are caught. After the review, the 21 faults of the signs ran again with the 10
new ones.

| Defects put in on purpose                                                                                                                                                                                                                                                                                                                                           | Caught by       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| **V, 7 in `lessonValueOf`:** the price of the group and not of the month; an unknown number is 1; a given lesson takes today's values; a cancelled one that is not paid counts; 32 bits; 1 too much; the currency of the group for a given lesson. **Each one fails `lesson-value.test.ts` and `amounts.test.ts`**                                                  | C1, C2          |
| **G, 17 in `group-signs.ts`:** saved colours or letters not counted; look-alike letters not seen; the order of the list; no order by id; letters in two parts; units of UTF-16; small letters; the hyphen; the comma; always colour 1; the last free colour; only 2 to 9; a saved colour or saved letters made again; always a new object; new letters not reserved | C3 to C6        |
| **L, 4 in `limits.ts`:** nine colours; three letters; UTF-16; a space                                                                                                                                                                                                                                                                                               | C5, C7          |
| **R, 4 in `calendar-range.ts`:** the end belongs to the range; the end less 24 hours; the first day in UTC; the zone of the device                                                                                                                                                                                                                                  | C8              |
| **W, 5 in `calendar-view.ts`:** another first view; any stored value; another key; a refused write or read stops her                                                                                                                                                                                                                                                | C9              |
| **D, 6 in the migration:** colour 0; colour 9; bytes; spaces; colour 1 as a default; letters that must be there                                                                                                                                                                                                                                                     | C10, C11        |
| **B, 5 in the restore file:** part A forgets the colour, empties the colour, empties the letters; part B keeps the colour of now, empties the letters                                                                                                                                                                                                               | C12             |
| **N, 10 after the review:** half a sign is a whole one (N1); saved letters compared as text (N2); the pair X missing (N3); Н paired with N (N4); two pairs changed (N5); another name of the key (N6); "??" when nothing is free (N7); `null` is a saved colour (N8); `null` is saved letters (N9); a wrong colour is counted (N10)                                 | C4, C5, C9, C34 |
| **S1 in `save.ts`:** a save empties the colour. It proves "a changed group keeps its sign" of `8d6f9b6`. The colour 1 as a default, above, proves the other test of that commit, "a replacement … leaves its groups without one"                                                                                                                                    | C11             |

**Part B, on 2027-01-02:** 25 faults, each put in alone. All are caught; two of them (W1 and W6) only after the test was made
stronger.

| Defects put in on purpose                                                                                                                                                                       | Caught by                             |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| **S, 5 in the saving of the sign:** the server forgets a stored sign; no edit signs; signs from the groups after the edit; any newer group is only a sign; a changed sign counts as a first one | C13, C14                              |
| **M, 3 in the money:** always the week; hidden groups count; her currency is not first                                                                                                          | C15, C25                              |
| **T, 2 in the period:** the next week is 6 days on; another view forgets today                                                                                                                  | C15, C17                              |
| **L1:** a lesson ends on the next day                                                                                                                                                           | C18                                   |
| **A, 2 in the steps:** a new lesson gives its month no price; Undo leaves the price                                                                                                             | C23, C24                              |
| **B1:** letters of another group are taken                                                                                                                                                      | C26                                   |
| **P, 4 in the look:** a row of 40; 12 pixels more above the lessons; a filter 20 high; radios of 22                                                                                             | C28, C30, and the sizes of batch 10.1 |
| **W, 7 in the page:** the library in the zone of the device; a week from Sunday; no new day on focus; no announcement; no focus back; the library opens its own list; the view is not kept      | C16 to C19, C28, DEF-037, DEF-039     |

**The reviews of Part B** seeded 47 more faults: 34 in the first look, of which 13 survived, and 13 in the second look, of which 3
survived. The tests of C18, C24, C35, C37 and C41 catch them now. What still survives changes nothing (U14), changes nearly
nothing (U9, E7), or needs a moment that only a test can make (N6).

## Results

Part A, on 2027-01-01, on the branch with `main` at `5bf7c9d` merged in, after the fix round:

- `test:unit`: 3,220 passed, 12 skipped. 214 tests are new.
- `test:e2e`: 545 passed, 11 skipped. No spec changed.
- `format:check`, `lint`, the three type checks and `check:pii` exit 0.
- `scripts/check-tdd-evidence.mjs` ran locally: each of the six Red rows fails at its commit with the stated message and
  passes at the head.
- `api/[...all].js` is unchanged after `npm run build:api`.
- No dependency is added, and nothing ran on Neon.
- **Review of #192** at `faaf271`, by an independent reader who seeded 72 faults and reran every Red and Green: no blocker.
  It confirmed that no deployed code touches the two columns. The fix round made `null` mean "no sign", kept a wrong stored
  colour from disturbing the next group, and added 25 tests.

- **Not verified:** the columns on Neon; the live library beside `periodOf` (C16); a real phone; a real screen reader;
  dragging on a laptop with a touch screen; text at 200 %.

### Results, Part B

On 2027-01-02, after the two fix rounds, on the branch with `main` at `de15c17` merged in:

- `test:unit` 4,372 passed, 19 skipped. `test:e2e` in CI: 838 passed, 15 skipped.
- **The size of the app, compressed with gzip:** the script grew from 145,476 to 236,766 bytes, so by 91 kB, and the styles
  from 6,985 to 10,951. The expectation was 81 to 88 kB.
- **The positions, measured beside a build of `main`** with the planner of the approved boards: five groups, two of them with
  no number of people, seven lessons and two currencies. With an easier planner the first build looked right and was not.

| What                                                   | 375 × 667                       | 375 × 812       | 320 × 568         | 1280 × 720                            |
| ------------------------------------------------------ | ------------------------------- | --------------- | ----------------- | ------------------------------------- |
| The first lesson of the week                           | from 194 to 335 (the card: 339) | from 194 to 335 | from 246 to 335   | from 183 to 301, in the row "No time" |
| Whole lessons in view                                  | from 7 to 5 of 7 (the card: 5)  | 7 of 7          | 3 of 7, as before | 7 of 7                                |
| The money                                              | 193 to 323                      | 193 to 323      | 193 to 323        | 128 to 220                            |
| The end of **Payment messages** in the month           | 370 (the card: 370)             | 370             | 370               | 169                                   |
| Whole **Copy message** buttons of **Payment messages** | 5 of 5                          | 5 of 5          | 4 of 5            | 5 of 5 (the demo: 5)                  |
| The bar with **Undo**                                  | 557 to 609 (the demo: the same) | 702 to 754      | 458 to 510        | 672 to 720 (the demo: the same)       |
| The first lesson after an import                       | from 284 to 425                 | from 284 to 425 | from 360 to 449   | from 249 to 367                       |
| The first lesson after a refused save                  | from 368 to 509                 | from 368 to 509 | from 444 to 533   | from 277 to 395                       |
| The first lesson under "Sign in to save"               | from 392 to 533                 | from 392 to 533 | from 468 to 557   | from 277 to 395                       |
| The first and the last **Copy message** on Groups      | do not move                     | do not move     | do not move       | do not move                           |

- **At 320 pixels on Linux** the letters are a little wider, and "2 groups have no number of people. Enter it" takes a second
  line. There the first lesson stands at 355, and not at 335 as on a Mac.
- **At 768 × 1024** the first lesson goes from 195 to 375 (with a mouse from 183 to 339), and all seven stay in view. At 360 and
  at 412 it stands at 335, as at 375.
- **WebKit, the engine of Safari** (build 2359, by hand, not in CI): the six calendar specs ran there. 112 tests passed and 2
  failed, and neither is a defect of the app. Tab does not stop at every control, which is a setting of the Mac. And the test
  tool cannot empty a half typed time there; with real keys it works.
- **The Linux pictures** come from the runs 53331643645 and 53339394434 of `baselines.yml`. All 12 changed ones were looked at.
- **One report of the security policy is older than this batch:** `zod`, inside the sign-in client, asks once for each load
  whether `Function("")` is allowed, and goes on without it. A build of `main`
  gives the same report. The test of C27 expects exactly that one.
- `vercel.json` is unchanged, no database change was needed, and nothing ran on Neon or Vercel.
- **Not verified:** Safari itself and Firefox; a real phone and its keyboard; a real screen reader; a laptop with a touch
  screen; two real devices.

### The two reviews of Part B (#208, 2027-01-02)

Two independent readers looked at `7b282e5`: one at the code and the rules (F), one at the screens beside `main` and beside
the approved demo (S). **No blocker.** What each finding became:

| Finding                                                                                                                                    | Weight | What happened                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| F1: the first edit asked about groups that she did not touch, and **Keep this screen** took back a saved price or a deletion               | major  | fixed, `d5f2271` (C35)                                                                                                               |
| S-01: with a group that has no number of people, the first lesson on a phone stood at 376 and not at 339                                   | major  | fixed, `9c264cc` (C36)                                                                                                               |
| S-02: on a laptop 2 of 5 **Copy message** buttons were in view, and the demo shows all 5                                                   | major  | fixed, `9c264cc` (C36)                                                                                                               |
| S-03: the bar with **Undo** covered the lesson that she changed                                                                            | minor  | fixed, `9c264cc` (C37), as the owner chose                                                                                           |
| F2, S-04: the month on a phone did not show a new lesson, and **Add lesson** offered another day than the chosen one                       | minor  | fixed, `9c264cc` (C37)                                                                                                               |
| S-05: back from Groups, the page jumped to an old lesson                                                                                   | minor  | fixed, `9c264cc` (C37)                                                                                                               |
| F4, S-06: on a laptop the focus was lost after **Add lesson**, and for a lesson of the next month                                          | minor  | fixed, `9c264cc` (C38)                                                                                                               |
| S-07: Back with an open sheet leaves the page                                                                                              | minor  | recorded, DEF-106, for 8.8b                                                                                                          |
| F5, S-08: a press of Back that does nothing                                                                                                | minor  | fixed, `9c264cc` (C39)                                                                                                               |
| S-09, S-18: names on Groups broke into more lines; **Enter it** did not say "1 of 2"                                                       | minor  | fixed, `9c264cc` (C40)                                                                                                               |
| S-10, S-11, S-22, S-24: a lesson of 60 minutes was cut; a name broke beside a long state; no name at 23:30; no frame in a list             | minor  | fixed, `9c264cc` (C36)                                                                                                               |
| S-12, S-13, S-17, S-25, S-26: a pale next month, missing words, a cross that scrolled away, the look of the money, the toolbar and the bar | minor  | fixed, `9c264cc` (C36), as the owner chose                                                                                           |
| S-14: small targets on a touch screen                                                                                                      | minor  | fixed for the day on a phone. It stays for "+2", for a day of the month at 320 (41 wide) and for a tablet; all pass 24 × 24          |
| F3: 13 of 34 new faults survived, because tests were missing                                                                               | minor  | tests in `8cca449`; five of the faults (E2, E4, E5, E6, U13) ran again and are caught                                                |
| F6: an old tab beside a new one asks once                                                                                                  | detail | a release step: reload the open tabs                                                                                                 |
| F7: **Undo** leaves the price of a month that had lessons and no price of its own                                                          | detail | refused: no amount changes, and only a backup can hold such a month                                                                  |
| F8: two wrong sentences; `4a3ac86` is named `Test:` and also formats a style file; two invisible letters are accepted                      | detail | the sentences are corrected. The commit keeps its name, because nothing is rebased. Invisible letters: refused, she would paste them |
| S-15: copper, lavender and teal have 2.74 to 2.75 to 1 as a mark on the chosen day                                                         | detail | fixed, `9c264cc`: a sign with letters on paper                                                                                       |
| S-16: at a text size of 200 % the letters of a sign were cut                                                                               | detail | fixed, `9c264cc`                                                                                                                     |
| S-19, S-20, S-21: a laptop page that scrolls by some pixels; a period on two lines on a phone                                              | detail | fixed, `9c264cc`; with the bar a laptop page still scrolls by 10 pixels (it was 46)                                                  |
| S-23: `#/month/2026-07-15` shows the week of today                                                                                         | detail | refused: no link of the app has this form, and a wrong link shows the calendar                                                       |
| S-27: small words that differ from the demo                                                                                                | detail | "Planned", **Enter details** and "No time" are in. The rest is in the list of Design, Part B, and on the owner's card                |

**The second look,** at exactly what round 1 changed (`8cca449`): no blocker and no major finding. F1, F2, F4, F5 and 21 of the 27
findings of the screens are gone. In 390 random histories of two tabs on the new version no change was lost. New:

| Finding                                                                                                                                                                                                                    | Weight | What happened                                                                                            |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------- |
| N-01: at a width of 360 the toolbar took three lines                                                                                                                                                                       | minor  | fixed, `85b95f0` (C36)                                                                                   |
| N-02: with text at 200 % the amounts left the money card (made by round 1)                                                                                                                                                 | minor  | fixed, `85b95f0`; the smallest phone in `29124f5` (C36)                                                  |
| N-03: in Day on a small phone the second evening lesson was hidden (made by round 1)                                                                                                                                       | minor  | fixed, `85b95f0`: an hour is 44 pixels high (C36)                                                        |
| N-07: closing the bar by the keyboard lost the focus                                                                                                                                                                       | detail | fixed, `85b95f0` (C38)                                                                                   |
| S1: **Month** can show another period after Back, **Week** and Forward                                                                                                                                                     | detail | recorded, DEF-107                                                                                        |
| S2: in a moment made by hand, her change goes over theirs with no question                                                                                                                                                 | detail | refused: a real press cannot reach it                                                                    |
| S3: both devices delete one group, one needless question; both type first letters, the second wins                                                                                                                         | detail | refused: both answers give the same, and only letters are lost                                           |
| S4: three faults survived                                                                                                                                                                                                  | detail | tests in `790e6df`                                                                                       |
| N-04, N-05, N-06, N-08, N-09: a cut third line in a narrow column; **Add lesson** on a second line at 640 to 712; the last button with 12 groups; "No lessons" eight times; three pale edges at 2.7 to 1 in the next month | detail | they stay, and the owner's card names them                                                               |
| The audit on issue #179, point 2: **Enter it** and **Payment messages** too close                                                                                                                                          | low    | fixed, `cfc00eb` (C36)                                                                                   |
| The audit, points 1 and 5                                                                                                                                                                                                  |        | gone: the title and **Close** stay in view since round 1, and the rule for the mouse went with the cross |
| The audit, points 3 and 4: two main buttons in one view on a laptop; a long name cut in **Show**                                                                                                                           | low    | they stay: the demo has both, and a longer name would push the filters to a second line                  |

## Merge order and dependencies

**Part A** depends on 8.8a and 8.9a. Deployable: yes. The app does not load the new modules, except `shared/limits.ts`, where
two new functions wait unused. **The way back:** `git revert`; nothing is stored. Its pull request says `Part of #179`, so
the merge does not close the issue.

**Part B** depends on Part A, 10.3 and the columns on production. Its pull request ends with `Closes #179`.
