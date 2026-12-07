# Batch 6.5 — Recovery drills and erasure

Phase 6 · [Plan home](README.md) · Prev: [6.3](p6-03-move-local-data.md) · Next: [6.6](p6-06-security-closeout.md)

**Built on 2026-11-30.** Planned in batch 6.0 on 2026-11-16; this is the old
batch 6.4, re-pointed at server-first. Drills C1 and C2 ran on Neon on
2026-12-07, with the owner's yes (see Results).

## Goal

The teacher can delete her account and all her data from the account view, and
the recovery paths have each been practised once on test data, with the date and
the result recorded.

## Test basis

- The plan section "Batch 6.5" in
  [the Phase 6 plan](../superpowers/plans/2026-11-15-phase-6-server-first.md).
- RP-07 §6 (recovery procedures) and RP-09 (acceptance criteria 18 and 21).
- [backend.md](../../.claude/context/backend.md) (the documents API, the
  `document_versions` table, the SQL runbook it will hold).
- [security-auth.md](../../.claude/context/security-auth.md) (erasure and the
  `TBD` on retention).
- The API from [6.1](p6-01-documents-api.md) and the move from
  [6.3](p6-03-move-local-data.md).

## Product risks

| Risk | Likelihood | Impact | Risk level | Effect on testing                                                                                              |
| ---- | ---------- | ------ | ---------- | -------------------------------------------------------------------------------------------------------------- |
| R6   | 2–3        | 3      | 6–9 high   | The erase route must delete only the caller's rows: isolation cells of the CRUD matrix, a fault seeding table. |
| R3   | 2–3        | 3      | 6–9 high   | The drills prove each recovery path works before she depends on it.                                            |

## Entry criteria

- [x] Batches [6.2](p6-02-remote-store.md) and [6.3](p6-03-move-local-data.md)
      are merged.
- [x] The test basis above is written down (it is).
- [x] This batch can pass its own exit criteria with only what it ships. The
      method to delete a Neon Auth user was checked in the installed package
      first: **the SDK has `deleteUser`**, but whether Neon's managed server
      accepts it is not known (Findings, 1). The owner's fallback is
      `delete_auth_user` (an MCP write, with the owner's yes in chat). The
      exit criteria below need neither: the user is stubbed in e2e. The two drills
      that need Neon ran on 2026-12-07 (Results).

## Test conditions

| ID  | Test condition                        | Test level            | Test type                       | Technique                | Coverage items                                                                                                                                                                                                                                                                                                                        | File                                   |
| --- | ------------------------------------- | --------------------- | ------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| C1  | `DELETE /api/documents`               | component integration | functional, black-box, security | CRUD                     | documents and versions of `sub` removed, counted; empty account 200; twice is once; save after erase; no token, wrong key, expired → 401; not allowlisted → 403; no base URL → 500; POST stays 404 (10 cells)                                                                                                                         | `api/documents.test.ts`                |
| C2  | Erasure isolation                     | component integration | functional, black-box, security | CRUD                     | user B's delete leaves user A's rows and versions byte-equal; same e-mail, other `sub` is another account (3 cells). The old cell "no delete route" became "no per-key delete" in C3 (1 cell)                                                                                                                                         | `api/documents.test.ts`                |
| C3  | Delete my account and data            | system                | functional, black-box           | scenario-based           | the entry only opens the confirmation; it names what goes; the backup has the focus; Enter deletes nothing; backup deletes nothing; Cancel and Escape delete nothing; confirm empties the account in the order rows, user, sign-out; a refused user is told; a failed delete removes nothing; another account is untouched (10 cells) | `e2e/features/account-erasure.spec.ts` |
| C4  | Drill A: sign in on a wiped profile   | system (by a person)  | functional, acceptance          | scenario-based           | a browser with no data signs in and the groups appear                                                                                                                                                                                                                                                                                 | this page, Results                     |
| C5  | Drill B: JSON import into the account | system (by a person)  | functional, acceptance          | scenario-based           | **Load Backup** into the account; counts match                                                                                                                                                                                                                                                                                        | this page, Results                     |
| C6  | Drill C1: restore from a version      | system (by a person)  | functional, acceptance          | scenario-based           | restore one `document_versions` row by the developer SQL runbook in backend.md                                                                                                                                                                                                                                                        | this page, Results                     |
| C7  | Drill C2: Neon restore window         | system (by a person)  | functional, acceptance          | scenario-based           | restore a branch within the 6-hour window on test data                                                                                                                                                                                                                                                                                | this page, Results                     |
| C8  | Drill: erasure                        | system (by a person)  | functional, acceptance          | scenario-based           | run the erasure on a test account; nothing is left                                                                                                                                                                                                                                                                                    | this page, Results                     |
| C9  | The erase sequence                    | component             | functional, white-box           | state transition         | rows, then the Neon user, then sign-out; a failed delete stops everything; a refused user still signs out (5 cells)                                                                                                                                                                                                                   | `app/src/erase-account.test.ts`        |
| C10 | The client call `deleteAllDocuments`  | component             | functional, black-box           | equivalence partitioning | 200 with counts; 401, 403, 500; no answer; an answer without counts (4 cells)                                                                                                                                                                                                                                                         | `app/src/documents-api.test.ts`        |
| C11 | The restore runbook file              | component integration | functional, white-box           | state transition         | old body back, damaged body kept as a version, `updated_at` forward, no other key or user, a foreign version id changes nothing (4 cells)                                                                                                                                                                                             | `api/restore-runbook.test.ts`          |

Design (as built): **Delete my account and data** on the account view, behind a
confirmation that names what goes. `DELETE /api/documents` removes the documents
and versions rows for `sub`; the Neon Auth user is then deleted through the
client SDK (`deleteUser`; a refusal is shown to her, not hidden). Retention stays `TBD` with its owner (the accountant, through the
owner). Neon's 90-day inactivity question goes to the owner. The drills run on
test data and each is recorded with its date and result.

## Tasks

- [x] Load the skills named in CLAUDE.md. **The ISTQB, superpowers and
      engineering skills are not installed in this cloud session.** Followed
      testing.md Part 1 and the CLAUDE.md TDD rules instead, as the owner's
      instruction said.
- [x] Check whether `@neondatabase/auth` can delete a user. **Yes: it has
      `deleteUser` (`POST /delete-user`)**, in `dist/types-*.d.mts` and
      `dist/server-*.mjs`. Better Auth only serves it when the server enables
      user deletion, which is Neon's setting and could not be read from here.
      Recorded in backend.md.
- [x] Red: the erasure route tests (C1, C2), the client tests (C9, C10) and
      `account-erasure.spec.ts` (C3). Commit `Red: …`.
- [x] Green: the route, the account-view control, the confirmation. Commit
      `Green: …`.
- [x] Write the developer SQL runbook for restoring from `document_versions`
      (`db/runbooks/restore-document-version.sql`, tested by C11; steps in
      backend.md).
- [x] Run the drills on test data; record date and result for each. A, B and
      erasure: done locally. C1 and C2: run on Neon on 2026-12-07 (Results).
- [x] Record the retention question and its owner in security-auth.md, and put
      Neon's 90-day question to the owner (below, and backend.md's TBD list).
