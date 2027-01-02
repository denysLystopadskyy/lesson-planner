# Batch 8.12 — This lesson, or this and all later ones: the rules, no screen

Phase 8 · [Plan home](README.md) · Prev: [8.11](p8-11-cancel-rule.md) · Next: 8.13, the screens
([#200](https://github.com/denysLystopadskyy/lesson-planner/issues/200)) · Issue:
[#199](https://github.com/denysLystopadskyy/lesson-planner/issues/199)

**Merged** on 2027-01-02 at 12:57:44 UTC in
[#205](https://github.com/denysLystopadskyy/lesson-planner/pull/205) as squash commit `af72363`, at head `9224c29`, and live at
12:59:35 UTC. **Closed** the same day: issue #199 is closed. Shortened on 2027-01-02. Full text:
`af72363:docs/plan/p8-12-later-lessons.md`.

## Goal

The app knows how one change reaches a lesson and all later ones of the same group and weekday: a new weekday, a new time, or a
removal. No schedule change alters a payment message. Two devices lose no lesson that keeps its id. The teacher sees no
difference: no screen uses the new rules.

## What landed

- `shared/planner/later-lessons.ts`: `laterLessonsOf`, `changeSchedule` and `removeLater`. The
  [plan](../superpowers/plans/2026-12-17-lesson-tracking.md), entry 8.12, has what each one takes and gives.
- `app/src/planner-sync.ts` and `app/src/use-saved.ts`: the answers to a conflict, for a schedule change.
- DM-51 and DM-52 are rules, and DM-48 has its addition
  ([data-modeling.md](../../.claude/context/data-modeling.md)). The rules of a conflict are in
  [state-management.md](../../.claude/context/state-management.md). DM-53 stays a draft until 8.16.
- No `.tsx` file, CSS, route, migration, `db/` or `server/` file changed. The built entry `api/[...all].js` is the same. The way
  back is a revert: nothing stored changes its form.
- The basis is the approved [design](../superpowers/specs/2027-01-02-calendar-like-lessons-design.md) and the research
  [RP-19](../research/rp19-calendar-like-lessons.md).

## The builder's calls

1. **"She changed the time" means: another time than the picked lesson has.** So a picked lesson at 19:00 that moves to Thursday at 19:00
   changes only the day, and the usual time 17:00 goes to Thursday.
2. **When she counts the late lesson as completed, its new day is not needed.** So it does not matter if that day is taken.
3. **A lesson that is already on the new weekday does not change,** also when it has no time. It is not in her list.
4. **An unknown time zone** gives no moment. Such a lesson counts as "no start time" for the question "is it late?".

## Questions that the design left open

Questions 2 to 6 have the safest reading: no payment changes, and no lesson is lost. **The owner answered questions 1 and 7 on a question
card on 2027-01-02:**

- **Question 1 (DEF-099): "Repair it in 8.8b (Recommended)".** The option said: "The rule of your newer card wins: a conflict never removes a paid lesson. The repair is built and tested in batch 8.8b, before its first button that moves a lesson, together with three related defects (DEF-051, DEF-081, DEF-094)."
- **Question 7: "Her screen stays (Recommended)".** The option said: "As built: her new lesson stays on 1 July, and the phone's lesson goes back to Tuesday 29 June. June has 5 lessons and UAH 1,250, July 1 lesson and UAH 250. No lesson is lost. The usual day stays Thursday, and the dialog of batch 8.13 must tell her that one lesson went back." This is an answer for that case only.

1. **"Keep this screen" when the new day of a move is taken (DEF-099).** A move makes a new lesson. The approved design of 2026-12-17
   says that the other device's lesson takes the values of a new lesson. That is right when both devices added the same lesson. After a
   move it makes two paid lessons one. The design of 2027-01-02 says "no lesson is lost", but speaks only of a lesson that keeps its
   id. A late first lesson of a schedule change that she moves ("I did", "move it anyway") is such a move. **Not changed here:** the
   rule belongs to the moves of 8.8b, with DEF-051 and DEF-081. It is pinned. No screen can reach it today.
   **Answered: batch 8.8b repairs it.**
2. **A late lesson and no answer.** The step is refused. It is never taken as "in time", because then a free lesson would be missing
   without a word.
3. **An answer "who" for a lesson that is not late.** The step is refused, so a free lesson cannot come by mistake.
4. **Remove "this and all later Monday lessons", and the picked Monday is late.** That lesson stays, the later ones go, and Monday is no
   usual day any more.
   **A variant:** when today's late lesson is the only one left, no lesson goes and only the usual day does. The third choice, all of the
   group, has nothing to remove then.
5. **A new time on a weekday that is no usual day.** The weekday stays none, as for a new weekday. The design says it only there.
6. **"Use the saved version" when the conflict names one lesson of the change.** The design says "must take back the whole edit" and
   gives the example of the group. So the whole change goes here too, with the usual times.
7. **"Keep this screen", and the other device moved a lesson that I know to the day of my new lesson.** **Answered:** her screen stays.
   See the next section.

### Question 7, with an example

The approved card says: "Two devices change the same day: no lesson is lost. Hers stays on its old day, and the app says so."

**When her lesson is saved, this is built.** (Only the words in the dialog are missing: batch 8.13 owes them.) Hers goes back to its old
day, the other device's move stands, and both stay.
It does not matter if the other device added its lesson or moved it there. (The first version of this batch kept her screen when it knew
the other lesson. That was a choice and not a need. Fix round 1 took it back.)

**When her lesson is new, it has no old day.** Example, with the group of the design (UAH 250 for each person):

- June is planned on Tuesdays 1, 8, 15, 22 and 29 June. June is charged for 5 lessons.
- The phone moves the lesson of 29 June to Thu 1 July, with a schedule change. June still pays it.
- The laptop, which does not know this, adds a lesson on 1 July. She sees 29 June and 1 July, and presses "Keep this screen".

| What could happen                                                   | The lessons after it                     | June, for each person | July, for each person | What is lost                     |
| ------------------------------------------------------------------- | ---------------------------------------- | --------------------- | --------------------- | -------------------------------- |
| Theirs takes the values of mine (the code of `main`)                | 1, 8, 15, 22 June, 1 July                | 4 lessons, 1,000      | 1 lesson, 250         | The paid lesson of 29 June       |
| Hers goes, the move of the phone stands                             | 1, 8, 15, 22 June, 1 July (paid in June) | 5 lessons, 1,250      | 0                     | The lesson that she just added   |
| **My screen stays, the move goes back (built; the owner's answer)** | 1, 8, 15, 22, 29 June, 1 July            | 5 lessons, 1,250      | 1 lesson, 250         | No lesson. The move of the phone |

- **What stays of the phone's change.** Only the lesson on that day goes back. The usual day stays Thursday 17:00.
- **With more lessons, one of them stands alone.** The phone moves all Tuesdays from 22 June, and 6 and 13 July are planned too. After "Keep
  this screen" only 29 June is on its Tuesday again. Her new lesson is on 1 July. The other lessons of the phone stay on Thursdays: 24 June,
  8 July and 15 July. June has 5 lessons and 1,250, and July 3 lessons and 750. **Nothing tells her yet** that one lesson stands on a
  Tuesday: batch 8.13 owes the words.

**The table is true only when the phone used a schedule change,** which keeps the lesson and gives it a new day. After an ordinary move of
one lesson on the phone, in time, 29 June is marked as moved, and a **new** lesson stands on 1 July. The laptop does not know that lesson.
So the older rule applies, and the result is the first row: June 4 lessons and 1,000, July 1 lesson and 250. **The paid lesson is lost,** as
on `main`. This is the reverse case of DEF-099. The re-check ran it for moves in time, by the participants and by the teacher. A late move on
the phone was not tried.

## Two devices and the live app

The rules of a conflict, with their limits, are in
[state-management.md](../../.claude/context/state-management.md), "Built in batch 8.12". **A live screen reaches the changed
code:** the two buttons of "Changed on another device". A review found one case that gave another result than `main`: two
devices add the same day, and while her save is out she unticks that day and ticks it again. The first version then asked her
again and again. Fix round 1 repaired it, so she sees no change. The steps are a test (`api/planner-sync.test.ts`, "a date is
unticked and ticked again").

## Notes for a later batch

Both are from the re-check. No code was changed for them.

- **Her new lesson can still go after "Keep this screen".** The phone moves Wed 23 June to Thu 24 June and adds another lesson on Wed 23. The
  laptop adds a lesson on Thu 24 and keeps its screen. The question comes twice, and then her new lesson is gone. No stored lesson is lost,
  and it does not go on for ever.
- **An old and very rare refusal, the same on `main`.** In the state of the day that was unticked and ticked again, she also edits both lessons
  of that day. Then the server can answer `400`, "two active lessons of one group on one day". It came once in 5,000 forced runs.

## What 8.13 must know

- **The demo card must name** (also in the plan entry of 8.13):
  - "All later" with a new time does not reach extra lessons on a weekday that is no usual day. Wednesdays 16, 23 and 30 June were added by
    hand at 17:00. She picks the 16th and sets 18:30 for all later ones: only the 16th changes, because the others have a time of their own.
  - **Remove** on the only usual weekday leaves the group with no usual time. Then the group needs details again, and the time of an earlier
    lesson can no longer be changed (`no-usual-time`).
  - She cannot give the own time of the picked lesson to the later ones without changing it (`no-change`).
  - A new time that is already over today is accepted.
  - A later lesson whose new day is taken also keeps its old time.
  - "Use the saved version" takes back other changes of the same group too: a second schedule change, an edit in the group form, a separate
    call-off.
  - Her own new, unsaved lesson on the old day goes with "Keep this screen". The dialog must say it.
- **The rules do not check that `startTime` is a real time.** The server refuses a wrong one, so the screen must send a good one.
- **Ask `changeSchedule` itself.** `late-answer-missing` means: show the question "who". `already-a-usual-day` is the reason for
  "Beginners A already meets on Thursdays".
- **The third choice of Remove** is there when `removeLater` with `group` has more lines with `goes` than with `weekday`. An extra lesson
  with no later one of its weekday has no second choice, and can have the third.
- **Months before and after:** `paymentMessageOf` or `chargedLessons` on the lessons of before and of the result.
- **Holidays and overlaps are not in `lines`.** They come with 8.14 and 8.15.
- **Undo** must put `groups` and `lessons` back in one edit.
- **The conflict dialog owes her these words for "Keep this screen":**
  - her lesson stays on its old day, when it was saved and its new day was taken;
  - one lesson of the other device went back to its old day, when her lesson is new (question 7);
  - the usual day of the other device's change stays, for example Thursday 17:00;
  - the other lessons of that change stay on their new days, so one lesson stands alone on the old weekday.
- **DEF-099 is repaired in 8.8b,** before its first button that moves a lesson (the owner, 2027-01-02).

## Test conditions

CT is component testing, CIT is component integration testing. The test files and the TDD log name these numbers. The
techniques and coverage items are in the full text.

| ID  | Test condition                                               | Test level |
| --- | ------------------------------------------------------------ | ---------- |
| C1  | "Keep this screen" on a taken day                            | CT         |
| C2  | "Use the saved version" takes back a whole schedule change   | CT         |
| C3  | A schedule change on two devices, and its undo               | CIT        |
| C4  | Which lessons are later, and when the second choice is there | CT         |
| C5  | A new weekday                                                | CT         |
| C6  | A new time on the same day                                   | CT         |
| C7  | A late first lesson                                          | CT         |
| C8  | No payment message changes                                   | CT         |
| C9  | Remove                                                       | CT         |
| C10 | Change, change again, undo                                   | CT         |
| C11 | The worked example of the design                             | CT         |
| C12 | Random schedule changes on two devices, with both buttons    | CIT        |

## TDD log

| Step     | Commit    | Command                                                                                          | Result                                                                                                                                                  |
| -------- | --------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red      | `85dcc42` | `npx vitest run app/src/planner-sync.test.ts app/src/use-saved.test.ts api/planner-sync.test.ts` | fails with: `expected [ { kind: 'group', …(3) }, …(2) ] to deeply equal []` (27 failed)                                                                 |
| Green    | `8ccff19` | `npx vitest run app/src/planner-sync.test.ts app/src/use-saved.test.ts api/planner-sync.test.ts` | passes                                                                                                                                                  |
| Test     | `adde64f` | `npx vitest run api/planner-sync.test.ts`                                                        | Characterization: the server takes a new day for a saved lesson, its undo, and the undo of a removal. Passes at once (18); faults S1 to S3 make it fail |
| Refactor | `50a5019` | `npm run test:unit`                                                                              | passes (3,988): the helpers moved, and no test changed                                                                                                  |
| Red      | `3f29df8` | `npx vitest run app/src/later-lessons.test.ts`                                                   | fails with: `not implemented` (152 failed; 1 passes, the numbers before the change in C11)                                                              |
| Green    | `4ac1f79` | `npx vitest run app/src/later-lessons.test.ts`                                                   | passes                                                                                                                                                  |
| Test     | `452d129` | `npx vitest run app/src/use-saved.test.ts`                                                       | The edits that `changeSchedule` makes, with both buttons. Passes at once (55); faults D1, D2, D5 and D12 make these tests or their table fail           |
| Red      | `9c485b8` | `npx vitest run app/src/planner-sync.test.ts api/planner-sync.test.ts`                           | fails with: `expected [ …(3) ] to deeply equal [ …(4) ]` (3 failed: a lesson is missing)                                                                |
| Green    | `47f5d09` | `npx vitest run app/src/planner-sync.test.ts api/planner-sync.test.ts`                           | passes                                                                                                                                                  |
| Test     | `3f8883f` | `npx vitest run api/planner-life.test.ts`                                                        | C12. Passes at once (4); faults D1, D2 and D16 make it fail                                                                                             |
| Red      | `6f236c4` | `npx vitest run app/src/planner-sync.test.ts api/planner-sync.test.ts`                           | fails with: `expected 5 to be 2` (3 failed: the live case of the review, the same in a component test, and question 7 for a saved lesson)               |
| Green    | `2f5a14e` | `npx vitest run app/src/planner-sync.test.ts api/planner-sync.test.ts`                           | passes. The live case also passes with the code of `main`                                                                                               |
| Test     | `a358b2c` | `npm run test:unit`                                                                              | The gaps that the reviews found. Passes at once; each seeded fault of the reviews fails now                                                             |
| Test     | `44f53d1` | `npx vitest run app/src/planner-sync.test.ts`                                                    | One more case of C1, for fault X3. Passes at once                                                                                                       |

- **One merged test was changed on purpose** in the first Red commit. "day-taken when my lesson was saved and I moved it …, keep mine"
  (8.5) held the deletion of my lesson as the right result. The design calls that result wrong.
- **Some tests of the first Red commit passed at once.** They hold what must not change, such as a lesson that was never saved.
- **One test of the second Red commit had wrong data.** Its group already met on the Sunday that "6 days earlier" reaches. The Green
  commit repaired the data.

## Seeded faults that the TDD log names

- **S1 to S3:** an update keeps the old day; stored lessons are not made neutral first; a deleted lesson stays in the view.
- **D1, D2, D5, D12, D16:** theirs always takes my values; my lesson does not go back; a group in conflict takes no lessons back;
  no move is part of the change; a lesson that I know takes my values.
- **X3:** a lesson that is called off on my screen too takes my values. Not caught at first, now a test.

60 faults in the first version were all caught. The whole table is in the full text.

## Reviews and results

- **Two independent reviews of `08bbb7c`: no blocker.**
  - The rules and their tests: a second implementation of Part 1, written by the reviewer, gave the same result in every case.
    About 19,500 accepted random schedule changes in three machine time zones, about 177,000 payment messages compared, 0
    differences. 75 faults were seeded, and 66 were caught.
  - Two devices and the files that the live app uses: the case above was the one finding to fix before the merge. 44 faults were
    seeded, 33 were caught, and 8 were real gaps.
- **Fix round 1 (`f1b2d08`):** the case is fixed, with a test first. All 14 gaps have a test now. **Fix round 2** changed
  documents only.
- **The re-check of `f1b2d08`:** old against new on live edits, 30,000 random runs in five modes, about 18,900 conflict answers,
  0 differences. A fault that was put in on purpose was seen.
- **The builder's comparison** of the old and the new `resolve`: 15,750 conflict answers in four modes, no difference. Neither
  comparison script is in the repository.
- **CI run 53299509068 on `9224c29`:** unit tests 4,173 passed and 19 skipped; browser suite 702 passed and 16 skipped.

## The check with a real account, after the merge

Read as counts, lengths and hashes only. The record is on
[#199](https://github.com/denysLystopadskyy/lesson-planner/issues/199).

1. Before any save, the fingerprints of the tables `lessons`, `groups` and `documents` were the same as before the merge.
2. A tab of the version of before added one test group with one lesson date. Both saves worked, with no error.
3. The reloaded app (the new version) opened signed in, with no error and no console error. The payment message of the first
   group had the same length and the same hash as before the merge.
4. The new version deleted the test group. Every fingerprint was back to its value, and the four counts of the columns of the
   cancel rule were 0.

## Still open

- **DEF-099** ([DEF registry](def-registry.md)): repaired in 8.8b
  ([#173](https://github.com/denysLystopadskyy/lesson-planner/issues/173)), before its first button that moves a lesson.
- **DEF-100** (low): no batch.
- Both are pinned with skipped tests, and no screen reaches either.
- **Not verified:** two real devices; a real browser with the new rules, because no screen calls them yet.
