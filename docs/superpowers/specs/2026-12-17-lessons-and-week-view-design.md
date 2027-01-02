# Lessons and week view — design

**Status:** approved by the owner on 2026-12-17. With the approval came two rules for
cancelling and the wish for no waiting time, marked **(owner, approval)**. The details
of "Cancelling" and "The payment message" were approved with the plan on the same day. Part of the
[whole direction](2026-12-17-lesson-tracking-overview.md), Phase 8.
**Words:** "she" is the teacher who uses the app. "DM-n" is a rule in
[data-modeling.md](../../../.claude/context/data-modeling.md). A line that ends
with **(my call)** was proposed in this design and approved with it.

> **Changed on 2026-12-31** by [The planner around a calendar](2026-12-31-app-redesign-design.md), approved by
> the owner. It replaces three things here: the week above the list of groups (the main page has only a calendar
> and the money), "Lessons to confirm" as a section above the week (it opens in a panel), and the three amounts
> of a week (now two figures for a day, a week or a month, and a line for the lessons that wait). The rules for
> each lesson, the payment message and the data stay.

## Goal

The main page shows the week: which lessons there are, and how much she has
earned. She confirms each past lesson. Her existing dates, prices and payment
messages stay exactly as they are.

**Not in this part:** Google Calendar, payments, bought lessons, courses,
recorded discounts, attendance of single participants, repeating rules, and
reminders.

## What she sees

The week stands above the list of groups.

```text
Lesson Planner                                       + Add Group   ...

Lessons to confirm (2)                      [Mark all as completed]
  Mon 14 Dec  17:00  Group A   UAH 2,000   [Completed] [Cancelled] [Move]
  Wed 16 Dec  17:00  Group A   UAH 2,000   [Completed] [Cancelled] [Move]

This week, 14–20 Dec 2026                       [‹]  [Today]  [›]
  Earned  UAH 0     To confirm  UAH 4,000     Still planned  UAH 1,200

  Mon 14   17:00  Group A   to confirm
  Tue 15   18:30  Group B   moved to Sat 19
  Wed 16   17:00  Group A   to confirm
  Thu 17   18:30  Group B   planned                  ← today
  Fri 18   no time  Group C   cancelled, not paid
  Sat 19   11:00  Group B   planned, moved from Tue 15

Groups
  ...
```

Group A has 4 participants at UAH 500. Group B has 2 at UAH 300.

- **The week starts on Monday**, as the calendar does today.
- **The list to confirm is not limited to the week on screen.** It shows every
  past lesson that waits, also from earlier weeks. Only lessons from before this
  feature are grouped in one line (below). When the list is empty, the section
  disappears.
- **A click on a lesson** opens a small dialog: change the time or the length,
  move, cancel, complete, or undo.
- **On a phone** the buttons of a row go under the row. Every control stays at
  least 24 × 24 pixels.
- **Before confirming and the amounts are built, she sees a clickable mock-up.** The
  read-only week that ships first is itself something she can react to.

## The amounts

All amounts belong to the week on screen and are shown **for each currency**. They
are calculated when the page shows them and never stored (DM-4).

| Amount        | Which lessons                                                                   | Value of one lesson                             |
| ------------- | ------------------------------------------------------------------------------- | ----------------------------------------------- |
| Earned        | Completed, and cancelled late by the participants                               | Price × participants, saved at that time (DM-5) |
| To confirm    | Planned, and the end has passed                                                 | Price × participants of the group now           |
| Still planned | Planned, and the end has not passed                                             | The same                                        |
| Not counted   | Cancelled in time, postponed, moved, or the group has no number of participants | 0                                               |

- **The price** is the price of the month the lesson is charged in (below).
- **A late cancellation counts as earned**, because it stays paid. It is named: a line under the totals says how much of "Earned" comes from lessons that did not take
  place.
