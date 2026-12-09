# Batch 6.3 — Move local data into the account, then clean localStorage

Phase 6 · [Plan home](README.md) · Prev: [6.2](p6-02-remote-store.md) · Next: [6.5](p6-05-recovery-erasure.md)

**Merged** on 2026-11-30 in #94 (`666e46e`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p6-03-move-local-data.md`.

## Goal

When she signs in, any planner data in this browser is uploaded once, read back
and compared, and only then removed from `localStorage`. Remote-mode import
works and its undo works on an empty planner. A signed-out visitor with no local
data sees only a sign-in screen.

## What landed

- `app/src/start-mode.ts`: `startMode` gives `local`, `sign-in`, `loading` or
  `remote` before anything renders.
- `app/src/migration.ts`: `decideStart` (`use-server`, `upload`, `choose`,
  `clear-local`, and `notify` for unreadable data), `prepareUpload` (the
  repaired data; a bad date or U+0000 is left out and named),
  `uploadAndVerify` (`PUT` ×3, `GET`, compare), `moveLocalData` and
  `clearIfUnchanged` (it reads the browser again before every clean-up).
  Nothing is cleared before every key is read back and matched.
- `app/src/storage.ts`: `readLocalSnapshot` and `clearLocalPlannerData`.
- `SignInScreen` (new testid `sign-in-screen`, added to the contract and to
  testing.md §2.2 in the Red commit) and `MoveDataDialog` (**Download a backup
  first**, **Not now**, Keep with a confirmation).
- Remote-mode import keeps its undo in memory. This fixes DEF-029 and removes
  DEF-030's cause in remote mode.
- Specs that started empty and signed out now start signed in or keep local
  data (the full page lists each one). One review fix before the pull request,
  then review rounds 2 to 4 and a follow-up.
- Counts: `test:unit` 801, `test:e2e` 288 (278 pass; the 10 known container
  failures). Coverage 37 / 37. Fault seeding F1 to F13, G1 to G19 and T1 to
  T3, all caught.
- Test conditions: C1 `decideStart`, C2 `clearLocalPlannerData`, C3 upload
  happy path, C4 clear only after verify (R8), C5 both sides have data, C6
  import in remote mode, C7 the teacher's cutover path, C8 `startMode`, C9 the
  sign-in screen.

## Decisions

- The move, the clean-up list and the start decision:
  [storage-data-contract.md](../../.claude/context/storage-data-contract.md)
  and [state-management.md](../../.claude/context/state-management.md),
  sections "Built in batch 6.3".
- Owner, 2026-11-29: Keep needs a confirmation with a backup first; **Not now**
  closes the dialog. Owner, 2026-11-30: `.corrupt.backup` copies are removed
  after a verified move (the list of 2026-11-15 confirmed); "Replace with this
  browser's data" has no confirmation, because `document_versions` is its
  safety net; the dialog names data that could not be read.

## Defects and lessons

- DEF-029 and DEF-030 are fixed in remote mode. Local mode keeps them until
  GitHub Pages retires in [4.4](p4-04-retire-github-pages.md).
- No lesson cites this batch.

## TDD log

| Step  | Commit    | Command                                                                                             | Result                                                                                                                                                                                                                                                                                  |
| ----- | --------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red   | `5ba8cef` | `npm run test:unit -- app/src/start-mode.test.ts app/src/migration.test.ts app/src/storage.test.ts` | fails with: `Error: not implemented` — 77 of 128 tests fail: every test that calls a stub (`startMode`, `decideStart`, `prepareUpload`, `uploadAndVerify`, `moveLocalData`, `clearLocalPlannerData`, `readLocalSnapshot`). The 51 that pass are the storage tests that already existed. |
| Green | `f027142` | same command                                                                                        | passes: 128 of 128. The whole `test:unit` run passes                                                                                                                                                                                                                                    |

Commits `560009c`, `58beb71` and `647ac75` change specs and docs only.

### Review fix: the move names the account it was shown

| Step  | Commit    | Command                                          | Result                                                                                                                                                                                                                                                                                                                                                                      |
| ----- | --------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red   | `69d0769` | `npm run test:unit -- app/src/migration.test.ts` | fails with: `AssertionError: expected true to be false` — 2 of 47 tests fail: "the account changed after the dialog was shown → not ok, and nothing is overwritten" and its `moveLocalData` twin ("nothing is cleared"). The retry-after-a-half-finished-move test passes at Red (the fresh `GET` made it work); it is a test of existing behaviour that the fix must keep. |
| Green | `579cb1b` | same command                                     | passes: 47 of 47. The whole `test:unit` run passes: 732 of 732                                                                                                                                                                                                                                                                                                              |

### Review round 2: the Opus review of pull request #94

