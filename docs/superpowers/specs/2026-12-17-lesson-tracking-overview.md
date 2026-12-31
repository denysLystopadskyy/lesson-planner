# Lesson tracking — the whole direction

**Status:** approved by the owner on 2026-12-17.
**Detailed design of the first part:**
[Lessons and week view](2026-12-17-lessons-and-week-view-design.md).
**Rules for the data:** [data-modeling.md](../../../.claude/context/data-modeling.md).
**Research:** [RP-12](../../research/rp12-data-modeling/rp12-data-modeling.md).

## Why

The teacher wants two things on the main page: the schedule of the week, and how
much she earned this week. Today the app knows only lesson dates and prices. It
does not know when a lesson starts, whether it took place, or how many students
pay.

The owner also wants the app to fit other group lessons, such as dance or
fitness, and to show it to a few friends later. Google Calendar, Google Classroom
and payments should be possible without a new start.

## Who uses it

- **Now:** one teacher. She teaches individual students and groups of 2 to 6.
- **Later:** a few friends of the owner, who test it. The owner adds each address
  by hand.
- **Not planned:** open sign-up, roles, teams, or a paid product.

## What the owner decided (2026-12-17)

- The price of a group is **per student**. Four students at 500 is 2,000 for one
  lesson. The payment message goes to the chat of the group.
- **Earned** is the value of the lessons given, not the money received.
- A lesson is never completed automatically. The teacher gets a list of past
  lessons and confirms them.
- Individual students buy a number of lessons. Groups pay by the month, for a
  course of several months. Discounts should be recorded later.
- **Cancelling:** if the participants cancel less than 24 hours before, the lesson stays
  paid. If the teacher cancels, the lesson gets a new date at no extra cost.
- Totals and the calendar come first. Classroom and Miro come last. The teacher
  uses both today.
- The data stays on Postgres, with tables for groups and lessons.
- The signed-out planner is removed (issue #104, option B).
- GitHub issues are the task list, next to the batch pages.

## The parts and their order

| Part                              | What the teacher gets                                                                       | Must be done before it              |
| --------------------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------- |
| **Phase 7 — Ground work**         | Nothing visible. Safer releases and a setup that can carry the next parts                   | —                                   |
| **Phase 8 — Lessons, week view**  | The week, lesson times, confirmation, weekly earnings                                       | #101 and #103 before her data moves |
| **Phase 9 — Google Calendar**     | One Google calendar for each group, filled from the planner                                 | Phase 8; #102                       |
| **Phase 10 — Payments**           | Who paid what: bought lessons, monthly course payments, discounts, money received this week | Phase 8                             |
| **Phase 11 — Classroom and Miro** | Links from a group to its class and its board. More only if she asks for it                 | Phase 8                             |

Friends can join at any time after the checklist in #117 is done.

**One small slice comes first.** The week schedule can be shown, read only, with
the data that exists today. It has no times and no earnings. It gives the teacher
something to react to before the large work starts. Phase 8 reuses it.

### Phase 7 — Ground work

Issues #101, #103, #104 (the signed-out planner goes) and #109 to #114. Each is described on GitHub. Issues
#115 and #116 are small and can be done at any time.

### Phase 8 — Lessons and week view

See the [detailed design](2026-12-17-lessons-and-week-view-design.md).

### Phase 9 — Google Calendar (own design later)

> **Changed on 2026-12-31** by [The planner around a calendar](2026-12-31-app-redesign-design.md), Part 5,
> approved by the owner. It is the design of this phase. New: the calendar of a group is public and is for the
> students, who follow it by a link, and making it public needs a second permission from Google. The rest stays:
> one calendar for each group, the app writes and reads nothing back, after Phase 8.

What is known:

- Google has a permission that covers only the calendars an app creates. It fits
  "one calendar for each group".
- The app writes to Google. It does not read changes back in the first version.
- Our lesson id can also be the id of the Google event, so a repeated save cannot
  create a second event.
- Not Google's "Personal" mode. It allows one account only and cannot be changed
  later.

What must be answered first, by the owner or a small trial:

- Does the Google Cloud Console list this permission as sensitive? That decides
  whether Google must review the app.
- Neon documents no way to get calendar access through its sign-in. The likely
  answer is a separate "Connect Google Calendar" button. A small trial must show
  that it works.
- Google ends the access after 7 days while the app is in "Testing" mode.

### Phase 10 — Payments (own design later)

- Payments are recorded by hand first. A payment is never edited, only corrected
  with a new record (DM-27), so Stripe can add records of the same kind later.
- Bought lessons: how many were bought, and how many are left.
- Courses: a name, a start, and a number of months.
- Discounts for one student or one group, with a reason.
- "Received this week" then appears next to "Earned this week".
- Taking payments for other people may change the basis of the free Vercel plan.
  The owner decides that before any payment service is connected.

### Phase 11 — Classroom and Miro (own design later)

- First step: two link fields on a group.
- The Classroom API knows no lessons, attendance or payments. With a Gmail
  account it cannot activate a class. Ask the teacher what she is missing before
  anything more is built.

## How the app fits other activities

- The words on the screen become neutral: **group**, **lesson**, **participant**.
  "Student" disappears, and so does "Dear Students" in the default message. A
  message that a user has already written does not change.
- The rules are neutral too: a group has participants, a price per participant and
  usual times. Nothing is specific to teaching.
- There are no settings for types of activity. Nobody has asked for a difference
  yet.

## How the work runs

- **One issue per batch, one milestone per phase.** The issue holds the status.
  The batch page in `docs/plan/` holds the design, the test conditions and the TDD
  log, because the `tdd-evidence` job reads it.
- **The repository is public.** No names, prices, earnings or screenshots of a
  real planner in an issue.
- **Test design happens locally.** The ISTQB plugins do not exist in cloud
  sessions. The test conditions are written into the batch page first. Then the
  owner adds the label `cloud-ready`, and a cloud session can build the batch.
- **Skills:** ISTQB for the test design, `aqa-sdet` and `aqa-code-design` for the
  browser test code, test-driven development for the product code. The TestRail
  workflows of `aqa` do not apply: this project has no TestRail cases.

## What would make this a failure

- Her existing dates, prices or payment messages change because of the data move.
- A total on the main page is wrong and nothing says so.
- Confirming lessons takes longer than the note she would write by hand.
