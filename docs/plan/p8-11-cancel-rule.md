# Batch 8.11 — The rules of the cancel rule: owed lessons and the free lesson, no screen

Phase 8 · [Plan home](README.md) · Prev: [10.4, rules](p10-04-calendar.md) · Next: the screens of 8.8b
([#173](https://github.com/denysLystopadskyy/lesson-planner/issues/173)), after 10.4 · Issue:
[#196](https://github.com/denysLystopadskyy/lesson-planner/issues/196)

**Status: in review.** The migration is not run on production. It must run there **before** the merge: see
[Release steps](#release-steps).

## Goal

The app and the server know the cancel rule that the owner confirmed on 2027-01-01. One step calls a lesson off, with who,
late or in time, and the new day now or later. The lessons say what a group is owed, and no payment message changes because
of it. The teacher sees no difference: no screen uses the new steps.

## Test basis

- The approved [design](../superpowers/specs/2027-01-01-teacher-cancel-rule-design.md). "(owner)" there is decided, and "(my
  call)" is followed.
- The batch entry 8.11 in the [plan](../superpowers/plans/2026-12-17-lesson-tracking.md).
- The owner's words: the last three comments of the orchestrating session on
  [#173](https://github.com/denysLystopadskyy/lesson-planner/issues/173).
- The code that exists: the rules of [8.8a](p8-08a-lesson-rules.md), [8.9a](p8-09a-amounts.md),
  [8.8b](p8-08b-lists.md), [8.9b](p8-09b-counts.md) and [10.4](p10-04-calendar.md).

## Existing solutions

The design compared three ways to store the rule, and a fourth that it did not follow up. This batch builds the chosen one (C)
and looked for no library: the rules are the teacher's own. Inside the project it uses the patterns that exist: a pure
function for each step, set checks on the server as for DEF-046, and optional fields as in batch 10.2 (DM-42).

## UI research, demo and approval

No UI change. No `.tsx` file, stylesheet, route or pixel baseline is changed.

## Product risks

| Risk                                                                                        | Likelihood | Impact | Risk level                                     | Effect on testing                                                                           |
| ------------------------------------------------------------------------------------------- | ---------- | ------ | ---------------------------------------------- | ------------------------------------------------------------------------------------------- |
| R1 The payment message shows a wrong total                                                  | TBD        | TBD    | Not rated by the owner; treated as high here   | The metamorphic test on random lives, the worked examples to the last number, fault seeding |
| New: something owed disappears without a word                                               | 2          | 3      | 6, high (proposed; the owner has not rated it) | All transitions, 192 cells; the refused undo; the lists show exactly what has no day        |
| New: a planner in which nothing was called off looks different, so an old tab or file fails | 2          | 3      | 6, high (proposed; the owner has not rated it) | Text and checksum pinned before the change; each optional field is missing, never empty     |
| New: the code is deployed before the columns are there, and every load fails                | 2          | 3      | 6, high (proposed; the owner has not rated it) | The release steps put the migration first; the code of before was run on the new tables     |

## Entry criteria

- [x] The design is approved and on `main` (#194, `978921f`). The rules of 8.8a, 8.9a, 8.8b, 8.9b and 10.4 are merged.
- [x] The test basis is written down.
- [x] The batch can pass its exit criteria with what it ships. The change on production is a condition for the merge, not an
      exit criterion.

## What is built

| File                                   | Change                                                                                                                                                                                      |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `shared/planner/types.ts`              | The status `written_off`; the optional fields `calledOff`, `freeFor`, `freeWrittenOff`                                                                                                      |
| `shared/planner/lesson-life.ts`        | `callOff`, `countAsCompleted`, `giveDay`, `writeOff`, `giveFreeLessonDay`, `writeOffFreeLesson` and `undoWriteOffFreeLesson` replace `cancel`, `postpone` and `move`. Undo as in the design |
| `app/src/message.ts`                   | `isCharged`: never for a free lesson, always for a written off one                                                                                                                          |
| `shared/planner/amounts.ts`            | A free lesson is worth 0, also with no number of people. A written off lesson is earned and not held                                                                                        |
| `shared/planner/counts.ts`             | `paid` (five counts), `calledOff` (four counts) and `free` replace the old five                                                                                                             |
| `shared/planner/lesson-lists.ts`       | `owedOf`; `freeWithoutDay` in the lists; the new steps in `stepsOf`; `owed` in `groupDeletionOf`                                                                                            |
| `shared/planner/changes.ts`            | The checks of the three fields, and `freeLessonsProblem` for a set of lessons                                                                                                               |
| `server/planner/store.ts`, `save.ts`   | The columns are read and written; the set check runs in `changes` and in `PUT`; a neutral row has none of them                                                                              |
| `api/[...all].js`                      | Built again                                                                                                                                                                                 |
| `db/schema.ts`, `0004_cancel_rule.sql` | Three columns, one link, one index, five new checks, two wider checks. No row changes                                                                                                       |
| `db/runbooks/restore-planner.sql`      | Parts A and B restore the three columns, also from a version of a row that has none                                                                                                         |

The data rules are DM-47 to DM-50, with changes in DM-35, DM-38 and DM-40
([data-modeling.md](../../.claude/context/data-modeling.md)). The numbers were free on `main` at `978921f`.

## The builder's calls

The design leaves names and the file of "Owed" to the builder. These calls go a little further:

1. **The steps of the free lesson are steps on the lesson that she called off.** A free lesson with no day has no lesson item,
   so nothing else can carry the step.
2. **"No longer owed" for the free lesson has an undo step of its own,** `undoWriteOffFreeLesson`. The plain `undo` on the same
   lesson already means "take the cancel back" (the design's table "Undo").
3. **When an undo has more than one reason to be refused,** the order is: the new lesson is no longer planned; the free lesson
   has a lesson item; the day is taken.
4. **The start time of a free lesson** follows the rule of a move: in a group with no usual time it can have no time, or the
   time of the lesson that she called off.
5. **The four counts of "what happened" have the stored values as their names.** So a fifth value cannot be forgotten: the
   compiler asks for it.
6. **A free lesson that was written off is not in the count "free".** The design says "given or used up".
7. **`owedOf` is in `lesson-lists.ts`** and also says how many have a day and how many have none.

## Where the page leaves the design

Nothing of the rule is left out. Three facts differ from what the design expected:

- **One more merged test had to change,** `api/planner-move-column.test.ts` (8.6c, C19). It stopped at migration `0002` and
  then ran the server of today. That server now reads the columns of `0004`, so the test applies the later migrations too, and
  checks that what they add is empty.
- **A new defect was found, DEF-093.** "Use the saved version" can leave a planned lesson with `calledOff`, and the server
  refuses it. The repair is in `app/src/use-saved.ts`, which belongs to 8.8b. It is pinned.
- **Vitest has no `test.fixme`,** so the pins are `it.skip`, as for the other defects of moves.

## Test conditions

CT is component testing, CIT is component integration testing. All are functional and black-box, except where it says more.

| ID  | Test condition                                                         | Test level | Technique                                                                                 | Coverage items                                                                                         | File                                                         |
| --- | ---------------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| C1  | Every state and every step                                             | CT         | State transition testing, all transitions                                                 | 192 cells: 16 states × 12 steps, 36 allowed, 156 refused; 12 steps on a missing lesson                 | `app/src/lesson-life.test.ts`                                |
| C2  | Calling off, and choosing a day                                        | CT         | Decision table testing                                                                    | 16 rules (who × late × day × ordinary or free); the amount saved; a day for each of three steps        | `app/src/lesson-life.test.ts`                                |
| C3  | The free lesson                                                        | CT         | Decision table testing; 0, 1 and 2 free lessons for one lesson                            | When it is due, its fields, its second call-off, its write-off                                         | `app/src/lesson-life.test.ts`                                |
| C4  | No longer owed, undo, and there and back                               | CT         | Decision table testing; state transition testing, round trips                             | 9 states planned again, 4 write-offs, every refusal, 9 round trips                                     | `app/src/lesson-life.test.ts`                                |
| C5  | Which lesson is charged                                                | CT         | Decision table testing                                                                    | 7 states × ordinary or free; the exception of an old "cancelled, not paid" lesson                      | `app/src/message-charged.test.ts`                            |
| C6  | Only planning changes what a month costs                               | CT         | Metamorphic testing, on random planners                                                   | 600 random lives; 27 kinds of step must be met; the server takes the result of each step               | `app/src/message-charged.test.ts`                            |
| C7  | The counts of a month                                                  | CT         | Decision table, state transition, boundary value analysis, metamorphic testing            | 72 cells (9 states × free × month × group); the steps; the month ends; the sum is the message's number | `app/src/counts.test.ts`                                     |
| C8  | What a group is owed; the lists, the steps and the deletion of a group | CT         | Decision table testing                                                                    | 19 situations, each also against the two lists; 21 list cells; 27 situations of `stepsOf`, twice       | `app/src/lesson-lists.test.ts`                               |
| C9  | The money of a free and of a written off lesson                        | CT         | Decision table testing; metamorphic testing                                               | 6 new states × end passed × in the period × number known; the value of one lesson                      | `app/src/amounts.test.ts`, `lesson-value.test.ts`            |
| C10 | The worked examples of the design                                      | CIT        | Scenario-based testing                                                                    | The table of 11 lessons after each step; 6 other cases; how an owed lesson ends                        | `app/src/cancel-rule.test.ts`                                |
| C11 | Who × late × day × ordinary or free, with every result                 | CIT        | Decision table testing                                                                    | 8 rules, each for both kinds of lesson, with message, "Earned", owed and counts; counted as completed  | `app/src/cancel-rule.test.ts`                                |
| C12 | The fields of one lesson                                               | CT         | Decision table testing; equivalence partitioning                                          | 7 states × 4 values; 7 × 5 for the write-off; none, `null`, `false`, wrong and right values            | `api/planner-changes.test.ts`                                |
| C13 | A free lesson and its lesson in a set                                  | CT         | Decision table testing                                                                    | 15 sets, 4 of them right                                                                               | `api/planner-changes.test.ts`                                |
| C14 | The checks, the link and the index of the database                     | CIT        | Decision table testing; equivalence partitioning                                          | Each check with an empty value too; `restrict`; another user's lesson                                  | `api/planner-schema.test.ts`                                 |
| C15 | The migration changes no row, and the code of before still saves       | CIT        | Equivalence partitioning: a lesson in every old state                                     | 6 old rows; an insert, an update and a neutral row of before                                           | `api/planner-schema.test.ts`                                 |
| C16 | The server saves, reads, changes and deletes the fields                | CIT        | CRUD testing                                                                              | 8 cases, with the history                                                                              | `api/planner-cancel-rule.test.ts`                            |
| C17 | A free lesson that does not fit is a `400`, and nothing is saved       | CIT        | Decision table testing; error guessing (two devices)                                      | 7 requests, the three cases of two devices among them                                                  | `api/planner-cancel-rule.test.ts`                            |
| C18 | A planner in which nothing was called off looks as before              | CT, CIT    | Regression testing; equivalence partitioning on the old states                            | The text of 6 lessons from `open` and `PUT`; the text and the checksum of a backup file                | `api/planner-save.test.ts`, `app/src/planner-backup.test.ts` |
| C19 | The runbook restores a called off lesson and a free one                | CIT        | State transition testing; equivalence partitioning: a row with the columns or from before | Part A 2 tests, part B 2                                                                               | `api/planner-history.test.ts`                                |
| C20 | The fields in a backup file                                            | CT         | Equivalence partitioning: each field, a wrong value                                       | 4 files come back, 3 are refused                                                                       | `app/src/planner-backup.test.ts`                             |
| C21 | Every step is taken by the server; random steps on two devices         | CIT        | Scenario-based testing; random testing                                                    | 23 steps in one life; 300 random cases                                                                 | `api/planner-life.test.ts` (8.8a, C9 and C10)                |
| C22 | Every new column reads the same through `pg` and PGlite                | CIT        | Equivalence partitioning on column types                                                  | The three columns, filled                                                                              | `api/planner-open.test.ts` (8.3, C14)                        |

`isLateCancel` did not change. Its boundary value analysis (24:01, 24:00 and 23:59 before) stays as a regression test.

**Tests of these conditions:** C1 205, C2 61, C3 9, C4 62, C5 15, C6 1, C7 137, C8 121, C9 61, C10 18, C11 9, C12 86, C13 15, C14 24,
C15 1, C16 8, C17 7, C18 2, C19 4, C20 7, C21 3, C22 1.

## Tasks

- [x] Pin what an untouched planner looks like (`Test:` commit), then the failing tests (`Red:`).
- [x] Types, checks, schema and migration, server, rules, runbook, built entry (`Green:`).
- [x] Fault seeding, and the code of before on the new tables.
- [x] The records: the data rules, `backend.md`, the plan, the hub, the DEF registry.
- [ ] Release steps 1 to 6, by the orchestrating session with the owner's yes.

## TDD log

| Step  | Commit    | Command                                                                                                                                                                                                                                          | Result                                                                                                                                       |
| ----- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Test  | `abbe397` | `npx vitest run app/src/planner-backup.test.ts api/planner-save.test.ts`                                                                                                                                                                         | Characterization of an untouched planner (C18). Passes at once (120 passed, 2 skipped); faults S1 and S2 make it fail                        |
| Red   | `12b8b74` | `npx vitest run app/src/lesson-life.test.ts app/src/message-charged.test.ts app/src/counts.test.ts app/src/lesson-lists.test.ts app/src/amounts.test.ts app/src/lesson-value.test.ts app/src/cancel-rule.test.ts app/src/planner-backup.test.ts` | fails with: `calledOff is not a field the planner holds` (599 failed: the steps, the status and the fields do not exist)                     |
| Red   | `12b8b74` | `npx vitest run api/planner-changes.test.ts api/planner-schema.test.ts api/planner-cancel-rule.test.ts api/planner-history.test.ts api/planner-open.test.ts api/planner-life.test.ts`                                                            | fails with: `calledOff is not a field the planner holds` (82 failed; others with `column "called_off" of relation "lessons" does not exist`) |
| Test  | `5116088` | `npx vitest run app/src/message-charged.test.ts api/planner-move-column.test.ts`                                                                                                                                                                 | C6 makes longer lives (still fails, the code comes next); the test of 8.6c takes every migration (passes before and after the change)        |
| Green | `46b9eab` | `npx vitest run app/src/lesson-life.test.ts app/src/message-charged.test.ts app/src/counts.test.ts app/src/lesson-lists.test.ts app/src/amounts.test.ts app/src/lesson-value.test.ts app/src/cancel-rule.test.ts app/src/planner-backup.test.ts` | passes                                                                                                                                       |
| Green | `46b9eab` | `npx vitest run api/planner-changes.test.ts api/planner-schema.test.ts api/planner-cancel-rule.test.ts api/planner-history.test.ts api/planner-open.test.ts api/planner-life.test.ts`                                                            | passes                                                                                                                                       |
| Test  | `bc90913` | `npx vitest run api/planner-cancel-rule.test.ts`                                                                                                                                                                                                 | Two more cases of C16. Passes at once (15); each fails on its own seeded fault (S6, S9)                                                      |

- **The `Test:` commits.** `abbe397` holds characterization tests (C18), written before any code. `5116088` widens the random
  lives of C6, so that every kind of step is met, and repairs the test of 8.6c that stopped at migration `0002`. C6 fails there
  too, because the code comes after it.
- **The seeded faults of C18** are S1 and S2 below.

## Acceptance criteria

No screen changes, so a user can observe only one thing:

- [ ] **Given** the teacher's planner **When** the batch is live **Then** every group, lesson, amount and payment message is as
      before.

For the rules, by component tests:

- [x] **Given** a month of 10 paid lessons **When** the teacher calls one off late **Then** the group is owed 2 lessons, and the
      message still says 10 lessons and the same amount.
- [x] **Given** that month **When** both lessons are given **Then** 11 lessons took place for it, nothing is owed, and the counts
      say "1 late by me" and "1 free".
- [x] **Given** a lesson that the participants call off late **When** she counts it as completed **Then** it is paid and not owed;
      **when** she moves it anyway **then** it is held on the new day and paid once.
- [x] **Given** an owed lesson **When** she says "no longer owed" **Then** nothing is owed, its money counts in "Earned", no
      message changes, and Undo makes it owed again.

## Release steps

**The orchestrating session runs these steps, and only with the owner's yes.** The builder ran nothing on Neon. The form is a
short test case for each step.

**The order is fixed: review, steps 1 to 5, the merge, step 6.** The new code reads the columns on every load. Without them
`open` answers `500` and the teacher cannot use the app.

**Step 1. Read the fingerprint of today** (first on a temporary branch of production, then on production). Keep the values; do
not write counts of real data into a public record.

```sql
select count(*) as lessons,
  count(*) filter (where status not in ('planned', 'completed')) as off_their_day,
  md5(string_agg((to_jsonb(l) - 'called_off' - 'free_for' - 'free_written_off')::text, '|'
    order by l.user_id, l.id)) as fingerprint
from lessons l;
```

- **Expected:** `off_their_day` is 0. No screen could write another state. If it is not 0, go on: the design says what such a
  lesson means, and nothing of it changes.

**Step 2. Run the statements** of `db/migrations/0004_cancel_rule.sql`, exactly as in the file and **in one transaction**:
two checks are dropped and added again, and no save may come in between. First on the temporary branch, then on production.

- **Expected:** no error. The two columns that can be empty and the one with a fixed default need no rewrite of the table. Each
  check and the link read the table once, and a save waits for that moment.
- **If it stops with an error:** the transaction changes nothing. Do not merge.

**Step 3. Read back.** On PGlite, with one invented lesson, the answers were:

```sql
select column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public' and table_name = 'lessons'
  and column_name in ('called_off', 'free_for', 'free_written_off')
order by column_name;
-- called_off, text, YES, null
-- free_for, uuid, YES, null
-- free_written_off, boolean, NO, false

select conname, convalidated, pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid = 'public.lessons'::regclass
  and conname in ('lessons_called_off_check', 'lessons_called_off_status_check', 'lessons_closed_check',
    'lessons_free_for_check', 'lessons_free_for_fk', 'lessons_free_price_check',
    'lessons_free_written_off_check', 'lessons_status_check')
order by conname;
-- 8 rows, each with convalidated = true. The two to read with care:
-- lessons_status_check has 'written_off' in its list
-- lessons_closed_check has status = ANY (ARRAY['completed', 'written_off'])

select indexdef from pg_indexes where indexname = 'lessons_user_free_for_idx';
-- ... USING btree (user_id, free_for)

select count(called_off) as called_off, count(free_for) as free_for,
  count(*) filter (where free_written_off) as free_written_off
from lessons;
-- 0, 0, 0
```

**Step 4. Run step 1 again.**

- **Expected:** the same three values as before, if nobody saved in between.

**Step 5. Use the live app of before once** on the owner's account: open it, add a test group with one lesson date, save, and
delete the group again.

- **Expected:** it saves as always. Then the pull request can merge.

**Step 6. After the merge and the deployment:**

- `GET /api/health` answers with the database.
- The owner's account opens with every group and lesson. Copy one payment message: it is the text of before.
- Save one change and take it back.

**The way back.** Until a screen writes the first new value, `git revert` of the merge is safe, and the columns stay. Do not
drop them: a migration only adds (DM-22). `db/runbooks/restore-planner.sql` needs the columns from this commit on; its head says
what to do on a database without them.

## Exit criteria

- [x] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`, `check:pii`, `test:unit`, `test:e2e` exit 0
      in CI.
- [x] Coverage: every coverage item of C1 to C22 has a passing test (22 / 22 test conditions; the numbers of tests are below).
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row: DEF-092 and DEF-093.
- [x] The migration runs on PGlite and changes no row (C15). The runbook restores a called off lesson and a free one (C19).
- [x] No screen offers a new step. `git diff` has no `.tsx` file.
- [x] Counts: `test:unit` 3,829 passed, 16 skipped (601 passed and 4 skipped more than before); `test:e2e` 545 passed, 11 skipped, as before. No spec changed.

## Confirmation and regression testing

No defect is fixed here. **Impact analysis:**

- **Every load and every save** goes through `store.ts` and `save.ts`. C18 was written before the change and passes unchanged:
  the same text for a lesson in every old state. All older tests of saving, conflicts, moves and history pass unchanged, except
  the one named above.
- **The code of before on the new tables.** The whole unit suite of `978921f` ran with the schema and the migrations of this
  batch: 3,226 passed and 2 failed. The two count the migration files. So the live app works between the migration and the merge.
- **A tab from before the batch** never meets a new field until a screen writes one. After that it refuses a backup file with a
  new field, and a reload helps (the design).
- **The payment message** of an untouched planner: `api/planner-message.test.ts` passes unchanged.

## Fault seeding

60 faults, each put in alone on 2027-01-01. 58 were caught at once. Two survived (S6 and S9), two tests were added for them, and
both are caught now. C18 is proven by S1 and S2.

| Faults                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Caught by               |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| **L, 14 in `lesson-life.ts`:** late is ignored; a move does not say who; the new lesson is charged in the month of its day; a move loses the free link; a free lesson saves the price of the month; undo leaves a field behind (two faults); undo ignores the free lesson; the undo of a write-off gives a planned lesson; a free lesson after any late call-off; a second free lesson; a written off free lesson gets a day; "count as completed" does not say who; a write-off from planned | C1 to C4, C6, C10, C11  |
| **M, 2 in `message.ts`:** a free lesson is charged; a written off lesson is not                                                                                                                                                                                                                                                                                                                                                                                                               | C5, C6, C7, C10         |
| **A, 3 in `amounts.ts`:** the price of the month for a planned free lesson; no value when the number of people is not known; a written off lesson counts as held                                                                                                                                                                                                                                                                                                                              | C9, C10                 |
| **C, 5 in `counts.ts`:** a free lesson among the paid ones; a written off one in "free"; a used up one not in it; a written off lesson waits; a call-off of a free lesson does not count                                                                                                                                                                                                                                                                                                      | C7, C10, C11            |
| **X, 5 in `lesson-lists.ts`:** "Owed" without the lessons on a new day, without the free ones on a day, and without the free ones with no day; a written off lesson reported as cancelled late; a lesson on 1 January 2000 blocks the free lesson                                                                                                                                                                                                                                             | C8, C10, C11            |
| **H, 12 in `changes.ts`:** each rule of one lesson and of a set taken out, one at a time                                                                                                                                                                                                                                                                                                                                                                                                      | C12, C13, C16, C17, C20 |
| **S, 9 in `store.ts` and `save.ts`:** an empty field is sent (two faults); the set check is not run; an update keeps an old column (three); a neutral row keeps a column (three)                                                                                                                                                                                                                                                                                                              | C16, C17, C18           |
| **D, 6 in the migration:** a plain `=` that lets an empty value pass; no check of the price; no index; `cascade`; the old "closed" rule; a statement that changes a row                                                                                                                                                                                                                                                                                                                       | C14, C15                |
| **R, 4 in the runbook:** no `coalesce`; part A keeps who, or the write-off, of now; the link is not restored                                                                                                                                                                                                                                                                                                                                                                                  | C19                     |

## Results

- **2027-01-01, locally:** the three typechecks, `lint`, `format:check` and `check:pii` exit 0. `test:unit`: 3,829 passed, 16 skipped (601 passed and 4 skipped more than before). Before the
  batch it was 3,228 passed and 12 skipped.
- **The pins were checked without their `skip`:** the four tests fail with the messages in the
  [DEF registry](def-registry.md).
- **Random steps of two devices on other seeds** (C10 of 8.8a) met DEF-093 and nothing else: with that defect repaired in the
  test, 2,000 runs on four seeds passed.
- **CI run 53212283614, 2027-01-01, on `d744acb`:** `checks` and `tdd-evidence` passed. `checks` took 9 minutes, in the range of
  the other runs of that evening (7 to 12); the unit suite took 88 seconds of it.
- **Not run locally:** the browser suite. Port 4173 was held by a server of another session, so only CI ran it.
- **Not verified:** nothing was read or run on Neon. That production holds no cancelled, postponed or moved lesson is from the
  records; release step 1 reads it. No browser has used the new steps.

## What later batches must know

- **8.8b, before its first button writes a state:** DEF-092 and DEF-093, with DEF-050, DEF-051, DEF-080 and DEF-081; `App.tsx`
  uses `paymentMessageOf`; `withScreenGroups` uses the step `remove`.
- **8.8b:** a lesson in `freeWithoutDay` can be in `toReschedule` too: two lines, two lessons owed. The free lesson's three steps
  are sent with the id of the lesson that she called off.
- **8.8b:** `lostByCurrency` of `groupDeletionOf` holds the money of written off lessons, and no count names them. The question may
  have to say so.
- **8.9b:** the number of paid lessons is the sum of `paid`. "Late by the participants" and "counted as completed" can name the
  same lesson, on purpose.
- **Phase 9:** a written off lesson has no word for the students yet.

## Merge order and dependencies

Depends on #194. **Deployable: only after release steps 1 to 5.** Then the live site serves as before: no screen writes a new
value. Pull request #193 (batch 10.3) also edits the hub, the plan and the DEF registry, so the second one to merge has small
conflicts there. It has DEF-089 to DEF-091, so this batch starts at DEF-092.