- [x] Open the pull request. The orchestrating session merges it on green CI
      after a review at `claude-opus-5-5` high: erasure must not cross
      accounts.

## TDD log

| Step  | Commit    | Command                                                                                            | Result                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----- | --------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red   | `48c3e04` | `npx vitest run api/documents.test.ts app/src/documents-api.test.ts app/src/erase-account.test.ts` | fails with: `AssertionError: expected 404 to be 200` (also `… to be 401`, `… 403`, `… 500`) — 20 of 97 tests fail: 12 route cells (`DELETE /api/documents` is a 404), and 8 that call the stubs (`Error: not implemented`). The 77 that pass include the 53 old cells; one new cell (an answer without counts must be an error) passes at Red because the stub always rejects.                                            |
| Green | `b054af4` | same command                                                                                       | passes: 97 of 97. The whole `test:unit` run passes: 823 of 823. One Red expectation was wrong (the "Neon user refused" cell forgot the `rows` call) and was corrected in the Green commit.                                                                                                                                                                                                                                |
| Red   | `742a51d` | `npx vitest run api/restore-runbook.test.ts`                                                       | fails with: `Error: ENOENT: no such file or directory` — the file `db/runbooks/restore-document-version.sql` is missing, so the suite does not load                                                                                                                                                                                                                                                                       |
| Green | `5c9e118` | same command                                                                                       | passes: 4 of 4. The whole `test:unit` run passes: 827 of 827                                                                                                                                                                                                                                                                                                                                                              |
| Red   | `888ca5a` | `npx vitest run app/src/auth-client.test.ts`                                                       | fails with: `AssertionError: promise resolved "undefined" instead of rejecting` — review M1: `signOut` ignored the `{ error }` the auth client returns. 1 of 2 tests fails; the "no error" test passes at Red, as it should                                                                                                                                                                                               |
| Green | `559d605` | same command                                                                                       | passes: 2 of 2. `typecheck:app` and `lint` exit 0                                                                                                                                                                                                                                                                                                                                                                         |
| Red   | `a608978` | `npx playwright test e2e/features/account-erasure.spec.ts`                                         | fails with: `Error: expect(locator).toBeAttached() failed` — review M4: the dialog had no `role="status"` region before the erasure started. 1 test fails, the other 10 pass                                                                                                                                                                                                                                              |
| Green | `d34f995` | same command                                                                                       | passes: 11 of 11                                                                                                                                                                                                                                                                                                                                                                                                          |
| Test  | `39c6ff7` | —                                                                                                  | **I1. No Red commit exists for this change.** The commit changed `deleteAuthUser` to count only `"User deleted"` and added its e2e cell in the same commit, so the cell never ran against the old code. This is a process error, not an exception from testing.md §1.5. History is not rewritten. The cell is proven after the fact (see Fault seeding, 2026-12-07): the fault made it fail, so it does detect the defect |
| Test  | `ee95a81` | —                                                                                                  | **M2.** Characterization test (testing.md §1.5): the runbook test now also counts `document_versions` rows. It passed at once, because the runbook already has the `exists` guard. Proven by a seeded fault (Fault seeding)                                                                                                                                                                                               |
| Test  | `87c2aad` | —                                                                                                  | **M3.** Characterization test (testing.md §1.5): the "server cannot delete" spec now also asserts that no sign-out request was sent. It passed at once. Proven by a seeded fault (Fault seeding)                                                                                                                                                                                                                          |

