# The planner around a calendar — design

**Status:** approved by the owner on 2026-12-31, on a question card ("Approve as written"), with the lines marked **(my call)**. It starts no code: the batches are planned next. **Two additions were made after the approval,** on the same day. The first is in Part 5: "Must be true before this part is built", point 2 (the owner's trial) also says "check that the stored key does not carry that permission and still works after the other one is dropped". It changes nothing that gets built. The second is the next line of this status.
**Added after the approval, on 2026-12-31, when the batch plan was approved:** the mock-ups draw "To confirm" with a dashed edge, and the [design system](2026-12-31-design-system.md#together-with-the-redesign) decides this: a label in ink. The [approved batch plan](../plans/2026-12-17-lesson-tracking.md) puts the teacher's demo before batch 10.4, where this note says before 8.8b and 8.9. The order of the batches is the plan's, not the proposal under "Batches".
**Research:** [RP-15](../../research/rp15-app-redesign/rp15-app-redesign.md).
**Mock-ups:** [Lesson Planner redesign flows](https://claude.ai/artifact/PMiGjxzZr22yTcyTSkd27s) (private to the owner; boxes and flow only, invented data). Numbers such as "board 4" are its frames.
**Words:** "she" is the teacher. A line that ends with **(owner)** is the owner's choice of 2026-12-31. A line with **(my call)** was proposed here and can be changed. "Given" is the status `completed`.

## Intent

The main page becomes a calendar with the money for the period that it shows. She plans, moves, cancels and confirms her lessons in the planner. Her students see their lessons in their own calendar, through one shared Google calendar for each group.

**Why:** the page today is a long list of parts. She must know where things are. A calendar is a form that she knows, and students stop asking when the next lesson is. The second sentence is our reading of the owner's idea.

## Goals, non-goals, anti-goals

- **Goals:** one main page with calendar and money; day, week and month; every default in one place; cancelled and moved lessons stay countable; a link that students add once.
- **Non-goals:** reading changes back from Google; linking a calendar that she already has; payments; attendance; reminders; colours and controls (the design system is made in another session).
- **Anti-goals:**
  - more taps to **Copy Payment Message** than today for the first group (3);
  - a student who sees a price, an amount, another group or the real name of a group;
  - a planner that does not open or save because Google does not answer.

## Approaches that were compared

| Way                                                                 | For                                                               | Against                                                                                                                                              |
| ------------------------------------------------------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Google's calendar in a frame                                        | Looks like Google                                                 | Ruled out: the page cannot learn the period on screen, no day view, no actions on a lesson, private calendars need a cookie that some browsers block |
| Our calendar, a private calendar link made by the app               | No Google permission, about one batch                             | Students' apps load changes slowly, some after more than a day                                                                                       |
| **Our calendar, one shared Google calendar for each group** (owner) | Google users get changes sooner; it is what the owner had in mind | A Google connection, a key to protect, calendars that are public                                                                                     |
| The same, and changes in Google come back                           | She could edit in Google                                          | A question for every deleted event; money that depends on another service; no ready library                                                          |
| Google holds the lessons                                            | One schedule for all                                              | Google has no place for states and prices; without a connection there is no planner                                                                  |

The owner first asked for changes in both services, then described this idea: she works in the planner, and the Google link is for her students. The words are in [RP-15](../../research/rp15-app-redesign/rp15-app-redesign.md#what-the-owner-chose).

## Part 1 — Three places

```text
Lesson Planner    Calendar   Groups                 Saved 12:00   Account
```

- **Calendar** is the main page. **Groups** and **Account** are pages, not dialogs.
- **On a phone the three places are a bar at the bottom**, always visible (Apple's tab bar).
- The toolbar goes. The save status, save errors, the conflict dialog and the undo after an import stay on every page.
- Groups are on their own page, not beside the calendar **(owner)**.

## Part 2 — The main page (boards 1 to 7)

```text
[Back] [Today] [Next]   14–20 Dec 2026        [Day|Week|Month]  [+ Add lesson]
Money, 14–20 Dec
  Given  UAH 2,600        If every lesson is given  UAH 5,200, PLN 360
  1 lesson to confirm. Show it
Show  [x] A Group A   [x] B Group B   [x] C Group C
+------ calendar ------------------------------------------------------+
```

### The calendar

- Views: day, week (from Monday) and month. A row **No time** holds lessons without a start time.
- Two lessons at the same time stand side by side.
- Each lesson shows the group, the start time and its state in words or a sign. **Colour means the group and nothing else.** The name or a short sign is always there too.
- A cancelled, postponed or moved lesson stays visible on its old day, pale, with the word.
- **On a phone** the week is a list. The month shows a mark for each lesson, and a tap on a day lists its lessons below. The day view exists too. **(my call)**
- It opens in the view that was used last in this browser, on today. The first time it is the week. **(my call)**
- All dates follow the time zone of the account, as today. A lesson is drawn at its own stored date and time; nothing is converted.
- **Add lesson** asks for the group and the day. The time is the usual time of the group. A click on an empty day opens the same, with the day filled in. The rule "one active lesson for each group and day" stays.

### The money

- **Two figures (owner):** "Given" and "If every lesson is given".

| Figure                   | Which lessons                                                              |
| ------------------------ | -------------------------------------------------------------------------- |
| Given                    | Completed, and cancelled late by the participants (approved on 2026-12-17) |
| If every lesson is given | The first figure, plus every planned lesson of the period, past or future  |

- A line below names the lessons that wait: "1 lesson to confirm". It counts **all** past lessons that wait, not only those of the period. It is not there when nothing waits. **(my call: it replaces the third figure, so that a forgotten lesson is still visible)**
- One line for each currency. Amounts are never added across currencies.
- The two approved lines stay when they apply: how much of "Given" comes from lessons that did not take place, and which groups have no number of people, with a link to enter it.
- A lesson belongs to the period by its own date. Days of another month that the month view draws do not count.
- If she hides a group, the money leaves it out and the title says so: "Money, 14–20 Dec, 3 of 4 groups". Hidden groups come back when the page is loaded again. **(my call)**
- The month's money is not the sum of the payment messages: a moved lesson is charged in the month it was first planned for (approved rule).

### What opens from it

A panel at the side on a wide screen, a sheet from below on a phone that covers half of the screen first. Only one is open. The cancel question and the review step replace its content, with **Back**. It counts as an editor in `App.tsx`, so no load replaces the planner under it.

| From                                   | The panel shows                                                                                                                                                                                                  |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A lesson                               | Group, day, time, price × people, state. Then the actions that the approved life table allows: **It was given**, **Cancel…**, **Move to another day…**, **Change the start time**, **Undo**. A link to the group |
| "1 lesson to confirm"                  | The approved lists of batch 8.8: lessons to confirm with **Mark all as completed**, the line for earlier lessons, and "To reschedule"                                                                            |
| **Payment messages** (month view only) | Every group with a lesson that is charged in the month: number, amount for each person, **Copy message**. It opens the review step, as today                                                                     |

- **Dragging:** on a wide screen she can drag a planned lesson. Another day is **Move**, another time on the same day is **Change the start time**. A drop on another day and another time is a **Move** with the time of the drop. In month view, and in the panel at first, a moved lesson keeps its time. Days that can take the lesson are marked, and a drop anywhere else goes back. A given or cancelled lesson cannot be dragged. The rule of batch 8.7 stays: a lesson of a group with no usual time cannot get a time of its own. On a phone there is no dragging. The panel can do the same without dragging (WCAG 2.5.7). **(my call, from "should work like google calendar")**

### Undo instead of questions (board 16)

- **Given, move, a new time and an added lesson happen at once.** A bar names the action, "Group A moved to Fri 18 Dec", with **Undo**. It stays until the next action or until she closes it; no timer. Undo shows the day of the lesson.
- **A question comes first only when something cannot be undone or needs an answer:** cancel (who and when), **Mark all as completed** (approved), delete a group, stop sharing, import, Clear All, delete the account.
- Its buttons say what they do: "Delete group" and "Keep it", not OK and Cancel. The browser's own questions go on every screen that this design changes. The strongest style is never on a button that deletes.

## Part 3 — Groups (boards 8 to 10)

- One row for each group: name, usual lesson, people, price, and for one month the number of lessons, the amount for each person, and **Copy message**. This keeps 3 taps for the first message and needs 2 for each next one.
- **One month for all rows**, with arrows to change it. She sends a message before the month starts (approved on 2026-12-17), so the page opens on the current month, and in the last ten days of a month on the next one. **(my call)**
- The numbers in a row are those of the message: lessons **charged** in the month, and what **one** person pays.
- A group that needs details has **Enter details** as well. **Copy message** is always there: the message needs no number of people and no times. The approved round (**Start**, **Save and next**, **Skip**) starts from this page. The rule for old groups stays.
- **One group** is a page: its details with **Edit**, **Lesson dates** (the month with tick boxes, as today), the months with price, lessons and message, the shared calendar, and **Delete group**.
- **Counts for statistics (owner: "keep track of canceled event for statistics"):** each month of a group says how many lessons were given, cancelled in time, cancelled late and rescheduled, and how many still wait for a new date. "Rescheduled" is every lesson with the state moved, also one that was postponed first. The month is the charged month, so the counts fit the message beside them. They are counted when shown and never stored (DM-4). **(my call: here, and no charts)**
- The editor of a group is the approved one ([group editor](2026-12-31-group-editor-design.md)). Its fields and rules do not change.

## Part 4 — Account and the defaults (board 11)

| Setting               | Rule                                                                                    |
| --------------------- | --------------------------------------------------------------------------------------- |
| Price for each person | New. A new group starts with it. Empty is allowed and means 0, as today                 |
| Currency              | An own field. **Saving a group no longer changes the default currency** (today it does) |
| Lesson length         | New. 5 to 1440 minutes, 90 at first                                                     |
| Payment message text  | Moves here. The review step gets a link **Edit the text**                               |
| Time zone             | As today                                                                                |
| Google Calendar       | Shows the connection, **Update now** and **Disconnect**. Part 5                         |
| Your data             | Backup, CSV and **Clear All Data** move here. Sign out and delete stay                  |

- **A changed default is for groups that she adds later.** The page says so. Existing groups keep their values.
- The price and the length join the `settings` document. It stays a document (DM-2), and no table changes. A backup carries them; an older backup without them loads with 0 and 90. A CSV file does not carry them, so a CSV import keeps hers.

## Part 5 — The shared calendar (page "Sharing with students")

This design says "students" because the owner does. **On the screen the words are neutral**, as approved for batch 8.10: **Share calendar**, **Name that others see**.

### What she does

1. On the page of a group, **Share calendar**. A short form says what others see, asks for the name that they see, and can take more groups at the same time, so that ten groups need one visit to Google's permission page and not ten **(my call)**.
2. **Continue to Google.** The first time she also agrees that the app may make calendars. She does not have to connect anything in Account before **(my call: ask for a permission when it is needed)**. Then the app makes one Google calendar for each group, fills it, makes it public and shows the link **(owner: anyone with the link; the app does it with one button)**.
3. **Copy link**. She sends it to the chat of the group.

### What students see

- Date, start and end time, and a title. Nothing else: no price, no amount, no state "given", no number of people.
- **The title is a field of its own, "Name that others see", with "Lesson" filled in.** The group's real name is never used by itself, because it can be the name of a person and the calendar is public **(my call)**.
- **The calendar has a name too.** It is that name with the usual weekdays, for example "Lesson (Mon, Wed)", so that she can tell her calendars apart in Google **(my call)**.

| The lesson is                                                                                      | In the shared calendar                                                |
| -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Planned or given                                                                                   | "Lesson"                                                              |
| Cancelled by the participants, in time or late                                                     | "Cancelled: Lesson". The entry stays, so that everybody sees it       |
| Postponed by her                                                                                   | "Postponed: Lesson"                                                   |
| Moved                                                                                              | On the old day "Moved to Thu 24 Dec: Lesson". On the new day "Lesson" |
| Removed in **Lesson dates**                                                                        | The entry goes                                                        |
| Part of a schedule change (added 2027-01-02, [design](2027-01-02-calendar-like-lessons-design.md)) | The entry stands on its new day. Nothing stays on the old one         |
| Without a start time                                                                               | An entry for the whole day                                            |

- **Only lessons from the day of sharing on** are copied **(my call)**. Entries stay when their day has passed.

### Rules

- **One way.** The planner writes, and reads no changes back. If she changes an entry in Google, the planner does not notice, and its next write of that lesson replaces it. The page says so.
- **Google never blocks the planner.** A lesson is saved first. The copy follows. If it fails, the app tries again at the next save or opening, and Account says "Last updated …" or what is wrong, with **Update now**.
- **If Google ends the connection,** Account and the page of a shared group say so and offer **Connect again**. Everything else works. The calendars stay as they were.
- **A repeated write makes no second entry:** the id of the lesson is the id of the event (DM-7).
- **Stop sharing** deletes the group's calendar in Google, after a question. A link cannot be taken back in another way.
- **Deleting a group** that is shared deletes its calendar too. The question before it says so.
- **An import or Clear All Data** can leave a calendar without a group. The question before it names how many links will stop. The app does not delete those calendars at once, because an import can be undone; Account lists them with **Delete**. Clear All has no undo today, and that does not change here. **(my call)** Such a calendar has no group to point to: a recorded exception to DM-8.
- **Disconnect** ends the permission at Google and deletes the key. The question before it says that the links keep working but get no more changes. The groups then say "Sharing is paused". Connecting the **same** Google account again goes on with the same calendars. With another account the app says that it cannot reach them, and she can share again with new links.
- **Delete my account** first asks whether the shared calendars should go too, then ends the permission, then deletes the rows.

### Permissions

| Permission             | For                                                                            | Kept?                                                                              |
| ---------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| `calendar.app.created` | Make calendars and write entries. Only calendars that the app made             | Yes: a refresh token, encrypted, in a table of its own (DM-29)                     |
| `calendar.acls`        | Make one calendar public. Google gives it for **every** calendar that she owns | **No.** Asked for when she shares, used for the groups that she ticked, not stored |

- It is a separate connection. The sign-in with Neon Auth does not change.
- It uses the owner's Google client. That client must be "In production" at Google; in "Testing" the access ends after 7 days.
- She probably sees Google's warning for an unverified app. The form before it tells her. The first time Google may show two pages, because the two permissions are asked for separately.

### What is stored

One table for the connection (the encrypted token, the state, the time of the last update) and one for the calendars (group, Google calendar id, name that others see, shared since, what was last written). Every table has `user_id` and is in the scope test (DM-23). None of it is in a backup or a log. The number and names of tables are the builder's.

### Must be true before this part is built

1. [#102](https://github.com/denysLystopadskyy/lesson-planner/issues/102): previews copy the production database, so the key that decrypts the token must not exist on previews. A preview shows no Google button, and the local server uses a stand-in for Google.
2. **A small trial by the owner on a real account**, before the design of the batches: connect, make a calendar, make it public with a permission that is asked for separately, check that the stored key does not carry that permission and still works after the other one is dropped, add the link in a second account, on a phone and in Apple Calendar. It also answers [#135](https://github.com/denysLystopadskyy/lesson-planner/issues/135).
3. **If the separate sharing permission does not work as described,** the owner decides between storing it and sharing by hand in Google.
4. A privacy page that anyone can read. Google asks for it.

## Apple's guidelines

The owner asked on 2026-12-31 to analyse Apple's design rules and use them. [Apple's guidelines, applied](../../research/rp15-app-redesign/apple-guidelines.md) has every rule with its page, what changed here because of it, and the rules that we do not follow. For the builder:

- Controls are 44 pixels on touch screens. 24 pixels stay the lower limit elsewhere (approved).
- Text sizes in `rem`, so that they follow the person's own setting up to 200 percent. A lesson block may wrap.
- One prominent button in each view. The same words for the same thing on every step.
- We take the rules for flow, words and size, not Apple's look, icons or fonts.

## Technical choices

- **Calendar:** FullCalendar 7 (`@fullcalendar/react`, MIT). We use its grid and draw our own buttons, title, money and panel. Reasons and measurements: [Calendar libraries](../../research/rp15-app-redesign/calendar-libraries.md). It adds about 88 kB compressed. **(my call)** If dragging is dropped, an own grid is the better choice.
- **Google access:** `google-auth-library` with our own few requests, on the server only. The large `googleapis` package is in maintenance and nearly as big as Vercel's limit. Source: [A calendar for students](../../research/rp15-app-redesign/student-calendar.md).
- **No library for the copy.** We compare what each entry should be with what was last written, and write the difference.
- The security policy does not change: the browser never talks to Google's Calendar.

## What this changes in approved decisions

| Decision                                                                                                                     | What happens                                                       |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| "The week stands above the list of groups" (2026-12-17)                                                                      | Replaced: calendar and money only                                  |
| Three amounts: earned, to confirm, still planned (2026-12-17, batch 8.9)                                                     | Replaced by two figures and a line. The rules for each lesson stay |
| Amounts for a week (`weekAmounts`)                                                                                           | Grows to any period                                                |
| "Lessons to confirm" as a section above the week (batch 8.8b)                                                                | Moves into a panel. The rules stay                                 |
| The setup card above the week (2026-12-31)                                                                                   | Moves to **Groups**                                                |
| The group dialog                                                                                                             | Becomes a page                                                     |
| Phase 9: one Google calendar for each group, written by the app, nothing read back                                           | Kept. New: it is public, and it is for students                    |
| "Before confirming and the amounts are built, she sees a clickable mock-up" (2026-12-17)                                     | Kept: the teacher sees one before 8.8b and 8.9                     |
| Phase 9 after Phase 8                                                                                                        | Kept                                                               |
| "Only planned lessons can be added or removed in the calendar editor", the life of a lesson, the 24 hours, the charged month | Kept                                                               |

**Batches:** 8.8a (the rules, no screen) is not touched and can go first. 8.8b (the screens) and 8.9 must be planned again before they are built. 8.10 and 7.7 stay. The orchestrating session plans the batches. Our proposal for the order: (1) the three places, **Groups** and the defaults; (2) the calendar and the money; (3) 8.8b in the panel, then dragging; (4) 8.10, 7.7 and #102; (5) the calendar for students. The money can show both figures only after (3), because no lesson can be "given" before; until then the page shows only "If every lesson is given".

## Testing

- Parts 1 to 4 are tested by automation, as today.
- Part 5: our half by automation against a stand-in for Google on the local server. The real connection is checked by a person on production, because Google refuses a browser that Playwright started.

| Risk                                                    | Main technique                                                                                                                                 |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| The money does not fit the period on screen             | Decision table: state × end passed × in the period × group hidden × currency; boundary values at the ends of a day, week and month             |
| A student sees something that she did not want to share | A decision table of state × what the entry says; a test that no price, amount, real group name or number of people is in any request to Google |
| A failed copy stays unnoticed                           | State transitions of the connection                                                                                                            |
| The payment message changes                             | The golden messages stay byte for byte                                                                                                         |

## Left to the builder

Component, file, table and route names; the look (the design system); exact words in B2 English; how the copy is started after a save; the encryption; the wording of the privacy page. Old links `#/group/<id>`, `#/week/<date>` and `#/account` keep working.

## Not verified

- Nothing was tried with a signed-in Google account.
- How fast a student's calendar shows a change.
- On a phone: Google's help says that a calendar can be subscribed to only in a browser on a computer. Apple Calendar can subscribe with a tap on a link.
- Nothing was shown to the teacher yet. She sees a clickable mock-up before the calendar's actions and the money are built.