| Step  | Commit    | Command                                                                                                                                             | Result                                                                                                                                                                                                                                                                                                                                                                                              |
| ----- | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red   | `01e6a04` | `npm run test:unit -- app/src/migration.test.ts app/src/storage.test.ts`                                                                            | fails with: `Error: not implemented` — 18 of 133 tests fail. 10 hit the stubs (`unreadableKeys`, `clearIfUnchanged`), and 8 fail on assertions such as `expected [] to deeply equal [ 'settings' ]`, `expected 'clear-local' to be 'choose'`, `expected [ 'data', 'settings', 'template' ] to deeply equal [ 'data', 'template' ]`. The signatures carry the new arguments; the bodies ignore them. |
| Green | `b23dd21` | same command                                                                                                                                        | passes: 133 of 133. The whole `test:unit` run passes: 792 of 792                                                                                                                                                                                                                                                                                                                                    |
| Test  | `5d46316` | `npx playwright test e2e/features/group-name-partitions.spec.ts e2e/features/group-price-boundaries.spec.ts e2e/features/group-regressions.spec.ts` | passes: tests for behaviour that already exists (testing.md §1.5): local-mode twins of the name and price boundary specs, and of the markup-name case (M10). They pass at the commit that adds them, so they are not Red evidence.                                                                                                                                                                  |

The `Test:` commit `5d46316` is proven by the seeded faults T1 and T2.

### Review round 3: the advisor's check before the final push

| Step  | Commit    | Command                                                    | Result                                                                                                                                                                                                                                                                                                    |
| ----- | --------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red   | `3e3540f` | `npx playwright test e2e/features/move-local-data.spec.ts` | fails with: `Error: expect(locator).toHaveText(expected) failed` — 1 of 27 tests fails: "Not now after a half-finished move opens her account as it really is". The screen showed "No groups yet" while her account held her groups, because the gate opened the snapshot taken when the dialog appeared. |
| Green | `8e45319` | same command                                               | passes: 27 of 27                                                                                                                                                                                                                                                                                          |

### Round 3: the owner's answers of 2026-11-30

| Step  | Commit    | Command                                                                  | Result                                                                                                                                                                                                                                                                                                           |
| ----- | --------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red   | `93cee14` | `npm run test:unit -- app/src/storage.test.ts app/src/migration.test.ts` | fails with: `Error: not implemented` — 6 of 136 tests fail. 3 hit the `listCorruptCopies` stub, and 3 fail on assertions such as `expected [ …(2) ] to deeply equal []` (a `.corrupt.backup` copy was not removed) and `expected 'The stored settings could not be read…' not to match /stay in this browser/i`. |
| Green | `65ba6cf` | same command                                                             | passes. The whole `test:unit` run passes: 795 of 795                                                                                                                                                                                                                                                             |
| Test  | `ceafc8f` | `npx playwright test e2e/features/move-local-data.spec.ts`               | passes: characterization tests for behaviour that already exists (testing.md §1.5), proven by the seeded fault T3 below.                                                                                                                                                                                         |

The `Test:` commit `ceafc8f` is proven by the seeded fault T3.

### Round 4: unreadable data is never silent, and Keep waits

| Step  | Commit    | Command                                          | Result                                                                                                                                                                                                                                                                                                                                                           |
| ----- | --------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red   | `416987d` | `npm run test:unit -- app/src/migration.test.ts` | fails with: `AssertionError: expected 'use-server' to be 'notify'` — 8 of 71 tests fail: cells U1 to U5 of the new `decideStart` table (`expected 'use-server' to be 'upload'`, `'choose'` …), "settings that could not be read … choose" (`expected 'clear-local' to be 'choose'`), and the two `prepareUpload` and `uploadAndVerify` cells for skipped groups. |
| Green | `f9aba6a` | same command                                     | passes: 71 of 71. The whole `test:unit` run passes: 801 of 801                                                                                                                                                                                                                                                                                                   |

### Follow-ups (2026-11-30)

| Step     | Commit    | Command                                                    | Result                                                                                                                                                                                                                                                                                                            |
| -------- | --------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red      | `137f9c2` | `npx playwright test e2e/features/move-local-data.spec.ts` | fails with: `Error: expect(locator).toHaveAccessibleName(expected) failed` — 3 of 36 tests fail. Received `"Move your planner to your account"` in notice mode; and the two "checking" specs: `Error: expect(locator).toHaveText(expected) failed` and `Error: expect(locator).toBeVisible() failed` (no status). |
| Green    | `b9d398c` | same command                                               | passes: 36 of 36                                                                                                                                                                                                                                                                                                  |
| Test     | `16a651d` | `npm run test:unit -- app/src/migration.test.ts`           | passes: characterization tests (testing.md §1.5) for U7 to U9, proven by two seeded faults (below). They are not Red evidence.                                                                                                                                                                                    |
| Refactor | `8c6ad25` | none                                                       | comment only                                                                                                                                                                                                                                                                                                      |

The `Test:` commit `16a651d` is proven by two seeded faults in `decideStart`
(`notify` whenever settings are unreadable; `use-server` for "nothing
readable").

## Open after the merge

- **The R8 production check is owed:** a real Google sign-in, one move, and
  the DevTools Application tab shows no planner key in `localStorage`. The page
  records no date. On 2026-12-09 the teacher loaded her backup file into her
  account ([4.3](p4-03-cutover-to-vercel.md)); no DevTools check is recorded.
  A person (not named).
- "Clear All" in remote mode has no undo, and its confirmation says "This
  cannot be undone". Left for a later batch.
- The new sign-in screen and move dialog have no pixel baseline. Adding two is
  the owner's choice.
- A person checks the GitHub Pages site after the merge (acceptance criterion
  6). The page records no result.