The e2e spec `account-erasure.spec.ts` was part of the first Red commit. It was
not run at Red: its first run was after Green, 19 of 20 passing with one flaky
wait (the request-order check read before Playwright delivered the event). The
check now polls, and 72 of 72 passed over eight repeats. The tests the
`tdd-evidence` job runs are the vitest ones above.

## Acceptance criteria

- [x] **Given** a signed-in teacher, **when** she chooses **Delete my account and
      data** and confirms, **then** her documents and versions are gone and she
      is signed out. (`account-erasure.spec.ts`, "Confirming deletes the rows
      first, then the user, and signs her out".) The Neon user is stubbed there;
      on production it may remain (Findings, 1).
- [x] **Given** two accounts, **when** one is erased, **then** the other keeps
      all its data. (`api/documents.test.ts` C2 at the database, and
      `account-erasure.spec.ts` over HTTP.)
- [x] **Given** a lost browser profile, **when** she signs in again, **then** her
      planner returns (drill A, local build).
- [x] **Given** a damaged document, **when** the maintainer follows the runbook,
      **then** the previous version is restored (drill C1). Run on PGlite by
      `api/restore-runbook.test.ts`, and on a Neon branch on 2026-12-07.

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI. **Locally every one
      exits 0 except `test:e2e`**, which has the 10 known container failures
      (Results). CI is for the orchestrator to confirm on the pull request.
- [x] Coverage: covered coverage items ÷ identified coverage items = **42 /
      42**. Identified: 37 automated items (C1 10, C2 3, C3 10 and the per-key
      `404` cell, C9 5, C10 4, C11 4) and the 5 drill items C4 to C8. Covered:
      the 37, and all five drills: A, B and erasure locally, C1 and C2 on Neon
      (2026-12-07).
- [x] The TDD log is complete.
- [x] Every drill is recorded with a date and a result (Results).
- [x] Every new anomaly has a DEF row or an explanation on this page (Findings).
- [x] Counts (2026-12-07, fix round, on the maintainer's Mac): `test:unit` **829** pass; 3 `scripts` tests fail only here, because `~/.npmrc` has an `allow-scripts` line that this npm refuses in a project install. `test:e2e` **299**: 292 pass and 7 `visual-layout` fail, the known pixel failures. The 3 `backup-round-trip` failures and the contrast case of the cloud container did not occur on this Mac.

## Confirmation and regression testing

Impact analysis: the account view changes, so its specs and the pixel baselines
run again. `api/documents.test.ts` gains cells but its existing cells must stay
green.

- **Changed on purpose:** the old cell "there is no delete route, so B cannot
  remove A's rows" asserted `DELETE /api/documents` is a `404`. That is no
  longer true. It became "no per-key delete route" (`DELETE
/api/documents/data` is still `404`). The aria snapshot of the account view in
  `sign-in.spec.ts` gained the heading, the paragraph and the button.
- **Pixel baselines:** no `visual-layout` test shows the account view or the new
  dialog, so **no baseline changes** in this batch. The seven `visual-layout`
  tests that fail in this container fail on the same pixels as before.
- **Regression:** the whole `test:unit` and `test:e2e` runs (Results).

## Fault seeding

High risk (R6), so required. Each defect was put into the code, the named tests
were run, and the code was put back (`git checkout`). Run on 2026-11-30.

| Defect put in on purpose                                                                                 | Result                                                                                                                                                                                                                                                         |
| -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Drop `WHERE user_id = …` from both deletes                                                               | **Caught:** 4 tests fail (C1 "all removed", C2 "B's erasure leaves A's rows", "A has versions and B has none", "same e-mail, other sub")                                                                                                                       |
| Delete the documents but not the versions                                                                | **Caught:** 2 tests fail (C1 "all removed and counted", C2 "leaves every row and version of A", through the version counts)                                                                                                                                    |
| Delete the versions with no `sub` filter, documents correct                                              | **Caught:** the same 4 tests as the first row                                                                                                                                                                                                                  |
| Answer 401 for every refusal (the 403 and the 500 become 401)                                            | **Caught:** 2 tests fail ("not on the allowlist: 403", "no `NEON_AUTH_BASE_URL`: 500")                                                                                                                                                                         |
| The account-view button deletes at once, before the confirmation                                         | **Caught:** 2 e2e tests fail ("The entry only opens the confirmation", "Pressing Enter … deletes nothing")                                                                                                                                                     |
| The delete button is first and has the focus                                                             | **Caught:** 2 e2e tests fail (focus, Enter). **A first try missed it:** moving `autoFocus` to the delete button while it stayed second passed 9 of 9, because the dialog focuses the first control. The test is right; the first seeding was not a real fault. |
| The sequence carries on after the rows fail                                                              | **Caught:** 1 unit test fails ("the rows cannot be deleted: stop")                                                                                                                                                                                             |
| The Neon user is deleted before the rows                                                                 | **Caught:** 3 unit tests fail (the order, the stop, the thrown user)                                                                                                                                                                                           |
| (2026-12-07, M2) Remove the `exists` guard from the insert in `db/runbooks/restore-document-version.sql` | **Caught:** 1 test fails ("a version id that belongs to someone else restores nothing and changes nothing"): `expected 4 to be 3`. The unstrengthened test passed with this fault                                                                              |
| (2026-12-07, M3) Sign out when the row delete fails (`app/src/erase-account.ts`)                         | **Caught:** 1 e2e test fails ("When the server cannot delete …"): `expect(signOutCalls).toEqual([])` receives one sign-out request                                                                                                                             |
| (2026-12-07, I1) Let `deleteAuthUser` return `ok: true` for any answer (`app/src/auth-client.ts`)        | **Caught:** 1 e2e test fails ("When Neon only sends a verification e-mail, the user is NOT reported as deleted"): the dialog says the sign-in record was deleted instead of "could not be deleted"                                                             |

## Findings and concerns

1. **The SDK can delete a user; Neon's server may refuse.** The call exists
   (`deleteUser`), but Better Auth serves `POST /delete-user` only when the
   server enables it, and asks for a password or a fresh session. Neon manages
   that server, a Google-only user has no password, and this repository cannot
   read the setting. So the app treats a refusal as a normal result and tells
   her the sign-in record stays. **Owner action:** after the first real
   erasure, check with `get_auth_user` whether the user is gone; if not, delete
   it with `delete_auth_user` (an MCP write, with the owner's yes).
2. **A token outlives the erasure.** The JWT is not revoked and lives up to 15
   minutes (6.2's finding). A request with it after the delete would create a
   new row for the erased `sub`. The page reloads only when she clicks Close, so between the
   delete and the sign-out a pending save of the app could still run, and a save
   with an empty base would create a new row. The server does not refuse the
   token either. Not fixed: it
   needs a server-side revocation list, which nothing else in the plan has.
   Recorded in backend.md. Risk R6 stays high for this case; it does not cross
   accounts.
3. **Erasure does not reach Neon's history.** Deleted rows stay in the restore
   window (6 hours on Free) and in any branch made from `production`.
4. **A Red expectation was wrong** (the refused-user cell lacked the `rows`
   call) and was fixed in the Green commit. It was a mistake in the test, found
   at once; no production code changed to fit it.
5. **A flaky wait in the first e2e version** is described under the TDD log.
6. **Erasure does not clear this browser, and a second tab can write back**
   (review M5, 2026-12-07). Erasure deletes rows on the server and signs out.
   It does not touch `localStorage`: data the app could not read
   (`unreadableKeys`) and the `.pre-import.*` snapshots of batch 6.3 stay in
   this browser until she clears them. A second tab of the app that is still
   open can send a save with the old token and create new rows for the erased
   account (never for another account; risk R6 holds). The confirmation dialog
   now says both in plain words. Not fixed: clearing a browser's keys is a
   decision for batch 6.6, and a revocation list is finding 2.

7. **The branch limit blocks drills and previews** (2026-12-07). The project was
   at the Free plan's limit of 10 branches, and drill C2 needs two branches at
   once. With the owner's approval, two archived preview branches
   (`preview/claude/p6-00-server-first-plan` and
   `preview/claude/neon-project-setup-dac345`) were deleted first. The same
   limit blocks Vercel preview deployments, so old preview branches must be
   cleaned up from time to time.

## Results

Run on 2026-11-30, in the cloud container, against the local build
(`npm run serve`'s build and API). The pixel tests and three
`backup-round-trip` tests fail in this container for reasons that were there
before this batch.

| Drill                                      | Date       | Where                                                              | Result                                                                                                                                                                      |
| ------------------------------------------ | ---------- | ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A. Sign in on a wiped profile              | 2026-11-30 | local build, `remote-load.spec.ts`                                 | **Passed.** A profile with no data signs in and the account's groups appear (4 of 4 in the file).                                                                           |
| B. JSON import into the account            | 2026-11-30 | local build, `remote-import.spec.ts`                               | **Passed.** Load Backup replaces the account's planner after one confirmation; the server holds her counts; Undo restores the old planner (7 of 7 in the file).             |
| Erasure                                    | 2026-11-30 | local build, `account-erasure.spec.ts` and `api/documents.test.ts` | **Passed.** Both accounts' rows were read after: the erased account holds nothing, the other holds all three documents. The Neon user is stubbed; **not run against Neon.** |
| C1. Restore one document from one version  | 2026-12-07 | Neon, drill branch `drill/p6-05-c1-c2`                             | **Passed.** Details below the table.                                                                                                                                        |
| C2. Neon point-in-time restore on a branch | 2026-12-07 | Neon, branches `drill/p6-05-c1-c2` and `drill/p6-05-c2-pitr`       | **Passed.** Details below the table.                                                                                                                                        |

**Drills C1 and C2 on Neon (2026-12-07).** Run by the orchestrator with the
owner's yes. Project "Lesson Planner" (`square-lab-10400131`). The drill branch
was `drill/p6-05-c1-c2` (`br-billowing-lab-b11e7ss9`), made from `production` at
21:25:09 UTC. At that moment `production` held 0 documents and 0 versions, and
it got no writes. Test data only: two synthetic users, `drill-user-a` and
`drill-user-b`, key `settings`.

- **C1, passed.** A's settings had a good body, then a save left a damaged body.
  The good body is version id 1. Negative cell first: the runbook statements
  with user B's id and version 1 inserted 0 rows and updated 0, and B's row
  stayed byte-equal. Then the runbook for A, version 1: `INSERT 0 1` and
  `UPDATE 1`. The body is the good one again, the damaged body is kept as
  version 2, and `updated_at` moved from 21:10:00.000 to 21:25:39.630. B was
  untouched. **Runbook step 5 (Reload in the app) was not run**, because no
  deployment points at the drill branch.
- **C2, passed.** A good point was marked at 21:25:47.614 UTC (LSN 0/2189350).
  At 21:25:55.94 the damage was done: A's document was overwritten and both of
  A's versions were deleted, so C1 alone could not help. A point-in-time child
  branch `drill/p6-05-c2-pitr` (`br-shy-base-b1s65y9w`) was created through the
  Neon API (`POST /projects/{id}/branches` with `branch.parent_timestamp`). The
  Neon MCP `create_branch` tool has no timestamp field (backend.md has the
  change). Neon reports the parent LSN as 0/2189468. Reading the child showed
  the state before the damage: A's good body and versions 1 and 2. Copying back
  into the drill branch the C1 way: the wiped body was kept as version 3, the
  good body went back, and `updated_at` moved forward to 21:26:19.854. B was
  untouched.
- Both drill branches were deleted at 21:26 UTC.

**Open owner questions**

- **Neon's 90-day inactivity sentence.** Does it apply in the Frankfurt region,
  and is a monthly keep-alive needed? (backend.md TBD list.)
- **Retention.** Owner: her accountant, asked through the owner. Still `TBD`
  (security-auth.md).
- **The Neon user.** Does `deleteUser` work on `production`? (Findings, 1.)

**Commands run** are listed in the pull request.

## Merge order and dependencies

Depends on [6.3](p6-03-move-local-data.md). Deployable: yes.
