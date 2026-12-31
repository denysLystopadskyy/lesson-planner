# Batch 8.7 — Participants, usual times, lesson times and the time zone

Phase 8 · [Plan home](README.md) · Prev: [8.6c](p8-06c-replaced-on-another-device.md)
· Next: 8.8 (not written yet) · Issue:
[#125](https://github.com/denysLystopadskyy/lesson-planner/issues/125)

**Status (2026-12-31):** the rules are built. **The screens are built again**, after the approved design
[One group editor, three uses](../superpowers/specs/2026-12-31-group-editor-design.md). The owner found the
first screens too complex: "UI looks too complex, spawn another session to investigate how similar services are
done, note it, then return to this session and implement". The research is
[RP-14](../research/rp14-ux-lesson-times-setup.md). **The owner approved the new screens on 2026-12-31** ("Yes,
they're right") and allowed one run of `baselines.yml` (question 2). **Reviewed twice** by independent readers: `26f0948`, and
the fixes after it (`dba11a4..8a6a418`). Both fix rounds are done ("The review"). Not merged.

## Goal

A group has a number of participants, a usual start time for each weekday and a
usual length. A lesson has a start time and a length. "Today" is the date in the
time zone of the account, not of the device.

## Test basis

- **[One group editor, three uses](../superpowers/specs/2026-12-31-group-editor-design.md)**, approved by the owner
  on 2026-12-31. It decides the screens of this batch. Its six "Calls I made" are its author's and can be changed.
- [The design](../superpowers/specs/2026-12-17-lessons-and-week-view-design.md):
  "What she sees", "The life of a lesson", "Groups", "Choices" and "Going back".
  Quotes below come from it.
- [The plan](../superpowers/plans/2026-12-17-lesson-tracking.md), section 8.7, and
  issue #125 with its comments.
- The rules [DM-4, DM-15 and DM-31](../../.claude/context/data-modeling.md).
- The code at `d5f2e2d`: `app/src/planner-screen.ts`, `planner-sync.ts`,
  `App.tsx`, `GroupModal.tsx`, `CalendarEditor.tsx`, `week.ts`.
- [DEF-050 to DEF-055](def-registry.md), and issue
  [#169](https://github.com/denysLystopadskyy/lesson-planner/issues/169) (DEF-070).

**The server needs no new route, no new check and no migration.** The tables have
every column since migration `0001`. The saving routes already accept and check
every field (`api/planner-changes.test.ts`: participants 0, 1, 2, 499, 500, 501;
usual times; start times; minutes). So this batch is browser code. One part of
`shared/` moves: the limits for participants and minutes go to `shared/limits.ts`
(DM-31), and the server reads them there. The entry `api/[...all].js` is then built
again.

## Existing solutions

**What the batch needs:** the calendar date of an instant in a named time zone.
Nothing in it turns a local time into an instant.

| Looked at                                                                                                                                                                                                | Result                                                                                                                                                                                                                                                                                                            |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`Intl.DateTimeFormat`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/formatToParts) with `timeZone` and `formatToParts`                                | **Chosen.** In every browser since 2018, and the app uses `Intl` already. Tried on Node 24 on 2026-12-31 for both clock changes of 2026 in Warsaw: the date changes at the right minute each time                                                                                                                 |
| `Temporal` ([MDN compatibility data](https://github.com/mdn/browser-compat-data/blob/main/javascript/builtins/Temporal.json), read 2026-12-31)                                                           | Not yet. Chrome 144, Firefox 139, Safari only from 27.3, Node from 26. The project runs Node 24, and an iPhone that is not up to date would fail                                                                                                                                                                  |
| `temporal-polyfill` 1.0.9, `@js-temporal/polyfill` 0.5.1, `@date-fns/tz` 1.5.0                                                                                                                           | Not needed for one conversion that the platform does. Look again in batch 8.9                                                                                                                                                                                                                                     |
| [`Intl.supportedValuesOf("timeZone")`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Intl/supportedValuesOf) for the list of zones                                          | **Chosen**, with one rule. Browsers give different lists ([ECMA-402 #778](https://github.com/tc39/ecma402/issues/778)): Node 24 has no `UTC` and says `Europe/Kiev`, Firefox says `Europe/Kyiv`. So the list always also holds the stored name and `UTC`, and no code compares two zone names to decide something |
| [`<input type="time">`](https://developer.mozilla.org/docs/Web/HTML/Reference/Elements/input/time)                                                                                                       | **Chosen.** Its value is always `HH:MM` in 24 hours, which is the stored form, and phones show their own picker. A time that is typed only in part gives an empty value with `validity.badInput`; the form must refuse it, or a half-typed time would be saved as "no time" (the same trap as DEF-044)            |
| For "one press saves one group": Chromium's [`input_event_activation_protector.cc`](https://chromium.googlesource.com/chromium/src/+/lkgr/ui/views/input_event_activation_protector.cc), read 2026-12-31 | **Chosen, the same idea:** a new prompt ignores a press that comes within the time of a double click. Two other ways do not work here: a guard while the save runs, and a button that is off until the next group is drawn (decision 5)                                                                           |

**Not solved here, on purpose.** A start time is stored as she typed it (DM-15). On
29 March 2026 the time 02:30 does not exist in Warsaw, and on 25 October it exists
twice. That matters only when the app asks "has this lesson ended?", which is batch 8.9.

## Decided by the owner (2026-12-31, in chat)

- **The small dialog for one lesson is in this batch:** "yes" (question 1).
- **The length belongs to the group:** "Lesson has stable duration in context of 1 group.
  Default is 90 min. Let's start with it with possibility to customize per group."
- **The forms propose 90 for a group that was never set up** and still holds 60. The question was "Should the
  forms propose 90 minutes for groups that were never set up?", and the answer was "90" (question 4, way A).
- **The dialog for one lesson changes the start time only**, with no field for the length:
  "Time only", on a question card.
- **The setup ignores old groups:** "Ignore old groups". The start card and the round of the setup leave out a group
  whose lessons are all older than eight weeks (decision 5, C30).
- **The new screens are approved:** "Looks right", at 14:48 UTC, to "Do the new screens look right to you?" (also on
  #125), and "Yes, they're right" to "Are the new screens right?" in the session that built them.

The design said "60 at first" for the length and "change the time or the length" for one
lesson. Both have a dated note there.

What follows from it here:

- `DEFAULT_USUAL_MINUTES = 90` in `shared/planner/types.ts` is the one place. A new group on the
  screen, the form of a new group and the conversion of an old document or a file read it. The column
  default in `db/schema.ts` still says 60. It is never used, because the server always sends the value,
  and changing it needs a migration.
- She changes the length of a group in the group editor. The limits stay: 5 to
  1440 minutes (C11).
- **A lesson can still hold another length than its group:** a past lesson after the group's length
  changed, or a lesson from a version 2 backup. The app keeps it as it is, and decision 3 leaves it alone.
  The dialog shows the length of the lesson, not of the group.

## Decisions

### 1. A date added in the calendar editor

Design, "Groups": "A new lesson on that weekday gets this time." So
`withScreenGroups` gives a new lesson the usual time of its weekday, and no time when
that weekday has none. Its length is the usual length of the group, as today. The rule
is the same for a date in the past: the design makes no difference.

**A new group is the one place where this looks uneven.** She ticks its dates before she types the usual time. A date
before today that she ticked then stays with no time, because a new usual time is for the lessons from today on
(decision 3). A past date that she adds later gets the time. C24 has a test for both.

A CSV file and a version 1 backup still make lessons with no time (design, "Backup, CSV
and deleting").

### 2. A date removed and added again

Design: "The calendar editor adds and removes planned lessons only", and the row
"planned, Remove, (deleted)".

| What she does                                  | What happens                                                                            |
| ---------------------------------------------- | --------------------------------------------------------------------------------------- |
| Unticks, **Done**; later ticks again, **Done** | One lesson is deleted and a new one is made, with a new id and the usual time           |
| The same, and she had set the time by hand     | The time set by hand is lost with the deleted lesson. The new lesson has the usual time |
| Unticks and ticks again before **Done**        | Nothing changes: same id, same time                                                     |

One test for each row (C5). The words on the screen do not warn her in the second case.

### 3. Which lessons get a new usual time or length

Design, "Groups": "planned lessons from today on that have no time, or still have the old
usual value, get the new one. A lesson she changed by hand stays."

**The time.** The rule runs for each weekday whose usual time changed.

| The lesson's time is…          | Past day | Today | Later |
| ------------------------------ | -------- | ----- | ----- |
| none                           | stays    | new   | new   |
| the old usual time             | stays    | new   | new   |
| another time (changed by hand) | stays    | stays | stays |

**The length** has no "none", so it has two rows: the old usual length, and another one. No screen
gives one lesson a length of its own (the owner's decision), so the second row is only for a lesson from a
backup or from an earlier usual length.

The design does not say these. **The builder's calls, changeable.** The planning session
accepted them as working decisions on 2026-12-31 and tells the owner about them:

1. **Time and length are decided one by one.** She moves a lesson to 18:00 by hand. A new
   usual length still reaches it, as the owner's rule wants; a new usual time does not.
   The design says "still have the old usual **value**", and the price rule
   (`cascadeDefaultPrice`) also looks at one value.
2. **An emptied usual time empties the lessons that still have it.** She typed 17:00 for
   Monday by mistake and removes it. Without this rule the wrong time stays on every
   Monday lesson, with nothing that connects them.
3. **A weekday whose usual time did not change is left alone**, also its lessons with no
   time. Saving the form twice changes nothing the second time.
4. **A time set by hand that equals the old usual time follows the new one.** The app
   cannot see the difference, and the price rule has the same limit.
5. Only `planned` lessons change. The other statuses do not exist on production yet.

### 4. "Today" and the time zone

Design: "**Today** is the date in the time zone of the account, not of the browser."

One function, `todayIn(now, timeZone)` in `app/src/lesson-times.ts`, replaces
`dateKeyOf`. Every reader of the clock in `app/src`, and what happens to it:

| Reader                                                         | After this batch                                                                       |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `App.tsx`: today and the week on the main page                 | Account zone. Worked out again when the zone changes, not only when the page is shown  |
| `App.tsx`, `saveDraft`: "months from now on" of the price rule | Account zone. It decides which months get a new price (R1)                             |
| `GroupModal.tsx`: the first month of the calendar              | Account zone                                                                           |
| `CalendarEditor.tsx`: the marked day and the **Today** button  | Account zone                                                                           |
| "Saved 12:00" in the header                                    | Stays on the device's clock: it is a time of day for the person in front of the screen |
| The names and time stamps of exported files                    | Stay as they are                                                                       |

**A change of the zone** (design, "Choices"): it "applies to all planned lessons from today
on. Other lessons keep their copy." The start times do not change: 17:00 stays 17:00.
**The builder's call:** "today" here is the date in the **new** zone, because that is the
zone of the account once it is saved.

**A stored zone that this browser does not know.** The server's list and the browser's can differ, and `Intl` throws a
`RangeError` for a name it does not have: the page was empty. Now "today" is then the date on the device, as before
this batch, the account page and the group editor say so, and the dialog opens with the stored name (C32).
**The dialog itself does not say it.** Its sentence "“Today” is the date in this time zone" is false in this state. She opens it
from the account page, which has the note. The title of `bda547b`, "every screen that names an unknown zone says what today
is", says too much. **Likelihood: close to none:** both accounts hold a zone that every browser of today knows.

The question "does this browser know it?" is the server's own rule, `isTimeZone` in `shared/planner/changes.ts`.

**Why the dialog does not use `canonicalTimeZone`:** in Chromium 153 and Node 24 every name in the list of the browser
is its canonical name already, so the call would change nothing. Other browsers were not looked at.

### 5. Where she enters these values

**One editor, three uses.** It is the group dialog (`GroupModal.tsx`); its form is `GroupEditor.tsx`. The form for
all groups is gone.

| Screen                                           | What it holds                                                                                                                                         |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **The start card**, above the week               | "Set up your groups", the number of groups that need details, and **Start**. It is there while a group has no number of participants or no usual time |
| **Use 1: the first setup** (`#/setup`)           | The editor of one group after another, with a counter, **Save and next** and **Skip**. People and times only                                          |
| **Use 2: one group later**                       | The group dialog as today; **Edit** opens the editor with name, price and currency above                                                              |
| **Use 3: a new group**                           | Name, price and currency, **Next**; the calendar, **Done**; the editor with people and times, **Save**; closed                                        |
| The week                                         | The time of a planned lesson is a button. A row of a group with no usual time has none                                                                |
| One lesson (`LessonDialog.tsx`, `#/lesson/<id>`) | One field, the start time. The length is shown and has no field: the owner decided "Time only"                                                        |
| The account page                                 | Shows the time zone, with **Change time zone**. Address `#/account/time-zone`                                                                         |

**The editor shows** the number of participants, the start time of the days that apply, the length as one line with
**Change**, and **Add a day**. A day applies when the group has a planned or completed lesson on that weekday in the last eight weeks
(56 days, today counted from) or later, or when it has a usual time already.

**The steps of the dialog:**

| Opened as   | Step     | Action                                   | Next step                                    |
| ----------- | -------- | ---------------------------------------- | -------------------------------------------- |
| a group     | summary  | Edit                                     | editor                                       |
| a group     | summary  | Edit Schedule, or a month                | calendar                                     |
| a group     | editor   | Save, Cancel                             | summary                                      |
| a group     | editor   | Edit Schedule, or a month under the form | calendar, after the question                 |
| a group     | calendar | Done, Cancel                             | summary                                      |
| a new group | details  | Next                                     | calendar                                     |
| a new group | calendar | Done                                     | editor                                       |
| a new group | editor   | Save                                     | closed                                       |
| a new group | any      | Cancel                                   | closed                                       |
| the setup   | editor   | Save and next, Skip                      | the next group, or closed after the last one |

**The round of the setup.** "The next one" is the first group **after** this one, in the order of the group list, that
needs details. So a group that was saved with no number of participants does not come back in this round. The
round lives in the state of the dialog and not in the history: Back closes it, at every group.

**Old groups are ignored** (the owner, 2026-12-31). The window is the one of the days that the editor shows: 56 days
back, today counted from the zone of the account. The dialog and the editor of an old group work as before.

| Its values              | Its lessons                                      | On the card and in the round                 |
| ----------------------- | ------------------------------------------------ | -------------------------------------------- |
| complete                | any                                              | no                                           |
| people or times missing | the newest is 57 days old or older               | no                                           |
| people or times missing | one is 56 days old or newer, or later than today | yes                                          |
| people or times missing | none at all                                      | yes: it is new, not old **(builder's call)** |

The last row is for a new group that she left half-way, before she ticked a date. The planning session kept this call on
2026-12-31 and told the owner; it can be changed. By the same row, an old group whose last date she removes is counted again.

**One press saves one group.** The next group stands in the same place at once, so a second click, or a held Enter,
used to save or skip a group that she had not seen. Now a form that took the place of another one ignores **Save and
next** and **Skip** for 500 ms, unless she has typed in it, and a repeat of a held Enter never submits a form.
**The practice taken:** Chromium does this for its permission prompts
([`input_event_activation_protector.cc`](https://chromium.googlesource.com/chromium/src/+/lkgr/ui/views/input_event_activation_protector.cc)):
it ignores an event that comes within the system's time of a double click after the prompt was shown. A page cannot
read that time; 500 ms is a usual default. **Not taken:** a guard only while the save runs, or a button that is off until the next
group is drawn. The next group is drawn in the same moment, so both end before the second click of a double click.

**What the pause does not cover**, found by the second review. For one teacher who uses the app about once a month:

| What can happen                                                                                                                                                                              | Likelihood    | What is lost                                                       |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ------------------------------------------------------------------ |
| The pause covers the two buttons and not a click outside the dialog. On a phone the next form can be shorter, and the second click of a double click then lands outside and closes the setup | low           | nothing: the first group is saved, and the card is still there     |
| A double click on **Done** in the calendar of a new group closes the dialog before she sees people and times. By the review, `dba11a4` closes in the same way                                | low           | nothing: the group and its dates are saved, and the card counts it |
| Steady tapping, about every 300 ms, still saves a group that she did not see. A press that is ignored does not start the pause again                                                         | close to none | a stored 60 becomes 90, and the group stays on the card            |
| The counter says "2 of 3" on the last group, when a group gets old at midnight during the setup                                                                                              | close to none | nothing                                                            |
| The count uses the date of the moment when the page was last shown, so a page that stays open over midnight counts with the day before                                                       | close to none | nothing                                                            |

**A refusal names the group and the value**, as for prices (batch 8.2), and nothing is saved. The focus goes to the
field. An empty number of participants is allowed and means "not entered yet"; it is never read as 1. An empty
length is refused, and so is a time typed only in part.

**Leaving after she typed something asks first.** The rule moves here from the form for all groups. The builder's
calls, changeable:

| Way out                                                       | Something typed                                                                   |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Escape, a click outside, **Cancel** that closes the dialog    | asks                                                                              |
| **Skip**                                                      | asks: it stands beside **Save and next**, and one wrong tap would lose the values |
| **Edit Schedule**, or a month, under the open editor in use 2 | asks: the calendar takes the place of the form                                    |
| **Cancel** in use 2                                           | does not ask. It goes back to the summary, as on production (DEF-008)             |

The dialog of one lesson and the dialog of the time zone close on a click outside with no question, as the other
small dialogs do. Each holds one value, so at most one typed time or one choice is lost.

In a day, lessons with a time come first, by time. Lessons with no time come after them, by name **(builder's call)**.

**Checked against the design before building. Two things do not fit well; both are built as the design says:**

1. A lesson with a time set by hand loses its button when its group has no usual time any more. She must first give
   the group a usual time. Rare: it needs a usual time that was removed, or a backup.
2. In use 3, "the days of the dates she ticked" and "the last eight weeks or later" differ when all her dates are
   older than eight weeks. Then the editor shows only **Add a day**.

**Also the builder's calls, changeable:** the last group of the round says **Save**, not **Save and next**; in the
setup and in the later steps of a new group the heading is the name of the group; **Delete Group** and the months
are not there; the note "except those that you changed yourself" stands beside the rule about planned lessons.

**One rule changed, as the design says:** a row of the week has a button when its lesson is planned **and** its group
has a usual time (`canChangeTime`); before, "planned" was enough. `lesson-times.ts` and `planner-screen.ts` are as they
were, except that `weekdayOn` is exported. `times-draft.ts`, `week.ts`, `group-order.ts` and `group-steps.ts` got new functions.

**What fits:** the length stands on the form for the one group that a Save writes (DM-34). The guard of decision 6
covers the whole round, because the dialog stays open between two groups. No spec of a payment message adds a
group through the screen, so none has to change.

**The summary shows the stored length.** `f68b44e` made it show 90 for a group that still holds 60, and this page and
the report of that day said that it shows 60. The page was wrong about the code. The code is corrected here.

### 6. Every new edit is an editor with a guard

Batch [8.6c](p8-06c-replaced-on-another-device.md) ("Finding 2 of the review", in its full text
`d5f2e2d:docs/plan/p8-06c-replaced-on-another-device.md`) says that a batch
which puts an edit outside a dialog loses the guard `setEditing` and must look at it again.
**No edit of this batch is outside a dialog.** The group dialog in each of its uses, the time zone dialog and the
lesson dialog count as "editing" in `App.tsx`: no load replaces the screen under them, and
`dropOldCopies` closes them when a conflict dialog replaces the values (DEF-064).

### 7. Trigger 4 of the state rules does not fire

[state-management.md](../../.claude/context/state-management.md): move to Redux Toolkit when
"an edit by the user must change three or more kinds of data at once". The editor changes
groups and lessons (two). The time zone dialog changes the zone and lessons (two). One Save for
both would change three. This is the reason that the zone has its own dialog, and the editor
only shows it.

### 8. DEF-050 to DEF-055 still cannot happen

They need an action that writes `movedTo` or gives a lesson that keeps its id another day. This
batch has five actions that change lessons: Done in the calendar, the editor in the setup, the editor of one group,
the time zone and one lesson's time. **None does either.** They write `startTime`,
`minutes` and `timeZone` of kept lessons, and nothing else. C9 shows it on random planners, for
each action: of a kept lesson only those three may differ, and `localDate`, `movedTo`, `status` and
`chargedMonth` are equal before and after.

### 9. Escape in a time field left the planner (found and fixed here)

**Found by a test of the lesson dialog.** Chromium 153 sends the `cancel` event of a dialog **twice** for
one Escape while the focus is in a time field, and the second one cannot be refused. "Close" is one step back
in the history, so the app went back twice and left the planner. After "Discard what you typed?" was answered
with no, the browser closed the form anyway. Every form with a time field had it.
Production does not: it has no time field.

**The fix is in `Dialog.tsx`, for time fields only:** there the Escape **key** is handled and stopped, so the
browser starts no close request of its own. Everywhere else a dialog closes by the `cancel` event, as on
production. The first form of the fix (`65582fd`) handled the key in every field; it was made narrower because
only time fields have the defect.

**With a list or a picker open,** tried with a throwaway script in the Chromium of the suite, with the `Dialog.tsx` of `main` and
with the new one: Escape closes the time picker and leaves the dialog. With the list of a `select` open, Escape
closes the list **and** the dialog. That is how `main` is too, and this batch does not change it. Looked at: the [`cancel` event on MDN](https://developer.mozilla.org/docs/Web/API/HTMLDialogElement/cancel_event)
and [Chromium's notes on close requests](https://groups.google.com/a/chromium.org/g/blink-dev/c/jM5au7yYzHM).
No report of exactly this was found. It has no DEF row, because it never reached `main`.

### 10. The rules stand apart from the screens

Pure functions with their own unit tests: which lessons follow a usual time or length, one lesson's time, today and
the zone (`lesson-times.ts`); what a form holds, saves and refuses, which days it shows, which groups need details
and which is next (`times-draft.ts`, `limits.ts`); the order of the week and which row has a button (`week.ts`);
the order of the group list (`group-order.ts`); the steps of the dialog (`group-steps.ts`); a date added in the
calendar (`planner-screen.ts`).

### 11. A conflict can undo half of a changed usual time (DEF-071, new)

**Found while writing this page, and reproduced** with a temporary test of `resolve` on `d5f2e2d`.
She changes Monday from 17:00 to 18:00, and the lessons follow. Another device renamed the group
meanwhile. The conflict names only the group. After **Use the saved version** the group has 17:00
again, but its lessons keep 18:00 and are sent. The time zone has the same gap.

- **How likely:** low. It needs two devices that change one group in the same minutes, and one teacher
  uses the app about once a month.
- **How bad:** medium. Lesson times are wrong, and she sees them in the week. No price and no message
  changes.
- **In this batch:** a row in the registry and a skipped test with the wanted result. No fix: it belongs
  to the design for "use the saved one" on a whole unit, which batch 8.8 owes for DEF-052 to DEF-055.

## The way back from this batch on

`db/runbooks/return-to-documents.sql` refuses a lesson with a time and a group with participants, usual
times or another length (`api/return-runbook.test.ts`, C3). The design says the same: "After step 5 a
problem is repaired with a new version, not by going back." So once she has saved the first such value,
**there is no way back to the old document.** Before that, the runbook still works.

**The length.** The runbook accepts 60 and 90 minutes: a conversion wrote 60 before this batch and writes 90
since, and nobody chose either. **One loss is possible:** a group whose only change is a length set by her to
60 or to 90 goes back without a refusal, and a later move gives it 90.

| What went wrong              | What to do                                                                                                                                        | Shown by                                                                                |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| The new screens are wrong    | `git revert` of this pull request. The build of 8.6c does not show times and participants, and it **keeps** them: it copies what it does not show | C18, on the code of `d5f2e2d`. A new date made by that build has no time                |
| One group or lesson is wrong | `restore-planner.sql`, part A                                                                                                                     | `api/planner-history.test.ts` C23, which restores a start time                          |
| Many rows are wrong          | `restore-planner.sql`, part B: everything as it was at a moment of the last 90 days                                                               | C24 of that file. This batch adds participants, usual times and start times to it (C18) |
| The history is damaged too   | A Neon branch at a time within the last 6 hours, then copy rows (backend.md, drill C2)                                                            | The drill ran on 2026-12-07 on test data, before the planner tables existed             |
| Older than that              | The one manual snapshot, `before-the-switch-2026-12-30`. It holds the **old document**, not the planner tables                                    | Only that it exists (recorded on #124)                                                  |

**Not tried:** a revert on a real deployment; part B on a Neon branch with times in the rows; a restore from
a Neon snapshot. **A gap:** no snapshot holds the planner tables (question 3).

A revert pull request fails the `tdd-evidence` job, which is not required (testing.md §1.5).

## Questions

1. **Answered by the owner on 2026-12-31: yes, and the start time only** ("Decided by the owner"). Batch 8.8
   adds its actions to this dialog.
2. **The Linux pictures. Answered by the owner on 2026-12-31:** the new screens are right, and "Yes, run it once" to one
   run of `baselines.yml` on this branch. The run is 52987548007, on `26f0948`.
3. **A snapshot of the planner tables before the merge. Answered by the owner on 2026-12-31: "yes"**, to "On
   the merge day: a yes for replacing the Neon snapshot of 30 December with a new one" (recorded on #125). The
   planning session does it on that day, before the merge.
4. **How do the groups that hold 60 minutes today get to 90? Answered by the owner on 2026-12-31: way A**, the
   forms propose it. Built as `proposedMinutes` in `app/src/times-draft.ts` (C23).

### Question 4: from 60 to 90

Nobody could choose a length on production yet, so a 60 there is always the conversion's. **What stays wrong
until it is solved:** the forms and the lesson dialog say 60, and a date she adds gets 60. No price, message,
date or time depends on the length in this batch. Batch 8.9 is the first to read it ("has this lesson ended?").

| Way                                           | How                                                                                                                                                                                                     | For                                                                                                                                                                                                                                                          | Against                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A. The forms propose 90** (recommended)     | A group with 60, no participants and no usual times is one she never set up. For it the group editor shows 90, as a line. Her Save writes it, and its planned lessons from today on follow (decision 3) | She sees the number before it is saved. One Save writes 90 for one group. The app's own save path: history, versions and conflicts as for every edit. No Neon write and no order on the day of the merge. She must open this form anyway, to enter the times | Until her first Save the values stay 60. A Save that only renames such a group writes 90 too, and its planned lessons from today on follow: the number stands on the form, but it is not what she came for. RP-14 expected this to go away; the approved design has name and length in one form, so it stays. Planned lessons from before that day keep 60, and they have no start time, so 8.9 cannot use their length. If she wants 60 and enters nothing else, the form proposes 90 again the next time |
| B. The app changes them itself at a load      | The first load of the new version sends 90 for every such group and lesson                                                                                                                              | Nothing to do for her                                                                                                                                                                                                                                        | A write that she did not make and does not see, for every group and lesson in one save. Two open tabs both send it, and one meets a conflict she cannot understand. The code must know for ever that it has run once                                                                                                                                                                                                                                                                                       |
| C. An SQL step on production before the merge | One transaction for each account: old rows to `row_history`, 60 to 90 in both tables, `updated_at` and `revision` raised, under the planner's row lock                                                  | Exact today, because no screen can write a length yet. Every lesson, also the past ones                                                                                                                                                                      | A Neon write by hand on her rows, with the owner's yes, a rehearsal on a branch and a file with its own tests, for a number that no rule reads yet. A date added between the step and the merge gets 60 again                                                                                                                                                                                                                                                                                              |

**What an open tab with the build of 8.6c does.** It never shows a length and keeps the one it loaded (C18).

- _Way A:_ nothing, until she saves the form in a new tab. Then the old tab is like any second device. With
  nothing unsent it loads the planner again after its next save, or when it was hidden for more than a minute.
  With an unsent change of the same group or lesson it meets a conflict, and "Keep this screen" would write
  that row back as the old tab knows it: with 60, and also without the participants and times. This is the same
  for every value of this batch, so step 1 after the merge already says: reload every open tab.
- _Way B:_ the same, but at a moment that nobody chose.
- _Way C:_ the same, and more likely: the step runs before the merge, when every open tab is an old one.

**What way A needs from a new layout:** the length must stand on the form, for every group that the Save writes.
If the new form hides it, she would save a number that she did not see, and A loses its main advantage over B.

**Way A as built.** Shown by tests: the editor shows 90, closing it asks nothing and writes nothing, one Save writes
90 for that group and its planned lessons from today on, a past lesson keeps 60, and the other groups are not touched
(C23). The summary in the group dialog shows the stored 60 until that Save. **Not tried:** ways B and C, and an open tab
with the build of 8.6c beside a Save of way A.

## Product risks

| Risk                                                                                                            | Likelihood | Impact | Risk level | Effect on testing                                                                                                                 |
| --------------------------------------------------------------------------------------------------------------- | ---------- | ------ | ---------- | --------------------------------------------------------------------------------------------------------------------------------- |
| R1 A payment message changes. The new values must not reach it, but "months from now on" moves to another clock | 1          | 3      | 3 medium   | Metamorphic testing: every message before and after each new action (C10); boundary values of the price rule (C2, C15)            |
| R12 A lesson or "today" is on the wrong day (design: high)                                                      | 2          | 3      | 6 high     | 3-value boundary values at midnight on both clock changes and at the new year; account zone and device zone differ; fault seeding |
| R20 A new usual time overwrites a time she set by hand, or changes a past lesson                                | 2          | 2      | 4 medium   | The full decision table, no rules merged; fault seeding                                                                           |
| R21 She types values for all groups and loses them                                                              | 2          | 2      | 4 medium   | State transition testing on the ways out of the dialog; one system test that reads the server                                     |
| R14 There is no way back to the old document                                                                    | 3          | 1      | 3 medium   | Characterization tests of the build before this one, and of the restore runbook (C18)                                             |
| R7 A layout change hides or moves a control                                                                     | 2          | 2      | 4 medium   | Accessibility snapshots, geometry at 375 pixels, pixel baselines, the owner sees the pictures                                     |

The numbers are the builder's proposals. The owner rates risks.

## Entry criteria

- [x] #124 is closed: the owner accepted the switch on 2026-12-31. Batch 8.6c is merged (`d5f2e2d`).
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships, with one condition: the Linux baselines
      need one workflow run that the owner allows (question 2).
- [x] Question 1 is answered, before the lesson dialog is built.
- [x] #167 is merged (`05083f9`), before the hub and the registry are changed here.

## Test conditions

CT is component testing, CIT is component integration testing, ST is system testing. All are functional and
black-box unless the row says something else.

| ID  | Test condition                                                | Level                             | Technique                                                 | Coverage items                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | File                                                                                                                     |
| --- | ------------------------------------------------------------- | --------------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| C1  | Today in `Europe/Warsaw`                                      | CT                                | 3-value boundary value analysis                           | 15: the start and the end of 29 March, the start and the end of 25 October, the new year; each 1 ms before, at, and 1 ms after                                                                                                                                                                                                                                                                                                                                                                                                                                          | `app/src/lesson-times.test.ts`                                                                                           |
| C2  | Today follows the zone it is given, not the machine           | CT                                | Equivalence partitioning                                  | 3: one instant in Warsaw, Los Angeles and UTC, on a machine in a fourth zone                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | the same                                                                                                                 |
| C3  | The usual time of a date                                      | CT                                | Boundary value analysis                                   | 4: Monday, Sunday, a weekday with no time, a group with no times                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | the same                                                                                                                 |
| C4  | A date added in the calendar                                  | CIT                               | Decision table testing                                    | 3: the weekday has a time; it has none; a past date. The length is the group's                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `api/planner-screen.test.ts`                                                                                             |
| C5  | A date removed and added again                                | CIT, ST                           | State transition testing                                  | 3: the rows of decision 2                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | the same, and `e2e/features/lesson-times.spec.ts`                                                                        |
| C6  | A new usual time                                              | CT                                | Decision table testing                                    | 14: the 9 rules of decision 3; an emptied time; an unchanged weekday; another weekday; another group; a lesson that is not planned                                                                                                                                                                                                                                                                                                                                                                                                                                      | `app/src/lesson-times.test.ts`                                                                                           |
| C7  | A new usual length                                            | CT                                | Decision table testing                                    | 7: the length of its group or another one (from a backup or an earlier usual length) × past, today, later; a time set by hand with the old length                                                                                                                                                                                                                                                                                                                                                                                                                       | the same                                                                                                                 |
| C8  | A new time zone                                               | CT                                | Decision table testing                                    | 7: a planned lesson in the past, today, later; not planned; start times stay; today in the new zone; the same zone changes nothing                                                                                                                                                                                                                                                                                                                                                                                                                                      | the same                                                                                                                 |
| C9  | No action writes `movedTo` or gives a kept lesson another day | CIT                               | Checklist-based testing, on random planners               | 5: the actions of decision 8, one lesson's time included                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `api/planner-screen.test.ts`                                                                                             |
| C10 | No new value changes a payment message                        | CIT                               | Metamorphic testing                                       | 3: after the setup, after a new zone, after a new time of one lesson                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | the same                                                                                                                 |
| C11 | What the forms refuse                                         | CT                                | 2-value boundary value analysis, equivalence partitioning | 12: participants 0, 1, 500, 501, empty, 1.5, not a number; minutes 4, 5, 1440, 1441, empty                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `app/src/limits.test.ts`, `app/src/times-draft.test.ts`                                                                  |
| C12 | Use 1: the first setup                                        | ST                                | Scenario-based testing, state transition testing          | 12: the card counts, and **Start** opens the first group of the list; **Save and next** saves it and opens the next, with fresh fields, its name, its number and the focus; planned lessons follow; **Skip** saves nothing; a group with no number of participants is saved, does not come back and stays in the count; a complete group is left out; after the last one it closes; the card goes; stopping keeps what is saved; a refusal names the group and the focus goes there; a time typed in part is refused; `#/setup` with nothing to set up is the main page | `e2e/features/group-setup.spec.ts`                                                                                       |
| C13 | The ways out of the editor                                    | ST                                | Decision table testing                                    | 13: Escape and a click outside, with nothing typed and with something typed (stay, leave); **Skip** the same; **Cancel** in use 2; a time typed in part counts as typed; Back at the second group closes; **Edit Schedule** under the open editor; Escape in a time field in use 1, in use 2 and with a time typed                                                                                                                                                                                                                                                      | `e2e/features/group-setup.spec.ts`, `e2e/features/group-form-exits.spec.ts`                                              |
| C14 | Use 2: one group later                                        | ST                                | CRUD testing                                              | 7: read and change every value; the summary shows what is stored; name, price and values in one Save; **Add a day** shows a day; an emptied day; the length after **Change**, and refused; only lessons not changed by hand follow                                                                                                                                                                                                                                                                                                                                      | `e2e/features/group-setup.spec.ts`                                                                                       |
| C15 | The account and the device are in different zones             | ST                                | Decision table testing                                    | 4: today and the week; the calendar's marked day and Today button; the months of the price rule; the zone changes while the page is open                                                                                                                                                                                                                                                                                                                                                                                                                                | `e2e/features/account-time-zone.spec.ts`                                                                                 |
| C16 | The time zone dialog                                          | ST                                | Equivalence partitioning                                  | 3: shows a stored zone the browser's list has; one it does not have; saves the zone and the planned lessons from today                                                                                                                                                                                                                                                                                                                                                                                                                                                  | the same                                                                                                                 |
| C17 | A time in the week                                            | CT, ST                            | Equivalence partitioning                                  | 4: order by time; no time comes last; the row shows the time; the row shows "no time"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `app/src/week.test.ts`, `e2e/features/lesson-times.spec.ts`                                                              |
| C18 | The way back                                                  | CIT                               | Equivalence partitioning (characterization)               | 4: the build before this one keeps participants, usual times and length, and lesson times and lengths; part B of the runbook restores the new fields                                                                                                                                                                                                                                                                                                                                                                                                                    | `api/planner-screen.test.ts`, `api/planner-history.test.ts`                                                              |
| C19 | A load and a conflict while an editor is open                 | ST                                | State transition testing                                  | 4: "Use the saved version" closes the setup, and the lesson dialog; a load waits for the setup, also after **Save and next**; it runs when the setup is closed                                                                                                                                                                                                                                                                                                                                                                                                          | `e2e/features/two-tabs.spec.ts`                                                                                          |
| C20 | Accessibility of the new dialogs and the week                 | ST, non-functional: accessibility | Checklist-based testing                                   | 6: an axe scan of the setup, of the time zone dialog and of the lesson dialog; every control is at least 24 × 24 pixels at 375 pixels; nothing scrolls sideways; the name of a time button starts with what it shows                                                                                                                                                                                                                                                                                                                                                    | `e2e/features/a11y.spec.ts`, `e2e/features/group-setup.spec.ts`                                                          |
| C21 | One lesson changed by hand                                    | CT, ST                            | State transition testing, equivalence partitioning        | 10: a new time; no time again; the same time is no edit; the usual time changes later and this lesson stays; the length is shown and has no field; a time typed in part is refused; Cancel and Escape; a lesson that is not planned has no button; a link to it opens nothing; its route                                                                                                                                                                                                                                                                                | `app/src/lesson-times.test.ts`, `app/src/route.test.ts`, `app/src/week.test.ts`, `e2e/features/lesson-times.spec.ts`     |
| C22 | The length of a new group is 90 minutes                       | CT, CIT                           | Equivalence partitioning                                  | 5: a moved document; a group added on the screen, and its lessons; the form of a new group; the runbook returns a planner with 90; it returns one with 60                                                                                                                                                                                                                                                                                                                                                                                                               | `api/planner-convert.test.ts`, `api/planner-screen.test.ts`, `app/src/times-draft.test.ts`, `api/return-runbook.test.ts` |
| C23 | The length a form proposes for a group from before            | CT, ST                            | Decision table testing, scenario-based testing            | 9: 60 with no participants and no times; with participants; with a time; with both; 59; 61; the summary shows the stored 60, and leaving the editor writes nothing; one Save writes 90; lessons from today on follow and a past one keeps 60                                                                                                                                                                                                                                                                                                                            | `app/src/times-draft.test.ts`, `e2e/features/group-setup.spec.ts`                                                        |
| C24 | Use 3: a new group                                            | ST                                | Scenario-based testing                                    | 8: **Next** saves and opens the calendar; **Done** opens the editor with the ticked days; **Save** closes; no dates give only **Add a day**; Cancel in the calendar closes and the group stays; the card counts it; a past day ticked before the usual time has no time; one added after it has                                                                                                                                                                                                                                                                         | `e2e/features/group-setup.spec.ts`                                                                                       |
| C25 | The days the editor shows                                     | CT                                | 3-value boundary value analysis, equivalence partitioning | 8: a lesson 57, 56 and 55 days ago; a later one; two on one weekday; a day with a usual time and no lesson; no lesson and no time; the order from Monday to Sunday                                                                                                                                                                                                                                                                                                                                                                                                      | `app/src/times-draft.test.ts`                                                                                            |
| C26 | The next group of the round                                   | CT                                | Equivalence partitioning                                  | 6: the first; after one; a complete one is left out; one before it that needs details does not come back; none; the order is that of the group list                                                                                                                                                                                                                                                                                                                                                                                                                     | `app/src/times-draft.test.ts`, `app/src/group-order.test.ts`                                                             |
| C27 | The steps of the dialog                                       | CT                                | State transition testing                                  | 15: every row of the table in decision 5, each action by itself                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `app/src/group-steps.test.ts`                                                                                            |
| C28 | Which row of the week has a button                            | CT, ST                            | Decision table testing                                    | 4: planned or not × the group has a usual time or not. The address of a lesson follows the same rule                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `app/src/week.test.ts`, `e2e/features/lesson-times.spec.ts`                                                              |
| C29 | The way to **Copy Payment Message**                           | ST                                | Scenario-based testing (characterization)                 | 2: a group that needs details, and one that does not: the card, then the button                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `e2e/features/group-setup.spec.ts`                                                                                       |
| C30 | Old groups are not in the setup                               | CT, ST                            | Decision table testing, 3-value boundary value analysis   | 12: the newest lesson 57, 56 and 55 days ago; only later than today; long ago and lately; none at all; a complete group with each of them; the last recent date goes; the round passes an old group; the card and the round in the browser, and the old group keeps its editor; only an old group: no card, and `#/setup` is the main page; a group that gets old while its editor is open                                                                                                                                                                              | `app/src/times-draft.test.ts`, `e2e/features/group-setup.spec.ts`                                                        |
| C31 | One press saves one group                                     | ST                                | Boundary value analysis, error guessing                   | 14: two clicks 0, 80 and 200 ms apart on **Save and next** and on **Skip**; two clicks 700 ms apart are two presses; a held Enter; the last moment inside the pause and the first after it (499 and 500 ms) on both buttons; a double click on **Save** and on **Skip** at the last group                                                                                                                                                                                                                                                                               | `e2e/features/group-setup.spec.ts`                                                                                       |
| C32 | A stored zone that this browser does not know                 | CT, ST                            | Equivalence partitioning                                  | 7: the date on the device, in two zones; the planner opens and the account page says so; another zone can be chosen; the group editor says it beside "from today on"; with a zone that the browser knows, neither screen says anything                                                                                                                                                                                                                                                                                                                                  | `app/src/lesson-times.test.ts`, `e2e/features/account-time-zone.spec.ts`                                                 |

233 coverage items, all covered.

**The three "Done when" points of #125:** "one form sets all groups" was replaced by the owner on 2026-12-31: one
editor sets a group, and **Start** leads through all of them — C12; a new usual time changes only
planned lessons that she did not change by hand — C6, and C21 in the browser; "today" follows the account —
C1, C2 and C15.

**A new start for tests.** Until now every spec's account got the zone of its own browser, so no spec could tell
the account from the device. `configureTest` gets an option that opens the account in one zone before the page
loads in another. `openServer` takes the zone as an argument; today it always sends `UTC`.

### Tests that change on purpose

These describe today's behaviour, and the Red commits change them:

- `api/planner-screen.test.ts` C20: a new lesson has no time. It still holds for a group with no usual times.
- `app/src/week.test.ts`: `lessonsInWeek` and `dateKeyOf` get other arguments or go.
- `api/planner-convert.test.ts`, `api/planner-move-column.test.ts` and `app/src/times-draft.test.ts`: the length
  is 90, not 60. `api/return-runbook.test.ts` uses 45 as "another length".
- `week-schedule.spec.ts` and `week-time-zone.spec.ts`: each row now also says "no time".
- `group-form-exits.spec.ts`: Escape and a click outside with a typed name now ask first. The two rows accept the
  question. The three other rows are unedited.
- `routing.spec.ts`, `group-management.spec.ts` and `remote-save.spec.ts` are **not** changed: they are identical to `main`.
  An earlier version of this list named them.
- `lesson-times.spec.ts`, `a11y.spec.ts`, `visual-layout.spec.ts`: a group needs a usual time before its rows have a button.
- The lists of controls in `visual-layout`, `group-card-keyboard`, `smoke` and `a11y`.
- **The pictures.** Changed: `main-screen`, `group-dialog`, `group-edit-form`, `calendar-editor`, `review-dialog` and
  `template-editor` (in the last two only what stands behind the dialog). New: `group-setup` (use 1),
  `new-group-times` (use 3), `time-zone-dialog` and `lesson-time`. So ten Linux pictures are needed.
- **No spec of a payment message changes**, and C29 shows that the way to **Copy Payment Message** is as before.

## Tasks

- [x] C18: characterization tests of today's code, with seeded faults (`Test:`).
- [x] C1 to C3, C6 to C8, C11: `app/src/lesson-times.ts`, and the limits in `shared/limits.ts`. The entry is built again.
- [x] C4, C5, C9, C10: `planner-screen.ts`.
- [x] C15 to C17: the week with times, today, and the time zone dialog.
- [x] C12 to C14, C19, C20: the form for all groups and the group form (replaced below).
- [x] C22: 90 minutes, and the return runbook.
- [x] C21: one lesson's time.
- [x] C13: Escape in a time field.
- [x] C23: the forms propose 90 (question 4).
- [x] The group editor, in this order. The commands of the Red rows below must pass on the head, so
      `group-setup.spec.ts` keeps its name and its tests with "Escape".
  - [x] Rules: the days shown, the next group, the order of the list, the steps, the rows with a button, the summary's length.
  - [x] Use 2, then use 1 with the start card, then use 3.
  - [x] The rows of the week, and the sentence in the lesson dialog. `GroupSetupForm.tsx` goes last.
  - [x] Seeded faults, the pictures, the screenshots.
- [x] Skipped tests for DEF-070 and DEF-071. Each skip was removed once: each test fails for its reason ("Results").
- [x] The comment "CI is advisory" in `api/deployed-entry.test.ts`.
- [x] The macOS pictures, and screenshots for the owner from made-up data.
- [x] The Linux pictures: ten, from run 52987548007, each looked at beside its macOS picture.
- [x] After #167: the hub, the DEF registry and the context files. `CLAUDE.md` needs no change before the merge.

## TDD log

| Step     | Commit    | Command                                                                                                                   | Result                                                                                                                                                                                                                                                                                                                                                |
| -------- | --------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Test     | `107f1cc` | `npx vitest run api/planner-screen.test.ts api/planner-history.test.ts`                                                   | C18. Passes on the code of `d5f2e2d`; three seeded faults are caught ("Fault seeding")                                                                                                                                                                                                                                                                |
| Red      | `df6c2d0` | `npx vitest run app/src/lesson-times.test.ts app/src/limits.test.ts`                                                      | fails with: `not implemented` (73 failed)                                                                                                                                                                                                                                                                                                             |
| Green    | `f8efa7e` | the same                                                                                                                  | passes                                                                                                                                                                                                                                                                                                                                                |
| Red      | `5a04389` | `npx vitest run api/planner-screen.test.ts`                                                                               | fails with: `to match object { startTime: '17:00', minutes: 90 }` (3 failed). C9 and C10 are in this commit and pass at once: they watch what must not happen, and seeded faults show that they can fail                                                                                                                                              |
| Green    | `3e1ae4c` | the same                                                                                                                  | passes                                                                                                                                                                                                                                                                                                                                                |
| Red      | `1428624` | `npx vitest run app/src/week.test.ts app/src/route.test.ts`                                                               | fails with: `expected { view: 'main' } to deeply equal { view: 'setup' }` (6 failed; the five of the week say `groups.forEach is not a function`, because the function took another argument)                                                                                                                                                         |
| Red      | `1428624` | `npx playwright test e2e/features/account-time-zone.spec.ts --grep C15`                                                   | fails with: `Received: "Week 15–21 Jun 2026"`                                                                                                                                                                                                                                                                                                         |
| Green    | `129b8fc` | both                                                                                                                      | pass                                                                                                                                                                                                                                                                                                                                                  |
| Test     | `4f2c3a8` | `npx vitest run app/src/planner-save-loop.test.ts app/src/planner-sync.test.ts`                                           | the skipped tests of DEF-070 and DEF-071                                                                                                                                                                                                                                                                                                              |
| Red      | `cebe10b` | `npx vitest run app/src/times-draft.test.ts`                                                                              | fails with: `not implemented` (11 failed). `group-setup.spec.ts` of the same commit was run too: every test waits for a button that is not there                                                                                                                                                                                                      |
| Green    | `2056c82` | the same, and `npx playwright test e2e/features/group-setup.spec.ts`                                                      | pass                                                                                                                                                                                                                                                                                                                                                  |
| Refactor | `1dd3f87` | `npx playwright test e2e/features/visual-layout.spec.ts`                                                                  | space between two buttons, a taller select; passes with new pictures                                                                                                                                                                                                                                                                                  |
| Refactor | `4c5885a` | the same                                                                                                                  | the days, times and names of the week stand in columns; passes with new pictures                                                                                                                                                                                                                                                                      |
| Red      | `f2c3103` | `npx vitest run api/planner-screen.test.ts`                                                                               | fails with: `expected 60 to be 90`. The five other tests of this commit that read the length fail too (6 failed over five files)                                                                                                                                                                                                                      |
| Green    | `2b73d11` | the same                                                                                                                  | passes                                                                                                                                                                                                                                                                                                                                                |
| Red      | `1a1d20c` | `npx vitest run app/src/week.test.ts app/src/route.test.ts app/src/lesson-times.test.ts`                                  | fails with: `expected [ undefined, undefined ] to deeply equal [ true, false ]`. The browser tests of C21 were run too: each waits for a button that is not there                                                                                                                                                                                     |
| Red      | `25fa9f0` | `npx playwright test e2e/features/group-setup.spec.ts --grep Escape`                                                      | fails with: `Received length: 2` (3 failed: two leave the planner, one asks twice)                                                                                                                                                                                                                                                                    |
| Green    | `65582fd` | the same                                                                                                                  | passes                                                                                                                                                                                                                                                                                                                                                |
| Green    | `81b278f` | the commands of `1a1d20c`, and `npx playwright test e2e/features/lesson-times.spec.ts`                                    | pass                                                                                                                                                                                                                                                                                                                                                  |
| Refactor | `166f888` | `npx playwright test e2e/features/visual-layout.spec.ts`                                                                  | the button stands near its lesson on a wide screen, one time field has a normal width; new pictures. The same commit adds the test of a completed lesson, which passes at once; two seeded faults show that it can fail                                                                                                                               |
| Refactor | `1542345` | `npx playwright test e2e/features/group-setup.spec.ts e2e/features/lesson-times.spec.ts`                                  | the Escape key is handled in time fields only; the test of the length uses a lesson of 45 minutes; passes                                                                                                                                                                                                                                             |
| Red      | `fb1236f` | `npx vitest run app/src/times-draft.test.ts`                                                                              | fails with: `expected '60' to be '90'` (1 failed). The other rows of the table pass at once: they watch what must not change, and three seeded faults show that they can fail. The browser test of the same commit fails with 60 in the field                                                                                                         |
| Green    | `f68b44e` | the same, and `npx playwright test e2e/features/group-setup.spec.ts`                                                      | pass                                                                                                                                                                                                                                                                                                                                                  |
| Red      | `931eb8d` | `npx vitest run app/src/group-steps.test.ts app/src/group-order.test.ts app/src/times-draft.test.ts app/src/week.test.ts` | fails with: `expected 'summary' to be 'editor'` (21 failed, each on the missing rule)                                                                                                                                                                                                                                                                 |
| Green    | `8bfb053` | the same                                                                                                                  | passes                                                                                                                                                                                                                                                                                                                                                |
| Red      | `6528b27` | `npx playwright test e2e/features/group-setup.spec.ts --grep C24`                                                         | fails with: `Expected: "Next"`. The whole file was run: every test fails, except the two of C29, which say that the way to **Copy Payment Message** is as before. They were run on the old screens at this commit and pass                                                                                                                            |
| Green    | `53fe317` | the same, and the whole of `test:e2e` except the pictures                                                                 | pass                                                                                                                                                                                                                                                                                                                                                  |
| Refactor | `1d33c53` | `npx playwright test e2e/features/visual-layout.spec.ts e2e/features/week-schedule.spec.ts`                               | rows of the week in columns, **Start** near its text, the style of the round pencil is gone; new pictures                                                                                                                                                                                                                                             |
| Red      | `c5745c1` | `npx vitest run app/src/group-steps.test.ts`                                                                              | fails with: `expected 'editor' to be 'calendar'`. The browser test of the same commit fails too: the typed value is gone. Found by a review of the finished code: the component went to the calendar past the table                                                                                                                                   |
| Green    | `648f33d` | the same, and `npx playwright test e2e/features/group-setup.spec.ts`                                                      | pass                                                                                                                                                                                                                                                                                                                                                  |
| Red      | `f5112c2` | `npx vitest run app/src/times-draft.test.ts`                                                                              | fails with: `expected 'e' to be null` (3 failed). First fix round, the owner's decision about old groups                                                                                                                                                                                                                                              |
| Green    | `afacd6c` | the same, and `npx playwright test e2e/features/group-setup.spec.ts`                                                      | pass                                                                                                                                                                                                                                                                                                                                                  |
| Red      | `b66dbff` | `npx playwright test e2e/features/group-setup.spec.ts --grep C31`                                                         | fails with: `Received: "Group 3"` (7 failed: six double clicks, and the held Enter, which saved all five groups). The row with two clicks 700 ms apart passes at once: it watches that the guard ends                                                                                                                                                 |
| Green    | `ba8ab2d` | the same                                                                                                                  | passes                                                                                                                                                                                                                                                                                                                                                |
| Red      | `1e2c696` | `npx vitest run app/src/lesson-times.test.ts`                                                                             | fails with: `Invalid time zone specified: Europe/Atlantis` (2 failed). The browser test of the same commit fails too: the page is empty                                                                                                                                                                                                               |
| Green    | `e66980e` | the same, and `npx playwright test e2e/features/account-time-zone.spec.ts`                                                | pass                                                                                                                                                                                                                                                                                                                                                  |
| Test     | `f8ed5a4` | `npx playwright test e2e/features/group-setup.spec.ts`                                                                    | both questions of each way out are now checked (C13); a past day of a new group (C24)                                                                                                                                                                                                                                                                 |
| Test     | `c1eaf80` | the specs of the rows DEF-072 to DEF-076                                                                                  | skipped. Each was run once without the skip and failed for the reason in its row                                                                                                                                                                                                                                                                      |
| Red      | `a765bd4` | `npx playwright test e2e/features/account-time-zone.spec.ts --grep C32`                                                   | fails with: `Expected substring: "This browser does not know this time zone` (1 failed). The group editor names the zone too, and only the account page had the sentence                                                                                                                                                                              |
| Green    | `bda547b` | the same                                                                                                                  | passes                                                                                                                                                                                                                                                                                                                                                |
| Test     | `43248e8` | `npx playwright test e2e/features/group-setup.spec.ts --grep C31`                                                         | passes: the behaviour is there since the first fix round and had no test. With the old lines of `onNextGroup` put back once, the double click at the last group fails with `Received string: "about:blank"` (2 failed). With a pause of 250, 499 or 501 ms the other two tests fail. The two tests of DEF-077 are skipped; without the skip both fail |

## Acceptance criteria

- [ ] **Given** two groups with no participants and no times, **when** she presses **Start**, fills in the first, presses
      **Save and next**, and does the same for the second, **then** both groups have the values, their planned lessons
      from today on have the times, and the start card is gone.
- [ ] **Given** the setup of three groups, **when** she closes it at the second, **then** the first is saved, and the card
      counts two.
- [ ] **Given** a group with lessons on Mondays, **when** she opens its editor, **then** it asks for Monday and no other day.
- [ ] **Given** no group, **when** she adds one with name and price and ticks two Mondays, **then** the editor asks for
      the start on Mondays, and after **Save** the dialog is closed.
- [ ] **Given** a group with a lesson this month, **when** she wants its payment message, **then** it is the card and one
      button, as before this batch.
- [ ] **Given** a group with Monday 17:00, a Monday lesson that she moved to 19:00 by hand and one she did not touch,
      **when** she changes Monday to 18:00, **then** the first stays at 19:00 and the second is at 18:00.
- [ ] **Given** a lesson from last week at 17:00, **when** the usual time changes, **then** that lesson stays at 17:00.
- [ ] **Given** an account in `Europe/Warsaw` and a laptop in Los Angeles, **when** it is 00:30 on Tuesday in Warsaw,
      **then** the planner shows Tuesday as today.
- [ ] **Given** a usual time for Monday, **when** she adds a Monday in the calendar, **then** the new lesson has that time.
- [ ] **Given** a planned lesson at 17:00, **when** she clicks the time and saves 16:30, **then** only that lesson
      changes, its length stays, and a later change of the usual time leaves it at 16:30.
- [ ] **Given** no group, **when** she adds one, **then** its usual length is 90 minutes, and she can change it.
- [ ] **Given** any planner, **when** she sets participants, times, lengths or the time zone, **then** every payment
      message is the same as before.

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI.
- [x] Coverage: 233 / 233.
- [x] The TDD log is complete for what is built.
- [x] Every new anomaly has a DEF row or an explanation on this page.
- [x] The owner has seen the pictures and approved the screens (2026-12-31).
- [ ] Counts, on this machine: `test:unit` 2168 passed, 18 skipped, `test:e2e` 397 passed, 12 skipped.

The batch closes only after a check on production. The pull request says "Part of #125".

## Confirmation and regression testing

No defect of `main` is fixed here. The confirmation tests of decision 9 are the three Escape tests of C13. **What this batch could break:**

- the payment message and the price rule: C10, and the golden and pricing specs, unedited;
- the ways out of a dialog: `Dialog.tsx` handles the Escape key in a time field. The specs that press Escape in
  the older dialogs are unedited and pass;
- saving: a new usual time can change many lessons in one save. `requestsOf` splits them, and the specs of batch
  8.5 cover the split. The groups go first;
- the calendar editor, the CSV file and the backup: the tests they had are unedited. The CSV and the backup spec each got
  one new pinned test (DEF-075). A version 2 backup already holds every new field;
- the conflict dialogs: the older tests of `two-tabs.spec.ts`, unedited, and C19 in the same file. One helper there got a
  parameter.

## Fault seeding

Each fault was put in alone and taken out again. All were caught.

| Defect put in on purpose                                           | Result        |
| ------------------------------------------------------------------ | ------------- |
| C18: `withScreenGroups` drops the participants (code of `d5f2e2d`) | 1 fails       |
| C18: a kept lesson loses its time (code of `d5f2e2d`)              | 2 fail        |
| C18: part B of the runbook writes 60 as the usual length           | 1 fails       |
| Today is read in the zone of the device                            | 3 fail        |
| "From today on" leaves today out                                   | 3 fail        |
| A new usual time overwrites a time set by hand                     | 4 fail        |
| Lessons with no time follow although their weekday did not change  | 1 fails       |
| A new usual length overwrites a length set by hand                 | 2 fail        |
| Lessons of every status follow                                     | 4 fail        |
| A new zone is written on past lessons                              | 2 fail        |
| The old zone decides "today" when the zone changes                 | 1 fails       |
| Sunday is the first day of the week                                | 8 fail        |
| A new date gets no usual time                                      | 3 fail        |
| A lesson that follows also gets another day                        | 2 fail (C9)   |
| A new zone also changes the charged month                          | 1 fails (C9)  |
| A new length also changes the prices                               | 1 fails (C10) |
| Lessons with no time come first in a day                           | 1 fails       |
| 501 participants are allowed                                       | 2 fail        |
| An empty number of participants is saved as 0                      | 1 fails       |
| The price rule takes the month of the device (browser)             | 1 fails       |
| The setup form does not count as an editor (browser)               | 2 fail        |
| A time typed only in part is not looked at (browser)               | 1 fails       |
| The stored zone is not added to the list (browser)                 | 1 fails       |
| The select of the zone keeps its default height (browser)          | 1 fails       |

The rows about the form for all groups are from the first screens. Second round (C13, C21, C22, C23). All fourteen were caught:

| Defect put in on purpose                                  | Result            |
| --------------------------------------------------------- | ----------------- |
| The time of a completed lesson can change                 | 4 fail            |
| A Save with no change is an edit                          | 1 fails           |
| A new time of one lesson also changes its length          | 2 fail            |
| A new time of one lesson also changes its charged month   | 1 fails (C9, C10) |
| A new group starts at 60 minutes                          | 2 fail            |
| The lesson dialog does not count as an editor (browser)   | 1 fails           |
| A time typed only in part is saved as "no time" (browser) | 1 fails           |
| Every lesson has the button (browser)                     | 1 fails           |
| A link opens the time of a completed lesson (browser)     | 1 fails           |
| Escape is left to the browser (browser)                   | 3 fail            |
| A group of 60 with participants gets 90 too               | 1 fails           |
| A group of 60 with a usual time gets 90 too               | 1 fails           |
| Every length becomes 90                                   | 3 fail            |
| The dialog says 90 for a lesson of 45 minutes (browser)   | 1 fails           |

Third round, the group editor (C12 to C14, C19, C23 to C28). All fourteen were caught. Two faults of the second round,
the lesson dialog as an editor and its half-typed time, were put in again, because their tests changed; both were caught.

| Defect put in on purpose                                                 | Result  |
| ------------------------------------------------------------------------ | ------- |
| The days of the last 55 days only                                        | 1 fails |
| A day with a usual time and no lesson is hidden                          | 2 fail  |
| The round starts again from the first group                              | 2 fail  |
| A lesson has a button though its group has no usual time                 | 1 fails |
| **Skip** closes the setup                                                | 1 fails |
| The setup does not count as an editor (browser)                          | 2 fail  |
| The next group keeps the form of the one before (browser)                | 1 fails |
| Leaving asks nothing (browser)                                           | 3 fail  |
| **Edit Schedule** drops typed values with no question (browser)          | 1 fails |
| A time typed in part does not count as typed (browser)                   | 1 fails |
| The summary shows the proposed length (browser)                          | 1 fails |
| Each group of the setup is a step in the history (browser)               | 1 fails |
| A new group forgets that it is new (browser)                             | 3 fail  |
| The address of a lesson opens it in a group with no usual time (browser) | 1 fails |

Fourth round, the fixes after the review (C13, C30 to C32). All thirteen were caught:

| Defect put in on purpose                                   | Result  |
| ---------------------------------------------------------- | ------- |
| An old group counts                                        | 3 fail  |
| A group with no lesson at all is old                       | 2 fail  |
| The round offers an old group                              | 1 fails |
| A second click is taken (browser)                          | 6 fail  |
| **Skip** has no pause (browser)                            | 3 fail  |
| The pause never ends (browser)                             | 2 fail  |
| A repeat of Enter submits (browser)                        | 1 fails |
| The pause also ignores values that she typed (browser)     | 6 fail  |
| An unknown zone throws                                     | 2 fail  |
| Nothing is said about an unknown zone (browser)            | 2 fail  |
| The group editor is silent about an unknown zone (browser) | 1 fails |
| The account page always says it (browser)                  | 2 fail  |
| The second question of a way out does not come (browser)   | 3 fail  |

Fifth round, after the second review (C31). All four were caught:

| Defect put in on purpose                                                                             | Result |
| ---------------------------------------------------------------------------------------------------- | ------ |
| The old lines of `onNextGroup`: the dialog of the last group stays until the Back has come (browser) | 2 fail |
| The pause is 250 ms (browser)                                                                        | 2 fail |
| The pause is 499 ms (browser)                                                                        | 2 fail |
| The pause is 501 ms (browser)                                                                        | 2 fail |

## Results

- **All checks on this machine, 2026-12-31, on the code of `43248e8`:** `format:check`, `lint`, the three typechecks
  and `check:pii` exit 0. `test:unit`: 2168 passed, 18 skipped, in 66 files. `test:e2e`: 397 passed, 12 skipped. The
  skipped tests are pinned defects. The fix rounds changed no picture: the picture tests pass with the pictures of
  `dba11a4`.
- **CI on `8a6a418`** (run 52993043098), the head that the second review read, and on `dba11a4` (run 52988021112):
  `checks` and `tdd-evidence` pass.
- **CI on `360e0ee`** (run 52968559157) and on `8fd97f7` (run 52969935070): `tdd-evidence` passes. `checks` fails on the nine picture tests that
  "Tests that change on purpose" lists, and on nothing else (356 passed, 9 failed, 6 skipped).
- **CI on `3c448cb`** (run 52982822342): `tdd-evidence` passes. `checks` fails on the ten picture tests that "Tests
  that change on purpose" lists, and on nothing else (367 passed, 10 failed, 6 skipped).
- **The pictures** showed things that no test had asked for, and they are fixed: buttons that touched, days, times and
  names that did not stand in columns (also on a phone), and **Start** far from its text.

- **The skipped tests fail for their reason** when the skip is removed (2026-12-31). DEF-070:
  `expected '2026-06-15T09:00:00.000Z' not to be '2026-06-15T09:00:00.000Z'`. DEF-071, both tests:
  `expected [ { kind: 'lesson', …(3) } ] to deeply equal []`, which is the lesson that is still sent.
- **No test that reads a payment message was changed.** The golden and pricing specs are as on `main`.
- **The server's answers did not change.** The entry was built again, because the limits of participants and
  minutes moved to `shared/limits.ts`. `api/planner-changes.test.ts` is as on `main` and passes.
- **C9 and C10 run on random planners:** C9 on 300, with a fixed seed, and it fails if one kind of action
  never came up; C10 on 100 for each property. They show that no counterexample was found, not that there is none.
- **Not verified:** anything on production; Safari and Firefox (the suite runs in
  Chromium), where a time field and the list of zones can look different; a real phone.
- **Known, small:** after the last group of the setup the start card is gone, and with it the button that had the
  focus. The focus then goes to the top of the page, as after deleting a group today.
- **Not changed, seen on the Linux pictures:** the **Currency** field of the edit form is cut off at the right edge of the
  dialog. It is the same on `main`; with the fonts of macOS it only touches the edge.
- **A time field shows the time in the way of the browser's language:** "17:00", or "05:00 PM" in a browser set to US
  English, as on the Linux pictures. The stored time and the week always say 17:00.
- **Not changed, seen on the phone pictures:** the row of buttons above the calendar is wider than a phone of 375 pixels
  (DEF-076).
- **Not verified, first fix round:** a real double click with a mouse, and the key repeat of a real keyboard. C31 uses clicks
  made by a script and the key repeat of Playwright. The unknown time zone is a stub of `Intl`, in Chromium only.
- **Not verified:** nothing was tried with the teacher. The counts of RP-14 (49 steps for 12 groups) are on paper.
- **Not verified:** Escape in a time field in Safari, Firefox and a real Chrome, and Android's back gesture. The fix
  was seen in the Chromium of the suite only.
- **Not verified, likelihood low:** a browser whose time field gives something else than `HH:MM`. The form checks
  only what the field itself cannot read. The server refuses any other form with a `400`, so nothing wrong would be
  stored, but the save would stay refused until she corrects the field.

## The review

### The first review

An independent reader, started by the planning session, read `26f0948` on 2026-12-31. It ran 32 unit test files and 8
browser specs on macOS, and tried its findings with specs of its own in the Chromium of the suite.

| Finding                                                                                                                                          | What was done                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| A second click, or a held Enter, saves groups that she did not see                                                                               | Fixed (decision 5, C31)                                           |
| A stored zone that the browser does not know empties the page                                                                                    | Fixed (decision 4, C32)                                           |
| Release step 3 said that no price and no message can be wrong                                                                                    | Corrected. The read of the stored zone is now a gate of the merge |
| Old groups are in the setup                                                                                                                      | The owner decided: "Ignore old groups" (decision 5, C30)          |
| A test of C13 accepted the second question without a check that it came; two comments said more than the code does                               | Corrected (`f8ed5a4`)                                             |
| A past day ticked for a new group has no time                                                                                                    | Explained (decision 1), with a test (C24)                         |
| The browser's Back asks nothing; a refused save is hidden; three Escapes end the dialog; the questions before an import; the calendar on a phone | DEF-072 to DEF-076, pinned and open                               |
| The two small dialogs lose one typed value on a click outside                                                                                    | Explained (decision 5)                                            |
| The focus goes to the top of the page after the last group                                                                                       | Already in "Results"                                              |
| "Tests that change on purpose" named specs that did not change                                                                                   | Corrected                                                         |

**Not checked by the review:** the full suite, CI, the red commits, the seeded faults, the pictures, Safari, Firefox, a real
phone, a screen reader, production.

### The second review

A fresh reader read only the fixes, `dba11a4..8a6a418`, on 2026-12-31. It found nothing that must be fixed before the merge.
It ran four browser specs and two unit test files, and probe specs of its own that it removed.

| Finding                                                                                                           | What was done                                                                                              |
| ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| A double click at the last group left the planner before the first fix round, and no test showed that it is fixed | Two tests (C31). With the old lines back both fail on `about:blank`                                        |
| C31 did not pin the length of the pause: with 250 ms every test passed                                            | Two tests on a controlled clock, at 499 and 500 ms (C31)                                                   |
| Not every screen that names the zone says what "today" is                                                         | The claim is corrected here and in [data-modeling.md](../../.claude/context/data-modeling.md) (decision 4) |
| The header of `lesson-times.ts` said that nothing there reads the zone of the machine                             | Corrected: a comment only                                                                                  |
| With a zone that the browser does not know, the price rule uses the month of the device                           | Release step 3                                                                                             |
| What the pause does not cover, the counter and the count at midnight                                              | Explained, with the likelihood (decision 5)                                                                |
| Her own backup is refused as "damaged" when the browser does not know the zone                                    | DEF-077, pinned and open                                                                                   |

**Not checked by the second review:** the full suite, `two-tabs.spec.ts` and a live conflict during the setup, the red commits, the
seeded faults, Safari, Firefox, a real mouse, keyboard or phone, a screen reader, production.

## Release steps

**Before the merge**

1. **The owner sees the pictures.** Done on 2026-12-31: "Yes, they're right".
2. **The Linux baselines.** Done on 2026-12-31, by the loop in [testing.md](../../.claude/context/testing.md) ("Making
   baselines"). The owner allowed one run. A later change of a screen needs new pictures and a new yes.
3. **The stored time zone of both accounts. This is a gate: no merge without it.** This batch is where that value
   first decides "today". The planning session reads `planners.time_zone` on production, only as true or false
   against the expected zone, **right before the merge**.
   - **Expected: `Europe/Warsaw`**, the zone that the plan and DM-15 name. The first `open` took it from the
     browser, so it is another one if that browser was set to another zone.
   - **Read by the planning session at 15:01 UTC on 2026-12-31:** both accounts hold `Europe/Warsaw`, every lesson
     holds the zone of its planner, no lesson has a time, and no group has a new value.
   - **If it is `UTC`, a price and a message can be wrong.** From midnight until 01:00 in winter, or 02:00 in summer,
     the planner still shows yesterday as today, and on a Monday it shows last week. In those hours **on the first day of a month**, a
     new default price also changes the month that is over, and its payment message with it, because "months from
     now on" starts one month too early (`saveDraft` in `app/src/App.tsx`). An earlier version of this page said that
     no price and no message can be wrong. That was false.
   - **If it is a zone one hour ahead of hers:** the same for the hour before midnight, one day too early. On the
     last day of a month a new default price then leaves that month as it was.
   - **If it is a zone that her browser does not know:** the price rule uses the month of the device (`saveDraft` in
     `app/src/App.tsx`). With an account in Warsaw and a device in Los Angeles, in the first nine hours of a month a
     new default price also changes the month that is over. `main` uses the date of the device too, so this is no
     worse than production. Both accounts hold a known zone.
   - **If it is not the expected zone:** no merge. The owner decides what comes first.
4. **The snapshot** (question 3: the owner said yes on 2026-12-31). Two Neon writes on the day of the merge, by
   the planning session: delete `before-the-switch-2026-12-30`, then create a new one. Between the two
   there is no manual snapshot.
5. **The merge**, by the planning session, on a green `checks` job, after reading `tdd-evidence`.

**After the merge, on production.** These checks close the batch. The owner's own account goes first. The first
saved value there ends the way back to the old document **for that account**.

1. `/api/health` reports the merge commit. Every open tab is reloaded.
2. The account page shows the expected time zone.
3. One payment message is copied. Then one group gets participants and one usual time, saved once. The same payment
   message is copied again: it is the same text.
4. A Neon read, as counts or true and false: no lesson before today has a start time; the lessons of that weekday
   from today on have one; the planner's `revision` rose by one.
5. The week shows the time. A date is added on that weekday in the calendar and has the time; it is removed again.
6. The browser's developer tools set another time zone: after a reload "today" is the same day.
7. The teacher opens her planner and sees her groups and dates as before.

## Merge order and dependencies

Depends on 8.6b and 8.6c (merged). Merges before 8.8. **Deployable: yes**, with no migration: production has every
column. A tab with the build of 8.6c keeps working beside this one, because it keeps the fields it does not show (C18).

**The owner has approved the pictures**, and there is no way back to the old document after the first
saved value ("The way back").

The pull request description says `Part of #125`.
