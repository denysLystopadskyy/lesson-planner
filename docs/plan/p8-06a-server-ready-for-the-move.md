# Batch 8.6a — The server is ready for the move, not switched on

Phase 8 · [Plan home](README.md) · Prev: [8.5](p8-05-browser-side-of-saving.md) ·
Next: [8.6b](p8-06b-the-switch.md) · Issue: [#124](https://github.com/denysLystopadskyy/lesson-planner/issues/124) (stays open for 8.6b)

**Merged** on 2026-12-19 in [#158](https://github.com/denysLystopadskyy/lesson-planner/pull/158)
at 15:52 UTC as squash commit `c2eb144` (final pull request head `1f3834c`), with the
owner's go in chat ("Merge it"). Issue #124 stays open: batch 8.6b closes it.
Shortened on 2026-12-19; the full page is
`c2eb144:docs/plan/p8-06a-server-ready-for-the-move.md`.

## Goal

The server half of the switch is built and tested, and production still mounts no
planner route. An old documents route answers `410` for an account whose planner has
moved. A save at the moment of the move is never left behind (DEF-047). A tested
runbook takes a planner back to the old document, and a script rehearses the move on
a copy of production. Nothing changed for the teacher: no account had moved (0
`planners` rows, read on 2026-12-19), and the deployed entry still uses `planner: false`.

The owner split batch 8.6 in two on 2026-12-19 ("Split in two"). This batch is the
half that can ship inert. Batch 8.6b is the switch.

## What landed

- **Server:** `server/documents/moved.ts` (the `410`), the move lock in `open` and in
  the old writing routes, the runbooks `db/runbooks/return-to-documents.sql` and
  `db/runbooks/reopen-after-return.sql`, and the rehearsal script
  `scripts/rehearse-move.mts` with its guard `scripts/rehearsal-guard.mts`.
- **Deployed app:** unchanged, `planner: false`. No migration, no Vercel write.
- **Default currency (DEF-003):** a group with no currency takes the default currency
  of the settings at the move. The owner answered "Accepted" on 2026-12-19, in chat.
- **Owner decisions in chat (2026-12-19):** "Postpone backups as post steps in our
  plan"; "Yes, download it" (the Docker image `postgres:18` for the proof); "Later, on
  release day" (the Neon rehearsal branch).

## Existing solutions and decisions

Chosen, with the research and links on the full page (`c2eb144`, section "Existing
solutions"): `410 Gone` for a moved account, with a message to reload; the lock
`pg_advisory_xact_lock(hashtextextended('planner-move:' || user, 0))`, with the two
row locks the issue asked for; and a SQL runbook for the way back, not Neon's instant
restore. The decisions are recorded in [backend.md](../../.claude/context/backend.md),
section "Built in batch 8.6a".

## What changes on the live path

This batch added 1 statement to `GET /api/documents`, 3 to `PUT /api/documents/:key`
and 2 to `DELETE /api/documents`, all on the old routes. The full table, with the
order of the statements, is in `c2eb144`, section "What changes on the live path".

## Product risks

The owner has not rated the design's risks R10, R11, R14 and R1. The table is in
`c2eb144`, section "Product risks".

## Where the full text is

- **Test conditions C1 to C9** (levels, techniques, coverage items, test files):
  `c2eb144`, section "Test conditions".
- **Fault seeding F1 to F38**, and the results of the proof (scenarios S1 to S7) and
  the rehearsal: `c2eb144`, sections "Fault seeding" and "Results".
- **Reviews:** the final review of the whole branch and the scoped reviews of the
  fixes, four cycles. The findings of the fourth
  cycle, other than DEF-057 and DEF-058, were recorded and not fixed, except one record correction (the planning session's stop rule): `c2eb144`,
  section "Reviews".
- **Entry, acceptance and exit criteria, tasks and confirmation testing:** `c2eb144`,
  sections with the same names. CI on the final head is in "After the merge" below.

## DEF rows

- **DEF-047: fixed in 8.6a.** Confirmed by C2 on Postgres 18.7 (S1 to S7 in
  `c2eb144`, section "Results"). The move lock also covers an account with no `data` row.
- **DEF-056 stays open.** `PUT /api/documents/:key` reads and checks the body before
  the move check, so a very deep body answers `500` for a moved account too. From 8.6b
  no screen of the app sends to this route. A fix is a depth limit in
  `server/documents/validate.ts`, or the move check before the body is read.
- **DEF-057 and DEF-058: found by the fourth scoped review, fixed in 8.6b.** Both were
  pinned with skipped tests in C9 in 8.6a. DEF-057: a connection string with a leading
  space passes the guard. DEF-058: an endpoint id ending in `-pooler` is not matched
  against the host.
- DEF-043, DEF-048 and DEF-050 to DEF-055 are 8.6b's.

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

The final list is on the [8.6b page](p8-06b-the-switch.md), section "Release-day list".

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

## After the merge

- **CI on `1f3834c`** (run [50493045786](https://github.com/denysLystopadskyy/lesson-planner/actions/runs/50493045786)):
  the `checks` and `tdd-evidence` jobs are green, and the Vercel build is green.
  Counts read from that run: Vitest "Test Files 53 passed (53)" and "Tests 1665 passed |
  12 skipped (1677)"; Playwright "291 passed" and "5 skipped".
- **CI on `main` for `c2eb144`** (run [50507449746](https://github.com/denysLystopadskyy/lesson-planner/actions/runs/50507449746)): `checks` passed; `tdd-evidence` was skipped (it runs on pull requests). Read on 2026-12-19.
- **The planning session** read the change to the live documents routes line by line.
  The statements it counted are the ones in "What changes on the live path": GET 1,
  PUT 3, DELETE 2.
- **Production, read only, before the merge and after the deployment:** 0 rows in
  `planners`, 3 documents, 4 versions; `hashtextextended` exists on Postgres 18.7; the
  isolation is read committed.
- **Production after the deployment:** `/api/health` reported `c2eb144` five times with
  the database working. Fifteen read-only requests gave the same answers as before.
  Those requests stop at the token check, so they do not show the new code.
- **A signed-in load and one saved edit by the owner on production:** not verified. The owner was asked at about 15:56 UTC on 2026-12-19 and had not answered by 16:42 UTC. The planning session read production at 16:42 UTC, read only: no document changed since the merge (the last change is from 2026-12-18 16:15 UTC; 3 documents, 4 versions, 0 rows in `planners`), so nobody has saved through the new code on production. It is a condition before the switch (the [8.6b](p8-06b-the-switch.md) release-day list, step 2).
- **Neon preview branches of #156, #157 and #158** (`br-silent-credit-b143w8v4`,
  `br-young-darkness-b1fba9ic`, `br-withered-sun-b1mtjpg4`): they still existed on 2026-12-19 at 16:42 UTC. The owner was asked that day and has not answered; they are not deleted without that answer.
