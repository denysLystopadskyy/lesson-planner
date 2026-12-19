# Batch 8.6a — The server is ready for the move, not switched on

Phase 8 · [Plan home](README.md) · Prev: [8.5](p8-05-browser-side-of-saving.md) ·
Next: 8.6b, the switch (not written yet) · Issue:
[#124](https://github.com/denysLystopadskyy/lesson-planner/issues/124) (stays open for 8.6b)

## Goal

The server half of the switch exists and is proven, while production still
mounts no planner route. After this batch: an old documents route answers
`410` for an account whose planner has moved; a document save at the moment
of the move is never left behind (DEF-047); a tested runbook takes a planner
back to the old document; and a script rehearses the move on a copy of
production. Nothing changes for the teacher: no account has moved
(production holds no `planners` row, read on 2026-12-19), and the deployed
entry still uses `planner: false`.

**Why a split.** Batch 8.6 was too large for one pull request: the app
switch alone changes the store, the save loop, five screens and about 23
browser specs that read or seed through `/api/documents`. The building
session proposed the split; the owner chose it on 2026-12-19, in chat
("Split in two"). This batch, 8.6a, is the half that can ship inert. Batch
8.6b is the switch: `planner: true`, the app, the browser tests, the
rehearsal on release day and the release-day list. The plan's section 8.6
says which item went where.

## Test basis

- The [plan](../superpowers/plans/2026-12-17-lesson-tracking.md), section 8.6,
  and the [design](../superpowers/specs/2026-12-17-lessons-and-week-view-design.md):
  "Outdated open tabs", "Moving her data", "Going back", "The payment message".
- [Issue #124](https://github.com/denysLystopadskyy/lesson-planner/issues/124) and
  its comments: DEF-047 needs **both** remedies and the case with no `data`
  row; two `open` calls on a real Postgres; the default currency.
- The [DEF registry](def-registry.md): DEF-047 and DEF-056.
- The code that exists: `server/planner/open.ts` (8.3), `server/planner/save.ts`
  (8.4), `server/documents/` (6.1 to DEF-049), and `restore-planner.sql` as
  the model of a runbook.
- **Owner decisions in this batch's chat (2026-12-19):** "Postpone backups as
  post steps in our plan" (given earlier, recorded in the first commit);
  the Docker image `postgres:18` may be downloaded for the proof ("Yes,
  download it"); the default-currency notice ("Accepted", below); "Split in
  two"; the Neon rehearsal branch "Later, on release day".

## Existing solutions

Looked at on 2026-12-19, before writing our own code.

- **Retiring routes.** HTTP `410 Gone` means the resource is gone on purpose
  and for good ([RFC 9110, 15.5.11](https://www.rfc-editor.org/rfc/rfc9110#name-410-gone)).
  A redirect does not fit: the old app sends `PUT` with its own body, not a
  page request. **Chosen: `410` with a message to reload**, as the design
  says, decided per account (only a moved account is refused). The old app
  already treats every `4xx` except `401` as "refused, keep the text"
  (`isRetryable` in `app/src/documents-api.ts`), so an old tab stops saving
  and keeps her edit on screen.
- **Two transactions that must not overlap, when one may find no row to
  lock.** Postgres locks rows that exist; an insert of another transaction
  is invisible until it commits ([explicit locking](https://www.postgresql.org/docs/18/explicit-locking.html)).
  Two known patterns: an advisory lock keyed on the account
  ([advisory locks](https://www.postgresql.org/docs/18/explicit-locking.html#ADVISORY-LOCKS),
  `pg_advisory_xact_lock` is released at the end of the transaction), or
  `SERIALIZABLE` with retries ([transaction isolation](https://www.postgresql.org/docs/18/transaction-iso.html)).
  **Chosen: `pg_advisory_xact_lock(hashtextextended('planner-move:' || user, 0))`**
  in `open` (when it moves) and in every old route that writes. Serializable
  would need a retry loop in two routes and in the old app's answer. The
  row locks the issue asked for (`for share` in `open`, the row lock before
  the `moved_at` check) are kept too; the proof shows what each one guards.
- **Returning from a data move.** The expand and contract pattern keeps the old
  store readable until the new one is proven
  ([Martin Fowler, parallel change](https://martinfowler.com/bliki/ParallelChange.html)).
  The design already follows it: the old document is never changed by the
  move. **Chosen: a SQL runbook**, as `restore-planner.sql` (8.4): it writes the
  old document from the rows, keeps every row in `row_history`, and locks the
  planner. Neon's [instant restore](https://neon.com/docs/introduction/branch-restore)
  was rejected: it restores every user, and it loses every save made since.
- **Proving a lock.** The method of batch 8.4's lock proof (kept outside the
  repository): two connections to a real Postgres, one transaction slowed in
  the middle. Reused here, as `scripts/proofs/move-lock-proof.mts`.

## What changes on the live path

Production runs the old documents routes today. This batch adds these
statements to them, and nothing else (the planning session reads this path
line by line before the merge):

| Route                                                                     | Added, in this order                                                                                                                                                                                                                                                                                                                                                          | Where                                   |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| `GET /api/documents`                                                      | 1. `select moved_at is not null as moved from planners where user_id = $1` (a plain read, no transaction, no lock), before the read of the documents. If true: `410`                                                                                                                                                                                                          | `routes.ts`, `moved.ts`                 |
| `PUT /api/documents/:key` (the body is read and checked first, as before) | Inside the save's transaction, before the unchanged `saveDocumentIn`: 1. `select pg_advisory_xact_lock(hashtextextended('planner-move:' \|\| $1, 0))`; 2. the document's own `select … for update` (the same statement `saveDocumentIn` runs first, run once more so that the row lock is held before step 3); 3. the read of `moved_at` as for GET. If true: no write, `410` | `store.ts` (`saveDocument`), `moved.ts` |
| `DELETE /api/documents`                                                   | Inside its transaction, before the two deletes: 1. the advisory lock; 2. the read of `moved_at`. If true: nothing deleted, `410`                                                                                                                                                                                                                                              | `routes.ts`, `moved.ts`                 |

The lock is `pg_advisory_xact_lock`, the transaction kind: it is released
when the transaction ends, so it is safe behind Neon's pooled connection
(PgBouncer in transaction mode, [backend.md](../../.claude/context/backend.md)).
A session lock would stay with a pooled server connection; none is used.
`open` (not mounted in production) adds the same lock before it moves, and
`for share` on its read of the old documents.

**Why the locks cannot deadlock.** There are three kinds of lock, and every
transaction that takes more than one takes them in this order: (1) the
`planners` row (`open`, `changes`, `PUT /api/planner`, `DELETE /api/planner`;
`open` and the delete also through their `insert … on conflict`), (2) the move
lock (`open` when it moves, and the old routes that write), (3) a `documents`
row (the old save `for update`, `open` `for share`, the planner saves through
`saveDocumentIn`, the deletes). The old routes never take (1): their read of
`moved_at` is a plain `select`. The planner routes never take (2). A cycle
would need a transaction that holds a `documents` row while it waits for a
`planners` row or the move lock; the planner routes take (1) before any
`documents` row, and the old routes take (2) before theirs. So every wait
points from a lower kind to a higher one, and no cycle can form. C2 ran the
two writers against each other on Postgres 18.7 without a deadlock.

## Product risks

The risks are the design's proposals; the owner has not rated them.

| Risk                                | Likelihood | Impact | Risk level | Effect on testing                                                                     |
| ----------------------------------- | ---------- | ------ | ---------- | ------------------------------------------------------------------------------------- |
| R10 The move changes or loses data  | low        | high   | high       | Every message compared before and after (C4); a save during the move, proven (C2)     |
| R11 An outdated tab writes old data | medium     | high   | high       | State transitions of the account for every old route (C1)                             |
| R14 The way back loses a change     | low        | high   | high       | The runbook run on PGlite: move, change, go back, compare, move again (C3)            |
| R1 A payment message is wrong       | low        | high   | high       | Metamorphic testing on fixtures and random planners (C4); the rehearsal compares them |

## Entry criteria

- [x] 8.3, 8.4 and 8.5 are merged (#151, #154, #155); `main` at `d89a6c2`.
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships:
      nothing here needs the app or a release day.

## Test conditions

Levels: CT is component testing (pure modules), CIT is component integration
testing (the Hono app on PGlite, or the server code on a real Postgres).
All tests are functional and black-box unless the row says otherwise.

| ID  | Test condition                                                                                   | Test level  | Test type  | Technique                                                                            | Coverage items                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | File                                                        |
| --- | ------------------------------------------------------------------------------------------------ | ----------- | ---------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| C1  | The old routes follow the account's state                                                        | CIT         | functional | state transition testing                                                             | 11: not moved (GET, PUT, DELETE work); moved: GET 410, PUT of each of the three keys 410 and nothing written (3), a first PUT with no row 410, DELETE 410 and nothing deleted; moved with no `data` row; returned (the old routes work again); another user's move; the planner's own save of the settings and template still works                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `api/documents-moved.test.ts`                               |
| C2  | A save at the moment of the move, two moves at once, and the lock order, on a real Postgres      | CIT         | functional | scenario-based testing, with seeded faults                                           | 7 scenarios: S1 to S5 show the locks (with them all hold; seeded runs without each kind and without all lose the save in S2 to S5); S6 and S7 show the lock order (no deadlock) and hold without any lock                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `scripts/proofs/move-lock-proof.mts` (run by hand, Results) |
| C3  | The way back: move, change, go back, compare, move again, and what it refuses                    | CIT         | functional | scenario-based testing, state transitions; equivalence partitioning for the refusals | 18: two files, one transaction each, one placeholder; the whole return file leaves the planner locked; the document written from the tables (messages equal); the old document kept as a version; rows removed and kept in history, the planner locked; locked: `open` 503, old routes 200; the reopen file and the move again (new ids, equal); another user untouched; the default template; refused, one case per clause: a time, completed, 90 minutes, charged in another month, participants, a usual time, a usual length of 90; not moved; a refusal does not name the user                                                                                                                                                                                                                                          | `api/return-runbook.test.ts`                                |
| C4  | Every payment message is the same after the move                                                 | CT          | functional | metamorphic testing                                                                  | 6: the three fixtures; a group with no currency; 300 random planners × 2 currencies; that the fixtures hold messages. Two templates each                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `api/move-messages.test.ts`                                 |
| C5  | Every query stays scoped to the caller                                                           | static      | white-box  | checklist-based testing                                                              | 49 (48 + `hasMoved`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `api/documents-scope.test.ts`                               |
| C6  | The rehearsal says "not equal" when the move is wrong                                            | CIT         | functional | scenario-based testing, with a seeded fault                                          | 2 runs on a local Postgres 18.7: the stored fixtures (all equal); a wrong default currency seeded (not equal)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `scripts/rehearse-move.mts` (run by hand, Results)          |
| C9  | The rehearsal runs only on the named branch, its errors show no data, and nothing compared fails | CT          | functional | equivalence partitioning                                                             | 39: allowed (the named branch pooled, direct, in capitals; with `channel_binding`; a local container named localhost); refused (no string, empty, production pooled, direct, in capitals, its pooler in capitals, percent-encoded, a `host` or `hostaddr` parameter, no host, production not named, the branch not named, another branch, the branch named as production, not an endpoint id, no flag, a pasted psql command, not a postgres URL, the branch's label on another domain, the branch's label before production's host, a percent sign in the host, an `options`, `port` or `sslrootcert` parameter, localhost named and another host); no refusal repeats the string; an error's name and SQLSTATE, also from its cause, no code, not an error; the verdict (all equal, not all equal, no account, no message) | `api/rehearsal-guard.test.ts`                               |
| C8  | An account with no `planners` row gets today's answers from the deployed app                     | CIT         | functional | equivalence partitioning                                                             | 13: GET empty; PUT 200 (first, right base); PUT 409 (old base; a base and no row); PUT 400 (body, key; a price out of limits); PUT 413 (body; declared length); GET with bodies; DELETE 200 (with counts; empty account); no token 401 on each route; `open` 404. Each also checks that no `planners` row is left                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `api/documents-unmoved.test.ts`                             |
| C7  | Everything else answers as before                                                                | CIT, system | functional | regression testing                                                                   | the existing unit and browser suites                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | existing files                                              |

## Tasks

- [x] First commit: the record of the owner's decision to postpone backups (7.7).
- [x] C4 as a `Test:` commit (it describes the conversion of 8.3).
- [x] Red: C1 and C3. Green: `server/documents/moved.ts`, the move lock in
      `open` and in the old routes, `for share`, the runbook.
- [x] C2: the proof on a local Postgres (owner's yes for the image).
- [x] C6: the rehearsal script, tried locally.
- [x] Fault seeding, the records, the two closed pages (7.6a and DEF-049).
- [x] C8, the characterization of the live routes (planning session's condition).
- [x] The final review (below), and its fixes as a second TDD cycle.
- [x] The scoped reviews of the fixes (below), four rounds; the fourth was
      the last by the planning session's stop rule.

## TDD log

C4 is a characterization test (testing.md §1.5): the conversion it checks is
batch 8.3's, so it passes before and after; its seeded faults are F14 and
F16. C8 is one too, asked for by the planning session: it was run at
`bebdd2d`, before the server change (8 passed, in a throwaway worktree), and
passes at the head; its seeded faults are F1 to F3 and F5 seen from the
other side (an account with no `planners` row must never get `410`). C2 and C6 are scripts a person runs; their evidence is in Results.

| Step     | Commit    | Command                                      | Result                                                                                                |
| -------- | --------- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Red      | `bebdd2d` | `npx vitest run api/documents-moved.test.ts` | fails with: `expected 200 to be 410`                                                                  |
| Red      | `bebdd2d` | `npx vitest run api/return-runbook.test.ts`  | fails with: `expected '-- PART A\n\n' to contain 'begin;'`                                            |
| Green    | `20f672b` | `npm run test:unit`                          | passes                                                                                                |
| Red      | `40c2da4` | `npx vitest run api/return-runbook.test.ts`  | fails with: `expected { moved: false, locked: false } to deeply equal { moved: false, locked: true }` |
| Red      | `40c2da4` | `npx vitest run api/rehearsal-guard.test.ts` | fails with: `Error: not implemented`                                                                  |
| Green    | `3b93e3c` | `npm run test:unit`                          | passes                                                                                                |
| Red      | `8f2f8d3` | `npx vitest run api/rehearsal-guard.test.ts` | fails with: `expected null to deeply equal Any<String>`                                               |
| Green    | `afac2c7` | `npm run test:unit`                          | passes                                                                                                |
| Red      | `08a15ba` | `npx vitest run api/rehearsal-guard.test.ts` | fails with: `expected null to deeply equal Any<String>`                                               |
| Green    | `6ae6bdb` | `npm run test:unit`                          | passes                                                                                                |
| Refactor | `d6ec040` | `npx vitest run api/rehearsal-guard.test.ts` | passes                                                                                                |

- At Red, 4 of the 11 tests of C1 pass: they describe what must stay true
  (an account that has not moved, a returned account, another user, the
  planner's own save). 1 of the 11 tests of C3 passes ("another user's rows
  are not touched"), for the same reason. The Red commit holds an empty
  runbook (two part markers), so C3 fails on its assertions, not on a
  missing file.
- **The second cycle** answers the final review (below). At Red `40c2da4`, 12
  of the 18 tests of C3 pass: the refusal clauses that already worked, each
  now with its own case (finding 7), and the round trip. The 6 that fail are
  the new behaviour: the whole file leaves the planner locked, the reopen file
  holds part B, the charged month is refused, and a refusal does not name the
  user. The Red commit holds stubs (`reopen-after-return.sql` with a comment,
  `rehearsal-guard.mts` that throws). So C3 fails on its assertions, but all
  16 tests of C9 at that commit fail by the stub's thrown "not implemented",
  not on an assertion (scoped review, finding 4).
- **The third cycle** answers the scoped review (findings 1 and 2). Red
  `8f2f8d3` changes the guard's signature only (the branch is not read yet)
  and stubs `verdict`: 11 of the 29 tests of C9 fail, 8 on their assertions
  and the 3 of `verdict` by the stub. **A test added in a Green commit,
  recorded:** `afac2c7` added the case "`localhost` allowed" together with
  its code, with no Red. No §1.5 exception fits; fault F33 shows that the
  test fails without the code (third scoped review, finding 4).
- **The fourth cycle** answers the third scoped review (findings 1, 2, 3
  and 7). Red `08a15ba` changes `verdict`'s signature only (the count of
  messages): 9 of the 39 tests of C9 fail, all on their assertions. Green
  `6ae6bdb` makes the guard an allowlist. Refactor `d6ec040` removes a check
  that the patterns make dead (F37).
- **A test fixed in a Green commit, recorded.** `api/documents-unmoved.test.ts`
  (C8, `57caada`) did not pass `typecheck:api`: `app.request` may answer
  without a promise. `3b93e3c` wraps it in `Promise.resolve`; the assertions
  did not change.

## Acceptance criteria

- [x] **Given** an account whose planner has moved, **when** an old tab
      saves, reads or deletes through `/api/documents`, **then** it gets `410`
      with "Reload the page", and nothing in the account changes.
- [x] **Given** an old tab that saves at the very moment of the move,
      **when** both finish, **then** the save is either in the moved planner or
      refused with `410`, never only in the old document.
- [x] **Given** a moved planner with changes, **when** a maintainer runs
      `db/runbooks/return-to-documents.sql`, **then** the old document holds the same
      groups, dates, month prices and payment messages, and the old version of
      the app shows them.
- [x] **Given** an account that has not moved, **when** the old app saves,
      **then** it saves as before.

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI. (Local results below;
      CI not waited for.)
- [x] Coverage: 94 / 94 coverage items: C1 11, C3 18, C4 6, C8 13, C9 39,
      and C2's 7 scenarios (run by hand); C5 49 / 49; C6 2 / 2.
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row or an explanation on this page.
- [x] Counts (local, `10294d4`): `test:unit` 1665 passed and 12 skipped,
      `test:e2e` 291 passed and 5 skipped.

## Confirmation and regression testing

- **Impact analysis.** The old routes gained one read (`hasMoved`) and, for a
  write, the move lock. For an account with no `planners` row (all accounts on
  production today) the answers are the same as before: C1's first case, and
  the existing suites `api/documents.test.ts`, `api/documents-unstorable-text.test.ts`
  and the browser specs that save through `/api/documents`. `open` takes the
  move lock only when it moves; `api/planner-open.test.ts` covers it.
- **Confirmation testing of DEF-047.** The registry said no test could
  describe it on PGlite. C2 is that test, on Postgres 18.7.
- The saving routes of 8.4 call `saveDocumentIn`, which has no move check on
  purpose: after the move they are the only writers of the settings and the
  template (C1, last case; fault F4 shows a check there would refuse them).

## Fault seeding

Each defect was put into the code by a script, the named test files ran
(`documents-moved`, `return-runbook`, `move-messages`, `documents`,
`planner-open`, `planner-save`), and the code was restored. Run on
2026-12-19 at `707433b` (F1 to F16), `57caada` (F17, F18, with
`documents-unmoved` in the run) and `3b93e3c` (F19 to F28, with
`return-runbook` and `rehearsal-guard`) and `5052ad6` (F29 to F32, with
`rehearsal-guard`), and at `6ae6bdb` F33 to F38 (with `rehearsal-guard` and
`documents-unmoved`), with F17 run again there. 38 faults: 37 caught; F37
was not caught because the check it removed was dead, and that check was
removed in `d6ec040`. The proof's and the
rehearsal's faults are in Results.

| #         | Defect put in on purpose                                                   | Result                                                                                                                                        |
| --------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| F1        | `GET /api/documents` does not check the move                               | caught: 2 fail (C1)                                                                                                                           |
| F2        | The old save does not check the move                                       | caught: 5 fail (C1)                                                                                                                           |
| F3        | `DELETE /api/documents` does not check the move                            | caught: 1 fails (C1)                                                                                                                          |
| F4        | The move check in `saveDocumentIn`, so the planner's own saves are refused | caught: 12 fail (C1, 8.4's `planner-save`)                                                                                                    |
| F5        | `hasMoved` reads the opposite (`moved_at is null`)                         | caught: 9 fail (C1, C3)                                                                                                                       |
| F6        | The runbook writes the groups in reverse order                             | caught: 2 fail (C3)                                                                                                                           |
| F7        | The runbook does not set `locked`                                          | caught: 2 fail (C3)                                                                                                                           |
| F8        | The runbook keeps no lesson in `row_history`                               | caught: 1 fails (C3)                                                                                                                          |
| F9        | The runbook puts every date of a group in every month row                  | caught: 3 fail (C3)                                                                                                                           |
| F10       | The runbook writes a month price ten times too large                       | caught: 3 fail (C3)                                                                                                                           |
| F11       | The runbook does not refuse a group with participants                      | caught: 1 fails (C3)                                                                                                                          |
| F12       | The runbook keeps no version of the old document                           | caught: 1 fails (C3)                                                                                                                          |
| F13       | The runbook does not clear `moved_at`                                      | caught: 3 fail (C3)                                                                                                                           |
| F14       | The conversion writes a month price one minor unit too high                | caught: 25 fail (C1, C3, C4, 8.3's `planner-open`)                                                                                            |
| F15       | The runbook does not refuse a planner that has not moved                   | caught: 10 fail (C3)                                                                                                                          |
| F16       | The move writes the wrong default currency into a group that has none      | caught: 2 fail (C4)                                                                                                                           |
| F17       | `hasMoved` treats an account with no `planners` row as moved               | caught: 65 fail (C8, C1, 6.1's `documents`)                                                                                                   |
| F18       | The old save leaves a `planners` row behind                                | caught: 4 fail (C8)                                                                                                                           |
| F19       | The return does not refuse a lesson charged in another month               | caught: 1 fails (C3)                                                                                                                          |
| F20       | The return does not refuse a lesson that is not planned                    | caught: 1 fails (C3)                                                                                                                          |
| F21       | The return does not refuse a lesson that is not 60 minutes                 | caught: 1 fails (C3)                                                                                                                          |
| F22       | The return does not refuse a group with usual times                        | caught: 1 fails (C3)                                                                                                                          |
| F23       | The return does not refuse a group with another usual length               | caught: 1 fails (C3)                                                                                                                          |
| F24       | A refusal names the user                                                   | caught: 1 fails (C3)                                                                                                                          |
| F25       | The return file clears the lock again at its end                           | caught: 4 fail (C3)                                                                                                                           |
| F26       | The rehearsal does not refuse production's endpoint                        | caught: 3 fail (C9)                                                                                                                           |
| F27       | Production's pooled host is not matched to its endpoint id                 | caught: 2 fail (C9)                                                                                                                           |
| F28       | An error shows its message                                                 | caught: 3 fail (C9)                                                                                                                           |
| F29       | The guard compares the host in its own case                                | caught: 1 fails (C9: the branch in capitals). Production in capitals is still refused, by the branch check                                    |
| F30       | The guard accepts a `host` or `hostaddr` query parameter                   | caught: 2 fail (C9)                                                                                                                           |
| F31       | The guard accepts any endpoint but production                              | caught: 1 fails (C9)                                                                                                                          |
| F32       | A rehearsal that compared nothing passes                                   | caught: 1 fails (C9)                                                                                                                          |
| F33       | `localhost` not allowed as the branch                                      | caught: 1 fails (C9)                                                                                                                          |
| F34       | Any query parameter allowed                                                | caught: 5 fail (C9)                                                                                                                           |
| F35       | Only the first label of the host compared                                  | caught: 2 fail (C9)                                                                                                                           |
| F36       | A run with no payment message passes                                       | caught: 1 fails (C9)                                                                                                                          |
| F37       | The `%` check of the host removed                                          | **not caught**: the host patterns allow no `%`, so the check was dead; removed in `d6ec040`                                                   |
| F38       | The declared `Content-Length` not checked by the old `PUT`                 | caught: 1 fails (C8, the declared-length case)                                                                                                |
| F17 again | At `6ae6bdb`, with the 13 cases of C8                                      | caught: 8 of 13 fail, among them 3 of the 5 cases added in `5052ad6`. The `401` case has no seeded fault: 8.6a does not touch the token check |

## Results

- **C2, the proof on a real Postgres** (2026-12-19, S1 to S5 at `707433b`,
  S1 to S7 again at `3b93e3c`; a local `postgres:18` container, server
  version 18.7; owner's yes for the image). With the locks, all seven hold:

  | Scenario                                       | Seen                                                         |
  | ---------------------------------------------- | ------------------------------------------------------------ |
  | S1 two opens at once                           | 200 and 200; 1 group, 2 lessons (moved once)                 |
  | S2 a save under way, then an open              | save saved, open 200; the tables hold the saved group        |
  | S3 an open under way, then a save              | open 200, save 410; document and tables as before            |
  | S4 no `data` row: a first save, then an open   | save saved, open 200; the tables hold the saved group        |
  | S5 no `data` row: an open, then a first save   | open 200, save 410; no document, no group                    |
  | S6 moved: the planner's save, then an old save | no deadlock; planner 200, old 410; the planner's value stays |
  | S7 moved: an old save, then the planner's save | no deadlock; old 410, planner 200; the planner's value stays |

  Seeded faults: **without all three locks**, S2 to S5 lose the save (it
  stays only in the old document, or the move misses it); S1 still holds,
  because the second `open` waits at its `insert into planners`, which meets
  the first one's uncommitted row on the unique key. **Without the move lock
  alone**, S4 and S5 lose the save. **Without `for share` alone, or without
  `for update` alone** (that run removes every `for update`, also `open`'s
  lock of the `planners` row), all hold. The final reviewer also ran the move
  lock removed together with either row lock: then S2 and S3 fail too. So
  the move lock does the work; the two row locks the issue asked for are
  kept, and **together** they guard S2 and S3 if the move lock is ever
  removed. S6 and S7 hold in every run: they show that the planner's own
  saves and the old routes do not deadlock, in either order (the lock order
  above), not a lost save.

- **C6, the rehearsal, tried locally** (not on Neon): the two stored fixtures
  as two accounts, all equal at every step; with F16 seeded on an account that
  has a group with no currency and a month row, the messages are "NOT EQUAL"
  after the move, after the way back and after the move again. After the
  third and fourth cycles, run again on the local Postgres: with two fresh
  fixture accounts, "all equal" (exit 0); run again on the same database,
  "NOTHING COMPARED" (exit 1); with another branch named, refused. The comparison
  of groups, dates and month rows cannot see that fault (both sides go through
  the same conversion); the messages can. A wrong month price (F14) is refused
  by the move itself (`422`), which the script reports. After the final
  review the script refuses production's endpoint and prints no error
  message (C9); it was not run on Neon.
- **The default currency (DEF-003).** A group with no currency of its own
  takes the default currency of the settings at the move; after the move,
  changing the default no longer changes that group. The owner heard this and
  answered "Accepted" (2026-12-19, in chat).
- **Production, read only (Neon `run_sql`, 2026-12-19):** `planners` has 0
  rows, so no account has moved and no old route answers `410` after this
  merge. `groups` and `lessons` have 0 rows.
- **#101** (a required CI check): not done. Read on 2026-12-19:
  `gh api repos/denysLystopadskyy/lesson-planner/branches/main/protection`
  answered "Branch not protected", and the repository has no rulesets. It is a
  condition before 8.6b merges, not before this batch.
- **Local checks at `10294d4`** (the last code and test change; only this
  line follows): `format:check`, `lint`, `typecheck`, `typecheck:app`,
  `typecheck:api` and `check:pii` exit 0; `test:unit` 53 files, 1665 passed
  and 12 skipped (the 10 of `main` and the pins of DEF-057 and DEF-058);
  `test:e2e` 291 passed and 5 skipped, the same counts as on `main`. The TDD
  evidence check (`scripts/check-tdd-evidence.mjs`) passes locally for all
  six Red rows.

## Reviews

### Final review of the whole branch

On the strongest model available to this session (Opus 5.5), 2026-12-19, at
`ca0ef17`. It read the code, ran the batch's tests (111 passed) and its own
probes on PGlite and on the local Postgres 18.7, and repeated the proof's
seeded runs. It found sound: no old route leaks after the move; a save at
the moment of the move is never left behind (S2 to S5 reproduced); the lock
order has no cycle; one more plain read and one transaction lock per write
are safe behind PgBouncer; the old app's erasure stops at a `410` before it
deletes the sign-in user; the return file's document matches `toDocument`
and its history rows have the shape `restore-planner.sql` reads; the
oracles of C1 and C4 are independent; the context files are accurate.

| #   | Finding                                                                                                                                                                                         | Level  | What was done                                                                                                                                       |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | One flag was the only guard of the rehearsal against production. There it would move every account, and the live app (`planner: false`) would get `410`                                         | high   | Fixed: production's endpoint id must be named and is refused (C9; F26, F27)                                                                         |
| 2   | Error paths printed the connection string (a bad URL), her groups (a driver error with its parameters) and the user id (a refusal)                                                              | medium | Fixed: the string is checked without being echoed; every error prints its kind and SQLSTATE only; refusals name no user (C9, C3; F24, F28)          |
| 3   | The page and DEF-056 said the old `PUT` answers `410` before it reads the body; it checks the body first, so the deep body is still a `500` after the move                                      | medium | Records corrected; DEF-056 stays open, with both fixes named. The live path keeps its one added read                                                |
| 4   | Pasting the whole runbook ran part B right after part A and cleared the lock, so the still-running new version would move the data again                                                        | medium | Fixed: part B is its own file, `reopen-after-return.sql`; the return file run whole leaves the planner locked (C3; F25)                             |
| 5   | The return did not refuse a planned lesson charged in another month than its date                                                                                                               | low    | Fixed: refused (C3; F19)                                                                                                                            |
| 6   | Release-day step 10 had no second read after the revert, for an account that moves in between                                                                                                   | low    | Fixed: in the list and in the runbook's order                                                                                                       |
| 7   | The refusal tests covered 2 of 7 clauses                                                                                                                                                        | low    | Fixed: one case per clause (C3; F19 to F23). The `moved_to` clause was removed: a lesson that moves is not planned, so the status clause refuses it |
| 8   | The proof's wording was not exact: `--without=update` removes every `for update`; the row locks guard S2 and S3 only together; the no-deadlock claim for the planner routes was argued, not run | low    | Fixed: Results say so; S6 and S7 now run the planner's save against an old save, in both orders                                                     |
| 9   | Stale names: `.mjs`, `rehearse-move.ts`, "batch 8.6" in the runbook, 8.7's dependency, the hub's 8.4 line                                                                                       | low    | Fixed                                                                                                                                               |
| 10  | The page had unfinished parts (the review, the local checks)                                                                                                                                    | low    | Filled in here and in Results                                                                                                                       |
| 11  | The rehearsal command put the string into the shell history; edits between the backup file and the comparison would give a false mismatch                                                       | low    | Fixed: `read -rs` in the script and in the list; step 5 asks her not to edit until step 9                                                           |

Not verified by the reviewer: the fault seeding table, whether `do $$`,
`begin`/`commit` and `rollback;` behave as described in the Neon SQL editor,
and the production reads.

### Scoped review of the fixes

By a reader that had not seen them (Sonnet 5.5), 2026-12-19, of
`57caada^..7759e33`: the characterization test C8, the second TDD cycle and
the records. Nothing high. It found sound: the rehearsal prints nothing of a
real planner, also on errors (it ran the script against a closed port with a
made-up password in the string: "The rehearsal stopped: Error." only); the
return file run whole leaves the planner locked, and the reopen file does
nothing to a moved planner; removing the `moved_to` clause is safe
(`lessons_moved_to_check` ties it to the status `moved`); the refusals are
complete against `toDocument` and the item types; C8 passes at `bebdd2d`;
the live-path table and the lock-order argument match the code; S6 and S7
do overlap (one waited about 1.2 s for the other in its timing log).

| #   | Finding                                                                                                                                                                                      | Level      | What was done                                                                                                                                                                                                                                                           |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | The guard compared the host as written: production in capitals, percent-encoded, or behind a `host=` query parameter got through; a typo in the production id would too                      | medium     | Fixed: the host is decoded (later removed, fourth cycle) and compared in one case; `host`, `hostaddr` and an empty host are refused; the script runs only on the endpoint named in `REHEARSAL_BRANCH_ENDPOINT` (or `localhost`, for a local container) (C9; F29 to F31) |
| 2   | A rehearsal that compared no account said "all equal" and exited 0                                                                                                                           | low-medium | Fixed: "NOTHING COMPARED" and exit 1 (C9; F32); tried on the local Postgres                                                                                                                                                                                             |
| 3   | S6 and S7 pass without any lock: they show the lock order, not a lock                                                                                                                        | low        | Recorded in the C2 row and in Results                                                                                                                                                                                                                                   |
| 4   | Stale records: DEF-047 said five scenarios; an acceptance criterion said "part A"; this section and the local checks were empty; the Red of `40c2da4` fails C9 by a thrown "not implemented" | low        | Fixed (the TDD log says so); `CLAUDE.md` already said 8.6b                                                                                                                                                                                                              |
| 5   | A refusal of the return file shows only `SQLSTATE P0001` in the rehearsal, so "not moved" and "cannot hold" look the same                                                                    | low        | Kept: the price of printing no message. The maintainer reads the refusal in the Neon SQL editor, where the runbook runs                                                                                                                                                 |
| 6   | C8 did not cover five answers: DELETE of an empty account, a base with no row, the limit refusal, a declared length above 256 KB, no token                                                   | low        | Added (`5052ad6`); 13 cases, passing at `bebdd2d` and at the head                                                                                                                                                                                                       |

The third TDD cycle (`8f2f8d3`, `afac2c7`) answers findings 1 and 2. Its
own scoped review is below.

### Scoped review of the third cycle

By a reader that had not seen it (Sonnet 5.5), 2026-12-19, of
`8f2f8d3^..6dfddb5`. Nothing high: no connection string reached
production's endpoint when the right ids were named (it fuzzed 4116 strings
against the guard and read `pg-connection-string`'s source). It confirmed C8
at `bebdd2d` (13 of 13), F29 to F32, the Red message of `8f2f8d3`, and the
counts.

| #   | Finding                                                                                                                                                    | Level      | What was done                                                                                                                                                                                                                                                          |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Only the first label of the host was compared: `ep-branch-…evil.example` or `localhost.evil.example` passed, and the script would run on another host      | medium     | Fixed: the host is exactly `localhost`, or a Neon endpoint host under `neon.tech` with no later endpoint label (C9; F35)                                                                                                                                               |
| 2   | Query parameters other than `host` and `hostaddr` passed, among them `options` (Neon reads `endpoint=` from it), `port` and `sslrootcert`                  | low-medium | Fixed: only `sslmode` and `channel_binding` are allowed (C9; F34)                                                                                                                                                                                                      |
| 3   | Part of the guard was dead: decoding the host (which also made the guard and the driver read different hosts) and one production comparison                | low        | Fixed: no decoding; the check that the named branch is not production stays. A `%` check added in the fourth cycle was dead too (F37) and was removed in `d6ec040`                                                                                                     |
| 4   | `afac2c7` added a test (`localhost` allowed) with its code, in a Green commit, with no Red                                                                 | low        | Recorded in the TDD log; no §1.5 exception fits. F33 shows that the test fails without the code                                                                                                                                                                        |
| 5   | The page did not say which fault proves the five new C8 cases                                                                                              | low        | F17 run again at the head (8 of 13 fail, 3 of them new) and F38 (the declared-length check removed: the 413 case fails). The `401` case has no seeded fault: 8.6a does not touch the token check, and the case is there so a later move check placed before it is seen |
| 6   | Results did not record the rehearsal runs of the third cycle                                                                                               | low        | Recorded in Results                                                                                                                                                                                                                                                    |
| 7   | An account with no payment message counted as compared; a second run on one branch always says NOTHING COMPARED; endpoint ids with `-pooler` always refuse | low        | Fixed: a run with no non-empty message fails (C9; F36). Release-day step 3 says one run per branch, and ids without `-pooler`                                                                                                                                          |

The fourth cycle (`08a15ba`, `6ae6bdb`, `d6ec040`) answers findings 1, 2, 3
and 7. Its own scoped review is below.

### Scoped review of the fourth cycle

By a reader that had not seen it (Sonnet 5.5), 2026-12-19, of
`08a15ba^..1e29852`. Nothing high, and nothing in the server code. No
string the guard allows reaches another Neon endpoint or another host,
except by the leading space of finding 1. No real Neon connection string
(direct, pooled, `c-2`, an Azure region, with `sslmode=require&channel_binding=require`)
is refused. It reproduced F33 to F37, the Red of `08a15ba` (9 of 39 fail,
all on assertions) and the counts.

**The planning session's stop rule (2026-12-19):** this was the last round
before the pull request. A high finding, or one in the server code her saves
run through, would have been fixed and read again; there was none. A
one-line record correction was made; every other finding is recorded here
and **not fixed**. The planning session judges them before the merge.

| #   | Finding                                                                                                                                                                                                                                                       | Level      | What it could cause                                                                                                                     | Done, or who looks at it on release day                                                                                                                                                               |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | A connection string with a leading space passes the guard: `new URL` trims it, `pg-connection-string` does not, and `pg` then connects to a host named `base`. The script's `Endpoint:` line shows the guard's host, not the driver's                         | medium-low | Usually `ENOTFOUND`, so the rehearsal stops with nothing moved. It runs elsewhere only if a host called `base` resolves on that machine | **DEF-057**, pinned with a skipped test in C9. On release day the owner pastes the string with `read -rs` and nothing before it; the person who runs step 3 checks that no space or Enter comes first |
| 2   | Any port is allowed; an empty port takes `PGPORT`. For `localhost`, an SSH tunnel to production looks like a local container                                                                                                                                  | low        | The guard cannot tell a tunnel from a container. Not reachable with a Neon branch string as the console gives it                        | Recorded. Step 3 runs on a Neon branch, never on `localhost`; `localhost` is for trying the script only                                                                                               |
| 3   | `pg` still reads `PGUSER`, `PGPASSWORD`, `PGDATABASE`, `PGPORT`, `PGSSLMODE`, `PGOPTIONS` and a few more when the string leaves them out; `sslmode=disable` or `no-verify` are allowed values                                                                 | low        | None of them changes the host. `PGOPTIONS` reaches the startup packet; how Neon treats `endpoint=` there with SNI is not tested         | Recorded. On release day the owner runs step 3 in a terminal where no `PG…` variable is set (`env \| grep ^PG` shows nothing) and pastes the string as Neon gives it                                  |
| 4   | `ENDPOINT_ID` accepts an id ending in `-pooler`. A branch id with `-pooler` always refuses (safe); a production id with `-pooler` is never matched against the host, so with the branch variable also set to production's own id, production would be allowed | low        | Needs two mistakes by the person: both variables wrong in the same way                                                                  | **DEF-058**, pinned with a skipped test in C9. Step 3 says: ids without `-pooler`; the person checks both ids against Neon's `list_branch_computes` before the run                                    |
| 5   | `127.0.0.1` and `[::1]` are refused when the branch is `localhost`                                                                                                                                                                                            | low        | Fails closed; a Docker user must write `localhost`                                                                                      | Recorded, as intended ("exactly `localhost`")                                                                                                                                                         |
| 6a  | The second review's finding 1 above says "the host is decoded"; the decoding was removed in the fourth cycle                                                                                                                                                  | low        | A wrong reading of the record                                                                                                           | **Fixed** (one line: "later removed")                                                                                                                                                                 |
| 6b  | `npm run lint` does not lint `scripts/`, so the guard is checked by `typecheck:api` and its tests only                                                                                                                                                        | low        | A lint rule would not see the guard                                                                                                     | Recorded; older than this batch (`eslint.config.mjs` ignores `scripts/`)                                                                                                                              |
| 7   | If every account's move answers non-200, the last line says "no payment message", not the real cause; the per-account lines and exit code 1 still show it                                                                                                     | low        | A confusing last line on a failed rehearsal                                                                                             | Recorded. The person who runs step 3 reads every line, not only the last one                                                                                                                          |

## DEF rows

- **DEF-047: fixed in 8.6a.** Confirmation: C2, on Postgres 18.7. The move
  lock also covers an account with no `data` row, which the issue asked for.
- **DEF-057 and DEF-058 are new** (the rehearsal guard, fourth scoped
  review), pinned with skipped tests in C9, not fixed by the stop rule.
- **DEF-056 stays open.** This batch does not retire it. `PUT` reads and
  checks the body before it checks the move, so the deep body answers `500`
  for a moved account too (final review, finding 3; the first version of
  this page said otherwise). From 8.6b on no screen of the app sends to this
  route; an old tab still can. A fix is a depth limit in
  `server/documents/validate.ts`, or the move check before the body is read
  (one more statement on the live path, left out here on purpose).
- DEF-043, DEF-048 and DEF-050 to DEF-055 are 8.6b's (wiring and the check
  that no action writes `movedTo`); no change here.

## For batch 8.6b

- Switch: `createApp({ planner: true })` and C16 of `api/deployed-entry.test.ts`
  together; `app/src/planner-switched-off.test.ts` changes with the wiring.
- The app: `RemoteGate` opens through `POST /api/planner/open` with
  `browserTimeZone()` (DEF-048); the store holds items with ids; a date change
  in the calendar deletes one lesson and creates another (never a new
  `localDate` on a kept id, and never `movedTo`: DEF-050 to DEF-055); import,
  undo, restore and Clear All through `PUT`; erasure through
  `DELETE /api/planner`; `hasUnsaved` in the indicator (DEF-043); the conflict
  dialog with five reasons; `400` and `413` shown, never repeated; the failed
  move screen ("Your planner could not be opened in the new version. Nothing
  was changed." with Try again and Download a backup, which can still read
  `/api/documents`, because a failed move leaves the account not moved).
- The browser helpers in `e2e/ui/support/server-state.ts` read and seed through
  `/api/documents`; after the first `open` they get `410`. They must read
  through `open` and write through `changes`.
- `e2e/features/stored-limit-values.spec.ts` seeds values the move refuses:
  those specs become "the move fails and says so".

## Release-day list (for 8.6b)

In this order, on the day 8.6b merges:

1. **#101 is set** by the owner (CI is a required check). Read it with
   `gh api …/branches/main/protection`.
2. **The limit count** on production, read only:
   `db/runbooks/count-limit-breaks.sql`. All six rows must be 0.
3. **A Neon branch of production** (owner's yes), and the rehearsal. Read
   production's endpoint id first (Neon `list_branch_computes`, a read). The
   owner runs, in a terminal: `read -rs REHEARSAL_DATABASE_URL` (paste the
   branch's connection string alone, then Enter), `export REHEARSAL_DATABASE_URL`,
   then `REHEARSAL_PRODUCTION_ENDPOINT=ep-… REHEARSAL_BRANCH_ENDPOINT=ep-… npx tsx scripts/rehearse-move.mts --on-a-branch`,
   with the endpoint ids of production and of the new branch, written
   without `-pooler`. Run it once per branch: it moves every account, so a
   second run finds nothing to move and fails with "NOTHING COMPARED".
   The string stays off the screen and out of the shell history. Every line
   must say "equal". Then delete the branch (owner's yes).
4. **One Neon snapshot of production** (owner's yes; the Free plan allows one
   manual snapshot).
5. **The teacher's backup file:** the owner saves it from the Backup menu. It
   never enters the repository. Ask her not to edit her planner until step 9,
   so that the comparison with the file is fair.
6. **The merge** of 8.6b, on green CI, with the owner's explicit go.
7. **The deployment:** `/api/health` reports the merge commit.
8. **The first `open`:** the owner (or the teacher) opens the app once,
   signed in. Neon read: `select count(*) from planners where moved_at is not null`.
9. **A person compares** on production the number of groups and lessons and
   two payment messages with the backup file.
10. **If anything is wrong:** the way back. `db/runbooks/return-to-documents.sql`
    for each moved account (`select user_id from planners where moved_at is not null`;
    a Neon write, owner's yes), then `git revert` of 8.6b, merged and deployed
    (not Vercel's Instant Rollback). The old version works on the old document
    at once. **Once the revert is live, read the list again:** it must be
    empty. An account that opened the app in between has moved since; run the
    return for it too. Later, after a repaired release is deployed,
    `db/runbooks/reopen-after-return.sql` opens each planner again.
11. **Batch 8.7 merges only after step 9 passed.** After 8.7 there is no way
    back: the runbook refuses lessons with a time and groups with participants.

## Merge order and dependencies

Depends on 8.5, merged. Deployable: yes. The deployed entry still mounts no
planner route, so no account can move, and an account that has not moved gets
the same answers from the old routes as before (C1, C7). No migration. No
Vercel write. This pull request builds a preview, so Vercel's Neon integration
makes one branch with a copy of production (DEF-035).

The pull request description ends with `Refs #124`: issue #124 stays open
for batch 8.6b.