- **A moved lesson counts in the week it moved to**, when it is completed there.
- **An unknown number of participants is never read as 1.** The lesson shows no
  amount, and a line under the totals says how many groups have no number, with a
  link to enter it.
- **The end has passed** when the local date and time of the lesson plus its
  length are before now, in the time zone of the lesson. A lesson with no time ends
  when its day ends.

## Cancelling: who pays

> **Replaced by the owner on 2027-01-01.** "Cancelled" and "rescheduled" are the same thing, and
> no payment ever changes. In time, by anyone: the lesson is owed on another day, and the month
> stays as paid. Late, by the participants: it counts as completed, or she moves it anyway. Late,
> by the teacher: it is owed, and the group gets 1 free lesson. So all three rows below change,
> and with them the cancel and move rows in "The life of a lesson", and the line in "The payment
> message" that says that the amount of the month goes down. The rule and the examples
> are in the approved design [The cancel rule: owed lessons and the free lesson](2027-01-01-teacher-cancel-rule-design.md).
> Nothing of it is built yet. The old text is kept.

The owner's two rules: if the participants cancel less than 24 hours before, the lesson
stays paid although it does not take place. If the teacher cancels, the lesson gets a
new date for free **(owner, approval)**. The other details were proposed and approved with the plan.

| Who cancels      | When                        | What happens                                             | Is it paid?                                          |
| ---------------- | --------------------------- | -------------------------------------------------------- | ---------------------------------------------------- |
| The participants | Less than 24 hours before   | The lesson does not take place                           | Yes. It counts in the month and in "Earned"          |
| The participants | 24 hours before, or earlier | The lesson does not take place                           | No. The amount of the month goes down                |
| The teacher      | At any time                 | The lesson is **postponed** until she chooses a new date | It is charged once. The new date costs nothing extra |

```text
Cancel: Group B, Thu 17 Dec, 18:30

Who cancelled?      (•) The participants    ( ) I did
Less than 24 hours before the lesson?
                    (•) Yes, it stays paid  ( ) No, it is not paid
                                            [Back]  [Cancel the lesson]
```

- The app selects yes or no from the time now. She can change it, because she may
  enter a cancellation later than it happened. For a lesson with no time she chooses.
- **"I did"** offers a new date at once, or **Later**. A postponed lesson stays in a
  list "To reschedule" until it has a date.
- Exactly 24 hours before is **not** late.
- The 24 hours are fixed. She can decide differently each time, so there is no
  setting.
- **"Free" means no extra payment (owner, 2026-12-17).** Example: a group pays for 8
  lessons at 500 each. The teacher postpones one to the next month. Each participant
  pays 4,000 for the first month, and nothing for that lesson in the next month.

## The life of a lesson

| From      | Action                        | To                                  | Condition                                                                |
| --------- | ----------------------------- | ----------------------------------- | ------------------------------------------------------------------------ |
| —         | Add                           | planned                             | The group has no other active lesson on that day                         |
| planned   | Change time or length         | planned                             | —                                                                        |
| planned   | Complete                      | completed                           | The date is today or earlier, and the group has a number of participants |
| planned   | Cancel: participants, in time | cancelled, not paid                 | —                                                                        |
| planned   | Cancel: participants, late    | cancelled, still paid               | The group has a number of participants                                   |
| planned   | Postpone: the teacher         | postponed                           | —                                                                        |
| planned   | Move                          | moved, and a new **planned** lesson | The new day has no active lesson of the group                            |
| postponed | Choose a date                 | moved, and a new **planned** lesson | The new day has no active lesson of the group                            |
| planned   | Remove                        | (deleted)                           | Only in the calendar editor, as today                                    |
| completed | Undo                          | planned                             | The saved price and participants are removed                             |
| cancelled | Undo                          | planned                             | The day has no active lesson of the group                                |
| postponed | Undo                          | planned                             | The day has no active lesson of the group                                |
| moved     | Undo                          | planned, and the new lesson goes    | The new lesson is still planned, and the old day has no active lesson    |

