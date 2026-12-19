# Batch 8.4 — The server saves changes, replaces and deletes the planner

Phase 8 · [Plan home](README.md) · Prev: [8.3](p8-03-tables-and-conversion.md) ·
Next: [8.5](p8-05-browser-side-of-saving.md) · Issue: [#122](https://github.com/denysLystopadskyy/lesson-planner/issues/122) (closed)

**Merged** on 2026-12-18 in [#154](https://github.com/denysLystopadskyy/lesson-planner/pull/154)
at 22:14 UTC as squash commit `8a5da41` (final pull request head `02efbaf`). Issue #122
closed with the merge. Shortened on 2026-12-19; the full page is
`02efbaf:docs/plan/p8-04-saving-routes.md`.

## Goal

The server can save the planner in the tables: `POST /api/planner/changes`
saves changed items, `PUT /api/planner` replaces everything, and
`DELETE /api/planner` deletes everything. Every change keeps the old row in
`row_history`, and a runbook restores one row or everything at a given time.
Production does not use any of it yet: every `/api/planner` route answers
`404` there until batch 8.6.

## What landed

- **Three routes**, mounted only by `createApp({ planner: true })`: `POST /api/planner/changes`,
  `PUT /api/planner`, `DELETE /api/planner`. Production answers `404` for them until batch 8.6.
- **Code:** `shared/planner/changes.ts` (checks, limits), `server/planner/save.ts` (store),
  `db/runbooks/restore-planner.sql` (runbook). The only edit to live code is `server/documents/store.ts`:
  `saveDocument` now calls `saveDocumentIn`. With white space ignored, only the wrapper lines differ.
- **No migration.** Production's schema is not changed.
- **Tests:** `test:unit` 1370 passed and 1 skipped, in 42 files and 1 skipped (CI run `50398073858`
  on `02efbaf`); `test:e2e` 291 passed and 5 skipped (same run).
- **Decisions:** [backend.md](../../.claude/context/backend.md) ("Built in batch 8.4"),
  [data-modeling.md](../../.claude/context/data-modeling.md),
  [storage-data-contract.md](../../.claude/context/storage-data-contract.md), [CLAUDE.md](../../CLAUDE.md).
- **DEF ids:** DEF-046 fixed by the server's check; DEF-047, DEF-048 and DEF-049 stay open.
  DEF-049 is pinned by a skipped test (`api/documents-unstorable-text.test.ts`). **Lesson numbers:** none.

## Existing solutions

Looked at on 2026-12-18. Full list: `02efbaf:docs/plan/p8-04-saving-routes.md`.

- **Version per item:** like HTTP [conditional requests](https://www.rfc-editor.org/rfc/rfc9110) and `baseUpdatedAt`. Chosen.
- **Repeated save:** "already on the server exactly as sent counts as saved". Rejected: an [`Idempotency-Key`](https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/) table.
- **Many rows in one statement:** [`insert … on conflict`](https://www.postgresql.org/docs/current/sql-insert.html#SQL-ON-CONFLICT). Rejected: a data-modifying [`WITH`](https://www.postgresql.org/docs/current/queries-with.html#QUERIES-WITH-MODIFYING).
- **Body size limit:** Hono [`bodyLimit`](https://hono.dev/docs/middleware/builtin/body-limit). Chosen, `413`.
- **Body shape checks:** plain functions. Rejected: [Zod](https://zod.dev) and Valibot (a new dependency; batch 8.5 must run the same checks in the browser).
- **History clean-up:** the design's rule, on each save. Rejected: [`pg_cron`](https://neon.com/docs/extensions/pg_cron), which runs only while the compute is active.
- **Going back to a moment:** a runbook for one user's rows. Rejected: [Neon instant restore](https://neon.com/docs/introduction/branch-restore), which restores every user.

## Design

- **Names:** `ChangesRequest`, `ConflictAnswer`, the checks and the limits are in `shared/planner/changes.ts`.
- **`POST /api/planner/changes`:** `401`, `403`, `500` as for the documents; over 256 KB or 500 changes `413`;
  a bad form `400`; no planner or not opened `409` ("Open the planner first."); `locked` `503`.
  Each change is decided against the **final state** of the request:

| Order | Question                                                                    | Answer                                                         |
| ----- | --------------------------------------------------------------------------- | -------------------------------------------------------------- |
| 1     | A lesson (not a deletion) whose group is gone and not created here?         | conflict `group-deleted`, `current: null`                      |
| 2     | The item is on the server exactly as sent (a deletion: the item is absent)? | saved, nothing written; `updatedAt` as stored (`null` if gone) |
| 3     | `base` is set and the item is gone?                                         | conflict `deleted`, `current: null`                            |
| 4     | The item exists and `base` is not its `updatedAt` (or `base` is `null`)?    | conflict `newer`, `current` as stored                          |
| 5     | An active lesson whose group and day another active lesson holds?           | conflict `day-taken`, `current` is that other lesson           |
| 6     | Otherwise                                                                   | written                                                        |

A conflict gives `409` with every conflict, and nothing is written. A database
rule that refuses gives `409` that names the rule, never `500`.

- **Write order:** old rows to `row_history`; groups and month prices; changed stored lessons become neutral;
  deleted lessons; sent lessons; group deletions; settings and template, then time zone.
- **`PUT /api/planner`:** a `ReplaceRequest` up to 2 MB. A `revision` that is not the stored one gives `409`;
  otherwise every old row goes to `row_history` as `delete` and the body is written as new rows.
- **`DELETE /api/planner`:** deletes every row of the caller in all seven tables, documents included,
  so `open` cannot move the old data again. Takes the lock first; a repeat answers `200` with zero counts.
- **History:** every update or deletion of a group, a lesson or the time zone writes the old row to
  `row_history` in the same transaction. Rows older than 90 days go on each save.
- **Runbook, `db/runbooks/restore-planner.sql`:** part A restores one row; part B restores everything at
  a moment (not older than 90 days). Each part locks the planner row first.
- **DEF-046:** `changes` and `PUT` refuse a `moved_to` to another group, and two lessons that move to one (`400`).
  No database rule, because that needs a migration; batch 8.8 may add one.

## Test conditions

Levels: CT is component testing (a pure module), CIT is component integration
testing (the Hono app or the store with PGlite). All tests are functional and
black-box unless the row says otherwise.

| ID  | Test condition                                                 | Test level | Test type  | Technique                                | Coverage items                                                                                                                                                                                                                                                                                                                             | File                                                      |
| --- | -------------------------------------------------------------- | ---------- | ---------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| C1  | A changes body with a bad form is refused, a good one accepted | CT         | functional | equivalence partitioning                 | 39: 7 valid forms (6 kinds and an empty list), 23 invalid forms, more than 500 changes, the change named by its place; `isTimeZone` 7                                                                                                                                                                                                      | `api/planner-changes.test.ts`                             |
| C2  | Every limit of a group value holds                             | CT         | functional | 3-value BVA and equivalence partitioning | 50: price 8, participants 7, usual minutes 6, position 4, currency 4, name 4, usual times 8, months 6, id 1; a field too many, a field missing                                                                                                                                                                                             | `api/planner-changes.test.ts`                             |
| C3  | The rules of a lesson value hold                               | CT         | functional | decision table testing and 3-value BVA   | 46: 17 rules of the decision table status × still paid × closed and earned × moved to; 29 limits (minutes, start time, date, month, status, time zone, ids, earned)                                                                                                                                                                        | `api/planner-changes.test.ts`                             |
| C4  | What the database cannot hold is a `400`, never a `500`        | CT, CIT    | functional | error guessing                           | 22: 13 in the checks (U+0000, lone surrogates, Infinity, NaN, year 0000, closed time forms, nesting 5,000 levels, an emoji kept, the template) and 9 through the route (not JSON, U+0000, a lone surrogate, nesting 5,000 levels, position 2³¹, 0000-01-01, a day twice, a lesson in a deleted group, a lesson that changes group)         | `api/planner-changes.test.ts`, `api/planner-save.test.ts` |
| C5  | No body ever answers `500`                                     | CIT        | functional | random testing                           | 1 property, 150 bodies (seed 84): random JSON, random lists, and a valid change with one field replaced; random testing has no coverage criterion                                                                                                                                                                                          | `api/planner-save.test.ts`                                |
| C6  | The size limits                                                | CIT        | functional | 2-value BVA                              | 6: 500 and 501 changes; 262,144 and 262,145 bytes; 2,097,152 and 2,097,153 bytes                                                                                                                                                                                                                                                           | `api/planner-save.test.ts`                                |
| C7  | The four two-device cases × keep mine or use saved             | CIT        | functional | decision table testing                   | 11: the 8 rules (15 tests: each case also checks its `409`), plus `group-deleted` before `deleted`, a deletion that meets a newer item, and the time zone and settings                                                                                                                                                                     | `api/planner-save.test.ts`                                |
| C8  | All or nothing                                                 | CIT        | functional | equivalence partitioning                 | 2: a conflict among valid changes; a refusal inside the transaction (a new settings value out of limits)                                                                                                                                                                                                                                   | `api/planner-save.test.ts`                                |
| C9  | The same change sent twice is saved once                       | CIT        | functional | equivalence partitioning                 | 9: a new group, a changed lesson, a deleted lesson, the settings and template, the time zone; `sameValue` 4                                                                                                                                                                                                                                | `api/planner-save.test.ts`                                |
| C10 | A rule of the database that refuses is a `409`, never a `500`  | CIT        | functional | fault injection                          | 1: a fault put into the DEF-046 check lets a request delete a lesson that a saved lesson moves to; `409` names `lessons_moved_to_fk`, nothing is saved                                                                                                                                                                                     | `api/planner-save.test.ts`                                |
| C11 | The writes go in an order the database accepts                 | CIT        | functional | scenario-based testing                   | 10: a move, the undo of a move, a move moved again, a day freed by a cancel, by a deletion and by a move; two moves into each other's days, the undo of a move and a new move into that day, the undo of a move and of a cancel on its day, two lessons that trade days                                                                    | `api/planner-save.test.ts`                                |
| C12 | Deleting a group deletes its lessons and month prices          | CIT        | functional | equivalence partitioning                 | 1: a group with two month prices and three lessons, one moved to another                                                                                                                                                                                                                                                                   | `api/planner-save.test.ts`                                |
| C13 | Every update and deletion keeps the old row                    | CIT        | functional | equivalence partitioning                 | 6: a creation writes none; a group update (with months); a lesson update and deletion; a group deletion with its lessons; the time zone, and a save without it; the settings in `document_versions`                                                                                                                                        | `api/planner-history.test.ts`                             |
| C14 | Versions and the revision move forward                         | CIT        | functional | state transition testing                 | 4: an update gets a later version and the revision rises by one; nothing written, no rise; a clock ahead still moves forward; the time zone's version stays                                                                                                                                                                                | `api/planner-save.test.ts`                                |
| C15 | History older than 90 days is removed on a save                | CIT        | functional | 3-value BVA                              | 6: 89 days, exactly 90 days (kept); 90 days and 1 ms, 91 days (removed); another user's old row kept; a save that writes nothing removes nothing                                                                                                                                                                                           | `api/planner-history.test.ts`                             |
| C16 | The deployed entry answers `404` for the new routes            | CIT        | functional | equivalence partitioning                 | 6: three routes, each with and without a token header. Characterization test (`Test:` commits `9a4fe2d`, `11d629a`); its seeded fault is a build with `planner: true`                                                                                                                                                                      | `api/deployed-entry.test.ts`                              |
| C17 | Every new query is scoped to the caller                        | static     | white-box  | checklist-based testing                  | 48 `sql` templates (the pinned count was 22): 26 new, each scoped                                                                                                                                                                                                                                                                          | `api/documents-scope.test.ts`                             |
| C18 | User B can never read or change user A's rows                  | CIT        | functional | equivalence partitioning                 | 6: B changes A's group, deletes A's lesson, adds a lesson to A's group, moves to A's lesson, creates a group with A's id, replaces and deletes its own planner; each checks A's planner and B's answer                                                                                                                                     | `api/planner-save.test.ts`                                |
| C19 | `PUT` replaces everything, or nothing with an old revision     | CIT        | functional | state transition testing                 | 22: 5 through the route (the right revision, Clear All, an old revision, a body that contradicts itself, settings out of limits) and 17 in `parseReplace`                                                                                                                                                                                  | `api/planner-save.test.ts`                                |
| C20 | `DELETE` removes everything, and `open` then starts empty      | CIT        | functional | state transition testing                 | 2: a moved account with history and documents; nothing to delete                                                                                                                                                                                                                                                                           | `api/planner-save.test.ts`                                |
| C21 | The state of the planner and the caller decide the answer      | CIT        | functional | state transition testing                 | 10: no token and not on the allowlist (3 routes each), no planner (changes, `PUT`), `moved_at` empty, locked                                                                                                                                                                                                                               | `api/planner-save.test.ts`                                |
| C22 | Every route takes the planner row lock first                   | CIT        | white-box  | checklist-based testing                  | 4: changes, `PUT`, `DELETE`, and `DELETE` for an account with no planner row (it makes the row, then locks it). Seeded faults 17 and 31. The lock itself is proven on Postgres 18.7 (Results)                                                                                                                                              | `api/planner-save.test.ts`                                |
| C23 | The runbook restores one row                                   | CIT        | functional | state transition testing                 | 4: an updated lesson, a deleted lesson, a group with its month prices, a history id of another user                                                                                                                                                                                                                                        | `api/planner-history.test.ts`                             |
| C24 | The runbook restores everything at a moment                    | CIT        | functional | state transition testing                 | 7: the file's two parts, placeholders and first statement (the lock); updated, deleted and created rows and the time zone (with rows made and changed after the moment); a moment before the first save; moved lessons with their links; a restore undone by a later part B; a moment without an offset and one older than 90 days refused | `api/planner-history.test.ts`                             |
| C25 | A move points to one lesson of the same group (DEF-046)        | CIT        | functional | equivalence partitioning                 | 3 through the route (another group, two moves in one request, a target already used) and 2 in `parseReplace`                                                                                                                                                                                                                               | `api/planner-save.test.ts`                                |
| C26 | The documents API and `open` answer as before                  | CIT        | functional | regression testing                       | existing files                                                                                                                                                                                                                                                                                                                             | existing files                                            |

Coverage items in total: 39 + 50 + 46 + 22 + 1 + 6 + 11 + 2 + 9 + 1 + 10 + 1 +
6 + 4 + 6 + 6 + 48 + 6 + 22 + 2 + 10 + 4 + 4 + 7 + 5 = 328. C26 is the
regression suites. Three conditions grew while writing the tests: C1 took the
time zone check, C9 the normal form `sameValue`, and C19 the checks of
`parseReplace`. Fault seeding after Green added one test and extended
another (C14, a clock ahead; C24, rows made and changed after the moment).
The final review added C4, C11, C22 and C24 cases and changed C10 to fault
injection (see "Final review").

## TDD log

C16 is a characterization test (testing.md §1.5): it passes before the code,
so it is in the `Test:` commits `9a4fe2d` and `11d629a` and has no Red row. Its
seeded fault is row 18 of the fault seeding table.

| Step  | Commit    | Command                                      | Result                                                     |
| ----- | --------- | -------------------------------------------- | ---------------------------------------------------------- |
| Red   | `e49475c` | `npx vitest run api/planner-changes.test.ts` | fails with: `Error: not implemented`                       |
| Red   | `e49475c` | `npx vitest run api/planner-save.test.ts`    | fails with: `AssertionError: expected 404 to be 200`       |
| Red   | `e49475c` | `npx vitest run api/planner-history.test.ts` | fails with: `Error: not implemented`                       |
| Red   | `e49475c` | `npx vitest run api/documents-scope.test.ts` | fails with: `to have a length of 46 but got 22`            |
| Green | `bd684e0` | `npm run test:unit`                          | passes: 42 files, 1357 tests                               |
| Red   | `2e4b975` | `npx vitest run api/planner-changes.test.ts` | fails with: `RangeError: Maximum call stack size exceeded` |
| Red   | `2e4b975` | `npx vitest run api/planner-save.test.ts`    | fails with: `expected 409 to be 200`                       |
| Red   | `2e4b975` | `npx vitest run api/planner-history.test.ts` | fails with: `instead of rejecting`                         |
| Green | `2d5ca57` | `npm run test:unit`                          | passes: 42 files and 1 skipped, 1370 tests and 1 skipped   |

- At the Red commit the route tests answer `404`, because the routes are not
  mounted; the pure checks and the store throw `not implemented`; the runbook
  is an empty file with its two markers.
- The Green commit also reformats `api/planner-save.test.ts` (Prettier only;
  no test changes). The scope count was planned as 46 before the code and is
  46 after it.
- The `Test:` commit `ac4670d` adds one test and extends another after Green,
  found by fault seeding (rows 20, 21 and 24). They pass on the Green code;
  the seeded faults fail them.
- The second cycle (`2e4b975`, `2d5ca57`) answers the final review. The Green
  commit also moves the scope checklist from 46 to 48 queries: the neutral
  update and `DELETE`'s insert are new. `4b63b54` merges `main` (batch 7.6)
  between the two cycles.
- `api/documents-unstorable-text.test.ts` pins DEF-049 with `it.skip`. With
  the flag removed it fails with `expected 500 to be 400`.

## Fault seeding

Each defect was put into the code by a script, the named files ran, and the
code was restored (2026-12-18). The results are at `2d5ca57` unless the row
says otherwise; the first run was at `bd684e0`. 31 faults: 28 caught at the
final head, 2 belong to code that was replaced, and 1 is an equivalent change.

| #   | Defect put in on purpose                                               | Result                                                                                                                                                     |
| --- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | No version check: an old base is written over a newer item             | caught: 6 of 81 fail in `planner-save` (C7)                                                                                                                |
| 2   | No "already saved": a repeated change is a conflict                    | caught: 6 fail (C9)                                                                                                                                        |
| 3   | Conflicts do not stop the writes                                       | caught: 18 fail (C7, C8, C18)                                                                                                                              |
| 4   | The revision rises when nothing is written                             | caught: 6 fail (C9, C14)                                                                                                                                   |
| 5   | No history row for a lesson update                                     | caught: 11 of 19 fail in `planner-history` (C13, C23, C24). At `bd684e0` the first script did not remove the call; fixed                                   |
| 6   | A group's history row without its month prices                         | caught: 4 fail (C13, C23, C24)                                                                                                                             |
| 7   | The clean-up removes a version exactly 90 days old (`<=` for `<`)      | caught: 1 fails (C15)                                                                                                                                      |
| 8   | The clean-up is not scoped to the user                                 | caught: 1 fails in `planner-history` (C15) and 1 in `documents-scope` (C17)                                                                                |
| 9   | (at `bd684e0`) Moved lessons written before the new lesson of the move | caught then: 13 fail. That write order was replaced in `2d5ca57`; rows 25 and 26 seed the new one                                                          |
| 10  | (at `bd684e0`) Every lesson deletion done early                        | caught then: 2 fail. Replaced in `2d5ca57`, as row 9                                                                                                       |
| 11  | No `day-taken` check: the database refuses instead                     | caught: 1 fails (C7 R5)                                                                                                                                    |
| 12  | No `group-deleted` check: the database refuses instead                 | caught: 3 fail (C7 R7, C18)                                                                                                                                |
| 13  | DEF-046 not checked                                                    | caught: 4 fail (C18, C25)                                                                                                                                  |
| 14  | A lone surrogate accepted                                              | caught: 3 of 169 fail in `planner-changes` (C4) and 1 in `planner-save` (C4)                                                                               |
| 15  | A position above 2,147,483,647 accepted                                | caught: 1 fails in each of `planner-changes` (C2) and `planner-save` (C4)                                                                                  |
| 16  | `DELETE` leaves the documents                                          | caught: 1 fails (C20)                                                                                                                                      |
| 17  | No `for update` on the `planners` row                                  | caught: 4 fail (C22). The same fault on Postgres 18.7 loses an update (Results)                                                                            |
| 18  | The deployed entry built with `planner: true` (C16's fault)            | caught at `ac4670d`: 8 of 21 fail in `deployed-entry` (C16, and 8.3's two)                                                                                 |
| 19  | A database refusal not turned into a `409`                             | caught: 1 fails (C10)                                                                                                                                      |
| 20  | A version from the clock alone, not past the old one                   | caught: 1 fails (C14, a clock ahead). **Not caught at `bd684e0`**; the test was added in `ac4670d`                                                         |
| 21  | Runbook part B keeps lessons created after the moment                  | caught: 6 fail (C24). **Not caught at `bd684e0`**; the case was added in `ac4670d`                                                                         |
| 22  | A lesson may move to another group                                     | caught: 1 fails (C4)                                                                                                                                       |
| 23  | Runbook part A does not keep the row it replaces                       | caught: 5 fail (C23, C24)                                                                                                                                  |
| 24  | Runbook part B keeps groups created after the moment                   | caught: 1 fails (C24)                                                                                                                                      |
| 25  | No neutral rows: the stored lessons keep their days and links          | caught: 7 fail (C10, C11)                                                                                                                                  |
| 26  | Every sent lesson written before the deletions                         | **not caught**: 81 of 81 pass. An equivalent change: once the stored lessons are neutral, a deleted lesson holds no day and no link, so this order is free |
| 27  | No depth limit in the checks                                           | caught: 1 fails in each of `planner-changes` and `planner-save` (C4)                                                                                       |
| 28  | The runbook without its planner row lock                               | caught: 1 fails (the file test)                                                                                                                            |
| 29  | The runbook inserts a restored group with its old `created_at`         | caught: 1 fails (C24, a restore undone)                                                                                                                    |
| 30  | The runbook accepts a moment older than 90 days                        | caught: 1 fails (C24)                                                                                                                                      |
| 31  | `DELETE` counts the row it made for an account with no planner         | caught: 2 fail (C20, C22)                                                                                                                                  |

## Results

- **CI on `02efbaf`** (run `50398073858`): `checks` and `tdd-evidence` green; `checks` took 4 min 21 s.
- **CI on `main` for `8a5da41`** (run `50399546211`): passed.
- **Production**, just before and after the merge (planning session; fifteen requests, the same answers): documents `401`
  with and without a made-up token; `404` for an unknown API path, the test sign-in path, the test-only route and the
  four planner routes, each with and without a token header; the page `200` with the same script name. `/api/health` reported `8a5da41` five times, database working.
- **The row lock on Postgres 18.7** (owner's yes, "Yes, local Docker (Recommended)", batch 8.4 session record, 21:29 UTC).
  With the lock, a second save waits and answers `409 newer`. Without `for update` (fault 17), the second save
  answers `200` and the first is lost without a conflict. The script is in the planning session's notes, for batch 8.6.
- **Neon:** preview branch `br-mute-scene-b1k94duf` of #154 was not deleted.
  It still existed on 2026-12-19 (the planning session listed the branches:
  `production` and this one). The owner was asked on 2026-12-18 and had not
  answered by 2026-12-19. A Neon write needs the owner's yes.
- **No Neon or Vercel write.**

## Final review

A review of the whole branch at `b48e350` on the strongest model available to
this session (Opus 5.5, 2026-12-18) found no high finding. It ran probes on
PGlite with the real code and found sound: the order of the conflict rules, the
"already saved" rule (it cannot hide a lost change), all or nothing, every
accepted value against the column types, the scope of every query, and the
counts on this page. Its fixes are the second TDD cycle (`2e4b975`, `2d5ca57`).

| #   | Finding                                                                                                                                                        | Level  | What was done                                                                                                                             |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | The write order refused valid requests: the undo of a move with a new move into the same day, the undo of a move and of a cancel, two lessons that trade days  | medium | Fixed: stored lessons that change become neutral first, then one delete and one write (C11, four new cases; C10 now uses fault injection) |
| 2   | The runbook took no planner row lock, so a save between keeping a row and replacing it could be lost                                                           | medium | Fixed: each part locks the row first (C24, the file test)                                                                                 |
| 3   | A restore could not be undone: inserted rows kept their old `created_at`                                                                                       | medium | Fixed: an inserted row gets a new `created_at` (C24, a new case)                                                                          |
| 4   | A value nested about 5,000 levels deep made the checks overflow the stack: a `500`                                                                             | low    | Fixed: values deeper than 8 levels are refused (C4, two new cases)                                                                        |
| 5   | Part B at a moment inside one save restores a state that never existed, because each statement reads the clock                                                 | low    | Kept. The window is a few milliseconds and a maintainer names moments in minutes. Recorded here                                           |
| 6   | Part B accepted a moment older than 90 days, or one without an offset                                                                                          | low    | Fixed: both are refused (C24, two new cases)                                                                                              |
| 7   | Part A can write back a move that breaks DEF-046                                                                                                               | low    | Kept: the runbook's header tells the maintainer what to check after part A                                                                |
| 8   | When no settings or template row exists, a first save of it through the old documents route during a planner save made a `400`                                 | low    | Fixed by reading: a `409` conflict with the saved value. Not tested: PGlite cannot run the two saves at once. The old route goes in 8.6   |
| 9   | `DELETE` took no lock for an account with no planner row, so a first `open` at the same moment could move the old document after the delete                    | low    | Fixed: `DELETE` makes the row and locks it (C22, a new case)                                                                              |
| 10  | A group deleted on an older device deletes lessons that another device added to it, with no conflict                                                           | low    | **A question for the owner.** The design table has no case for it. Not changed; see below                                                 |
| 11  | Records: DEF-046 "stays open" on the page but "fixed" in the registry; the C2 breakdown; the C2 test titles; `ac4670d` adds one test, not two; the 8.3 hub row | low    | Fixed on this page and in the tests; the hub row came with the merge of `main`                                                            |

**Finding 10, for the owner.** A group delete names the group's version, not
its lessons. If the phone adds a lesson to a group and the laptop then deletes
the group from an older screen, the delete succeeds and the new lesson goes
with it (into `row_history`). The runbook can bring it back. A stricter rule
would make a delete a conflict when the group has a lesson the deleting device
has not seen. That needs the browser to send what it knows (batch 8.5) and a
fifth row in the design's table.

**Decided 2026-12-19:** the owner chose "Make it a conflict". Batch 8.5 builds it
(see the [8.5 page](p8-05-browser-side-of-saving.md)).

## Still open

- **Not verified:** a signed-in save on production after this merge, so acceptance criterion 1 ("she opens, edits and saves exactly as before") is not verified. Also two `open` calls at the same time.
- **DEF-047** (`open` reads without a lock) for batch 8.6; **DEF-048** and **DEF-049** stay open.
- **Finding 10** (the owner decided "Make it a conflict" on 2026-12-19): batch 8.5 builds it, see the [8.5 page](p8-05-browser-side-of-saving.md).

## Merge order and dependencies

Depends on 8.3, merged. Batch 7.6 merges before this batch. Deployable: yes.
The deployed entry mounts no planner route, so the live site serves exactly as
before. No migration.

The pull request description ends with `Closes #122`.
