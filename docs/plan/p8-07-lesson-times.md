# Batch 8.7 — Participants, usual times, lesson times and the time zone

Phase 8 · [Plan home](README.md) · Prev: [8.6c](p8-06c-replaced-on-another-device.md)
· Next: 8.8 (not written yet) · Issue:
[#125](https://github.com/denysLystopadskyy/lesson-planner/issues/125)

**Status (2026-12-31):** built, except the dialog for one lesson, which waits for the
owner (question 1). The planning session read this page at `2996059` and gave the go for
the rest. The Linux pictures wait for the owner too (question 2), so the `checks` job is
red on the pixel checks. Not reviewed yet, not merged.

## Goal

A group has a number of participants, a usual start time for each weekday and a
usual length. A lesson has a start time and a length. "Today" is the date in the
time zone of the account, not of the device.

## Test basis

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

| Looked at                                                                                                                                                                 | Result                                                                                                                                                                                                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`Intl.DateTimeFormat`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/formatToParts) with `timeZone` and `formatToParts` | **Chosen.** In every browser since 2018, and the app uses `Intl` already. Tried on Node 24 on 2026-12-31 for both clock changes of 2026 in Warsaw: the date changes at the right minute each time                                                                                                                 |
| `Temporal` ([MDN compatibility data](https://github.com/mdn/browser-compat-data/blob/main/javascript/builtins/Temporal.json), read 2026-12-31)                            | Not yet. Chrome 144, Firefox 139, Safari only from 27.3, Node from 26. The project runs Node 24, and an iPhone that is not up to date would fail                                                                                                                                                                  |
| `temporal-polyfill` 1.0.9, `@js-temporal/polyfill` 0.5.1, `@date-fns/tz` 1.5.0                                                                                            | Not needed for one conversion that the platform does. Look again in batch 8.9                                                                                                                                                                                                                                     |
| [`Intl.supportedValuesOf("timeZone")`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Intl/supportedValuesOf) for the list of zones           | **Chosen**, with one rule. Browsers give different lists ([ECMA-402 #778](https://github.com/tc39/ecma402/issues/778)): Node 24 has no `UTC` and says `Europe/Kiev`, Firefox says `Europe/Kyiv`. So the list always also holds the stored name and `UTC`, and no code compares two zone names to decide something |
| [`<input type="time">`](https://developer.mozilla.org/docs/Web/HTML/Reference/Elements/input/time)                                                                        | **Chosen.** Its value is always `HH:MM` in 24 hours, which is the stored form, and phones show their own picker. A time that is typed only in part gives an empty value with `validity.badInput`; the form must refuse it, or a half-typed time would be saved as "no time" (the same trap as DEF-044)            |

**Not solved here, on purpose.** A start time is stored as she typed it (DM-15). On
29 March 2026 the time 02:30 does not exist in Warsaw, and on 25 October it exists
twice. That matters only when the app asks "has this lesson ended?", which is batch 8.9.

## Decisions

### 1. A date added in the calendar editor

Design, "Groups": "A new lesson on that weekday gets this time." So
`withScreenGroups` gives a new lesson the usual time of its weekday, and no time when
that weekday has none. Its length is the usual length of the group, as today. The rule
is the same for a date in the past: the design makes no difference.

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

**The length** has no "none", so it has two rows: the old usual length, and another one.

The design does not say these. **The builder's calls, changeable.** The planning session
accepted them as working decisions on 2026-12-31 and tells the owner about them:

1. **Time and length are decided one by one.** She moves a lesson to 18:00 by hand and
   leaves its length. A new usual length still reaches it; a new usual time does not.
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

### 5. Where she enters these values

| Screen                                                 | What it holds                                                                                                                                                                                    |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Participants and times** (`GroupSetupForm.tsx`, new) | One dialog, one Save, all groups: participants, usual length, seven start times. It shows the time zone as text and says where to change it. Address `#/setup`, so Back closes it                |
| The week section                                       | A button that opens that dialog, and a line with the number of groups that have no number of participants or no usual time. Each lesson shows its time, or "no time", as in the design's picture |
| The group dialog (`GroupModal.tsx`)                    | The same fields for one group, in its form and its summary                                                                                                                                       |
| The account page                                       | Shows the time zone, with **Change time zone**, which opens a small dialog. Address `#/account/time-zone`                                                                                        |
| One lesson                                             | **Open** (question 1): a small dialog for the time and the length of one planned lesson                                                                                                          |

In a day, lessons with a time come first, by time. Lessons with no time come after them, by
name **(builder's call)**.

**A refusal names the group and the value**, as for prices (batch 8.2), and nothing is
saved. It stands with the fields of that group, and the focus goes to the field: with many
groups, a line at the end of the form would be out of sight. An empty number of participants is allowed and means "not entered yet"; it is never
read as 1. An empty length is refused.

**Escape or Cancel after she typed something asks first**, as the calendar does (DEF-012).

### 6. Every new edit is an editor with a guard

Batch [8.6c](p8-06c-replaced-on-another-device.md) ("Finding 2 of the review", in its full text
`d5f2e2d:docs/plan/p8-06c-replaced-on-another-device.md`) says that a batch
which puts an edit outside a dialog loses the guard `setEditing` and must look at it again.
**No edit of this batch is outside a dialog.** The setup dialog, the time zone dialog and the
lesson dialog count as "editing" in `App.tsx`: no load replaces the screen under them, and
`dropOldCopies` closes them when a conflict dialog replaces the values (DEF-064).

### 7. Trigger 4 of the state rules does not fire

[state-management.md](../../.claude/context/state-management.md): move to Redux Toolkit when
"an edit by the user must change three or more kinds of data at once". The setup dialog changes
groups and lessons (two). The time zone dialog changes the zone and lessons (two). One Save for
both would change three. This is the reason that the zone has its own dialog, and the setup dialog
only shows it.

### 8. DEF-050 to DEF-055 still cannot happen

They need an action that writes `movedTo` or gives a lesson that keeps its id another day. This
batch has five actions that change lessons: Done in the calendar, the setup dialog, the group form,
the time zone and (if built) one lesson's time. **None does either.** They write `startTime`,
`minutes` and `timeZone` of kept lessons, and nothing else. C9 shows it on random planners, for
each action: of a kept lesson only those three may differ, and `localDate`, `movedTo`, `status` and
`chargedMonth` are equal before and after.

### 9. A conflict can undo half of a changed usual time (DEF-071, new)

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

1. **Does this batch let her change the time of one lesson by hand?** The design has the row "planned, Change
   time or length", and says nothing about the batch. The plan puts `LessonDialog.tsx` in 8.8. **Recommended:
   yes, a small dialog with the time and the length only.** Without it "a lesson she changed by hand" cannot
   exist on production, and until 8.8 she could not correct a lesson that is at another time once. Batch 8.8
   then adds its actions to this dialog.
2. **The Linux pictures.** The week section, the group dialog and its form change, so the Linux baselines must
   be made again. The `checks` job stays red until then. **Recommended: the owner allows one run of
   `baselines.yml` on this branch**, after approving the pictures. It reads no secret and commits nothing.
3. **A snapshot of the planner tables before the merge.** The Free plan holds one manual snapshot, and today's
   shows the time before the switch. **Recommended: yes, replace it on the day of the merge** (a Neon write,
   the owner's yes), because the owner accepted the switch and the old documents are still in the database.

If the answer to question 1 is "leave it to 8.8", one sentence of the setup dialog is wrong until then and must
change: "A lesson that you changed by hand stays as it is."

Everything else is built.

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
- [ ] Question 1 is answered, before the lesson dialog is built.
- [x] #167 is merged (`05083f9`), before the hub and the registry are changed here.

## Test conditions

CT is component testing, CIT is component integration testing, ST is system testing. All are functional and
black-box unless the row says something else.

| ID  | Test condition                                                | Level                             | Technique                                                 | Coverage items                                                                                                                                                                               | File                                                            |
| --- | ------------------------------------------------------------- | --------------------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| C1  | Today in `Europe/Warsaw`                                      | CT                                | 3-value boundary value analysis                           | 15: the start and the end of 29 March, the start and the end of 25 October, the new year; each 1 ms before, at, and 1 ms after                                                               | `app/src/lesson-times.test.ts`                                  |
| C2  | Today follows the zone it is given, not the machine           | CT                                | Equivalence partitioning                                  | 3: one instant in Warsaw, Los Angeles and UTC, on a machine in a fourth zone                                                                                                                 | the same                                                        |
| C3  | The usual time of a date                                      | CT                                | Boundary value analysis                                   | 4: Monday, Sunday, a weekday with no time, a group with no times                                                                                                                             | the same                                                        |
| C4  | A date added in the calendar                                  | CIT                               | Decision table testing                                    | 3: the weekday has a time; it has none; a past date. The length is the group's                                                                                                               | `api/planner-screen.test.ts`                                    |
| C5  | A date removed and added again                                | CIT, ST                           | State transition testing                                  | 3: the rows of decision 2                                                                                                                                                                    | the same, and `e2e/features/lesson-times.spec.ts`               |
| C6  | A new usual time                                              | CT                                | Decision table testing                                    | 14: the 9 rules of decision 3; an emptied time; an unchanged weekday; another weekday; another group; a lesson that is not planned                                                           | `app/src/lesson-times.test.ts`                                  |
| C7  | A new usual length                                            | CT                                | Decision table testing                                    | 7: old length or another × past, today, later; a time set by hand with the old length                                                                                                        | the same                                                        |
| C8  | A new time zone                                               | CT                                | Decision table testing                                    | 7: a planned lesson in the past, today, later; not planned; start times stay; today in the new zone; the same zone changes nothing                                                           | the same                                                        |
| C9  | No action writes `movedTo` or gives a kept lesson another day | CIT                               | Checklist-based testing, on random planners               | 5: the actions of decision 8                                                                                                                                                                 | `api/planner-screen.test.ts`                                    |
| C10 | No new value changes a payment message                        | CIT                               | Metamorphic testing                                       | 3: after the setup, after a new zone, after a changed lesson                                                                                                                                 | the same                                                        |
| C11 | What the forms refuse                                         | CT                                | 2-value boundary value analysis, equivalence partitioning | 12: participants 0, 1, 500, 501, empty, 1.5, not a number; minutes 4, 5, 1440, 1441, empty                                                                                                   | `app/src/limits.test.ts`, `app/src/times-draft.test.ts`         |
| C12 | One form sets all groups                                      | ST                                | Scenario-based testing                                    | 5: two groups in one Save, read on the server; the line with the number of groups goes; a refusal names the group and saves nothing; a time typed in part is refused; planned lessons follow | `e2e/features/group-setup.spec.ts`                              |
| C13 | The ways out of the setup dialog                              | ST                                | State transition testing                                  | 5: Cancel and Escape with nothing typed; Escape after typing, stay and leave; Back                                                                                                           | the same                                                        |
| C14 | The group dialog                                              | ST                                | CRUD testing                                              | 3: create with the new values, read them, change them                                                                                                                                        | the same                                                        |
| C15 | The account and the device are in different zones             | ST                                | Decision table testing                                    | 4: today and the week; the calendar's marked day and Today button; the months of the price rule; the zone changes while the page is open                                                     | `e2e/features/account-time-zone.spec.ts`                        |
| C16 | The time zone dialog                                          | ST                                | Equivalence partitioning                                  | 3: shows a stored zone the browser's list has; one it does not have; saves the zone and the planned lessons from today                                                                       | the same                                                        |
| C17 | A time in the week                                            | CT, ST                            | Equivalence partitioning                                  | 4: order by time; no time comes last; the row shows the time; the row shows "no time"                                                                                                        | `app/src/week.test.ts`, `e2e/features/lesson-times.spec.ts`     |
| C18 | The way back                                                  | CIT                               | Equivalence partitioning (characterization)               | 4: the build before this one keeps participants, usual times and length, and lesson times and lengths; part B of the runbook restores the new fields                                         | `api/planner-screen.test.ts`, `api/planner-history.test.ts`     |
| C19 | A load and a conflict while a new editor is open              | ST                                | State transition testing                                  | 2: a load waits for the editor; "Use the saved version" closes it                                                                                                                            | `e2e/features/two-tabs.spec.ts`                                 |
| C20 | Accessibility of the new dialogs and the week                 | ST, non-functional: accessibility | Checklist-based testing                                   | 4: an axe scan of the setup dialog and of the time zone dialog; every control is at least 24 × 24 pixels at 375 pixels; the page does not scroll sideways                                    | `e2e/features/a11y.spec.ts`, `e2e/features/group-setup.spec.ts` |
| C21 | One lesson changed by hand (**open**, question 1)             | ST                                | State transition testing                                  | 3: a new time; no time again; the usual time changes later and this lesson stays                                                                                                             | `e2e/features/lesson-times.spec.ts`                             |

113 coverage items. **108 are covered.** The other five wait for question 1: C21 (3), and the action
"one lesson" in C9 and C10.

**The three "Done when" points of #125:** one form sets all groups — C12; a new usual time changes only
planned lessons that she did not change by hand — C6, and C21 in the browser; "today" follows the account —
C1, C2 and C15.

**A new start for tests.** Until now every spec's account got the zone of its own browser, so no spec could tell
the account from the device. `configureTest` gets an option that opens the account in one zone before the page
loads in another. `openServer` takes the zone as an argument; today it always sends `UTC`.

### Tests that change on purpose

These describe today's behaviour, and the Red commits change them:

- `api/planner-screen.test.ts` C20: a new lesson has no time. It still holds for a group with no usual times.
- `app/src/week.test.ts`: `lessonsInWeek` and `dateKeyOf` get other arguments or go.
- `week-schedule.spec.ts` and `week-time-zone.spec.ts`: each row now also says "no time".
- The lists of controls in `visual-layout`, `group-card-keyboard`, `smoke` and `a11y`.
- The pictures `main-screen`, `group-dialog`, `group-edit-form` and `calendar-editor`. In `review-dialog`
  and `template-editor` only the week behind the dialog changed; the payment message in the first is the
  same. Two pictures are new: `group-setup` and `time-zone-dialog`. So eight Linux pictures are needed.

## Tasks

- [x] C18: characterization tests of today's code, with seeded faults (`Test:`).
- [x] C1 to C3, C6 to C8, C11: `app/src/lesson-times.ts`, and the limits in `shared/limits.ts`. The entry is built again.
- [x] C4, C5, C9, C10: `planner-screen.ts`.
- [x] C15 to C17: the week with times, today, and the time zone dialog.
- [x] C12 to C14, C19, C20: the setup dialog and the group dialog.
- [ ] C21: one lesson's time, after the answer to question 1.
- [x] Skipped tests for DEF-070 and DEF-071. Each skip was removed once: each test fails for its reason ("Results").
- [x] The comment "CI is advisory" in `api/deployed-entry.test.ts`.
- [x] The macOS pictures, and screenshots for the owner from made-up data.
- [ ] The Linux pictures, after the owner's yes.
- [x] After #167: the hub, the DEF registry and the context files. `CLAUDE.md` needs no change before the merge.

## TDD log

| Step     | Commit    | Command                                                                         | Result                                                                                                                                                                                                   |
| -------- | --------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Test     | `107f1cc` | `npx vitest run api/planner-screen.test.ts api/planner-history.test.ts`         | C18. Passes on the code of `d5f2e2d`; three seeded faults are caught ("Fault seeding")                                                                                                                   |
| Red      | `df6c2d0` | `npx vitest run app/src/lesson-times.test.ts app/src/limits.test.ts`            | fails with: `not implemented` (73 failed)                                                                                                                                                                |
| Green    | `f8efa7e` | the same                                                                        | passes                                                                                                                                                                                                   |
| Red      | `5a04389` | `npx vitest run api/planner-screen.test.ts`                                     | fails with: `to match object { startTime: '17:00', minutes: 90 }` (3 failed). C9 and C10 are in this commit and pass at once: they watch what must not happen, and seeded faults show that they can fail |
| Green    | `3e1ae4c` | the same                                                                        | passes                                                                                                                                                                                                   |
| Red      | `1428624` | `npx vitest run app/src/week.test.ts app/src/route.test.ts`                     | fails with: `expected { view: 'main' } to deeply equal { view: 'setup' }` (6 failed; the five of the week say `groups.forEach is not a function`, because the function took another argument)            |
| Red      | `1428624` | `npx playwright test e2e/features/account-time-zone.spec.ts --grep C15`         | fails with: `Received: "Week 15–21 Jun 2026"`                                                                                                                                                            |
| Green    | `129b8fc` | both                                                                            | pass                                                                                                                                                                                                     |
| Test     | `4f2c3a8` | `npx vitest run app/src/planner-save-loop.test.ts app/src/planner-sync.test.ts` | the skipped tests of DEF-070 and DEF-071                                                                                                                                                                 |
| Red      | `cebe10b` | `npx vitest run app/src/times-draft.test.ts`                                    | fails with: `not implemented` (11 failed). `group-setup.spec.ts` of the same commit was run too: every test waits for a button that is not there                                                         |
| Green    | `2056c82` | the same, and `npx playwright test e2e/features/group-setup.spec.ts`            | pass                                                                                                                                                                                                     |
| Refactor | `1dd3f87` | `npx playwright test e2e/features/visual-layout.spec.ts`                        | space between two buttons, a taller select; passes with new pictures                                                                                                                                     |
| Refactor | `4c5885a` | the same                                                                        | the days, times and names of the week stand in columns; passes with new pictures                                                                                                                         |

## Acceptance criteria

- [ ] **Given** two groups with no participants and no times, **when** she opens "Participants and times", fills in
      both and saves once, **then** both groups have the values, and their planned lessons from today on have the times.
- [ ] **Given** a group with Monday 17:00, a Monday lesson that she moved to 19:00 by hand and one she did not touch,
      **when** she changes Monday to 18:00, **then** the first stays at 19:00 and the second is at 18:00.
- [ ] **Given** a lesson from last week at 17:00, **when** the usual time changes, **then** that lesson stays at 17:00.
- [ ] **Given** an account in `Europe/Warsaw` and a laptop in Los Angeles, **when** it is 00:30 on Tuesday in Warsaw,
      **then** the planner shows Tuesday as today.
- [ ] **Given** a usual time for Monday, **when** she adds a Monday in the calendar, **then** the new lesson has that time.
- [ ] **Given** any planner, **when** she sets participants, times, lengths or the time zone, **then** every payment
      message is the same as before.

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI.
- [ ] Coverage: 108 / 113.
- [x] The TDD log is complete for what is built.
- [x] Every new anomaly has a DEF row or an explanation on this page.
- [ ] The owner has seen the pictures.
- [ ] Counts, on this machine: `test:unit` 2112 passed, 16 skipped, `test:e2e` 354 passed, 6 skipped.

The batch closes only after a check on production. The pull request says "Part of #125".

## Confirmation and regression testing

No defect is fixed here, so there is no confirmation testing. **What this batch could break:**

- the payment message and the price rule: C10, and the golden and pricing specs, unedited;
- saving: a new usual time can change many lessons in one save. `requestsOf` splits them, and the specs of batch
  8.5 cover the split. The groups go first;
- the calendar editor, the CSV file and the backup: their specs, unedited. A version 2 backup already holds every
  new field;
- the conflict dialogs: `two-tabs.spec.ts`, unedited, and C19.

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

## Results

- **All checks on this machine, 2026-12-31, at `4c5885a`:** `format:check`, `lint`, the three typechecks and
  `check:pii` exit 0. `test:unit`: 2112 passed, 16 skipped, in 64 files. `test:e2e`: 354 passed, 6 skipped. The skipped
  tests are pinned defects; three of them are new (DEF-070, DEF-071).
- **The pictures** showed two things that no test had asked for, and both are fixed: two buttons that touched, and
  days and times that did not stand in columns.

- **The skipped tests fail for their reason** when the skip is removed (2026-12-31). DEF-070:
  `expected '2026-06-15T09:00:00.000Z' not to be '2026-06-15T09:00:00.000Z'`. DEF-071, both tests:
  `expected [ { kind: 'lesson', …(3) } ] to deeply equal []`, which is the lesson that is still sent.
- **No test that reads a payment message was changed.** The golden and pricing specs are as on `main`.
- **The server's answers did not change.** The entry was built again, because the limits of participants and
  minutes moved to `shared/limits.ts`. `api/planner-changes.test.ts` is as on `main` and passes.
- **C9 and C10 run on random planners:** C9 on 300, with a fixed seed, and it fails if one kind of action
  never came up; C10 on 100 for each property. They show that no counterexample was found, not that there is none.
- **Not verified:** anything on production or on the Linux pictures; Safari and Firefox (the suite runs in
  Chromium), where a time field and the list of zones can look different; a real phone.
- **Not verified, likelihood low:** a browser whose time field gives something else than `HH:MM`. The form checks
  only what the field itself cannot read. The server refuses any other form with a `400`, so nothing wrong would be
  stored, but the save would stay refused until she corrects the field.

## Release steps

**Before the merge**

1. **The owner sees the pictures** of the new and changed screens, made from made-up data.
2. **The Linux baselines**, by the loop in [testing.md](../../.claude/context/testing.md) ("Making baselines").
   The run of `baselines.yml` needs the owner's yes, and it comes after step 1.
3. **The stored time zone of both accounts.** The planning session reads `planners.time_zone` on production,
   only as true or false against the expected zone. This batch is where that value first decides "today".
   - **Expected: `Europe/Warsaw`**, the zone that the plan and DM-15 name. The first `open` took it from the
     browser, so it is another one if that browser was set to another zone.
   - **If it is `UTC`:** from midnight until 01:00 in winter, or 02:00 in summer, the planner still shows
     yesterday as today, and on a Monday it shows last week. For the rest of the day nothing differs. She
     corrects it herself with **Change time zone** on the account page.
   - **If it is a zone one hour ahead of hers:** the same for the hour before midnight, one day too early.
   - No date, price or message is wrong in either case, and no lesson has a time yet.
4. **The snapshot** (question 3). Two Neon writes on the day of the merge, each with the owner's yes by name,
   asked by the planning session: delete `before-the-switch-2026-12-30`, then create a new one. Between the two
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

**The owner must see the pictures before the merge**, and there is no way back to the old document after the first
saved value ("The way back").

The pull request description says `Part of #125`.