Every other combination is refused. To change a completed lesson, undo it first.

- **Active** means planned or completed. A group has at most one active lesson on
  a day, as today **(my call)**.
- **Nothing changes by itself.** Time alone never changes a status.
- **Today** is the date in the time zone of the account, not of the browser.
- **The calendar editor adds and removes planned lessons only.** A day with a
  completed lesson is locked there and says why.
- **A moved lesson keeps the id of its new lesson.** If the new lesson is removed in
  the calendar editor, the moved one becomes postponed: it still has to take place.
- **Mark all as completed** asks first. It shows the number of lessons and the sum
  for each currency. It covers only the lessons that are listed one by one. Lessons
  of groups with no number of participants stay in the list.

### The lessons from before this feature

Nearly all her saved lessons are in the past. **(my call)**

1. At the first start with this feature, the app saves the Monday of that week as
   the start of confirming (`confirm_from`). It never changes after that.
2. Planned lessons from before that Monday are one line: "N earlier lessons", with
   their own **Mark all as completed**. Later lessons are always listed one by one.
3. A line says how many groups need a number of participants and usual times. One
   form shows all groups, so she does not open each group. **(Replaced by the owner
   on 2026-12-31: one editor sets one group, and a card above the week leads her from
   group to group. [One group editor, three uses](2026-12-31-group-editor-design.md).)**
4. The value of an earlier lesson uses the price of its month and **today's** number
   of participants. The question says so.

## Groups

A group gets three new fields.

- **Participants:** a whole number from 1 to 500, or "not entered yet".
- **Usual times:** a start time for each weekday, for example Monday 17:00 and
  Thursday 18:30. A new lesson on that weekday gets this time.
- **Usual length:** minutes, 60 at first.

> **Decided by the owner on 2026-12-31, in chat:** "Lesson has stable duration in
> context of 1 group. Default is 90 min. Let's start with it with possibility to
> customize per group." And on a question card about the dialog for one lesson:
> "Time only". So the usual length is **90** at first, she changes it for a group,
> and one lesson has a start time of its own but no length of its own. This
> replaces "60 at first" here and "change the time or the length" in "What she
> sees" and in the life table. Built in batch 8.7.

When she changes a usual time or the length, planned lessons from today on that
have no time, or still have the old usual value, get the new one. A lesson she
changed by hand stays. This is the rule the app already uses for a changed price
(`cascadeDefaultPrice`). **(my call)**

**Deleting a group** deletes its lessons too, as today. The question names the
number of completed lessons and says that past totals will change.

**Prices** are from 0 to 1,000,000 with at most two decimals. Today the app takes
any number, also -5 and 999999999, and the tables cannot hold those. **(my call)**

- The forms refuse such a price and say why.
- An import refuses the whole file and names the group. Nothing is rounded silently.
- The old `data` document gets the same limits one step **before** the move, so that
  no new bad value can appear: group prices and month prices, a currency of three
  capital letters, and no date twice in one group.
- **A value that is already stored must never block her.** A refusal names the group
  and the value, and the form lets her correct it. On the day of that release,
  production is checked again.
- This answers the open question of batch 1.8 about negative prices: they are refused.
- A price is converted with `round(price × 100)`. A test for "price × 100 is whole"
  would refuse 19.99, because the computer calculates 1998.9999999999998.

**Prices for a month** work as today: one price per group and month, and the
existing rule when the default price changes. A completed lesson keeps its saved
price.

## The payment message

- `{{lessons}}` counts the lessons that are charged in the month: planned,
  completed, postponed, and cancelled late. `{{total}}` is the price of the month
  times that number: what **one** participant pays.
- A lesson that the participants cancelled in time does not count, so the amount of
  the month goes down.
- **A lesson is charged in the month it was first planned for**, also when it
  moves to another month. The message for a month is sent before the month starts, so a move
  never changes what a month costs, and the new date is not charged again.
