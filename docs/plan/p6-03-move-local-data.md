# Batch 6.3 — Move local data into the account, then clean localStorage

Phase 6 · [Plan home](README.md) · Prev: [6.2](p6-02-remote-store.md) · Next: [6.5](p6-05-recovery-erasure.md)

**Planned in batch 6.0 on 2026-11-16. Built on 2026-11-29**, on branch
`claude/p6-03-move-local-data`. Skills: the ISTQB, superpowers and engineering
skills are **not installed in cloud sessions**, so this batch followed
[testing.md](../../.claude/context/testing.md) Part 1 and the TDD rules in
CLAUDE.md directly (the owner was told in the session brief).

## Goal

When she signs in, any planner data in this browser is uploaded once, read back
and compared, and only then removed from `localStorage`. Remote-mode import
works and its undo works on an empty planner. A signed-out visitor with no local
data sees only a sign-in screen.

## Test basis

- The plan section "Batch 6.3" in
  [the Phase 6 plan](../superpowers/plans/2026-11-15-phase-6-server-first.md),
  with its Interfaces block, its "Regression cost" list and "Review focus"
  items 4 and 5.
- [storage-data-contract.md](../../.claude/context/storage-data-contract.md),
  section "Decided on 2026-11-15" (the move, the clean-up list, the three start
  modes).
- [state-management.md](../../.claude/context/state-management.md) (the start
  decision, the gate).
