# Batch 8.8a — The rules to confirm, cancel, postpone, move and undo a lesson

Phase 8 · [Plan home](README.md) · Prev: [8.7](p8-07-lesson-times.md) · Next: 10.1
([#176](https://github.com/denysLystopadskyy/lesson-planner/issues/176)); the screens of
these rules are 8.8b ([#173](https://github.com/denysLystopadskyy/lesson-planner/issues/173)),
no page yet · Issue: [#126](https://github.com/denysLystopadskyy/lesson-planner/issues/126)

**Merged** on 2026-12-31 at 22:18:29 UTC in
[#183](https://github.com/denysLystopadskyy/lesson-planner/pull/183) as squash commit
`efc6240`. **Closed** the same day: deployed, and checked by the owner in release steps R1
to R3. **Release step R4 is not verified.** Shortened on 2026-12-31. Full text:
`efc6240:docs/plan/p8-08a-lesson-rules.md`.

**Changed on 2027-01-01 by batch [8.11](p8-11-cancel-rule.md):** one step, "call off", replaced the
steps cancel, postpone and move from planned.

## Goal

The rules of a lesson's life exist as pure code with tests. "Use the saved version" after a
conflict no longer leaves half of a change behind. The teacher sees no difference: no screen
calls the new rules yet.

## What landed

- **The rules** (`shared/planner/lesson-life.ts`): every step of the design's life table, and
  every other one is refused. `isLateCancel` proposes the answer to "less than 24 hours
  before?"; her answer counts.
- **The charged month** (`paymentMessageOf` in `app/src/message.ts`). The app does not call it
  yet. For a planner with only planned lessons, the payment message is the same text, byte for
  byte.
- No `.tsx` file, CSS, pixel baseline, route, migration or server file changed, and the built
  API entry is the same.

## Decided by the owner (2026-12-31)

- Batch 8.8 is split: "Rules now, screens later (Recommended)".
- A step that the life table does not list is refused "In the app only (Recommended)". The
  option said: "The shared rules refuse the step before anything changes on screen, so nothing
  wrong is sent. The server keeps today's checks: valid fields, one active lesson per group and
  day, a move points to one lesson of the same group. […] No live route changes in this batch."

The rules come from the
[design of 2026-12-17](../superpowers/specs/2026-12-17-lessons-and-week-view-design.md). The
decisions are recorded in [backend.md](../../.claude/context/backend.md),
[data-modeling.md](../../.claude/context/data-modeling.md) (DM-35) and
[state-management.md](../../.claude/context/state-management.md). The full text holds the table
of steps, the builder's calls and what "late" means.

## Use the saved version on a whole unit

`app/src/use-saved.ts`: what else a dropped change touched goes back with it (the other half
of a move, a lesson on the same day, the lessons that followed a usual time, a length or the
time zone). A time that she set by hand stays. The full text has the six rules.

On production only this button behaves differently (risk R16 of the full text):

1. The lessons that followed her new usual time, length or time zone go back with it (DEF-071).
2. A date that was taken off and put on again, while another device changed that lesson: the
   saved lesson keeps the day, with no second question.
3. A lesson date that she added takes the usual time and length of the saved group, also when
   she only renamed the group.

The old and the new code were compared on 1,486 conflicts of today's edits. Every difference
is one of these three. "Keep this screen" has none.

## The month a lesson is charged in

Planned, completed, postponed and late-cancelled lessons are charged; a moved one is not,
because its new lesson carries the same charged month. The new message differs from today's
only for a planner with cancelled, postponed or moved lessons, which no screen can make yet,
and for a month that has lessons but **no price of its own**: the old function has no message
for it, and the new one takes the price of the group.

## The redesign note against the life table

No rule was changed for the redesign. **Undo of a move has three limits that 8.8b must show:**

- A lesson that was **postponed** and then moved is **planned** after the undo, not postponed.
- The undo is **refused** (`day-taken`) when the old day has another active lesson by then.
- The undo is **refused** (`new-lesson-not-planned`) when the new lesson is no longer planned:
  she marked it as given, cancelled or postponed it, or moved it on. She must undo that step
  first.

"Done when" of issue #126 is met here at component level. The lines that need a screen (her
click completes a lesson, the late question, the message on screen, a step that is not offered)
moved to 8.8b.

## Test conditions

The full text holds the table, with levels, techniques and files. Code comments cite these
numbers. 243 coverage items, all covered.

| ID  | Test condition                                | Items |
| --- | --------------------------------------------- | ----- |
| C1  | The payment message of planned lessons only   | 6     |
| C2  | "Use the saved version" leaves no half behind | 40    |
| C3  | Every state × every step                      | 48    |
| C4  | Condition and result of each life table row   | 83    |
| C5  | The proposed answer to "late?"                | 15    |
| C6  | A local time as a moment                      | 16    |
| C7  | Which lesson is charged, and in which month   | 10    |
| C8  | A postponed or moved lesson changes no cost   | 5     |
| C9  | The server accepts the result of every step   | 17    |
| C10 | Two devices with random steps                 | 2     |
| C11 | DEF-071 in two windows (system testing)       | 1     |

## Fault seeding

4 + 37 faults, each put in alone, all caught by a component test. The random walk of C10 does
not catch "the day is not checked"; four rules of C2 and the two server tests of DEF-053 do.
The full text has the list.

## Checks and reviews

- **First review** of `3cf18d3`, by an independent reader who ran the code: no blocker, three
  points. Fix round 1 ended at `c2bfc6f`.
- **Second look** at that round: no blocker. Fix round 2 ended at `9ba453d` and changed records
  and one pinned test only. The code that the app runs is the code reviewed at `c2bfc6f`.
- `checks` and `tdd-evidence` passed on head `9ba453d`: `test:unit` 2387 passed, 12 skipped;
  `test:e2e` 398 passed, 12 skipped. CI on `main` for `efc6240` passed (run 53047349794).

## The release (2026-12-31, UTC)

The source is the comments of
[issue #126](https://github.com/denysLystopadskyy/lesson-planner/issues/126). Production
answered with `efc6240` and `db: ok` at 22:20:09; the page `200`, and the planner routes and
the documents route `401` without a token. The issue was closed at 22:31.

| Step                                                 | The owner's words    | What was read                                                                                                                                                                                                              |
| ---------------------------------------------------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1, before the merge: keep one payment message       | "I have copied"      | Nothing. The message stayed on the owner's device.                                                                                                                                                                         |
| R2, after the deployment: the message is the same    | "Message same"       | Nothing. No session saw either text.                                                                                                                                                                                       |
| R3, the planner opens and saves                      | "Group rename"       | The database at 22:31:06, the owner's account, comparisons only: one change since the deployment, an update of one group at 22:29:58; the planner's revision went up by one; no lesson changed; the planner is not locked. |
| R4, "Use the saved version" in two windows (DEF-071) | "Two windows - skip" | Nothing. **The step was not done.**                                                                                                                                                                                        |

When that was recorded, the teacher's planner had not changed since the deployment.

**Not verified:**

- **R4: "Use the saved version" on a real two-window conflict on production** (the fix of
  DEF-071 and the two other changes of risk R16). The owner skipped it. The unit tests, the
  two-window browser test and two reviews that ran the code cover it; nobody tried it on
  production.
- The teacher's first open with this version.
- Safari and Firefox (`Intl` is asked for the offset of a zone, and only Node and Chromium ran
  it), and two real devices at the same time.
- Moves, cancellations, the 24 hours and the charged month on production, and with them DEF-052
  to DEF-055 and DEF-078: no screen uses them before batch 8.8b.

**The way back:** `git revert` of #183. Nothing stored changes its form, so a revert is safe at
any time before 8.8b.

## Defects and lessons

- **Fixed:** DEF-052 to DEF-055, DEF-071 (not confirmed on production) and DEF-078 (found and
  fixed here).
- **Open, each with a pinned test:** DEF-050, DEF-051, DEF-079, DEF-080, DEF-081. Severity and
  priority are in the [DEF registry](def-registry.md). The hub's Open items list them too.
- [Lesson 43](lessons-learned.md).

## Still open

The list below is the one that issues
[#173](https://github.com/denysLystopadskyy/lesson-planner/issues/173) and
[#179](https://github.com/denysLystopadskyy/lesson-planner/issues/179) point to. Where it
names a section, that section has a short form above.

### What issue #126 lists and this batch does not do

The issue's comments were written before the split. The task of this batch names five defects.
The app still writes no move and no state, so none of these can happen before 8.8b. **Each one
must be done before the first button of 8.8b writes a state:**

- **DEF-050 and DEF-051:** a `400` instead of a `409`. Both are on the server or in "keep mine".
  An earlier comment on the issue says they come first; the split comment and the plan name only
  the five. They stay open and pinned.
- **The five conditions from the review of batch 8.6b:** the calendar editor deletes a completed
  lesson without a word; the same for deleting a date or a group; a month whose lessons are all
  not held loses its price; "keep mine" on a taken day resets a completed lesson of the other
  device; a version 1 backup file resets every field that it cannot hold.
- `withScreenGroups` must use the rule of `remove`, so that a lesson whose new day is unticked
  becomes postponed.
- `App.tsx` must take the payment message from `paymentMessageOf`, and the month rows must count the
  charged lessons.
- **Earlier, in batch 10.4:** a month with no price of its own ("The month a lesson is charged in"). The approved
  plan gives 10.4 **Add lesson** and **Payment messages**, before 8.8b. "Add lesson" can make such a month, and the old
  function has no message for it. So 10.4 must use `paymentMessageOf`, or give the month a price.
- **From batch [8.11](p8-11-cancel-rule.md): DEF-092 and DEF-093.** A free lesson and its lesson on two
  devices, and a lesson that keeps `calledOff` after "Use the saved version".
- **DEF-080:** "Keep this screen" on a lesson that the other device **moved** leaves the other device's new
  lesson, so one lesson becomes two. The conflict does not show that lesson, so the screen cannot remove it:
  the answer of the server must carry it, as DEF-051 needs too.
- **DEF-081:** "Keep this screen" on a taken day, and then "Use the saved version" of the other device's lesson:
  the lesson that she had moved stays "moved" to it and is charged in no month.
- The **Undo** of a move has three limits ("The redesign note against the life table"): it gives `planned` also
  for a lesson that was postponed; it is refused when the old day is taken; it is refused when the new lesson is no
  longer planned.

Not a condition: **a database rule for DEF-046.** It needs a migration, and the server check does the
work.

## TDD log

| Step     | Commit               | Command                                                                                          | Result                                                                                                                                                                                                                                          |
| -------- | -------------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Test     | `7e8f254`            | `npx vitest run api/planner-message.test.ts`                                                     | C1, characterization. Passes on the code of `e41744a`; four seeded faults are caught                                                                                                                                                            |
| Red      | `f60996a`            | `npx vitest run app/src/use-saved.test.ts app/src/planner-sync.test.ts api/planner-sync.test.ts` | fails with: `ApiError: a lesson moves to a lesson that is not in its group` (29 failed: the 9 that were pinned and 20 new ones). The other four new tests pass at once: they say what must stay                                                 |
| Green    | `970d1a7`            | the same                                                                                         | passes                                                                                                                                                                                                                                          |
| Refactor | `59b717b`            | `npx vitest run app/src/lesson-times.test.ts`                                                    | `todayIn` moves to `shared/`; passes                                                                                                                                                                                                            |
| Red      | `2d6df72`            | `npx vitest run app/src/clock.test.ts app/src/lesson-life.test.ts`                               | fails with: `not implemented` (154 failed; the one that passes counts the cells of the table)                                                                                                                                                   |
| Green    | `3a7679e`            | the same                                                                                         | passes                                                                                                                                                                                                                                          |
| Red      | `24b5fd8`            | `npx vitest run app/src/message-charged.test.ts api/planner-message.test.ts`                     | fails with: `not implemented` (16 failed)                                                                                                                                                                                                       |
| Green    | `c4e72d7`            | the same                                                                                         | passes                                                                                                                                                                                                                                          |
| Test     | `468e3c8`, `97d2d07` | `npx vitest run api/planner-life.test.ts`                                                        | C9 and C10. C10 fails on `planner-sync.ts` of `e41744a` (one lesson became two)                                                                                                                                                                 |
| Test     | `dbc401b`            | `npx playwright test e2e/features/use-saved-usual-time.spec.ts`                                  | C11. Fails on `planner-sync.ts` of `e41744a`: the lessons show 18:00, not 17:00                                                                                                                                                                 |
| Red      | `3502120`            | `npx vitest run app/src/planner-sync.test.ts`                                                    | fails with: `AssertionError: expected [ { …(12) } ] to deeply equal [ { …(12) }, { …(12) } ]` (1 failed). It passes on `e41744a`: the first Green of this branch had broken it                                                                  |
| Green    | `1a179ba`            | the same                                                                                         | passes                                                                                                                                                                                                                                          |
| Test     | `67d03b7`            | `npx vitest run app/src/use-saved.test.ts api/planner-life.test.ts`                              | C10 also edits while the save is out; a date taken off and put on again                                                                                                                                                                         |
| Red      | `7d9f461`            | `npx vitest run app/src/use-saved.test.ts`                                                       | Fix round 1. fails with: `AssertionError: expected [ { …(12) }, { …(12) }, { …(12) } ] to deeply equal [ { …(12) }, { …(12) } ]` (2 failed). The new test "I only renamed the group" passes at once: it covers behaviour that `970d1a7` brought |
| Green    | `d0fd36c`            | the same                                                                                         | passes                                                                                                                                                                                                                                          |
| Test     | `6288fac`            | `npx vitest run api/planner-life.test.ts app/src/message-charged.test.ts`                        | C10, second property; the February test of C8 reaches February                                                                                                                                                                                  |
| Test     | `5aee4c5`            | `npx vitest run api/planner-sync.test.ts`                                                        | Round 2. DEF-081, pinned with `it.skip`. Without the skip it fails with `expected { …(12) } to deeply equal { …(12) }`: the lesson is still `moved`, not `planned`                                                                              |