- **Right after the move of her data, every message is the same as before, byte for
  byte**, because every old lesson starts as planned and is charged in its own month.

## Data

Four new tables. Every table has `user_id`, and every primary key starts with it.

```text
planners       user_id (key), time_zone, confirm_from (may be empty), revision,
               replaced_revision (batch 8.6c),
               moved_at, locked, updated_at

groups         id, name, price_minor, currency, participants (may be empty),
               usual_times, usual_minutes, position, created_at, updated_at

group_months   group_id, month, price_minor

lessons        id, group_id, local_date, start_time (may be empty), minutes,
               time_zone, status, moved_to (a lesson id, may be empty),
               charged_month, still_paid, closed_at, earned_price_minor,
               earned_participants, earned_currency, created_at, updated_at

row_history    table_name, row_id, body, change, changed_at
```

**Rules the database checks**

- `name` is not blank. `price_minor` is 0 to 100,000,000. `participants` is empty or
  1 to 500. `currency` has three capital letters. `minutes` is 5 to 1440.
- `status` is planned, completed, cancelled, postponed or moved. `still_paid` can be
  true only for a cancelled lesson. `charged_month` has the form `2026-12`.
- `closed_at` and the three `earned_` fields are all filled when the lesson is
  completed or cancelled late, and all empty otherwise. `moved_to` is filled only when
  the status is moved.
- A lesson belongs to a group of the same user (DM-8). A group with lessons cannot
  be deleted alone; the app deletes both in one transaction (DM-10).
- One active lesson for each group and day: a partial unique index.

**Choices**

- `usual_times` is a small JSON object with at most seven entries. It is read and
  saved with the group, so DM-2 allows it.
- **A month price belongs to its group** and shares the version of the group. Two
  devices that price two months of one group at the same time get a conflict.
- **Time zone.** The first start takes it from the browser. No lesson has a time
  before step 5, so a wrong first value does no harm. Step 5 shows it in the form
  with the usual times and on the account page. A change applies to all planned
  lessons from today on. Other lessons keep their copy (DM-15).
- `position` keeps the order in which groups were added. The CSV file uses it.
- **History (DM-21):** every change writes the previous version of the row to
  `row_history` in the same transaction. Versions older than 90 days are removed
  when the user saves. **(my call)** A tested runbook restores one row, or
  everything as it was at a given time.
- The settings and the message template stay in `documents`, with their own
  versions.

## How it is saved

The save loop stays: wait one second, send, retry, and warn before closing. What
changes is what it sends: only the changed items.

| Request                     | What it does                                                                                                     |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `POST /api/planner/open`    | Sends the time zone and returns the whole planner. The first call creates the planner and moves the old document |
| `POST /api/planner/changes` | Saves changed groups with their months, lessons, settings, template and time zone. All or nothing                |
| `PUT /api/planner`          | Replaces everything: load a backup, undo it, or Clear All                                                        |
| `DELETE /api/planner`       | Deletes everything the user has, the history included                                                            |

- **Every changed item names the version it replaces** (DM-19).
- **An item that is already on the server exactly as sent counts as saved**, so a
  lost answer does not create a conflict. This is today's `reconcile` rule.
- **The browser calculates the saved price of a completed lesson.** The server
  checks the form of the data, not the arithmetic: it is her own data.
- **Limits:** 256 KB and 500 items for changes, 2 MB for a replacement. One completed lesson is about 370 bytes, so 400 lessons are about 145 KB. The app
  splits a larger save into several requests: groups first, and the two halves of a
  move always together. Each request is complete in itself.
- **The planner is loaded as a whole.** At 30 lessons a week that is about 350 KB
  more each year. Look at it again when an answer is larger than 2 MB.
- **Sign-in, the allowlist and `WHERE user_id`** work as today, on every route.

### Two devices

The answer to a conflict is always `409`, never `500`, because the app repeats a
`500` without end. Nothing of that request is saved. The answer lists every item in
conflict with what the server holds:

