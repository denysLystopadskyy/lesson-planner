# One group editor, three uses — design

**Status:** approved by the owner on 2026-12-31, on a question card ("Approve as written"), with the calls listed under "Calls I made".
**Where it lands:** batch 8.7 (pull request
[#170](https://github.com/denysLystopadskyy/lesson-planner/pull/170)). It changes
screens only: no table, route of the server or saved value changes.
**Words:** "she" is the teacher. "Needs details" means a group with no number of
participants or no usual time (`groupsToSetUp` in `times-draft.ts`).
**Research:** [RP-14](../../research/rp14-ux-lesson-times-setup.md).

> **Changed later on 2026-12-31** by [The planner around a calendar](2026-12-31-app-redesign-design.md),
> approved by the owner. It replaces two places: the card "Set up your groups" moves from above the week to the
> page **Groups**, and the group dialog becomes a page. The editor, its fields and its rules stay.

## Intent

The first screens of batch 8.7 were too complex. The main problem was that it was
not clear where to start. The owner liked a path with one group at a time for the
groups she has, and "dates first, then times" for a new group. But a wizard of its
own costs too much for what an edit can do. So **one editor does all three jobs**.

## Goals, non-goals, anti-goals

- **Goals:** one start; one editor for participants, usual times and length; only the
  fields that apply; she can stop at any point and lose nothing that is saved.
- **Non-goals:** a new visual design; a table of all groups; a change of the time
  zone dialog, the calendar, the dialog for one lesson or the payment message.
- **Anti-goals:** a second place that sets the same value; a new step between her
  and **Copy Payment Message**.

## Approaches that were compared

| Way                                              | For                                                   | Against                                                                                                   |
| ------------------------------------------------ | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| **One editor, three uses** (chosen)              | One thing to learn. Uses the group dialog that exists | 49 steps to set up 12 groups, not 38. The form for all groups is removed                                  |
| Edit on the group cards, on the main page        | No dialog                                             | No fewer taps. An edit outside a dialog needs a new guard against a reload (decision 6 of the batch page) |
| Keep the form for all groups for the first setup | Built already; fewest steps                           | Not the path the owner liked; two editors                                                                 |

## The editor

```text
+--------------------------------+
| Group A                1 of 12 |   the counter: only in the first setup
| Times are in Europe/Warsaw.    |
| How many people?  [ 4 ]        |
| Monday starts at  [17:00]      |   only her days
| Thursday starts at [18:30]     |
| 90 minutes  [Change] [Add a day]
| Planned lessons from today on  |
| get these times.               |
| [ Save and next ]   [ Skip ]   |
+--------------------------------+
```

- It is the group dialog (`GroupModal.tsx`) in its edit state.
- **Days shown:** weekdays with a lesson of the group in the last eight weeks or
  later, and weekdays that already have a usual time. **Add a day** shows another.
  A group with no dates shows only **Add a day**.
- **Length:** one line until she taps **Change**.
- **Width:** on a wide screen the number and the times stand side by side.

## Three uses

### 1. Set up the groups she has

- A card above the week is the start: "Set up your groups — 12 to go" and **Start**.
  It is there while a group needs details.
- **Start** opens the first group that needs details.
- **Save and next** saves this group and opens the next one that needs details, in
  the order of the group list. After the last one the editor closes.
- **Skip** saves nothing and opens the next one.
- Closing the dialog stops. Saved groups stay saved.
- An empty number of participants is allowed. The group then still needs details and
  stays in the count of the card, but **Save and next** moves on. It never goes back
  to a group of this round.
- This use shows people and times only, not name and price.

> **Changed by the owner on 2026-12-31: "Ignore old groups".** The card and the round leave out a group whose lessons
> are all older than eight weeks (56 days, the window of the days that the editor shows). A group with no lesson at
> all is new and counts. An old group keeps its dialog and its editor. The table is in decision 5 of the
> [batch page](../../plan/p8-07-lesson-times.md).

### 2. Edit one group later

- A tap on the group card opens the group dialog as today: a summary, the months
  with **Copy Payment Message**, and the schedule.
- **Edit** (today the pencil) opens the editor, with name, price and currency above
  the other fields. The button is **Save**.

### 3. Add a new group

```text
[Name, price, currency] -> [calendar] -> [editor: people and times] -> closed
        Next                  Done                 Save
```

- **Next** saves the group, as **Save** does today. The calendar opens by itself.
- **Done** opens the editor for this group, with the days of the dates she ticked.
- If she leaves at any step, what is saved stays, and the card counts the group.

## Rules to keep

- A refusal names the group and the value, the focus goes to the field, and nothing
  is saved.
- A time typed only in part is refused.
- **Closing after she typed something asks first.** Today the form for all groups
  does this and the group form does not, so the rule moves to the editor.
- Every edit stays in a dialog that counts as an editor in `App.tsx`.
- A new usual time or length changes planned lessons as now (`withGroupTimes`).

## Calls I made

The owner did not choose these. Each one can be changed.

1. **The week:** a row of a group with no usual time has no button. In other rows the
   time itself opens the dialog for one lesson, and there is no **Change time**
   button. The time is part of the button's accessible name (WCAG 2.5.3).
2. **Skip** exists, so that a group she cannot fill in does not block the rest.
3. The first setup hides name and price.
4. The pencil becomes a button with the word **Edit**.
5. The address `#/setup` opens the first group that needs details.
6. **Cancel** in the calendar of a new group closes the dialog.

## What changes in the records and tests

- The design of 2026-12-17 says "One form shows all groups", and issue
  [#125](https://github.com/denysLystopadskyy/lesson-planner/issues/125) says "one
  form sets all groups". Both need a dated note: the owner replaced this on
  2026-12-31.
- Decision 5 of the batch page changes. `GroupSetupForm.tsx` goes.
- Test conditions C12 and C13 move to the editor. C14 changes.
- The dialog for one lesson says where to set the length. Its sentence names the
  group dialog.
- The pictures are made again.

## Left to the builder

Component and file names, the exact words, the styles, and how the editor starts
fresh for the next group (today `GroupModal` keeps its draft until it is closed).
