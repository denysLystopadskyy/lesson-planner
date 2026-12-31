# Batch 8.6b — The switch: her planner moves into the tables

Phase 8 · [Plan home](README.md) · Prev: [8.6a](p8-06a-server-ready-for-the-move.md) ·
Next: 8.7 (not written yet) · Issue:
[#124](https://github.com/denysLystopadskyy/lesson-planner/issues/124)

**Merged** on 2026-12-31 at 04:30:08 UTC in
[#159](https://github.com/denysLystopadskyy/lesson-planner/pull/159) as squash commit
`f7ce230`. **Closed** the same day, with the owner's "Accept the switch". Shortened on 2026-12-31. Full text: `d5f2e2d` (see the end of this page).

## Goal

The app opens and saves her planner through the planner routes, and the deployed
entry mounts them (`planner: true`). At the first start after the merge,
`POST /api/planner/open` moves the old `data` document into the tables. From then
on every edit is saved item by item, two devices that change different items no
longer conflict, and the old documents routes answer `410` for that account.
Every payment message stays the same, byte for byte.

## What landed

- The switch of the deployed app and of its screens to the planner tables, with
  a screen for a failed move (Try again, Download a backup).
- Both accounts have moved: the owner's at 04:34:02, the teacher's at 10:39:01.
  Both were compared with their old documents. All the old `documents` rows are
  in place.
- CI: `checks` and `tdd-evidence` passed on head `5012f99` (run 51052721425), and
  `checks` passed on the merge commit (run 52901704112).
- Decisions: DEF-003 "Accepted" (2026-12-19); "Checks only"
  ([#101](https://github.com/denysLystopadskyy/lesson-planner/issues/101)). They are
  recorded in [backend.md](../../.claude/context/backend.md),
  [state-management.md](../../.claude/context/state-management.md),
  [storage-data-contract.md](../../.claude/context/storage-data-contract.md) and
  [deployment.md](../../.claude/context/deployment.md).

## The release day (2026-12-30 and 2026-12-31)

The source is the comments of [issue #124](https://github.com/denysLystopadskyy/lesson-planner/issues/124) of those two days. All
times are UTC. The plan of the day was written for 24 December 2026; the switch
did not happen then. On 2026-12-30 a pre-check (20:06 to 20:19) found that one
`data` document had changed on 2026-12-25 12:46:17, after the snapshot of 21
December, so that snapshot was out of date.

| Time (UTC)            | What happened                                                                                                                                                                                                                                                                                                |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 30 Dec, about 20:25   | The owner opened the release day ("Start now").                                                                                                                                                                                                                                                              |
| 30 Dec, 20:27:24      | The rehearsal key was stored as the environment secret. The owner reported the private notes, the backup files and that the teacher had stopped editing.                                                                                                                                                     |
| 30 Dec, 20:29         | On the owner's words "Delete the trial snapshot", the planning session deleted `before-the-switch-2026-12-21`. From then until the run had passed, no manual snapshot existed.                                                                                                                               |
| 30 Dec, 20:30:55      | The owner started run [52834158829](https://github.com/denysLystopadskyy/lesson-planner/actions/runs/52834158829) from `main`, with branch `claude/p8-06b-the-switch-3daf34`, commit `5012f99` and snapshot `yes`, and approved it at about 20:34.                                                           |
| 30 Dec, 23:51 – 23:52 | The run had waited 3 hours and 20 minutes for a runner (GitHub incident "Run start delays for Actions runners", open since 20:05). The job took 72 seconds, first attempt, all steps green: "Rehearsal: 2 of 2 accounts equal.", both runbook lines, the branch deleted.                                     |
| 30 Dec, 23:52:41      | The snapshot `before-the-switch-2026-12-30` was made. Neon stamps it 21:51:34, the time of the database's last write, because production's compute was suspended then. "Changed since the snapshot" is read against 21:51:34, the earlier time.                                                              |
| 30 Dec, 23:53         | Read: production untouched, no account moved. The planning session advised no merge at that hour, with the incident still open.                                                                                                                                                                              |
| 31 Dec, 04:18         | The owner wrote "Key gone". The environment holds only the project id; the revoke in Neon rests on the owner's word. GitHub was operational again. Production, the head of #159 and `main` were unchanged.                                                                                                   |
| 31 Dec, about 04:23   | The owner gave the go ("Merge 159 now") and said the teacher kept the planner closed.                                                                                                                                                                                                                        |
| 31 Dec, 04:24         | **The read before the merge failed.** The owner's own `data` document had been saved twice, at 04:23:01 and 04:23:22, after the snapshot and the rehearsal. The teacher's account had not changed. The six limit counts were 0 (04:25). No merge.                                                            |
| 31 Dec, about 04:30   | **The owner's decision: "Merge without a repeat".** The two saves were the owner's own edits. (The comment was posted at 04:29:17.)                                                                                                                                                                          |
| 31 Dec, 04:29:50      | Read right before the merge: #159 at `5012f99`, clean, both CI jobs green, code fingerprint `d6ef8664a3193c0b`; `main` and the live site at `f56d0b1`; GitHub operational; the teacher's account unchanged; the owner's account in the state of the decision, with no save since 04:23:22; 0 accounts moved. |
| 31 Dec, 04:30:08      | #159 squash-merged, with the head matched, as `f7ce230e006e2dcd5cb6034839c3e184066319f5`.                                                                                                                                                                                                                    |
| 31 Dec, 04:31:52      | Production reported that commit (`db: ok`, `auth: ready`). The planner routes answered `401` without a token. 4 documents, unchanged by the deploy.                                                                                                                                                          |

**The rule that the decision replaced.** The rule was "production has not
changed since the rehearsal". It could not be met without a new run, and the
owner chose not to make one. For this release only it became:

1. the teacher's account has not changed since the rehearsal (same
   `updated_at`, no new `document_versions` row), read again right before the
   merge;
2. the owner's own account may differ from the rehearsed state. That state was
   **not** rehearsed and is in neither the snapshot nor the owner's backup file
   of 30 December. The owner accepted this;
3. `count-limit-breaks.sql` on the present state gives 0 in all six rows.

No new rehearsal, snapshot or backup file was made.

**After the merge.**

| Step | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1   | **Passed** (moved at 04:34:02). One account moved, the owner's; not locked. Compared in Neon, old document against new rows: the same number of groups; the same set of lesson dates, none twice; the same number of months with their own price, no price different; the same group price; every lesson `planned`. **Limit, corrected at 04:43:** the comparison was by one group. For an account with several groups it must pair each date with its group.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| B2   | **Passed, by the rule of the step; there was no separate statement.** The step given at 04:35 said: compare the screen; if everything is equal, go on to B3; if something differs, write "not equal". The owner went on to B3 and wrote "Edited".                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| B3   | **Passed** (04:38). Two lessons added in one save at 04:37:52, one in a month that had lessons and one in a month that had none, which got its month row. Before that, a save at 04:35:46 removed two lessons (2 `row_history` rows) and a save at 04:37:23 changed a group's currency; the owner confirmed all as their own actions. `revision` 3. The two added lessons were not removed then (read at 05:38). One planned test lesson was unticked at 11:20, in the save check of batch 8.6c.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| B4   | **Done.** First try, about 04:40: the owner wrote "Hers is equal", but there was no `planners` row for the teacher's account and no `/api/planner/open` record for it. What was compared was an old tab or a cached page (it reads the old documents, which are untouched), or the site was not opened. **Her account moved at 10:39:01.** About 10:40 UTC the owner reported that the teacher had tested: "tested, everything is okay". This is a report that the teacher looked at the planner on the new version, not a recorded comparison with the teacher's note. A session compared the new rows with her old `data` document, group by group (paired by position, names checked), and every check was true: groups, names, currencies, prices, the set of lesson dates in each group, every lesson planned with no time, the months with an own price and their prices. Her old documents are untouched ([record](https://github.com/denysLystopadskyy/lesson-planner/issues/124#issuecomment-8251714764)). About 11:46 the owner answered "Accept the switch", on a question card that said that batch 8.7 has no way back to the old storage. Step 13 asks for a person's comparison of both planners; for the teacher's planner the record is these three facts, and the owner accepted the switch on that basis. |
| B5   | **Done** (about 11:44). The owner wrote "i reloaded". The teacher is signed out of the planner, so she has no open tab to reload; the owner confirmed this reading ("Yes, that is it"). Her next sign-in goes to Google and back (`signIn.social` with a `callbackURL`, `app/src/auth-client.ts`), and that page load brings the code of `d5f2e2d`. **Not verified:** her first sign-in and her first save with the new code. Until batch 8.6c was deployed, the message of this step also said: no import and no Undo while another device is open.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| B6   | **Done** (about 11:46). The owner's answer on a question card: "Accept the switch" ([record](https://github.com/denysLystopadskyy/lesson-planner/issues/124#issuecomment-8253101723)). At 11:45 the live site reported `d5f2e2d` with `db: ok`, both accounts were in the new storage and not locked, and all the old `documents` rows were in place. The teacher's documents and the owner's `data` document were untouched since the switch. The owner's `settings` document was written at 04:37:23 by the new code, as designed: settings and the template are still saved in `documents`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

**The owner's decision at the first try of B4: "Go on, hold the merges"**
(2026-12-31). Work on batch 8.6c and on the closing records started. Nothing was
to merge on top of the switch until the teacher had opened the new version once
and a session had compared her rows with her old document: the rehearsal proved
that move with the code of `f7ce230`, and a later change to that code would not
be covered. **The hold ended with B4** (10:39). Batch 8.6c merged at 11:33:57
(#168).

**Batch 8.6 is closed (2026-12-31).** Issue #124 was closed at 11:48. The
preview copies of #159 and #168 on Neon are deleted (owner: "Delete both",
11:47). The snapshot `before-the-switch-2026-12-30` still exists. Batch 8.7
([#125](https://github.com/denysLystopadskyy/lesson-planner/issues/125)) is
next; it is the first batch after which there is no way back to the old
document.

## Release-day list: the way back

The full list, steps 1 to 14, is in the full text. **The way back exists until batch 8.7 is merged:** `db/runbooks/return-to-documents.sql` for each
moved account (a Neon write, with the owner's yes), then a `git revert`, merged
and deployed. Batch 8.6c is now on top: read its
[release steps](p8-06c-replaced-on-another-device.md#release-steps-for-the-column) too.
The list was written before 8.6c merged, and a revert of 8.6b with 8.6c on top
has not been described or tried.
After the return, every open tab is reloaded. Later,
`db/runbooks/reopen-after-return.sql` opens each planner again.

## DEF rows and lessons

Fixed here: DEF-043, DEF-048, DEF-057, DEF-058 and DEF-064. Left open: DEF-060,
DEF-061, DEF-067 (the wanted result is the owner's decision) and DEF-068 (no
batch; two fixes were tried and taken out, see the full text). DEF-059, DEF-062
and DEF-065 were fixed in [8.6c](p8-06c-replaced-on-another-device.md). Lessons
37 to 41 in [lessons-learned.md](lessons-learned.md) come from the release day.

## TDD log

| Step             | Commit    | Command                                                                                              | Result                                                                                                            |
| ---------------- | --------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Red              | `7ee0744` | `npx vitest run scripts/test-seed.test.mjs`                                                          | fails with: `expected 404 to be 200`                                                                              |
| Green            | `e558997` | `npx vitest run scripts/test-seed.test.mjs`                                                          | passes                                                                                                            |
| Test             | `748b47e` | `npx playwright test e2e/features/old-tab-after-move.spec.ts`                                        | passes (characterization of today's app, C18)                                                                     |
| Red              | `d84f764` | `npx vitest run api/rehearsal-guard.test.ts`                                                         | fails with: `expected null to deeply equal Any<String>`                                                           |
| Green            | `22b6c29` | `npx vitest run api/rehearsal-guard.test.ts`                                                         | passes                                                                                                            |
| Red              | `2bf8029` | `npx vitest run api/planner-screen.test.ts`                                                          | fails with: `Error: not implemented`                                                                              |
| Green            | `2a6b2ba` | `npx vitest run api/planner-screen.test.ts`                                                          | passes                                                                                                            |
| Refactor         | `215fe10` | `npm run typecheck:api`                                                                              | passes (types of the test only)                                                                                   |
| Red              | `274056d` | `npx vitest run app/src/store.test.ts`                                                               | fails with: `expected { key: undefined, document: undefined } to deeply equal { kind: 'items', conflicts: [] }`   |
| Red              | `274056d` | `npx vitest run app/src/planner-save-loop.test.ts`                                                   | fails with: `Error: not implemented`                                                                              |
| Red              | `bdf3aff` | `npx vitest run app/src/route.test.ts`                                                               | fails with: `expected { view: 'group', index: +0 } to deeply equal { view: 'main' }`                              |
| Red              | `2a9cf72` | `npx vitest run app/src/planner-switched-off.test.ts`                                                | fails with: `expected [ 'StoreProvider.tsx' ] to deeply equal []`                                                 |
| Green            | `2c3efe3` | `npx vitest run app`                                                                                 | passes                                                                                                            |
| Red              | `f2125e5` | `npx vitest run api/deployed-entry.test.ts`                                                          | fails with: `expected 404 to be 401`                                                                              |
| Green            | `5b9e615` | `npm run test:unit`                                                                                  | passes                                                                                                            |
| Refactor         | `096be8e` | `npm run format:check`                                                                               | passes                                                                                                            |
| Red              | `bb50d71` | `npx vitest run app/src/store.test.ts`                                                               | fails with: `expected '2026-06-15T09:00:00.000Z' to be null`                                                      |
| Green            | `1e7f980` | `npx vitest run app/src/store.test.ts`                                                               | passes                                                                                                            |
| Red              | `cc33179` | `npx vitest run api/planner-screen.test.ts`                                                          | fails with: `expected [ 'B', 'A' ] to deeply equal [ 'A', 'B' ]`                                                  |
| Green            | `04b5c50` | `npx vitest run api/planner-screen.test.ts`                                                          | passes                                                                                                            |
| Test             | `d49c4ff` | `npm run test:e2e`                                                                                   | passes (the browser specs moved to the planner routes)                                                            |
| Test             | `fce748d` | `npx playwright test e2e/features/payment-messages-after-move.spec.ts e2e/features/two-tabs.spec.ts` | passes (C24, C25)                                                                                                 |
| Test             | `1f41bbc` | `npx playwright test e2e/features/remote-load.spec.ts`                                               | passes (C23's time zone, DEF-048)                                                                                 |
| Refactor         | `803d588` | `npm run check:pii`                                                                                  | passes (test ids without long digit runs)                                                                         |
| Test             | `0d17c5d` | `npx vitest run app/src/planner-save-loop.test.ts`                                                   | passes (the old loop's cases ported; Reload during a load, after F10)                                             |
| Test             | `3cc5414` | `npx playwright test e2e/features/group-regressions.spec.ts`                                         | passes (DEF-026's rule, F29)                                                                                      |
| Red              | `6fdd537` | `npx vitest run app/src/store.test.ts`                                                               | fails with: `expected 'Lessons for {{month}}.' to be 'Mine'`                                                      |
| Red              | `6fdd537` | `npx vitest run app/src/planner-save-loop.test.ts`                                                   | fails with: `expected 14000 to be 12000`                                                                          |
| Red              | `6fdd537` | `npx vitest run api/planner-screen.test.ts`                                                          | fails with: `Property failed after 1 tests`                                                                       |
| Red              | `6fdd537` | `npx vitest run app/src/move-failed-backup.test.ts`                                                  | fails with: `Error: not implemented`                                                                              |
| Green            | `57f8e5f` | `npm run test:unit`                                                                                  | passes                                                                                                            |
| Test             | `988bbf6` | `npx playwright test e2e/features/remote-save.spec.ts`                                               | passes (a price edit keeps every lesson's id, finding 11)                                                         |
| Test             | `d8d8ca4` | `npx playwright test e2e/features/remote-save.spec.ts`                                               | passes (an open editor asks; the closed notice)                                                                   |
| Refactor         | `2489d6b` | `npx vitest run app/src/planner-save-loop.test.ts`                                                   | passes (F33, F34: code no test could tell apart, removed)                                                         |
| Red              | `aa23ffe` | `npx vitest run app/src/planner-save-loop.test.ts`                                                   | fails with: `expected undefined to be true`                                                                       |
| Red              | `aa23ffe` | `npx vitest run app/src/move-failed-backup.test.ts`                                                  | fails with: `expected false to be true`                                                                           |
| Green            | `fc3536e` | `npm run test:unit`                                                                                  | passes                                                                                                            |
| Test             | `0b04313` | `npx playwright test e2e/features/stored-limit-values.spec.ts`                                       | passes (the failed-move note, scoped review 1)                                                                    |
| Test             | `8bbf78e` | `npx vitest run app/src/planner-save-loop.test.ts`                                                   | passes (an undone edit in a stale tab, after F46)                                                                 |
| Red              | `9d9e8ce` | `npx vitest run app/src/planner-save-loop.test.ts`                                                   | fails with: `expected true to be null`                                                                            |
| Red              | `9d9e8ce` | `npx vitest run app/src/move-failed-backup.test.ts`                                                  | fails with: `Cannot read properties of undefined`                                                                 |
| Green            | `80061cd` | `npm run test:unit`                                                                                  | passes                                                                                                            |
| Test             | `b0307cd` | `npx vitest run app/src/conflict-lines.test.ts`                                                      | passes (why a Reload failed, one case per kind)                                                                   |
| Red              | `1fe621a` | `npx vitest run app/src/move-failed-backup.test.ts`                                                  | fails with: `Cannot read properties of undefined`                                                                 |
| Green            | `0aefc2d` | `npm run test:unit`                                                                                  | passes                                                                                                            |
| Test             | `a2a928f` | `npx vitest run api/planner-replace-conflict.test.ts`                                                | passes (DEF-059, today's result pinned; F55, F56)                                                                 |
| Test             | `9fcf185` | `npx vitest run app/src/planner-save-loop.test.ts`                                                   | passes, DEF-060 and DEF-061 skipped (without the flag they fail)                                                  |
| Red              | `a77b7e7` | `npx playwright test e2e/features/two-tabs.spec.ts`                                                  | fails with: `toHaveCount(expected) failed`                                                                        |
| Red              | `a77b7e7` | `npx playwright test e2e/features/remote-import.spec.ts`                                             | fails with: `toHaveCount(expected) failed`                                                                        |
| Green            | `6ee1110` | `npx playwright test e2e/features/two-tabs.spec.ts e2e/features/remote-import.spec.ts`               | passes                                                                                                            |
| Red              | `aeb7918` | `npx playwright test e2e/features/remote-import.spec.ts`                                             | fails with: `Received: "From her file"`                                                                           |
| Green            | `a74c7f6` | `npx playwright test e2e/features/remote-import.spec.ts e2e/features/two-tabs.spec.ts`               | passes                                                                                                            |
| Test             | `d95cdf5` | `npx playwright test e2e/features/two-tabs.spec.ts e2e/features/remote-import.spec.ts`               | passes (no editor open, Keep this screen, a payment message on Reload; F66, F67)                                  |
| Test             | `220f62c` | `npx playwright test e2e/features/remote-import.spec.ts`                                             | passes (a Save under the Reload dialog sends nothing; F70)                                                        |
| Test             | `93432c4` | `npx playwright test e2e/features/remote-import.spec.ts`                                             | passes (the address after a Reload drops an editor; the layout effect's `close()` taken out once)                 |
| Test             | `9fe546c` | `npx playwright test e2e/features/remote-import.spec.ts`                                             | passes, the DEF-068 case skipped (`test.fixme`; without the flag it fails with `Received string:  "about:blank"`) |
| Test             | `35f80f3` | `npx playwright test e2e/features/remote-import.spec.ts`                                             | passes (one helper for the waits that show an absence)                                                            |
| Red, taken out   | `3152e54` | `npx playwright test e2e/features/routing.spec.ts`                                                   | failed with `Received: "null"` (DEF-068, first design)                                                            |
| Red, taken out   | `3152e54` | `npx playwright test e2e/features/remote-import.spec.ts`                                             | failed with `Received string: "about:blank"` (DEF-068, first design)                                              |
| Green, taken out | `6c32c2f` | `npx playwright test e2e/features/routing.spec.ts e2e/features/remote-import.spec.ts`                | passed (the first design)                                                                                         |
| Test, taken out  | `4338918` | `npx playwright test e2e/features/routing.spec.ts`                                                   | passed (C30 of the first design)                                                                                  |
| Test, taken out  | `9f4e7e8` | `npx playwright test e2e/features/routing.spec.ts`                                                   | passed (C30 of the first design)                                                                                  |
| Red, taken out   | `7fd12d4` | `npx playwright test e2e/features/routing.spec.ts`                                                   | failed with `Received: visible` (DEF-068, second design)                                                          |
| Green, taken out | `e598a2c` | `npx playwright test e2e/features/routing.spec.ts e2e/features/remote-import.spec.ts`                | passed (the second design)                                                                                        |
| Test, taken out  | `373dd4e` | `npx playwright test e2e/features/routing.spec.ts`                                                   | passed (C30 of the second design)                                                                                 |
| Red, taken out   | `35ad645` | `npx playwright test e2e/features/routing.spec.ts`                                                   | failed with `Received: "null"` (DEF-068, second design)                                                           |
| Green, taken out | `aa130f3` | `npx playwright test e2e/features/routing.spec.ts e2e/features/remote-import.spec.ts`                | passed (the second design)                                                                                        |
| Test, taken out  | `ccd81d7` | `npx playwright test e2e/features/routing.spec.ts`                                                   | passed (C30 of the second design)                                                                                 |
| Revert           | `8442280` | `npx playwright test e2e/features/routing.spec.ts e2e/features/remote-import.spec.ts`                | passes, the DEF-068 case skipped again (`test.fixme`); the code is as at `eee9c40`                                |

Notes on the evidence, so that nothing reads stronger than it is:

- **Red by a stub.** At `2bf8029` all 5 tests of C19 and C20, and at
  `274056d` all 19 of C21, fail by the stub's "not implemented", not on an
  assertion. At `d84f764` 2 of the 11 failing tests of C9 fail by the stub of
  `serverRefusal`. **C22 has no Red row:** its test is in the Red commit
  `2a9cf72`, but there it fails because its module is missing, and the TDD
  evidence check does not accept "Cannot find module" as a red failure
  (testing.md §1.5 asks for a stub). Found by running the check locally;
  the row was taken out rather than claimed. F13 shows that C22 fails on its
  assertion when a sentence is wrong.
  Fault seeding (below) shows that each of these tests fails on its
  assertion when the code is wrong.
- **Code drafted before its Red commit.** The screen of a failed move, the
  conflict dialog and the provider were written in the working tree before
  the Red commits `2a9cf72` (C13, C22) and before the browser tests that
  cover them (C23, C25); the Red commits were made against the commit
  before, where they fail. Recorded; no §1.5 exception fits.
- **At `274056d`**, 36 of the 49 store tests pass against the old store: the
  C3 cells of the status table did not change meaning.
- **A test fixed in a Green commit:** `2c3efe3` fixed one case of the route
  test of `bdf3aff` ("a value that is not a lower-case UUID"): its capital
  variant was an id with no letters, so it could not be in capitals.
  Recorded.
- **Tests changed on purpose with the switch:** C13 (`2a9cf72`), C16
  (`f2125e5`), C8's last case (`5b9e615`), and the browser specs (`d49c4ff`,
  each reason in "The comparison of test titles").
- **The second cycle** (the final review's findings): at `6fdd537` the
  store fails 2 tests, the save loop 6 (2 of them by the stub of
  `setEditing`), the screen 2, and C26 all 3 by the stub of
  `failedMoveBackup`. Each row's message is the first failure of its file.
  The closed notice and App's wiring of `setEditing` were written in the
  Green `57f8e5f` before their browser tests (`d8d8ca4`); F40 and F41
  show that those tests fail when the code is wrong.
- **The third cycle** (the first scoped review's findings): at `aa23ffe`
  the save loop fails 6 tests and C26 1, each on an assertion; the browser
  case "A Reload whose load fails says so, …" fails on its text. One test
  was corrected in the Green: "an editor's Done and its close in one render
  send the edit before any load" waited 0 ms, but the edit's normal wait is
  1 s; it now waits 1 s. Run with the corrected test against the code of
  `aa23ffe`, it still fails (`expected '/api/planner/open' to be
'/api/planner/changes'`). The failed-move note's browser case (`0b04313`)
  tests code of the second cycle's Green.
- **The planning session's round** (records and tests only; no change of
  behaviour): `a2a928f` is a `Test:` commit of characterization tests
  (testing.md §1.5). They pin today's result of DEF-059, which already
  exists, so they cannot fail first; F55 and F56 make them fail. Pinning
  today's result goes against the registry's rule that a test never asserts
  a defect as expected. The wanted result is the owner's decision (TBD), so
  there is nothing else to pin yet; the DEF row says so, and the tests change
  to the wanted result once it is decided. `9fcf185` holds two skipped pins
  with their wanted results, as the rule asks (DEF-060, DEF-061).
- **The fourth cycle** (the second scoped review's findings): at `9d9e8ce`
  the save loop fails 4 tests and C26 1. Two cases of that commit pass
  there, because they describe what the third cycle's code already does:
  the load after Done's save, and an undo after a lost answer. One case of
  the Red commit, "a load not drawn yet when an editor opens is dropped, …",
  was removed in the Green: finding 3 of that review is not a defect (see
  Reviews), so the case asserted the wrong thing.
- **The sixth cycle** (DEF-064, C29): at `a77b7e7` six browser tests fail,
  each on an assertion. Five fail with `Expected: 0` and `Received: 1` (the
  form, the calendar, the message or the template editor is still there).
  "There is no moment …" fails with `Expected: false` and `Received: true`:
  its script saved the form. Five of the six tests and the code were written
  first on the branch of batch 8.6c and copied by hand, so the code existed
  before this Red commit. The sixth test, about the load that waited, is new
  here.
- **The seventh cycle** (the fresh review of `397d9a1`, finding 1): at
  `aeb7918` three browser tests fail, each on an assertion. The Save of an
  editor opened with Forward wrote `From her file` over `From elsewhere`
  (`Received: "From her file"`). "There is no moment …" fails with
  `Expected: false`, `Received: true`. The failed Reload fails with
  `Expected: 1`, `Received: 0`: the editor was gone. The Reload case of the
  sixth cycle moved in `d95cdf5`, from the describe of C6 to the one of C29
  (finding 4); the TDD log names files, not tests, so its rows stay true.
- **The `Test:` commit `d95cdf5`** holds tests of behaviour that `a74c7f6`
  and the sixth cycle already built (testing.md §1.5): she stays on her week
  when no editor is open (the guard `if (editing)` in `dropOldCopies`,
  finding 3); "Keep this screen" leaves a form open; a payment message and its
  group close on Reload. They cannot fail first. F66 takes the guard out, and
  the week case fails; F67 drops old copies when any conflict ends, and the
  "Keep this screen" case fails.
- **The `Test:` commits `220f62c`, `93432c4`, `9fe546c` and `35f80f3`** (the
  scoped re-read of `043e259`; no app code changed) hold tests of behaviour
  that exists already (testing.md §1.5), so none can fail first.
  - `220f62c`: a Save pressed in an editor over the Reload dialog sends
    nothing, before her click on Reload and while the load is out. F70 takes
    the two guards on `conflict` out of the save loop: the first case fails
    (`PUT /api/planner` is sent). F71 also takes out `inFlight = true` in
    `reload()`: both fail. The second case alone needs F71, because the
    Reload itself holds the loop while the load is out. The cases wait longer
    than the one-second debounce, because no event marks that nothing
    happened (the helper `quietFor`, `35f80f3`).
  - `93432c4`: two Reload cases check that the address has left `#/template`.
    With the `close()` of the layout effect taken out they fail with
    `Received string: "http://localhost:4173/#/template"`. Before, only one
    case failed (the one of the sixth cycle's "waits again").
  - `9fe546c`: DEF-068, pinned with `test.fixme` as the registry asks. Run
    once with the flag off, it fails with `Received string: "about:blank"`:
    she left the app.
- **`Test:` commits** hold tests of behaviour that the commits before them
  built (the browser specs, C24, C25, C23's time zone), and C18, the
  characterization of today's app. Their fault seeding is below.
- **DEF-068: the rows marked "taken out"** (2026-12-22). Both designs were
  committed Red first, then Green, and their tests were added in `Test:`
  commits. The owner then decided "back it out", and the `Revert:` commit
  `8442280` took the code and the tests out. The rows stay, so that the log
  shows what happened. They are not written as `Red` and `Green` rows,
  because the TDD evidence check would run them: it runs a Red row's command
  at its commit and again at the head, where it must pass. These commands
  name whole spec files, so at the head they pass without the C30 cases, and
  the check would report a change from red to green that is not in the tree.
  The check reads only the rows whose first cell is `Red` or `Green`, so it
  skips these. It has no form for a row that was taken out, and the script is
  not changed in this batch. As Red rows they were checked while their code
  was in the tree: locally at `f2501bc` (24 Red rows) and at `973cde4` (26),
  exit 0 both times, and CI's `tdd-evidence` job passed on `0056846` and on
  `724e79a`. The
  revert itself needs no Red row: `useHashRoute.ts` is again the same as on
  `main`.

## Still open

- **Not verified:** the teacher's first sign-in and first save with the code of
  `d5f2e2d`; real Safari, iOS, a released Firefox 147 or later; a real cancelled
  "leave page" warning, a real Back to another document and a real restore from
  the back/forward cache.
- **Known limit:** an editor opened over the conflict dialog can be used, and
  its Save is dropped without a word.
- Batch 8.7 is next
  ([#125](https://github.com/denysLystopadskyy/lesson-planner/issues/125)). After it
  there is no way back to the old document.

## Where the full text is

`d5f2e2d:docs/plan/p8-06b-the-switch.md`, on `main`. That text has the design, the tests and the release-day list. It does not have the record of the release day, which is on this page. Its
sections: "Goal", "Test basis", "Existing solutions", "Product risks", "Entry criteria", "Test conditions", "Tasks", "TDD log", "The conditions of the 8.6a check", "Acceptance criteria", "Exit criteria", "The comparison of test titles", "Confirmation and regression testing", "Fault seeding", "Results", "Reviews", "The planning session's round (records and tests only)", "DEF-064, fixed after the reviews", "DEF-068: two fixes tried and taken out", "Release-day list", "Merge order and dependencies".
