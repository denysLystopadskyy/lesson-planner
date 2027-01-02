# Batch 8.11 — The rules of the cancel rule: owed lessons and the free lesson, no screen

Phase 8 · [Plan home](README.md) · Prev: [10.4, rules](p10-04-calendar.md) · Next: the screens of 8.8b
([#173](https://github.com/denysLystopadskyy/lesson-planner/issues/173)), after 10.4 · Issue:
[#196](https://github.com/denysLystopadskyy/lesson-planner/issues/196)

**Merged** on 2027-01-02 at 09:40:37 UTC in
[#197](https://github.com/denysLystopadskyy/lesson-planner/pull/197) as squash commit `cebb25c`, at head `9709000`, and live at
09:42:28 UTC. **Closed** the same day: issue #196 is closed, and migration `0004` is on production. Shortened on 2027-01-02.
Full text: `cebb25c:docs/plan/p8-11-cancel-rule.md`.

## Goal

The app and the server know the cancel rule that the owner confirmed on 2027-01-01. One step calls a lesson off, with who,
late or in time, and the new day now or later. The lessons say what a group is owed, and no payment message changes because
of it. The teacher sees no difference: no screen uses the new steps.

## What landed

- The status `written_off` and the optional fields `calledOff`, `freeFor` and `freeWrittenOff`.
- The steps in `shared/planner/lesson-life.ts` (`callOff`, `countAsCompleted`, `giveDay`, `writeOff` and the steps of the free
  lesson) replace `cancel`, `postpone` and `move`. The message, the amounts, the counts, the lists and the checks of the server
  follow them.
- `db/migrations/0004_cancel_rule.sql`: three columns, one link, one index, five new checks and two wider checks. It changes no
  row. `db/runbooks/restore-planner.sql` needs the columns.
- The decisions are DM-47 to DM-50, with changes in DM-35, DM-38 and DM-40
  ([data-modeling.md](../../.claude/context/data-modeling.md)), and in [backend.md](../../.claude/context/backend.md). The rule
  itself is the approved [design](../superpowers/specs/2027-01-01-teacher-cancel-rule-design.md).
- **Where the page left the design:** two merged tests changed that the design did not list
  (`api/planner-move-column.test.ts` and `api/planner-schema.test.ts`), DEF-094 was found, and the pins are `it.skip` because
  Vitest has no `test.fixme`.

## Test conditions

CT is component testing, CIT is component integration testing. The test files name these numbers. The techniques and coverage
items are in the full text.

| ID  | Test condition                                                         | Level   |
| --- | ---------------------------------------------------------------------- | ------- |
| C1  | Every state and every step                                             | CT      |
| C2  | Calling off, and choosing a day                                        | CT      |
| C3  | The free lesson                                                        | CT      |
| C4  | No longer owed, undo, and there and back                               | CT      |
| C5  | Which lesson is charged                                                | CT      |
| C6  | Only planning changes what a month costs                               | CT      |
| C7  | The counts of a month                                                  | CT      |
| C8  | What a group is owed; the lists, the steps and the deletion of a group | CT      |
| C9  | The money of a free and of a written off lesson                        | CT      |
| C10 | The worked examples of the design                                      | CIT     |
| C11 | Who × late × day × ordinary or free, with every result                 | CIT     |
| C12 | The fields of one lesson                                               | CT      |
| C13 | A free lesson and its lesson in a set                                  | CT      |
| C14 | The checks, the link and the index of the database                     | CIT     |
| C15 | The migration changes no row, and the code of before still saves       | CIT     |
| C16 | The server saves, reads, changes and deletes the fields                | CIT     |
| C17 | A free lesson that does not fit is a `400`, and nothing is saved       | CIT     |
| C18 | A planner in which nothing was called off looks as before              | CT, CIT |
| C19 | The runbook restores a called off lesson and a free one                | CIT     |
| C20 | The fields in a backup file                                            | CT      |
| C21 | Every step is taken by the server; random steps on two devices         | CIT     |
| C22 | Every new column reads the same through `pg` and PGlite                | CIT     |

62 seeded faults: 58 of the first 60 were caught at once. Tests were added for the two that survived, and for two more that the
review found. C18 is proven by the faults S1 and S2.

## TDD log

| Step  | Commit    | Command                                                                                                                                                                                                                                          | Result                                                                                                                                                                                                                                                                                                                                                                                                              |
| ----- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Test  | `abbe397` | `npx vitest run app/src/planner-backup.test.ts api/planner-save.test.ts`                                                                                                                                                                         | Characterization of an untouched planner (C18). Passes at once (120 passed, 2 skipped); faults S1 and S2 make it fail                                                                                                                                                                                                                                                                                               |
| Red   | `12b8b74` | `npx vitest run app/src/lesson-life.test.ts app/src/message-charged.test.ts app/src/counts.test.ts app/src/lesson-lists.test.ts app/src/amounts.test.ts app/src/lesson-value.test.ts app/src/cancel-rule.test.ts app/src/planner-backup.test.ts` | fails with: `calledOff is not a field the planner holds` (599 failed: the steps, the status and the fields do not exist)                                                                                                                                                                                                                                                                                            |
| Red   | `12b8b74` | `npx vitest run api/planner-changes.test.ts api/planner-schema.test.ts api/planner-cancel-rule.test.ts api/planner-history.test.ts api/planner-open.test.ts api/planner-life.test.ts`                                                            | fails with: `calledOff is not a field the planner holds` (82 failed; others with `column "called_off" of relation "lessons" does not exist`)                                                                                                                                                                                                                                                                        |
| Test  | `5116088` | `npx vitest run app/src/message-charged.test.ts api/planner-move-column.test.ts`                                                                                                                                                                 | C6 makes longer lives (still fails, the code comes next); the test of 8.6c takes every migration (passes before and after the change). `api/planner-life.test.ts` got a comment on DEF-094, and no other change                                                                                                                                                                                                     |
| Green | `46b9eab` | `npx vitest run app/src/lesson-life.test.ts app/src/message-charged.test.ts app/src/counts.test.ts app/src/lesson-lists.test.ts app/src/amounts.test.ts app/src/lesson-value.test.ts app/src/cancel-rule.test.ts app/src/planner-backup.test.ts` | passes                                                                                                                                                                                                                                                                                                                                                                                                              |
| Green | `46b9eab` | `npx vitest run api/planner-changes.test.ts api/planner-schema.test.ts api/planner-cancel-rule.test.ts api/planner-history.test.ts api/planner-open.test.ts api/planner-life.test.ts`                                                            | passes                                                                                                                                                                                                                                                                                                                                                                                                              |
| Test  | `bc90913` | `npx vitest run api/planner-cancel-rule.test.ts`                                                                                                                                                                                                 | Two more cases of C16. Passes at once (15); each fails on its own seeded fault (S6, S9)                                                                                                                                                                                                                                                                                                                             |
| Test  | `98d1a58` | `npx vitest run app/src/lesson-life.test.ts`                                                                                                                                                                                                     | Review of #197: the order of the refusals in undo. Passes at once (389); with the order swapped in two ways, 2 and 1 tests fail. `api/planner-sync.test.ts`: the pin of DEF-094 has both fields and stays skipped; without `skip` it fails with the message of the registry, also with only `calledOff` cleared, and passes with both cleared. `api/planner-life.test.ts`: only the new defect number, in a comment |

- **The `Test:` commits.** `abbe397` holds characterization tests (C18), written before any code. `5116088` widens the random
  lives of C6, so that every kind of step is met, and repairs the test of 8.6c that stopped at migration `0002`. C6 fails there
  too, because the code comes after it.
- **The seeded faults** that the log names are among 9 in `store.ts` and `save.ts`, caught by C16, C17 and C18: an empty field
  is sent (two faults); the set check is not run; an update keeps an old column (three); a neutral row keeps a column (three).
  S1 and S2 are the faults of C18; S6 and S9 survived at first. The table of all faults is in the full text.
- **The first numbers of the new defects.** The commits before `98d1a58` use them: their DEF-092 is now DEF-093, and their
  DEF-093 is now DEF-094.

## Results

- **CI run 53278613838 on `9709000`:** unit tests 3,956 passed and 16 skipped; browser suite 702 passed and 12 skipped.
  `checks` and `tdd-evidence` passed.
- **Reviews:** the fix round (`460a6e1`) was read as a differential: documents, tests and one comment in
  `shared/planner/amounts.ts`; the migration file and the built entry did not change. `main` with batch 10.3 was then merged in
  (`9709000`), with no code file edited by hand.

## Migration `0004` on production, and the release steps

Run by the orchestrating session with the owner's yes. The queries are in the full text, and the record is on
[#196](https://github.com/denysLystopadskyy/lesson-planner/issues/196). Counts and values of real data are not written here.

| Step | Done                                                                                                       | Result                                                                                           |
| ---- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| 1–4  | Trial on a temporary branch of production, 2027-01-01 about 23:27 UTC; the branch is deleted               | Pass                                                                                             |
| 1–4  | Production, 2027-01-01 about 23:51 UTC: one transaction with `lock_timeout` of 5 s, then the 14 statements | Pass: the old columns of every row are unchanged, the new columns empty, definitions as designed |
| 5    | The live app of before (`978921f`) on the changed table: a test group with a lesson is saved and deleted   | Pass: no error                                                                                   |
| 6    | The check with a real account (the owner's), around the merge. Only counts, lengths and hashes were read   | Pass, the five points below                                                                      |

Step 6:

1. **Before the merge,** on the code of `a52ba4c`: one fingerprint of each of the tables `lessons`, `groups` and `documents`, and
   the length and a hash of the payment message of the first group for this month.
2. **After the deployment, before any save:** all the fingerprints were the same, and the four counts of the new columns were 0.
   So the deployment and the first open wrote nothing.
3. **An open tab of the version of before** added one test group with one lesson date. Both saves worked against the new server,
   and the new lesson row had the new columns empty.
4. **The reloaded app** opened signed in with no error and no console error. The payment message of the first group had the same
   length and the same hash as before the merge.
5. **The new version deleted the test group.** Every fingerprint was back to the value of step 1, and the four counts were 0.

### The way back

From the merge on, the server and the import of a backup file accept the new fields, also while no screen writes them.

- **Before any `git revert` of the merge, and before any rollback in Vercel, run the four counts. All four must be 0.** Then the
  code of before is safe, and the columns stay. Do not drop them: a migration only adds (DM-22).
- **If one is not 0, do not go back. Repair forward.** The code of before answers `200` on `open`, but a free lesson looks like
  an ordinary one and would be charged, and undoing or deleting a lesson that was called off gives `409`.

```sql
select count(called_off) as called_off, count(free_for) as free_for,
  count(*) filter (where free_written_off) as free_written_off,
  count(*) filter (where status = 'written_off') as written_off
from lessons;
```

## Still open

- **DEF-093 and DEF-094** ([DEF registry](def-registry.md)), pinned with skipped tests, for 8.8b before its first button writes
  such a state.
- **Not verified:** the teacher's own account was not opened. No browser has used the new steps, because no screen has them.

## What later batches must know

- **8.8b, before its first button writes a state:** DEF-093 and DEF-094, with DEF-050, DEF-051, DEF-080 and DEF-081; `App.tsx`
  uses `paymentMessageOf`; `withScreenGroups` uses the step `remove`.
- **8.8b:** a lesson in `freeWithoutDay` can be in `toReschedule` too: two lines, two lessons owed. The free lesson's three steps
  are sent with the id of the lesson that she called off.
- **8.8b:** `lostByCurrency` of `groupDeletionOf` holds the money of written off lessons, and no count names them. The question may
  have to say so.
- **8.9b:** the number of paid lessons is the sum of `paid`. "Late by the participants" and "counted as completed" can name the
  same lesson, on purpose.
- **8.8b, the screen must ask first:** `countAsCompleted` takes no "late" answer, because the rule has it only for that case. The
  screen must offer it only when the participants are late.
- **8.8b, a point for its demo:** a lesson that waits can get its own old day back, and the call-off stays. Example: she calls
  18 June off late and then gives it 18 June again. The lesson takes place on its first day, but 1 free lesson is still owed, and
  "1 late by me" still counts. Undo is the step that takes the call-off back. A test pins that the day is allowed
  (`app/src/lesson-life.test.ts`, C2), and the design is silent. The demo must decide what she sees, because she could notice it.
- **8.9b, a point for its demo:** a free lesson that was written off shows as "1 late by me", no "free", and nothing owed (the builder's call: such a lesson is not in the count "free").
- **Phase 9:** a written off lesson has no word for the students yet.

**Two shapes that the server accepts and no step makes.** Found by the review of #197; no code was changed for them.

- Two lessons that are each the free lesson for the other one. Both are then in no payment message.
- A free lesson with another charged month than its lesson. Only the counts read that month.

Only a backup file that somebody edited, or a request made by hand, could hold them.