- [testing.md §1.8](../../.claude/context/testing.md#18-product-risks): risk R8.
- The defects [DEF-029 and DEF-030](def-registry.md).
- `fingerprintOf` and `countsLine` in `app/src/backup.ts`; the API from
  [6.1](p6-01-documents-api.md); the remote store from
  [6.2](p6-02-remote-store.md).
- **Owner decision, 2026-11-16 (found in batch 6.1):** the move uploads the
  data the app loaded, **after its repairs**, not the raw `localStorage` text,
  and the move dialog lists the repairs. `localStorage` stays untouched until
  the read-back matches. The reason: the 6.1 server refuses shapes the app only
  mends, such as an override with no `dates` (DEF-021), so a raw upload of old
  data could fail. Recorded in
  [storage-data-contract.md](../../.claude/context/storage-data-contract.md),
  "Built in batch 6.1". The test conditions of this page need a coverage item
  for it: a stored value that needs a repair is uploaded repaired, and the
  dialog names the repair.
- **Two gaps the repaired upload must close (found in batch 6.1's review).**
  The app keeps two kinds of value the server refuses with `400`: a date that
  is not `YYYY-MM-DD` (the app keeps any string as a date), and a string that
  holds U+0000. The upload must normalise such values or report them in the
  move dialog, never send them and fail halfway. The test conditions here need
  a coverage item for each. `api/validation-parity.test.ts` pins both gaps
  ("gaps the 6.3 upload must handle").

## Product risks

| Risk | Likelihood | Impact | Risk level | Effect on testing                                                                                        |
| ---- | ---------- | ------ | ---------- | -------------------------------------------------------------------------------------------------------- |
| R8   | 2–3        | 3      | 6–9 high   | 3-value BVA where numbers matter, all transitions, a fault seeding table, a person checks on production. |
| R3   | 2–3        | 3      | 6–9 high   | Import in remote mode replaces the account's planner only after a confirmation; undo restores it.        |
| R4   | 2–3        | 3      | 6–9 high   | An upload that stops halfway keeps the local copy (Review focus 4).                                      |
| R7   | TBD        | TBD    | TBD        | A new screen and dialog; empty-start pixel baselines are re-rendered.                                    |

## Entry criteria

- [x] Batch [6.2](p6-02-remote-store.md) is merged (`main` at `317fad5`).
- [x] The test basis above is written down (it is).
- [x] This batch can pass its own exit criteria with only what it ships. The
      regression cost below is **taken in this batch**, not left to a later one.

## Test conditions

| ID  | Test condition               | Test level         | Test type             | Technique                         | Coverage items                                                                                                    | File                                                                |
| --- | ---------------------------- | ------------------ | --------------------- | --------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| C1  | `decideStart`                | component          | functional, white-box | decision table                    | local empty/non-empty × server empty/non-empty × equal/different (5 feasible rules)                               | `app/src/migration.test.ts`                                         |
| C2  | `clearLocalPlannerData`      | component          | functional, white-box | equivalence partitioning          | each planner key class removed; a foreign key kept; prefixed staging keys handled                                 | `app/src/storage.test.ts`                                           |
| C3  | Upload happy path            | system             | functional, black-box | scenario-based                    | dialog → move → server holds the data → localStorage holds no planner key                                         | `e2e/features/move-local-data.spec.ts`                              |
| C4  | Clear only after verify (R8) | system + component | functional, black-box | error guessing + fault seeding    | PUT fails; GET read-back differs; template PUT fails after data PUT → local untouched, message shown              | `e2e/features/move-local-data.spec.ts`, `app/src/migration.test.ts` |
| C5  | Both sides have data         | system             | functional, black-box | scenario-based                    | both choices; backup download offered first                                                                       | `e2e/features/move-local-data.spec.ts`                              |
| C6  | Import in remote mode        | system             | functional, black-box | scenario-based                    | JSON and CSV import go to the server; undo restores, on an empty and a non-empty planner                          | `e2e/features/remote-import.spec.ts`                                |
| C7  | Teacher's cutover path       | system             | functional, black-box | scenario-based                    | signed in, empty account, Load Backup file → server holds her counts (the 4.3 steps as a spec)                    | `e2e/features/remote-import.spec.ts`                                |
| C8  | `startMode`                  | component          | functional, white-box | decision table                    | the 5 rules below, plus pending with local data                                                                   | `app/src/start-mode.test.ts`                                        |
| C9  | Sign-in screen               | system             | functional, black-box | state transition, all transitions | signed out + empty → screen; sign in → remote; sign out → screen; signed out + local data → local mode, no screen | `e2e/features/sign-in-screen.spec.ts`                               |

### The start decision, before anything renders

`app/src/start-mode.ts` (pure):
`startMode({authAvailable, signedIn, isPending, localIsEmpty}): "local" | "sign-in" | "loading" | "remote"`.

- No auth URL → `local`.
- Session still pending → `loading`.
- Signed in → `remote`, through `RemoteGate`, which then runs `decideStart`.
- Signed out, local data present → `local`.
- Signed out, no local data → `sign-in`.

`SignInScreen` (`data-testid="sign-in-screen"`, a **new testid**, added to
`testid-contract.spec.ts` and testing.md §2.2 in the same commit) shows the app
name, one line ("Sign in to open your planner") and **Sign in with Google**.

### Interfaces

- `migration.ts`:
  - `type LocalSnapshot = LoadedData & {isEmpty: boolean}`. Empty means no groups **and** a null template.
  - `decideStart(local, server): "use-server" | "upload" | "choose" | "clear-local"` (and, since round 4, `"notify"`). `clear-local` is for both sides equal by `fingerprintOf` (built as `sameBody`, and never when something is unreadable or mended).
  - `uploadAndVerify(local, getToken): Promise<{ok: true} | {ok: false; error: string}>` PUTs all three documents, GETs them back and compares `fingerprintOf` with the local data. It clears nothing.
- `storage.ts`: `clearLocalPlannerData(): WriteResult` removes the keys listed in the storage contract and nothing else; `readLocalSnapshot(): LocalSnapshot`.
- `MoveDataDialog`: **upload** shows the counts from `countsLine`, with **Move to my account** and **Download a backup first**. **choose** shows both sides' counts, with **Keep my account's data** and **Replace with this browser's data**, each with a backup link first.
- Remote-mode import: **Load Backup** and **Load CSV** confirm "This replaces the planner in your account". Undo keeps the previous state **in memory** for the session, not in `localStorage`. This fixes DEF-029 in remote mode and removes DEF-030's cause there. Local mode is unchanged.

Files: create `app/src/migration.ts`, `MoveDataDialog.tsx`, `SignInScreen.tsx`
(with a CSS module) and `start-mode.ts`. Modify `app/src/storage.ts`,
`RemoteGate.tsx` and `App.tsx` (import, CSV import and Clear All in remote
mode).

### Regression cost, taken in this batch (impact analysis)

The serve build has an auth URL, so every signed-out spec that starts with an
empty planner now meets the sign-in screen.

- The fixture changes: when `signedIn` is true, `plannerState` seeds the
  **server** through the minted token, not `localStorage`.
- Specs that start empty switch to `signedIn: true`.
- Specs about the local contract keep a seeded `localStorage`, so they still run
  in local mode: `storage-contract`, `storage-guards`, `backup-round-trip`, the
  CSV specs and `moved-banner`.
- The pixel baselines that start empty are re-rendered through
  `baselines.yml`.
- **The session lists each spec that changes under Results.**

## Tasks

- [x] Load the skills named in CLAUDE.md. If the ISTQB skills are not
      installed, say so here and follow testing.md Part 1.
- [x] Red: the unit tests and e2e specs above, with stubs. Commit `Red: …`.
- [x] Green: implement. Commit `Green: …`.
- [x] Fault seeding: see the table below.
- [x] Add the testid `sign-in-screen` to `testid-contract.spec.ts` and testing.md
      §2.2 in the same commit.
- [x] Update the DEF-029 and DEF-030 rows in [def-registry.md](def-registry.md):
      "fixed in remote mode in 6.3; local mode retires with Pages in 4.4".
      No `test.fixme` pin existed for either row, so none is removed; the
      confirmation tests are C2 and C6/C7.
- [x] Re-render the pixel baselines with the `baselines.yml` workflow (manual
      dispatch), then commit them. **Not needed:** no image changes, see
      "Findings and concerns" 6.
- [x] Open the pull request. The orchestrating session merges it on green CI.

## TDD log

| Step  | Commit    | Command                                                                                             | Result                                                                                                                                                                                                                                                                                  |
| ----- | --------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red   | `5ba8cef` | `npm run test:unit -- app/src/start-mode.test.ts app/src/migration.test.ts app/src/storage.test.ts` | fails with: `Error: not implemented` — 77 of 128 tests fail: every test that calls a stub (`startMode`, `decideStart`, `prepareUpload`, `uploadAndVerify`, `moveLocalData`, `clearLocalPlannerData`, `readLocalSnapshot`). The 51 that pass are the storage tests that already existed. |
| Green | `f027142` | same command                                                                                        | passes: 128 of 128. The whole `test:unit` run passes                                                                                                                                                                                                                                    |

At the Red commit the new e2e specs failed too, for the stated reason:
`npx playwright test e2e/features/move-local-data.spec.ts e2e/features/remote-import.spec.ts e2e/features/sign-in-screen.spec.ts e2e/features/testid-contract.spec.ts`
→ 23 failed, 8 passed, because the sign-in screen, the move dialog and the
remote undo did not exist. The 8 that passed are tests of behaviour that
already worked (testing.md §1.5), so they are not Red evidence: the 5 earlier
tests of `testid-contract.spec.ts`; "Saying no to the confirmation changes
nothing" (`remote-import.spec.ts`); "This browser holds nothing: the account's
planner opens at once" (`move-local-data.spec.ts`); and "Local mode, as today,
and no screen" (`sign-in-screen.spec.ts`, signed out with data in the browser).

The Red commit also carries the `sign-in-screen` testid in
`testid-contract.spec.ts` and in testing.md §2.2, in the same commit.

**Later commits.** `560009c` (specs that start empty, the context files, the
DEF rows), `58beb71` (the CSV round-trip specs) and `647ac75` (shorter fake
epochs for `check:pii`) change specs and docs only, driven by the first full e2e
run; no production code changed in them.

### Review fix: the move names the account it was shown

| Step  | Commit    | Command                                          | Result                                                                                                                                                                                                                                                                                                                                                                      |
| ----- | --------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red   | `69d0769` | `npm run test:unit -- app/src/migration.test.ts` | fails with: `AssertionError: expected true to be false` — 2 of 47 tests fail: "the account changed after the dialog was shown → not ok, and nothing is overwritten" and its `moveLocalData` twin ("nothing is cleared"). The retry-after-a-half-finished-move test passes at Red (the fresh `GET` made it work); it is a test of existing behaviour that the fix must keep. |
| Green | `579cb1b` | same command                                     | passes: 47 of 47. The whole `test:unit` run passes: 732 of 732                                                                                                                                                                                                                                                                                                              |

The advisor review before the pull request found that `uploadAndVerify` made a
fresh `GET` for its stamps just before the `PUT`s, so a save from another
device between the dialog and her click was **overwritten without a conflict**,
while the code comment and the storage contract claimed a `409`. The fix passes
the snapshot the decision was made on (`base`) into `uploadAndVerify` and
`moveLocalData`, uses its stamps, and reconciles a 409 that carries the body
just sent (the retry after a half-finished move). One e2e spec was added (red at
the Red commit: the move succeeded and overwrote the other device's data):
"Her account changed after the dialog opened: the move stops and nothing is
overwritten". The test for the order of requests changed too: the pre-`GET` is
gone, so the order is `PUT` ×3, `GET`, clear.

### Review round 2: the Opus review of pull request #94

The review confirmed that no path clears local data before every key is
`PUT`, read back and matched. It asked for four fixes and minor ones (I1 to I4,
M5 to M11). The owner decided on 2026-11-29: "Confirm + backup first" for Keep,
and "Not now" for a move that keeps failing.

| Step  | Commit    | Command                                                                                                                                             | Result                                                                                                                                                                                                                                                                                                                                                                                              |
| ----- | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red   | `01e6a04` | `npm run test:unit -- app/src/migration.test.ts app/src/storage.test.ts`                                                                            | fails with: `Error: not implemented` — 18 of 133 tests fail. 10 hit the stubs (`unreadableKeys`, `clearIfUnchanged`), and 8 fail on assertions such as `expected [] to deeply equal [ 'settings' ]`, `expected 'clear-local' to be 'choose'`, `expected [ 'data', 'settings', 'template' ] to deeply equal [ 'data', 'template' ]`. The signatures carry the new arguments; the bodies ignore them. |
| Green | `b23dd21` | same command                                                                                                                                        | passes: 133 of 133. The whole `test:unit` run passes: 792 of 792                                                                                                                                                                                                                                                                                                                                    |
| Test  | `5d46316` | `npx playwright test e2e/features/group-name-partitions.spec.ts e2e/features/group-price-boundaries.spec.ts e2e/features/group-regressions.spec.ts` | passes: tests for behaviour that already exists (testing.md §1.5): local-mode twins of the name and price boundary specs, and of the markup-name case (M10). They pass at the commit that adds them, so they are not Red evidence.                                                                                                                                                                  |

At the Red commit the e2e specs failed too: `npx playwright test e2e/features/move-local-data.spec.ts e2e/features/remote-import.spec.ts`
→ **11 failed**, 21 passed. The 11 fail because the behaviour was missing: "Not
now" (3 cells), "Enter on the open dialog deletes nothing" (the old first button
was Keep, so Enter deleted the copy), the three Keep-confirmation cells, a
second tab that changed the browser, a refused clean-up that was not shown,
settings that cannot be read, and "Use the saved version" leaving the undo. Two
new specs passed at Red because they describe behaviour that already worked, and
are not Red evidence: groups that cannot be read are never cleared, and the C7
template assertion (the template is back to none after the undo).

What each item changed:

- **I1** — "Keep my account's data" is no longer the first or the focused
  button. The first button, with the focus, is **Download a backup of this
  browser's data**. Choosing Keep opens a confirmation ("This browser's copy of
  your planner will be deleted"), whose default action is **Download a backup
  first**; the copy goes only after **Delete this browser's copy and keep my
  account's data**. **Back** returns.
- **I2** — `clearLocalPlannerData(keep)` never removes a key that could not be
  read. Unreadable settings are not uploaded as the default currency: the key is
  skipped, the account's settings are untouched, and the dialog says so. (Round 2
  also kept `.corrupt.backup` copies; the owner reversed that on 2026-11-30, see
  round 3.)
- **I3** — **Not now** in both dialogs. The error stays on screen after a
  failed move.
- **I4** — **Use the saved version** clears the in-memory undo, so Undo cannot
  send the planner from before the import over the newer version.
- **M5** — `clearIfUnchanged` re-reads right before every clean-up and does not
  clear if the browser changed since the dialog.
- **M6** — a clean-up that did not run (refused, or the browser changed) is shown
  in a status line above the planner.
- **M7** — an equal pair that is equal only after a repair is `choose`, not
  `clear-local`.
- **M8** — the five `describe` titles now name their technique.
- **M9** — the "differs in one date" tests change exactly one date; the C7 undo
  test asserts the template is back to null; a `decideStart` cell for settings
  alone.
- **M10** — local-mode twins (see the impact analysis).
- **M11** — see "Findings and concerns".

Three existing tests changed in the Green commit `b23dd21`, and no other:

- the `moveLocalData` unit test for a refused clean-up expects the reason to
  contain the browser's words, because the reason is now a sentence and no
  longer the bare message;
- the `withCopies` e2e spec ("Every planner key and copy goes…") keeps a
  `.corrupt.backup` copy in its expected result and has a new title, because the
  clean-up no longer removes one (review item I2);
- the `Back` button locator in a spec added at Red is `exact: true`, because
  "Download a backup first" also contains "back".

**Characterization tests and their seeded faults** (testing.md §1.5, owner
decision of 2026-11-29): the `Test:` commit `5d46316` adds tests for behaviour
that already exists, so it has no Red row. Each is proven by a seeded fault in
`app/src/storage.ts` that makes it fail (`git checkout` afterwards):

| Fault                                            | Tests that fail                                                                                                                                                                                 |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **T1** `saveGroups` writes every name with a `!` | **3** twins: "Ordinary text is kept as typed (local mode)", "A blank name on create falls back to 'Untitled Group' (local mode)", "A name that looks like markup is shown as text (local mode)" |
| **T2** `saveGroups` writes every price as 0      | **3** of the 5 price twins: the large value, the negative value and the smallest fraction. "Zero" and "left empty" store 0 anyway, so no fault of this kind can fail them.                      |

### Review round 3: the advisor's check before the final push

| Step  | Commit    | Command                                                    | Result                                                                                                                                                                                                                                                                                                    |
| ----- | --------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red   | `3e3540f` | `npx playwright test e2e/features/move-local-data.spec.ts` | fails with: `Error: expect(locator).toHaveText(expected) failed` — 1 of 27 tests fails: "Not now after a half-finished move opens her account as it really is". The screen showed "No groups yet" while her account held her groups, because the gate opened the snapshot taken when the dialog appeared. |
| Green | `8e45319` | same command                                               | passes: 27 of 27                                                                                                                                                                                                                                                                                          |

After a move stopped halfway (the data and the settings `PUT`s went through, the
template did not), **Not now** and **Keep** opened the load-time snapshot, so
the screen was false and her next save was a `409`. The gate now reads her
documents again before it opens them (`opening` in `RemoteGate`); if that read
fails it shows "Your planner could not be loaded" with **Try again**.

### Round 3: the owner's answers of 2026-11-30

The Opus re-review of round 2 approved ("Spec ✅, Quality: approved", no
blocking findings). The owner answered the open questions:

- **(a)** after a verified move, **delete the `.corrupt.backup` copies**, as the
  clean-up list of 2026-11-15 says; the owner **confirmed that original list on
  2026-11-30**. Round 2's change is reverted in the code and in
  storage-data-contract.md. Kept from round 2: a stored value that could not be
  read is not cleared, and unreadable settings are never uploaded as defaults.
- **(b)** "Replace with this browser's data" gets **no confirmation**. Its safety
  net is the server's `document_versions` history. Recorded as an owner
  decision.
- **(c)** the move dialog shows a line when this browser holds data that could
  not be read.

| Step  | Commit    | Command                                                                  | Result                                                                                                                                                                                                                                                                                                           |
| ----- | --------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red   | `93cee14` | `npm run test:unit -- app/src/storage.test.ts app/src/migration.test.ts` | fails with: `Error: not implemented` — 6 of 136 tests fail. 3 hit the `listCorruptCopies` stub, and 3 fail on assertions such as `expected [ …(2) ] to deeply equal []` (a `.corrupt.backup` copy was not removed) and `expected 'The stored settings could not be read…' not to match /stay in this browser/i`. |
| Green | `65ba6cf` | same command                                                             | passes. The whole `test:unit` run passes: 795 of 795                                                                                                                                                                                                                                                             |
| Test  | `ceafc8f` | `npx playwright test e2e/features/move-local-data.spec.ts`               | passes: characterization tests for behaviour that already exists (testing.md §1.5), proven by the seeded fault T3 below.                                                                                                                                                                                         |

At the Red commit, `move-local-data.spec.ts` had **4 failures** of 29: the
clean-up spec (a `.corrupt.backup` copy was still there), "Keep … asks first"
(no accessible description), "Replace that stops halfway, then Keep" (the
account's counts were stale), and the unreadable-settings spec (no line about
unreadable data, and the copy was kept). The backup-honesty spec passed at Red
because the backup was already made from readable data only; it proves the
dialog's claim "The backup file does not hold it" and is not Red evidence.

What each item changed:

- **(a)** `.corrupt.backup` copies are removed again, also the copy of a key
  whose live value stays. The contract's line 31 and 36 now agree with the code:
  the move compares data (`sameBody`) and not the fingerprint, and the list
  includes the copies.
- **(c)** The dialog's line, shown only when something is unreadable: "Data that
  could not be read: settings. It is not moved. The stored value stays in this
  browser as it is. The saved copy the app made of it (settings) is removed with
  this browser's copy after the move. The backup file does not hold it." The
  owner asked for a line saying the data "will be removed with the browser copy";
  the **live value is not removed** (kept from round 2, and the owner confirmed
  that), so the line says what is true: the stored value stays, and its saved
  copy goes. **The backup cannot hold unreadable data** (the backup format has
  three members and is made from what the app could read), so the line says so,
  and a spec downloads a backup and checks that the unreadable text is not in
  it. "Test both cases": the line is shown when something is unreadable, and
  not shown otherwise (the happy path asserts the dialog does not say "could not
  be read").
- **Minor 1** — after a Replace that stopped halfway, her account already holds
  rows from it. The dialog now reads her account again after a failed move, so
  its "Your account: …" line and the Keep confirmation show what is there now.
- **Minor 3** — two `clearIfUnchanged` unit tests also assert `clear` was never
  called.
- **Minor 4** — two specs sign in again after "Not now" and are asked again,
  without and with an edit in her account (`Test:` commit `ceafc8f`).
- **Minor 5** — the Keep confirmation sets `aria-describedby` on the dialog, to
  the paragraph that says the copy will be deleted; a spec asserts the
  accessible description.

### Round 4: unreadable data is never silent, and Keep waits

The round-3 Opus re-review passed (a), (b), minors 2 to 5, R8 and the TDD
evidence, and returned **Spec ❌ on one Important finding**: the owner chose
"Show a line" whenever this browser holds planner data that cannot be read, and
groups are planner data. When the groups key was corrupt, `decideStart` returned
`use-server`: no dialog, no line, and readable data such as the template was
skipped silently.

| Step  | Commit    | Command                                          | Result                                                                                                                                                                                                                                                                                                                                                           |
| ----- | --------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red   | `416987d` | `npm run test:unit -- app/src/migration.test.ts` | fails with: `AssertionError: expected 'use-server' to be 'notify'` — 8 of 71 tests fail: cells U1 to U5 of the new `decideStart` table (`expected 'use-server' to be 'upload'`, `'choose'` …), "settings that could not be read … choose" (`expected 'clear-local' to be 'choose'`), and the two `prepareUpload` and `uploadAndVerify` cells for skipped groups. |
| Green | `f9aba6a` | same command                                     | passes: 71 of 71. The whole `test:unit` run passes: 801 of 801                                                                                                                                                                                                                                                                                                   |

At the Red commit `move-local-data.spec.ts` had **6 failures** of 36: the
notice for groups that cannot be read, the template offered beside unreadable
groups (with and without data in the account), the notice for unreadable
settings alone, and the two "Keep waits for the re-read" specs.

What changed:

- **`decideStart`** has a fifth result, `notify`. Nothing readable to move but
  something unreadable → a notice: the line, and **Continue to my account**;
  nothing is cleared. Readable data beside unreadable groups (the template) →
  `upload` (account empty) or `choose`, with the groups key skipped
  (`prepareUpload` no longer refuses an unreadable groups value; it returns
  `skipped: ["data"]`, and the account's groups are not touched). **Equal on
  what can be read, with something unreadable → `choose`**, never a silent
  `clear-local`.
- **The table** (`migration.test.ts`, "C1 decideStart, unreadable data"):

  | Groups     | Settings   | Template | Account holds     | Decision                                                                              |
  | ---------- | ---------- | -------- | ----------------- | ------------------------------------------------------------------------------------- |
  | unreadable | readable   | none     | anything          | notify                                                                                |
  | unreadable | readable   | "Hi"     | nothing           | upload                                                                                |
  | unreadable | readable   | "Hi"     | another template  | choose                                                                                |
  | unreadable | readable   | "Hi"     | the same template | choose                                                                                |
  | empty      | unreadable | none     | anything          | notify                                                                                |
  | unreadable | unreadable | "Hi"     | nothing           | upload (U7)                                                                           |
  | unreadable | unreadable | none     | anything          | notify (U8)                                                                           |
  | readable   | unreadable | "Hi"     | nothing           | upload (U9)                                                                           |
  | empty      | readable   | none     | anything          | use-server (no groups, no template, nothing unreadable; settings alone may be stored) |

- **Keep waits.** After a Replace that stopped halfway the dialog reads her
  account again. Until the answer comes the line says "checking your account…"
  and **Keep my account's data is disabled**. If the read fails, no count is
  shown ("Your account could not be checked just now"), the Keep confirmation
  says so, and the backup of the account's data is not offered. Two specs: one
  holds the answer back, one fails it.
- **Notice wording.** The notice mode shows no counts and no "removed after the
  move" sentence, because nothing is moved or removed.

### Follow-ups (2026-11-30)

A small follow-up to the round-4 review. Four items:

1. **Dialog name and description.** In `notice` mode the dialog was still named
   "Move your planner to your account" and had no description. It is now named
   by its mode (the same text as its heading) and `aria-describedby` points to
   the unreadable-data line.
2. **Live region.** The "Your account: …" line is a `role="status"` span, so the
   change from "checking your account…" to the counts, or to "could not be
   checked", is announced.
3. **Comment.** The table above `decideStart` in `migration.ts` said
   "unreadable | any | `use-server`". It now matches the code and
   `storage-data-contract.md`. A comment-only change: this page has Red rows, so
   it is judged by them (testing.md §1.5, the TBD on comment-only changes).
4. **Three more `decideStart` cells** (U7 to U9 in the table above).

| Step     | Commit    | Command                                                    | Result                                                                                                                                                                                                                                                                                                            |
| -------- | --------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red      | `137f9c2` | `npx playwright test e2e/features/move-local-data.spec.ts` | fails with: `Error: expect(locator).toHaveAccessibleName(expected) failed` — 3 of 36 tests fail. Received `"Move your planner to your account"` in notice mode; and the two "checking" specs: `Error: expect(locator).toHaveText(expected) failed` and `Error: expect(locator).toBeVisible() failed` (no status). |
| Green    | `b9d398c` | same command                                               | passes: 36 of 36                                                                                                                                                                                                                                                                                                  |
| Test     | `16a651d` | `npm run test:unit -- app/src/migration.test.ts`           | passes: characterization tests (testing.md §1.5) for U7 to U9, proven by two seeded faults (below). They are not Red evidence.                                                                                                                                                                                    |
| Refactor | `8c6ad25` | none                                                       | comment only                                                                                                                                                                                                                                                                                                      |

Seeded faults for U7 to U9 (both undone): making `decideStart` return `notify`
whenever settings are unreadable fails U7 and U9 (`expected 'notify' to be
'upload'`); making the "nothing readable" branch return `use-server` fails U8,
U1 and U5.

## Acceptance criteria

- [x] **Given** local data and an empty account, **when** she signs in and
      chooses **Move to my account**, **then** the server holds her data and
      `localStorage` holds no planner key.
- [x] **Given** any step of the upload fails, **when** the move runs, **then**
      the local data is untouched and a message says so.
- [x] **Given** both sides hold different data, **when** she signs in, **then**
      she chooses which side to keep, with a backup link first.
- [x] **Given** an empty account, **when** she loads a backup file, **then** the
      server holds the file's groups, and **Undo** works on the empty planner.
- [x] **Given** she is signed out with no local data and sign-in is available,
      **when** the app opens, **then** she sees only the sign-in screen.
- [x] **Given** the GitHub Pages build, **when** the app opens, **then** it is
      unchanged. (No auth URL: `startMode` rule R1 answers `local` before it
      looks at anything else, and the suite does not serve that build. A person
      checks the Pages site after the merge.)

## Exit criteria

- [x] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit` exit 0 locally. `test:e2e` exits 0 except the 10
      known container anomalies (see Results). _CI: open, the pull request's run._
- [x] Coverage: covered coverage items ÷ identified coverage items = **37 / 37**
      (table below).
- [x] The TDD log is complete.
- [x] The affected specs are listed under Results.
- [x] Every new anomaly has a DEF row or an explanation on this page (see
      "Findings and concerns").
- [x] Counts: `test:unit` 801, `test:e2e` 288 (see Results).
- [x] Locally, `move-local-data`, `remote-save`, `remote-load` and
      `remote-import` are green at `--repeat-each=3` (with `sign-in` and
      `sign-in-screen`: 150 of 150 before the review fixes; after them, with the two boundary specs added, 249 of 249 (with `a11y`)).

### Coverage items

| Condition | Items                                                                                                                       | Count  | Covered by                                                     |
| --------- | --------------------------------------------------------------------------------------------------------------------------- | ------ | -------------------------------------------------------------- |
| C1        | local empty × any; has data × server empty; same; differs (group, template, one date); unreadable local                     | 5      | `migration.test.ts` C1                                         |
| C2        | data keys; last-backup key; `.pre-import.*`; `.pre-v*.*`; `.corrupt.backup`; a foreign key kept; a prefixed key kept        | 7      | `storage.test.ts` C2                                           |
| C3        | dialog → move → server → no key; repaired value uploaded and named; a bad date left out and named; U+0000 removed and named | 4      | `move-local-data.spec.ts`; `migration.test.ts` `prepareUpload` |
| C4        | a PUT fails; the read-back differs; the template PUT fails after the data PUT                                               | 3      | `migration.test.ts` C4; `move-local-data.spec.ts` C4           |
| C5        | both choices; a backup offered first; both sides the same                                                                   | 3      | `move-local-data.spec.ts` C5                                   |
| C6        | JSON import to the server; CSV import to the server; undo on a non-empty planner; undo on an empty planner                  | 4      | `remote-import.spec.ts`                                        |
| C7        | signed in, empty account, Load Backup → server holds her counts                                                             | 1      | `remote-import.spec.ts`                                        |
| C8        | the 5 rules plus pending with local data                                                                                    | 6      | `start-mode.test.ts`                                           |
| C9        | signed out + empty → screen; sign in → remote; sign out → screen; signed out + local data → local                           | 4      | `sign-in-screen.spec.ts`                                       |
| **Total** |                                                                                                                             | **37** | **37 covered**                                                 |

## Confirmation and regression testing

- Confirmation: DEF-029 and DEF-030 in remote mode (C6, C7, C2). Local mode keeps
  both defects until Pages retires in 4.4. The defect rows are updated.
- Regression: the whole e2e suite, especially the specs named above and the
  pixel baselines. Stop any `npm run serve` before the suite.

### Impact analysis: the specs that changed, and why

The serve build has an auth URL, so a signed-out spec that starts with no groups
and no template meets the sign-in screen. Each spec below changed for that reason
or because the planner it starts from changed. Nothing else changed in `e2e/`
except new support code.

| Spec                                                                                                        | What changed                                                                                                                                                                                                                                                                   | Why                                                                                                                                                    |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `a11y.spec.ts` (empty planner)                                                                              | `signedIn: true`                                                                                                                                                                                                                                                               | Started empty and signed out.                                                                                                                          |
| `group-management.spec.ts` (add)                                                                            | `signedIn: true`                                                                                                                                                                                                                                                               | Same.                                                                                                                                                  |
| `group-name-partitions.spec.ts`                                                                             | `signedIn: true`; the two add cases read the **server** with `expect.poll` (`serverGroupNames`) instead of `localStorage`                                                                                                                                                      | Same; remote mode writes no planner key, and a save waits for the debounce.                                                                            |
| `group-price-boundaries.spec.ts`                                                                            | `signedIn: true`; stored price read from the server (`serverPriceOf`)                                                                                                                                                                                                          | Same.                                                                                                                                                  |
| `group-regressions.spec.ts`                                                                                 | `signedIn: true` for the empty cases; the markup-name case reads the server                                                                                                                                                                                                    | Same.                                                                                                                                                  |
| `routing.spec.ts` (add flow)                                                                                | `signedIn: true`                                                                                                                                                                                                                                                               | Same.                                                                                                                                                  |
| `smoke.spec.ts` (empty planner)                                                                             | `signedIn: true`                                                                                                                                                                                                                                                               | Same.                                                                                                                                                  |
| `csv-import-export.spec.ts` (3)                                                                             | the starting planner holds a template (`LOCAL_TEMPLATE`)                                                                                                                                                                                                                       | A CSV spec is about the local contract. A stored template is data in the browser, so the page stays in local mode, and a CSV never carries a template. |
| `csv-round-trip.spec.ts` (2)                                                                                | the "wipe" step leaves one placeholder group (`wipeLeavingPlaceholder`) instead of an empty browser                                                                                                                                                                            | An empty browser is now the sign-in screen. The import replaces the placeholder. Found by the first full run (a real failure, not an anomaly).         |
| `storage-guards.spec.ts` (writable)                                                                         | the starting planner holds a template                                                                                                                                                                                                                                          | The spec refuses writes to the groups key in local mode; it needs local data to be in local mode.                                                      |
| `storage-contract.spec.ts` (empty)                                                                          | "Shows the empty state when nothing is stored" became "Shows the sign-in screen when nothing is stored, and writes nothing"                                                                                                                                                    | The empty local planner is the GitHub Pages build's alone now. The new assertion also pins that the screen writes no key.                              |
| `sign-in.spec.ts`                                                                                           | the signed-in block starts with an empty browser; sign-out lands on the sign-in screen; the empty-account block has an empty browser                                                                                                                                           | A browser holding a planner is offered the move, which is `move-local-data.spec.ts`'s subject.                                                         |
| `remote-load.spec.ts` (both sides)                                                                          | "The account's data is shown, not this browser's" became "does not open until she has chosen"                                                                                                                                                                                  | 6.2 took the account as it was; 6.3 asks.                                                                                                              |
| `group-name-partitions.spec.ts`, `group-price-boundaries.spec.ts`, `group-regressions.spec.ts` (review M10) | local-mode **twins** added (`Test:` commit `5d46316`): the same name, price and markup cases with a seeded template, reading `localStorage`                                                                                                                                    | The signed-in versions replaced the local ones, so local mode (the GitHub Pages build until 4.4) lost this coverage.                                   |
| `move-local-data.spec.ts` (review)                                                                          | Keep goes through a confirmation; new specs for Not now, a second tab, a refused clean-up, unreadable settings and unreadable groups; the clean-up spec keeps `.corrupt.backup`                                                                                                | Review items I1 to I3, M5, M6.                                                                                                                         |
| `remote-import.spec.ts` (review)                                                                            | a spec for "Use the saved version" after an import; the C7 undo asserts the template is back to none                                                                                                                                                                           | I4, M9.                                                                                                                                                |
| `move-local-data.spec.ts` (round 3)                                                                         | the `.corrupt.backup` expectations are reversed; new specs for the unreadable-data line and the backup that does not hold it, Keep after a Replace that stopped halfway, the accessible description, and signing in again after Not now                                        | Owner answers (a) and (c), minors 1, 4 and 5.                                                                                                          |
| `move-local-data.spec.ts` (round 4)                                                                         | the "groups that cannot be read" spec now expects the notice and **Continue to my account**; new specs for a readable template beside unreadable groups (with an empty account and with data in it), unreadable settings alone, and the two "Keep waits for the re-read" cases | Owner decision (c) and the round-3 re-review's Important finding, plus its minor.                                                                      |
| `testid-contract.spec.ts`                                                                                   | one added testid, `sign-in-screen`                                                                                                                                                                                                                                             | Contract rule.                                                                                                                                         |

Unchanged, and still local: `storage-contract` (the other cells), `backup-round-trip`,
`backup-menu`, `csv-import-safety`, `csv-export-contract`, `moved-banner`,
`data-reset`, and every spec that seeds groups. `smoke`'s tab-order list keeps
its signed-out header button (the planner there has groups).

New support code: `e2e/ui/support/planner-keys.ts` (`plannerKeys`,
`allStoredItems`, `profileWith`), and `serverGroups`, `serverGroupNames`,
`serverPriceOf`, `tokenOf` in `server-state.ts`. `sessionBody` is exported from
`sign-in.ts` so a spec can start signed out and come back signed in.

## Fault seeding

High risk (R8), so required.

Each defect was put into one file alone, the tests were run, and the file was
restored with `git checkout`. Nothing seeded was committed. Unit: `npx vitest run
--root app src/migration.test.ts src/storage.test.ts src/start-mode.test.ts`
(128 tests), at Green `f027142`. e2e: `npx playwright test
e2e/features/move-local-data.spec.ts`.

| Defect put in on purpose                                              | Unit: tests that fail                                                                                                                                      | e2e: specs that fail                                                                                                                                             |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **F1** Clear `localStorage` before verify (`moveLocalData`)           | **7** — "clears once, and only after the read-back" and six "→ nothing is cleared" cells (data PUT, template PUT, conflict, offline, one date, template)   | **4** — template PUT fails; first PUT fails; read-back differs in a date; read-back differs in the template                                                      |
| **F2** Compare only the group count (`uploadAndVerify`)               | **2** — "same number of groups and one changed date → not ok"; "the read-back differs in one date → nothing is cleared"                                    | **1** — "The read-back differs in a single date: local untouched"                                                                                                |
| **F3** Skip the template in the read-back                             | **3** — "a different template → not ok"; "no row for a key → not ok"; "differs in the template → nothing is cleared"                                       | **1** — "The read-back differs only in the template: local untouched"                                                                                            |
| **F4** Raw-string compare (`JSON.stringify` of both sides)            | **7** — every success cell, among them "a server that stores keys in another order is not a mismatch" (the in-memory server reorders keys as `jsonb` does) | **5** — the happy path, the repaired upload, the clean-up scope, a retry after a failure, "Replace with this browser's data" (the real PGlite reorders keys too) |
| F5 Upload the raw loader data, not the repaired plan                  | **1** — "sends the repaired data, not the raw text"                                                                                                        | (not run)                                                                                                                                                        |
| F6 `PUT` with a `null` base instead of the stamp the dialog was shown | **1** — "replaces what the account holds when the caller chose to, using the stamps it was shown"                                                          | (not run)                                                                                                                                                        |
| F7 `decideStart` ignores the template when comparing                  | **1** — "they differ in the template alone → choose"                                                                                                       | (not run)                                                                                                                                                        |
| F8 The clean-up clears all of `localStorage`                          | **4** — foreign key kept; lookalike keys kept; prefixed key kept; a refusal reported                                                                       | (not run)                                                                                                                                                        |
| F9 The clean-up leaves the `.pre-import.*` copies                     | **1** — "removes every .pre-import.* copy of each data key"                                                                                                | (not run)                                                                                                                                                        |
| F10 `readLocalSnapshot` calls unreadable data empty                   | **1** — "unreadable groups are never 'empty'"                                                                                                              | (not run)                                                                                                                                                        |
| F11 The date check is dropped from the upload                         | **4** — three `prepareUpload` date cells and "sends the repaired data"                                                                                     | (not run)                                                                                                                                                        |
| F12 U+0000 is left in the group name                                  | **3** — the two U+0000 cells and "nothing in what is sent can make the server answer 400"                                                                  | (not run)                                                                                                                                                        |
| F13 `startMode` shows the local planner when signed out and empty     | **1** — cell R5                                                                                                                                            | (the whole `sign-in-screen.spec.ts` would fail; not run)                                                                                                         |

### Fault seeding: the review fixes

Same method, at Green `b23dd21`: one defect at a time, then
`npx vitest run --root app src/migration.test.ts src/storage.test.ts src/start-mode.test.ts`
(unit) and `npx playwright test e2e/features/move-local-data.spec.ts
e2e/features/remote-import.spec.ts` (e2e), then `git checkout` of the file.
Nothing seeded was committed.

| Defect put in on purpose                                                                                      | Unit: tests that fail                                                                                                                                  | e2e: specs that fail                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **G1** a `.corrupt.backup` copy is cleared again (`storage.ts`; round 2's rule, reversed in round 3, see G10) | **1** — "keeps every .corrupt.backup copy"                                                                                                             | **1** — "Every planner key and copy goes; a foreign key and a .corrupt.backup copy stay"                                                                                                    |
| **G2** the `keep` list is ignored by the clean-up                                                             | **1** — "keeps a key it was told could not be read, and that key's own copies"                                                                         | **1** — "Settings that cannot be read stay where they are"                                                                                                                                  |
| **G3** unreadable settings are uploaded as defaults (`prepareUpload`)                                         | **2** — "unreadable settings are not uploaded as defaults"; "unreadable settings are not sent, and the account's settings are not touched"             | **1** — the same "Settings that cannot be read" spec                                                                                                                                        |
| **G4** the re-read before the clean-up is skipped (`clearIfUnchanged`)                                        | **5** — the `moveLocalData` second-tab test, and four `clearIfUnchanged` cells (a group added, the template changed, one date changed, now unreadable) | **1** — "A second tab changed this browser's planner"                                                                                                                                       |
| **G5** `decideStart` says `clear-local` although something was mended                                         | **2** — the loader's repairs cell and the move's own repairs (a bad date) cell                                                                         | (not run)                                                                                                                                                                                   |
| **G6** Keep deletes on the first click (`MoveDataDialog`)                                                     | (no unit seam: the dialog is a component)                                                                                                              | **3** — "Keep … asks first, and Back changes nothing"; "The backup offered in the confirmation"; "Keep … confirmed"                                                                         |
| **G7** "Use the saved version" leaves the undo offer (`App`)                                                  | (no unit seam: the wrapper is in `App`)                                                                                                                | **1** — "An import, a conflict, then 'Use the saved version': the undo is gone"                                                                                                             |
| **G8** a clean-up that did not run is not shown (`RemoteGate`)                                                | (no unit seam)                                                                                                                                         | **2** — "A clean-up the browser refuses is reported"; "A second tab changed this browser's planner"                                                                                         |
| **G9** Not now and Keep open the load-time snapshot, not a fresh read (`RemoteGate`)                          | (no unit seam)                                                                                                                                         | **1** — "Not now after a half-finished move opens her account as it really is"                                                                                                              |
| **G10** `.corrupt.backup` copies are not removed (`storage.ts`; round 3 reversed G1's rule)                   | **2** — "removes every .corrupt.backup copy"; "keeps a key it was told could not be read … but not its .corrupt.backup copy"                           | **2** — "Every planner key and copy goes, a .corrupt.backup copy too"; "Settings that cannot be read stay where they are"                                                                   |
| **G11** the dialog says nothing about unreadable data (`MoveDataDialog`)                                      | (no unit seam)                                                                                                                                         | **1** — "Settings that cannot be read stay where they are"                                                                                                                                  |
| **G12** the Keep confirmation has no `aria-describedby`                                                       | (no unit seam)                                                                                                                                         | **1** — "Keep my account's data asks first, and Back changes nothing"                                                                                                                       |
| **G13** the account's counts are not read again after a failed Replace (`RemoteGate`)                         | (no unit seam)                                                                                                                                         | **1** — "The account's counts are read again, so Keep never shows a stale line"                                                                                                             |
| **G14** the unreadable line is always shown (`MoveDataDialog`)                                                | (no unit seam)                                                                                                                                         | **1** — the happy-path spec, "Nothing was unreadable, so the dialog says nothing about it"                                                                                                  |
| **G15** unreadable and nothing else readable → `use-server` again, no notice (`decideStart`)                  | **2** — U1 and U5                                                                                                                                      | **2** — "Nothing else is readable: a notice says so"; "Settings that cannot be read, nothing else stored"                                                                                   |
| **G16** readable data beside unreadable groups is skipped (`decideStart`)                                     | **3** — U2, U3, U4                                                                                                                                     | **2** — "The template is offered, the line is shown…"; "The choice is offered for the readable template…"                                                                                   |
| **G17** equal on what can be read, with something unreadable → `clear-local`                                  | **2** — "settings that could not be read … choose"; U4                                                                                                 | (not run)                                                                                                                                                                                   |
| **G18** Keep stays enabled while the account is being read again (`MoveDataDialog`)                           | (no unit seam)                                                                                                                                         | **1** — "While the account is being read again, Keep is off"                                                                                                                                |
| **G19** the Keep confirmation shows a count although the account could not be checked                         | (no unit seam)                                                                                                                                         | **1** — "If her account cannot be read again, no count is shown"                                                                                                                            |
| **T3** "Not now" clears this browser's copy (`RemoteGate`; proves the `Test:` commit `ceafc8f`)               | (no unit seam)                                                                                                                                         | **6** — the two new "signs in again" specs, "Not now: her account opens empty…", "After a failed move there is a way out…", "Not now after a half-finished move…" and the C5 "Not now" spec |

The Enter-on-the-open-dialog spec was seen to fail before the fix, at the Red
commit, when Keep was still the first button.

A first version of the fault-seeding script counted 0 failures for every fault,
because its pattern for Vitest's output matched nothing. The zero was read as
"the script is wrong" and not as "the tests are weak": one fault was applied by
hand and showed 7 failures, and the pattern was fixed before any number above
was recorded.

## Findings and concerns

1. **"Keep my account's data" is a two-step choice** (owner decision,
   2026-11-29, "Confirm + backup first"; review item I1). It is not the first
   button and has no focus. Choosing it opens a confirmation that says the
   browser's copy will be deleted, with **Download a backup first** as the
   default and the warning announced to a screen reader (`aria-describedby`); the
   copy goes only after a second, explicit confirm. **"Replace with this
   browser's data" has no confirmation: owner decision of 2026-11-30.** Its
   safety net is the server's `document_versions` history (the 50 previous bodies
   of each key); the browser's copy goes only after the read-back matched.
2. **Unreadable values** (review item I2, owner decisions of 2026-11-30). A
   stored value that could not be read is never uploaded and its live key is
   never cleared. **She is always told** (owner decision (c), round 4). Unreadable
   groups and nothing else readable: a notice ("Data that could not be read:
   groups…") and **Continue to my account**, shown at every sign-in while the
   value stays. Unreadable groups beside a readable template: the template is
   **offered, not skipped** (the move or the choice dialog, with the line; the
   groups key is skipped and the account's groups are not changed). Unreadable
   settings: the move goes ahead without them, and the dialog says so. **`.corrupt.backup` copies are removed
   after a verified move**, as the owner's list of 2026-11-15 says, and the owner
   confirmed that list on 2026-11-30; round 2 had kept them, and that change is
   reverted. The dialog's line names what could not be read and says **the backup
   file does not hold it** (the backup format cannot).
3. **A move that stops after the data `PUT` leaves a partial copy in her
   account.** Nothing is lost (this browser is untouched). A retry in the same
   dialog finishes it, because a `409` on the body just sent counts as saved. If
   she closes the page, the next sign-in asks her to choose. **Not now** (review
   item I3) closes the dialog without choosing: her account opens as it is, this
   browser keeps everything, and the next sign-in asks again.
4. **An empty browser keeps its empty keys** (`[]`, the settings) after she
   signs in: nothing to move, nothing removed. The acceptance wording "holds no
   planner key" is about the move.
5. **The upload leaves out a date that is not `YYYY-MM-DD`.** That is a lossy
   repair, accepted by the owner's decision of 2026-11-16 and listed in the
   dialog. The backup file offered in the dialog keeps the value.
6. **Pixel baselines — the task is closed.** No visual spec starts empty and
   signed out: "The empty state" seeds a template and stays in local mode. The
   seven `visual-layout` specs fail locally on pixel differences both on `main`
   and here (container rendering), by 7564 to 24298 pixels. **No image changes
   in this batch, so nothing is re-rendered.** The new sign-in screen and move
   dialog have no baseline; adding two is a choice for the owner.
7. **"Clear All" in remote mode is deferred.** The batch's file list names it,
   but the interfaces do not give it a change, and batch 6.2 already made it save
   an empty planner to the account. It has no undo, and its confirmation still
   says "This cannot be undone", which is true of the screen and not of the
   account (the server keeps earlier versions). Giving it the in-memory undo of
   import is a small change; it is left for a later batch because no acceptance
   criterion of 6.3 needs it.
8. **A clean-up that did not run is shown, and re-checked.** The browser is read
   again right before every clean-up (review item M5); if it changed since the
   dialog (a second tab), nothing is cleared and the page says why.
9. **Not run in the browser by this session:** a real Google sign-in and one real
   move on production, with the DevTools Application tab showing no planner key
   (the stored value of an unreadable settings key, if there is one, will remain, and the move dialog said so). That is the
   person's check after the merge (see Results).

## Results

Run on 2026-11-30 in the batch session's container (Node 24.22.3), at the head
of the branch after the review fixes (the first run, before the pull request, was on 2026-11-29: 249 passed, 10 failed, 732 unit tests). `npm run serve` was stopped before the
suite.

| Check                                                                              | Result                                                                                                                                                                                                                                                             |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`, `check:pii` | all exit 0                                                                                                                                                                                                                                                         |
| `npm run test:unit`                                                                | exit 0: 24 files, 801 tests                                                                                                                                                                                                                                        |
| `npm run test:e2e`                                                                 | 278 passed, 10 failed (288 tests). The 10 are exactly the known container anomalies: 7 in `visual-layout.spec.ts` (pixels) and 3 in `backup-round-trip.spec.ts` (lines 159, 185, 221). `a11y.spec.ts` :140 and :168 passed in this run; they vary from run to run. |
| Stability                                                                          | `move-local-data`, `remote-save`, `remote-load`, `remote-import`, `sign-in-screen` and `sign-in` at `--repeat-each=3`: 150 of 150 before the review fixes; after them, with the two boundary specs added, 249 of 249 (with `a11y`) passed.                         |
| The first full run                                                                 | 246 passed, 12 failed: the 10 above and two real failures in `csv-round-trip.spec.ts`, fixed (see the impact analysis).                                                                                                                                            |
| CI                                                                                 | _open: the pull request's run._                                                                                                                                                                                                                                    |

**Pixel baselines.** No image needs re-rendering for a change in this batch: no
visual spec starts empty and signed out. The 7 `visual-layout` failures differ by 7564, 9035, 15253, 19055,
19125, 23324 and 24298 pixels: the range batch 6.2 recorded on `main` in this
container (7564 to 24298), with the same end points.

**Still to do, by a person, on production** after the merge: a real Google
sign-in, one move, and the DevTools Application tab shows no planner key in
`localStorage` (Neon Auth's keys may remain). Record the date here.

## Merge order and dependencies

Depends on [6.2](p6-02-remote-store.md). Deployable: yes — the Pages build has
no auth URL and stays in local mode.