| What happened on the other device                     | Keep mine                                                               | Use the saved one                                                                  |
| ----------------------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| It changed the same item                              | My version replaces it                                                  | My change is dropped                                                               |
| It deleted the item                                   | The item is created again                                               | It disappears here too                                                             |
| It added a lesson for the same group and day          | The saved lesson takes my values and keeps its id                       | My lesson is dropped                                                               |
| It deleted the group, and I have a lesson in it       | The group is created again as it is on my screen                        | The group and its lessons disappear                                                |
| It added or changed a lesson of a group that I delete | The group is deleted with all its lessons, also the ones I had not seen | My delete is dropped: the group stays, with its lessons as saved                   |
| It replaced the whole planner (an import or an undo)  | Not offered                                                             | Reload: the saved planner is shown, and my unsaved changes on this device are lost |

The third row is true for a lesson that was never saved. Batch
[8.12](../../plan/p8-12-later-lessons.md) (2027-01-02) added what it does not cover:

- **A saved lesson that got a new day, and the day is taken:** mine goes back to its old
  day, and both stay. Approved by the owner with
  [Managing lessons like a calendar](2027-01-02-calendar-like-lessons-design.md).
- **A new lesson, and the other device moved a lesson of my screen to its day** with a
  schedule change: my screen stays, and that move goes back. The owner answered on
  2027-01-02, for this case only: "Her screen stays (Recommended)".
- **The new lesson of a move by the cancel rule:** the row asks that the saved lesson takes
  its values, and a paid lesson is lost by that (DEF-099). **This result is replaced by the
  owner's answer of 2027-01-02: "Repair it in 8.8b (Recommended)".** The option said: "The
  rule of your newer card wins: a conflict never removes a paid lesson." Until batch 8.8b
  the code still does what the row says.

The sixth row: **Decided by the owner on 2026-12-21, in chat: "Add the column"** (batch
8.6c, DEF-059): the planner remembers its last replacement
(`replaced_revision`), a device sends the value it knows with every request, an older
value is refused, and the device offers only Reload. The reason: a replacement can give
every item a new id, so rows 2 and 4 would apply to every item the other device still
holds, and "Keep mine" would save each group again beside its new copy.

Not the owner's words: the planning session's answers of 2026-12-19 (Clear All and a file
that keeps its ids count too; the dialog says "your unsaved changes on this device"; a
device with nothing unsaved sees no dialog and loads as after any save), and the
builder's calls that a **different** value is refused, not only an older one, and that
the planner keeps the **number** of its last replacement, which starts at random (after
everything was deleted, a new planner must not match a tab that holds the old one).

