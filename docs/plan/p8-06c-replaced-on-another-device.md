# Batch 8.6c — After a replacement on another device: reload, and no old Undo

Phase 8 · [Plan home](README.md) · Prev: [8.6b](p8-06b-the-switch.md) · Next:
8.7 · Issue: [#160](https://github.com/denysLystopadskyy/lesson-planner/issues/160)

**Merged** on 2026-12-31 at 11:33:57 UTC in
[#168](https://github.com/denysLystopadskyy/lesson-planner/pull/168) as squash commit
`d5f2e2d`. **Closed** the same day, with release step 8. Shortened on 2026-12-31. Full text: `d5f2e2d` (see the end of this page).

## Goal

After another device replaced the whole planner, a device that still holds the old
planner says so and offers only a reload (DEF-059). Once a tab has loaded changes
from another device, it no longer offers the Undo of an import (DEF-062). An import
works on the planner that is on screen when the file has been read (DEF-065).

## What landed

- A column `planners.replaced_revision` (migration `0002`), on production since
  2026-12-31 11:01 UTC, migration id `2d471e7a-58e8-4f81-8a68-e30226eaa89d`.
- Decisions: DEF-059, the owner: "Add the column" (2026-12-21). The end of the Undo
  offer (DEF-062) is the planning session's call, changeable by the owner. They are
  recorded in [data-modeling.md](../../.claude/context/data-modeling.md),
  [backend.md](../../.claude/context/backend.md) and
  [state-management.md](../../.claude/context/state-management.md).
- After the merge, read by the planning session: `/api/health` reported `d5f2e2d`,
  the planner and documents routes answer `401` signed out, and a signed-in load
  answered `200`. CI on `main`: `checks` passed (run 52957191248).

## Release steps for the column

Steps 1 to 4, 7 and 8 are done; step 5 is skipped. All times are UTC,
2026-12-31.

- **Steps 1 to 4** (10:43 to 11:20): the migration on a temporary Neon branch,
  then on production, a read of production, and one saved edit with the code of
  8.6b.
- **Step 5** (a new preview branch) was skipped. Nobody deployed the preview
  again by hand. The push of `3395150` did build it again, on a Neon copy from
  before the column, so this code ran on no preview with the column.
- **Step 7, the merge** (11:33:57, read by the planning session): the owner's
  "Merge on green". The fingerprint of `f7ce230..d5f2e2d` is
  `1557b3a32cf382ca`, the reviewed code. `checks` and `tdd-evidence` of #168 had
  passed. At 11:35:56 `/api/health` reported `d5f2e2d`. Signed out,
  `POST /api/planner/open`, `POST /api/planner/changes`, `PUT /api/planner` and
  `GET /api/documents` answer `401`. Signed in as the owner, a reload made
  `open` answer `200`, and it wrote nothing.
- **Step 8, the reload** (about 11:44): the owner reloaded. The teacher is
  signed out, so she has no open tab; the owner confirmed this. Not verified:
  her first sign-in and save with this code.

**To undo:** revert the code and keep the column. **Then ask her to reload every
open tab and device**, because a tab of this batch has its saves refused by the
older server, and no words on the screen say to reload.

## DEF rows

Fixed: DEF-059, DEF-062, DEF-065. Open: DEF-069 (the Undo offer can end too early) and
DEF-070 (the "Saved" time after a save that only removes,
[#169](https://github.com/denysLystopadskyy/lesson-planner/issues/169)).

## TDD log

| Step  | Commit    | Command                                                                        | Result                                                                                                   |
| ----- | --------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| Red   | `89a3ff4` | `npx vitest run app/src/store.test.ts`                                         | fails with: `expected undefined to be 1`                                                                 |
| Red   | `89a3ff4` | `npx vitest run app/src/planner-save-loop.test.ts`                             | fails with: `expected undefined to be 1`                                                                 |
| Green | `8b75980` | `npm run test:unit`                                                            | passes                                                                                                   |
| Test  | `e331f2c` | `npx playwright test e2e/features/remote-import.spec.ts`                       | passes (a load from elsewhere before the import, after G5)                                               |
| Red   | `984906f` | `npx vitest run api/planner-replace-conflict.test.ts`                          | fails with: `to deeply equal ObjectContaining`                                                           |
| Red   | `984906f` | `npx vitest run api/planner-replaced.test.ts`                                  | fails with: `expected 400 to be 409`                                                                     |
| Red   | `984906f` | `npx vitest run api/planner-schema.test.ts`                                    | fails with: `to have a length of 3 but got 2`                                                            |
| Red   | `984906f` | `npx vitest run api/planner-changes.test.ts`                                   | fails with: `expected { Object (error) } to deeply equal`                                                |
| Red   | `984906f` | `npx vitest run api/planner-history.test.ts`                                   | fails with: `to have property "replacedRevision"`                                                        |
| Red   | `984906f` | `npx vitest run api/return-runbook.test.ts`                                    | fails with: `to have property "replacedRevision"`                                                        |
| Red   | `984906f` | `npx vitest run app/src/planner-sync.test.ts`                                  | fails with: `to match object { replacedRevision: 12 }`                                                   |
| Red   | `984906f` | `npx vitest run app/src/planner-save-loop.test.ts`                             | fails with: `expected undefined to be 4`                                                                 |
| Green | `ef83134` | `npm run test:unit`                                                            | the column alone: the 42 new-behaviour tests and 1 older one fail (notes)                                |
| Green | `9405133` | `npm run test:unit`                                                            | the column alone: 1721 pass; the 42 new-behaviour tests still fail (notes)                               |
| Green | `5253e01` | `npm run test:unit`                                                            | passes                                                                                                   |
| Test  | `4a09d72` | `npx playwright test e2e/features/remote-import.spec.ts`                       | passes (the older dialog's editor, after the Green; it fails when the code is limited to the new dialog) |
| Red   | `f935c75` | `npx vitest run api/planner-replaced.test.ts`                                  | fails with: `expected 200 to be 409`                                                                     |
| Red   | `f935c75` | `npx vitest run api/planner-replace-conflict.test.ts`                          | fails with: `to deeply equal ObjectContaining`                                                           |
| Red   | `f935c75` | `npx vitest run api/planner-history.test.ts`                                   | fails with: `expected 4 to be 1`                                                                         |
| Red   | `f935c75` | `npx vitest run api/return-runbook.test.ts`                                    | fails with: `expected 2 to be 1`                                                                         |
| Red   | `f935c75` | `npx vitest run scripts/hook-timeout.test.mjs`                                 | fails with: `expected 10000 to be greater than or equal to 60000`                                        |
| Green | `dad5a72` | `npm run test:unit`                                                            | passes                                                                                                   |
| Test  | `e8a14a3` | `npx vitest run api/planner-replaced.test.ts`                                  | passes (C15, the code without its column)                                                                |
| Red   | `5f4536e` | `npx vitest run api/planner-replaced.test.ts`                                  | fails with: `expected 400 to be 409`                                                                     |
| Red   | `5f4536e` | `npx vitest run api/planner-changes.test.ts`                                   | fails with: `expected { Object (error) } to deeply equal`                                                |
| Red   | `5f4536e` | `npx vitest run app/src/planner-save-loop.test.ts`                             | fails with: `expected undefined to be 4`                                                                 |
| Test  | `41756f7` | `EDIT_AFTER_LOAD=120 npx playwright test e2e/features/edit-after-load.spec.ts` | passes by hand; skipped without the variable                                                             |
| Green | `fe5e31a` | `npm run test:unit`                                                            | passes                                                                                                   |
| Red   | `1c08013` | `npx playwright test e2e/features/two-tabs.spec.ts`                            | fails with: `toHaveCount(expected) failed`                                                               |
| Red   | `1c08013` | `npx playwright test e2e/features/remote-import.spec.ts`                       | fails with: `Received: "Account template"`                                                               |
| Green | `383c9a7` | `npm run test:e2e`                                                             | passes                                                                                                   |
| Test  | `253f11c` | `npx playwright test e2e/features/two-tabs.spec.ts`                            | passes (the calendar)                                                                                    |
| Red   | `22e9513` | `npx playwright test e2e/features/two-tabs.spec.ts`                            | fails with: `toHaveCount(expected) failed`                                                               |
| Green | `f7707bc` | `npx playwright test e2e/features/two-tabs.spec.ts`                            | passes                                                                                                   |
| Test  | `a8d0f5b` | `npx vitest run api/planner-move-column.test.ts`                               | passes (C19, behaviour that exists; faults L1 to L8)                                                     |
| Test  | `5013c36` | `npx vitest run api/planner-move-column.test.ts`                               | passes (C19, without the column; fault L9)                                                               |
| Red   | `68ee72c` | `npx vitest run app/src/planner-save-loop.test.ts`                             | fails with: `expected +0 to be 1`                                                                        |
| Green | `caf61bd` | `npx vitest run app/src/planner-save-loop.test.ts`                             | passes                                                                                                   |
| Test  | `9e5d48e` | `npx vitest run api/planner-replace-conflict.test.ts`                          | passes (C11, the replacing device saves on; fault N4)                                                    |

Notes on the evidence:

- **Red `68ee72c`:** three cases of the save loop fail with this message (a
  lower revision, the same revision, and Reload to a planner that started new).
  "Higher, another number" passes there, and must. The browser case
  "Everything was deleted on another device and started new: …" fails there on
  the Undo button (`Expected: 0`, `Received: 1`), run by hand; it has no row,
  because the commit has a Vitest row.
- **Red `22e9513`:** all four cases of C12 fail, three with `Expected: 0`,
  `Received: 1` (the group's dialog or the editor is still there after the
  load) and "never stands without the dialog" with `Expected: false`,
  `Received: true`. The other nine cases of the file pass. At the merge commit
  `d87fc56` the code is the same, so C12 fails there too (read, not run).
- **The Red rows of DEF-064 (`f935c75` to `1c08013`)** show the first form of
  the fix, on this branch. Their tests were replaced by `main`'s C29. The same
  commands pass at the head.

- **DEF-059, Red `984906f`:** the two browser cases of C12 fail there on the
  dialog "Replaced on another device" (not found), run by hand. They have
  no row of their own: the same commit has Vitest rows, and a Playwright row
  costs the evidence job a build of the app. Three new tests
  pass at Red: an older tab on a planner that was never replaced, and the
  devices that hold the new planner (both are today's behaviour and must
  stay), and "an ordinary save keeps the value", which only compares two
  missing values there. H8 shows that it can fail.
- **The column alone (`ef83134`, `9405133`)** is the evidence that the code of
  today works when the migration goes first. At `9405133`: 1721 passed and 12
  skipped, as before this part, and 42 failed, all of them tests of the new
  behaviour. At `ef83134` one older test failed too, because of the upper
  bound (call 5 above); the fix is `9405133`, and three rows of the schema
  test changed with it. `0002_replaced_revision.sql` was generated again; at
  that time it had run nowhere but in the tests.

- At `89a3ff4` the 3 tests of C1 and the 2 of C2 fail on their assertions.
  The browser case "Another device saves after her import: …" fails there on
  the Undo button (`toHaveCount(0)`), after the other device's group is on
  screen; "Only she edits after her import: …" passes there, and must.
- `e331f2c` is a test written after the Green it tests (G5 showed the gap).
- **The browser cases of the review round** fail at their Red, run by hand:
  C12 at `f935c75` on the template editor, which is still there while Reload
  waits; C17 at `5f4536e` on the group's dialog, which is still there after
  "Use the saved version".
- **The second review, Red `1c08013`:** browser cases only, because the project
  has no React render tests. The form is found uncovered (`Expected: false`,
  `Received: true`); the payment message is still there (`toHaveCount`,
  `Expected: 0`, `Received: 1`); the import writes the old template
  (`Expected: "From elsewhere"`, `Received: "Account template"`). None of them
  depends on luck: a script takes only steps that come before the next task of
  the page, and the file is read when the test says so.
- One run of `npm run test:unit` at `8b75980` reported 5 files failed and 219
  tests skipped (failures in setup, not assertions); its output kept only the
  summary. The two runs after it were green (57 files, 1721 passed, 12
  skipped). Very probably the hook limit of finding 6 in the review round; the
  output that could prove it was not kept.

## Still open

**Known limits:**

- A replacement made while an older version of the code runs is not marked:
  between the migration and this deployment, or after a revert of this batch.
  A tab that holds the planner from before it and edits after the new version
  is live gets the old behaviour.
- A planner that starts new while an older version of the code runs (after a
  revert) holds 0, like the planners of today.
- **A tab of the 8.6b build and a deletion.** Such a tab holds the planner at
  revision R. She deletes her account on another device and starts again. When
  the new planner reaches revision R, a replacement from the old tab is
  accepted, because it says no number and the revision fits: an import, Clear
  All, or an Undo, which writes the deleted planner back. Its edits are
  refused. Release step 8 (every tab is reloaded) limits it.

**Not verified:** a save, an import or an Undo with this code on production; two
real connections; Safari, iOS and Firefox; the words of the new dialog with the
teacher.

## Where the full text is

`d5f2e2d:docs/plan/p8-06c-replaced-on-another-device.md`, on `main`. That text was written before the merge: it shows steps 7 and 8 as open. This page holds what happened. Its
sections: "Goal", "Onto `main`: a merge, not a rebase", "Test basis", "Existing solutions", "The mechanism for DEF-059", "Finding 2 of the review: an edit made from the old screen", "What this batch changes on the move path", "The mechanism for DEF-062", "Product risks", "Entry criteria", "Test conditions", "Tasks", "TDD log", "Acceptance criteria", "The review round (2026-12-21)", "Release steps for the column", "Exit criteria", "Confirmation and regression testing", "Fault seeding", "Results", "Merge order and dependencies".
