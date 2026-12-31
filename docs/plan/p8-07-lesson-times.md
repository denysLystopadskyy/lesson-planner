# Batch 8.7 — Participants, usual times, lesson times and the time zone

Phase 8 · [Plan home](README.md) · Prev: [8.6c](p8-06c-replaced-on-another-device.md) ·
Next: [8.8a](p8-08a-lesson-rules.md) · Issue:
[#125](https://github.com/denysLystopadskyy/lesson-planner/issues/125)

**Merged** on 2026-12-31 at 17:04:52 UTC in
[#170](https://github.com/denysLystopadskyy/lesson-planner/pull/170) as squash commit
`4eba791`. **Closed** the same day: deployed, and checked by the owner on their own
account. **The teacher's first open of this version is not verified.** Shortened on
2026-12-31. Full text: `4eba791:docs/plan/p8-07-lesson-times.md`.

## Goal

A group has a number of participants, a usual start time for each weekday and a
usual length. A lesson has a start time and a length. "Today" is the date in the
time zone of the account, not of the device.

## What landed

- One group editor with three uses: a setup that starts from a card above the
  week, **Edit** in the group dialog, and the steps of a new group. A dialog that
  changes the start time of one lesson. The time in each row of the week.
- The time zone of the account decides "today", and the account page can change it.
- A new group has a usual length of 90 minutes. No payment message changes.
- No migration and no new route. The limits moved to `shared/limits.ts`, and the
  entry was built again.
- The design is
  [One group editor, three uses](../superpowers/specs/2026-12-31-group-editor-design.md),
  after the research [RP-14](../research/rp14-ux-lesson-times-setup.md). The first
  screens, built before it, were too complex for the owner:
  [lesson 42](lessons-learned.md).

## Decided by the owner (2026-12-31)

- A small dialog for one lesson is in this batch: "yes". It changes the start time
  only: "Time only".
- The length belongs to the group: "Lesson has stable duration in context of 1
  group. Default is 90 min. Let's start with it with possibility to customize per
  group." The forms propose 90 for a group that was never set up and still holds 60.
- The first screens: "UI looks too complex, spawn another session to investigate how
  similar services are done, note it, then return to this session and implement".
  Then "one editor, three uses", and the design note "Approve as written".
- The new screens: "Looks right" (14:48 UTC).
- The start card and the setup leave out a group with no lesson in the last eight
  weeks: "Ignore old groups".
- The snapshot swap before the merge: "yes".

## The decisions and the tests

The full text holds them. Code comments cite these numbers: decisions 1 to 11
(1 and 2 a date added or added again, 3 which lessons follow a new usual value,
4 "today" and the zone, 5 the editor and its steps, 6 every edit is an editor with
a guard, 7 the state rules, 8 no action writes `movedTo`, 9 Escape in a time field,
10 the rules apart from the screens, 11 DEF-071), and test conditions C1 to C32
with 233 coverage items, all covered. Faults were seeded in five rounds, and all
were caught.

## Checks and reviews

- **First review** of `26f0948`: no blocker, 3 should-fix points and 11 notes. Fix
  round 1 ended at `8a6a418`.
- **Second review** of the fixes `dba11a4..8a6a418`: nothing that had to be fixed
  before the merge. Fix round 2 ended at `2efb4c5`: tests, documents and one
  comment.
- `checks` and `tdd-evidence` passed on head `2efb4c5`. CI on `main` for `4eba791`
  passed (run 53005021828).
- The last run on the builder's machine (code of `43248e8`): `test:unit` 2168
  passed, 18 skipped; `test:e2e` 397 passed, 12 skipped.

## The release (2026-12-31, UTC)

The source is the comments of
[issue #125](https://github.com/denysLystopadskyy/lesson-planner/issues/125).

| Time        | What happened                                                                                                                                                                                                    |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| about 17:03 | The owner's go: "Merge 170 now", and for the check on production "I do it myself".                                                                                                                               |
| 17:04       | Read before the merge: both accounts held the expected time zone (the gate), no lesson had a time, no group had a new value, nothing saved since the last read.                                                  |
| 17:04       | The snapshot swap: `before-the-switch-2026-12-30` deleted, `before-batch-8-7-2026-12-31` taken of production. It holds the planner tables as they were before this batch. One manual snapshot before, one after. |
| 17:04:52    | Squash merge as `4eba791afed1f1897ff24b8a9338a81d5b5b9462`. The code fingerprint equalled the one of the checked head.                                                                                           |
| 17:06:49    | Production answered with `4eba791` and `db: ok`, the page `200`, and four routes `401` without a token. Nothing had been written to the database.                                                                |
| about 17:20 | The owner wrote "checked", for a check on their own account: copy a payment message, give the test group its people and a usual time, save, copy again and compare. No session read the message.                 |
| 17:21:38    | A read of the owner's account, comparisons only (below).                                                                                                                                                         |
| 17:27       | Issue #125 closed.                                                                                                                                                                                               |

**The read of 17:21:38.** The planner was saved by the new version, and is not
locked or replaced. The time zone is unchanged. The test group holds its people,
length and usual times. Every lesson from today on has a start time, and no lesson
before today got one. The length changed only for lessons from today on. All
lessons are still planned, and none moved. The message template was not written
since the deployment.

**Not verified:**

- **The teacher's first open of this version** (release step 7). The owner wrote
  "skip", and the step was not done. The teacher's first sign-in and first save
  with this version are not verified. The teacher's planner was last read at 17:04,
  before the merge.
- That the planner's `revision` rose by one (part of release step 4): the read of
  17:21 does not say it.
- Release steps 5 and 6 of the full text (a date added in the calendar, another
  time zone on the device): no result is recorded.
- Safari, Firefox, a real phone, a screen reader, a real double click or held key,
  an import or an Undo with the new code on production, two real connections at
  the same time.

## The way back

`db/runbooks/return-to-documents.sql` refuses a lesson with a time, and a group
with participants, usual times or a length other than 60 or 90 minutes. So an
account that has saved such a value **has no way back to the old document**. The owner's account saved such values (last change
17:13:19 UTC), so it has no way back. The teacher's account held none at the 17:04
read and was not read since. A group whose only change is a length set to 60 or 90 goes
back without a refusal, and a later move gives it 90.

| What went wrong              | What to do                                                                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| The new screens are wrong    | `git revert` of #170. The build of 8.6c does not show times and participants, and it keeps them (C18). A new date there has no time. |
| One group or lesson is wrong | `restore-planner.sql`, part A                                                                                                        |
| Many rows are wrong          | `restore-planner.sql`, part B: a moment of the last 90 days                                                                          |
| The history is damaged too   | A Neon branch at a time within the last 6 hours, then copy rows (backend.md, drill C2)                                               |
| Older than that              | The one manual snapshot, `before-batch-8-7-2026-12-31`                                                                               |

Not tried: a revert on a real deployment, part B on a Neon branch with times in the
rows, a restore from a Neon snapshot.

## Still open

DEF-070 ([#169](https://github.com/denysLystopadskyy/lesson-planner/issues/169)) and
DEF-071 to DEF-077, each pinned with a skipped test. Severity and priority are in
the [DEF registry](def-registry.md). DEF-071 is fixed in batch 8.8a, not confirmed on production. The hub's Open
items list them too.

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