The fifth row was decided by the owner on 2026-12-19 ("Make it a conflict"). The
words in its two columns are the builder's (batch 8.5). A group deletion names every
lesson of the group it knows, with the version it knows. A lesson the other device
**changed** counts like an added one, for example a lesson it confirmed, because the
question before the delete names the number of completed lessons **(batch 8.5's call)**.
A known lesson that the other device deleted is not a conflict: both want it gone.

She chooses once for all items of one answer. The server checks the day and the group
before it writes. If a database rule still refuses, that is a `409` too.

**A screen must not stay old.** With a version for each item, a laptop could save for
days and never notice what the phone confirmed. So:

- Every save raises the `revision` of the planner by one, and every answer returns it.
- If the number rose by more than the tab's own save, another device has saved. The
  tab then loads the planner again as soon as it has nothing unsaved.
- The tab also loads the planner again when it becomes visible after more than one
  minute and has nothing unsaved.
- `PUT` names the revision of the last **complete load** plus the tab's own saves. If
  another device saved in between, nothing is replaced and she is asked to reload.

### Outdated open tabs

For a moved account, every old `/api/documents` route answers `410` with a message to
reload the page: reading, saving any of the three documents, and deleting. This ships
in the same step as the move. The old app shows a refused save and keeps the text on
the screen. An old tab's "Delete my account" then says that nothing was deleted, which
is true.

## Moving her data

The server does it at the first `open`, in one transaction:

1. Lock the planner row, so that two tabs cannot both move.
2. Read the old `data` document and write groups, months and lessons. Every lesson
   becomes **planned**, with no time. Participants stay empty.
3. Read the rows back, build the old document from them, and compare it with the
   original. Order of dates and missing optional fields do not count as a
   difference.
4. If it is not equal, undo everything.
5. If it is equal, write `moved_at`.

- **The old document is not changed or deleted.** Deleting it later is a separate
  task that needs the owner's yes.
- **If the move fails, she sees:** "Your planner could not be opened in the new
  version. Nothing was changed." with **Try again** and **Download a backup**. The
  owner then returns to the previous deployment, and she works on as before.
- **Checked on 2026-12-17, counts only:** in both accounts on production, no price
  is negative, above the limit, or has more than two decimals. Every currency code is
  valid, no date is stored twice in a group, and the two stored lists of dates agree.
- **Before the release:** run the move again on a Neon branch of production, on the
  same day, then delete the branch (with the owner's yes). Make a Neon snapshot. Ask
  her to save a backup file.

### Going back

- **Going back is possible until step 5 is merged.** Until then the tables hold
  nothing that the old document cannot hold: every lesson is planned and has no time.
  So the way back loses nothing.
- **There is no fixed waiting time (owner, approval).** Step 5 is merged as soon as it
  is ready and the checks of step 4 passed on production. From then on there is no
  way back, so those checks are done first.
- **The runbook, in this order:**
  1. One transaction writes the old document from the tables, removes the rows (they
     stay in `row_history`), clears `moved_at` and sets `locked`.
  2. `git revert` of the pull request of step 4, merged and deployed. Not Vercel's
     Instant Rollback: it reaches only the deployment directly before, and every merge
     to `main` makes a new one, also a change to the documents.
  3. A later release clears `locked` and moves the document again.
- **Why `locked`:** between 1 and 2 the new version still runs. Without the lock, the
  next page load would move the old document again. While it is set, `open` answers
  that the planner is closed for a few minutes. The old version does not read it.
- The runbook is tested on PGlite: move, change, go back, compare, move again.
- **After step 5** a problem is repaired with a new version, not by going back.

## Backup, CSV and deleting

- **Backup file:** version 2 holds groups, months, lessons, settings, template and
  the time zone. The app still loads version 1 files, with the same conversion as
  the move.
- **CSV:** the six columns stay. Export lists planned and completed dates. Import
  creates planned lessons with no time. The question before an import says that times,
  statuses and participants are not in a CSV file and will be lost.
- **Undo after an import, Clear All and Delete my account** work as today, on all
  tables.

## The signed-out planner goes (issue #104)

- **Sign-in cannot be reached:** "We can't reach sign-in right now. Your planner is
  safe in your account." and **Try again**.
- **Signed out:** the sign-in screen, always.
- **The old move dialog is removed.** The teacher has moved already, so nothing is
  offered in its place (owner, approval). An old copy in a browser is not read and not
  deleted.
- **Nobody can sign in locally today.** `npm run serve` only has test tokens for the
  browser tests, and `npm run dev:app` opens the signed-out planner. This step must
  build a local sign-in for a test user, for both commands. It lives in `scripts/`,
  which is never deployed, and it refuses to work with a real database, as the token
  mint does today.

## Links

- A group is `#/group/<id>`. An old link with a number opens the main page.
- A week is `#/week/2026-12-14`. Any date inside a week opens that week.

## App state

`state-management.md` says: move to Redux Toolkit when new kinds of data join the
three that exist (trigger 4). Lessons do that. **I propose to change the rule, not
the library**, and the owner decides with this design:

- It would be one more reducer of the same form. The difficult part, saving, is
  outside React already.
- A new library in the same phase as the data move adds risk to the riskiest step.
- **Trigger 2 (the saving needs middleware) is answered again when step 4 is built.**
  The save loop now splits requests, follows a revision and loads again. If it must
  change an action before the reducer sees it, that trigger has fired.
- New trigger 4: "An edit by the user must change three or more kinds of data at
  once." Loading, restoring and Clear All do not count.

## Approaches that were compared

| Approach                                             | Result                                                                                            |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Keep one document and add fields                     | Least work. Rejected: every confirmation saves the whole planner, and 50 versions would last days |
| Lessons in a table, groups in the document           | Proposed first, then dropped: the database cannot check that a lesson has a group                 |
| **Groups and lessons in tables** (owner, 2026-12-17) | Chosen                                                                                            |
| A NoSQL service                                      | Rejected: RP-12                                                                                   |

## Testing

Risk levels are proposals for the owner, for `testing.md` §1.8.

| Risk                                                               | Level | Main technique                                                                                                            |
| ------------------------------------------------------------------ | ----- | ------------------------------------------------------------------------------------------------------------------------- |
| R1 A payment message is wrong                                      | High  | Every message before and after the move is compared; the golden message stays                                             |
| R2 A month has wrong dates                                         | High  | Boundary values; the round trip of the move                                                                               |
| R9 A weekly total is wrong, or is not complete and says nothing    | High  | Decision table: status × end passed × participants known × currency                                                       |
| R10 The move changes or loses data                                 | High  | Round trip on all stored fixtures and on random planners; faults seeded in the conversion; a person checks on production  |
| R11 An outdated tab writes old data                                | High  | State transitions of the account: not moved, moving, moved                                                                |
| R12 A lesson is shown on the wrong day or in the wrong week        | High  | Boundary values in `Europe/Warsaw`: midnight, turn of the year, both clock changes (#113)                                 |
| R16 A cancelled or moved lesson is charged wrongly, twice or never | High  | Decision table: who × late × status; boundary values at 24 hours; the sum of all months stays the same after a move       |
| R13 Two devices: a change is lost, or a screen stays old           | High  | Decision table: the four cases × keep mine or use saved; state transitions of the revision; a browser test with two tabs  |
| R14 The way back loses a change                                    | High  | The runbook as a round trip on PGlite; a test run on a Neon branch                                                        |
| R15 A stored value blocks every save                               | High  | Boundary values for prices, which replace the pinned -5 and 999999999 cases; one test for each limit that names the group |

- The life of a lesson is tested as state transitions: every row of the table, and
  every refused combination.
- Database types are tested through the production driver too (DM-17).
- The levels are the usual ones: pure modules, the API on PGlite, the browser, and a
  person on production.

## Order of delivery

Each step can go to production alone.

1. **The week, read only**, on today's data: dates and groups, no amounts. It can
   ship before the ground work.
2. **Phase 7, ground work**, with two parts this design needs: the signed-out planner
   goes (#104), with the local test sign-in, and the tests start signed in (#112).
3. **Limits for stored values**, then **tables and routes on the server.** The app does
   not use the tables yet.
4. **The switch:** the move, saving, conflicts, backup, CSV, deleting, and `410` for
   old tabs. The planner looks the same; only the conflict dialog and the messages
   about a failed move are new. This is the risky step. It needs #101 and #103.
5. **Participants, times and the time zone.**
6. **Confirm, cancel, postpone, move, undo, and the amounts.**
7. **Neutral words** on all screens.

## What changes in the records

`storage-data-contract.md`, `state-management.md`, `backend.md`,
`security-auth.md` (deleting), `testing.md` (risks, frozen test hooks) and
`CLAUDE.md`, each in the batch that makes it true.

## Left to the builder

Component and file names, the look inside the existing design tokens, the exact
wording of messages in B2 English, the form of the time inputs, and how the server
code is split (#111). If #111 works, the conversion and the checks are written once
and used by the app and the server. If it does not, a parity test keeps two copies
equal, as today.
