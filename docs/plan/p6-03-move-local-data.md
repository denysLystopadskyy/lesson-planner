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
  - `decideStart(local, server): "use-server" | "upload" | "choose" | "clear-local"`. `clear-local` is for both sides equal by `fingerprintOf`.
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
- [ ] Re-render the pixel baselines with the `baselines.yml` workflow (manual
      dispatch), then commit them. **Not done by this session** (the orchestrator
      runs the workflow and the owner commits the images). See "Results".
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
- [x] Counts: `test:unit` 732, `test:e2e` 259 (see Results).
- [x] Locally, `move-local-data`, `remote-save`, `remote-load` and
      `remote-import` are green at `--repeat-each=3` (with `sign-in` and
      `sign-in-screen`: 150 of 150 (before the review fix; `move-local-data` alone, 16 of 16, after it)).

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

| Spec                                | What changed                                                                                                                         | Why                                                                                                                                                    |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `a11y.spec.ts` (empty planner)      | `signedIn: true`                                                                                                                     | Started empty and signed out.                                                                                                                          |
| `group-management.spec.ts` (add)    | `signedIn: true`                                                                                                                     | Same.                                                                                                                                                  |
| `group-name-partitions.spec.ts`     | `signedIn: true`; the two add cases read the **server** with `expect.poll` (`serverGroupNames`) instead of `localStorage`            | Same; remote mode writes no planner key, and a save waits for the debounce.                                                                            |
| `group-price-boundaries.spec.ts`    | `signedIn: true`; stored price read from the server (`serverPriceOf`)                                                                | Same.                                                                                                                                                  |
| `group-regressions.spec.ts`         | `signedIn: true` for the empty cases; the markup-name case reads the server                                                          | Same.                                                                                                                                                  |
| `routing.spec.ts` (add flow)        | `signedIn: true`                                                                                                                     | Same.                                                                                                                                                  |
| `smoke.spec.ts` (empty planner)     | `signedIn: true`                                                                                                                     | Same.                                                                                                                                                  |
| `csv-import-export.spec.ts` (3)     | the starting planner holds a template (`LOCAL_TEMPLATE`)                                                                             | A CSV spec is about the local contract. A stored template is data in the browser, so the page stays in local mode, and a CSV never carries a template. |
| `csv-round-trip.spec.ts` (2)        | the "wipe" step leaves one placeholder group (`wipeLeavingPlaceholder`) instead of an empty browser                                  | An empty browser is now the sign-in screen. The import replaces the placeholder. Found by the first full run (a real failure, not an anomaly).         |
| `storage-guards.spec.ts` (writable) | the starting planner holds a template                                                                                                | The spec refuses writes to the groups key in local mode; it needs local data to be in local mode.                                                      |
| `storage-contract.spec.ts` (empty)  | "Shows the empty state when nothing is stored" became "Shows the sign-in screen when nothing is stored, and writes nothing"          | The empty local planner is the GitHub Pages build's alone now. The new assertion also pins that the screen writes no key.                              |
| `sign-in.spec.ts`                   | the signed-in block starts with an empty browser; sign-out lands on the sign-in screen; the empty-account block has an empty browser | A browser holding a planner is offered the move, which is `move-local-data.spec.ts`'s subject.                                                         |
| `remote-load.spec.ts` (both sides)  | "The account's data is shown, not this browser's" became "does not open until she has chosen"                                        | 6.2 took the account as it was; 6.3 asks.                                                                                                              |
| `testid-contract.spec.ts`           | one added testid, `sign-in-screen`                                                                                                   | Contract rule.                                                                                                                                         |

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

A first version of the fault-seeding script counted 0 failures for every fault,
because its pattern for Vitest's output matched nothing. The zero was read as
"the script is wrong" and not as "the tests are weak": one fault was applied by
hand and showed 7 failures, and the pattern was fixed before any number above
was recorded.

## Findings and concerns

1. **"Keep my account's data" deletes this browser's copy** without a read-back
   and without a second confirmation. The dialog says so, and a backup of either
   side is offered first. The owner may want one more "Are you sure?" for this
   one step (R8). Recorded in storage-data-contract.md.
2. **Unreadable local data is neither moved nor cleared.** She is signed in and
   her account opens, and the corrupt copy stays here with its
   `.corrupt.backup`. She is told nothing about it. A notice would be a small
   addition; it is not in the plan.
3. **A move that stops after the data `PUT` leaves a partial copy in her
   account.** Nothing is lost (this browser is untouched). A retry in the same
   dialog finishes it, because a `409` on the body just sent counts as saved. If
   she closes the page, the next sign-in asks her to choose. Recorded in
   storage-data-contract.md.
4. **An empty browser keeps its empty keys** (`[]`, the settings) after she
   signs in: nothing to move, nothing removed. The acceptance wording "holds no
   planner key" is about the move.
5. **The upload leaves out a date that is not `YYYY-MM-DD`.** That is a lossy
   repair, accepted by the owner's decision of 2026-11-16 and listed in the
   dialog. The backup file offered in the dialog keeps the value.
6. **Pixel baselines.** No visual spec starts empty and signed out: "The empty
   state" seeds a template and stays in local mode. The seven `visual-layout`
   specs fail locally on pixel differences both on `main` and here (container
   rendering). **No image needs re-rendering for a change in this batch.** The
   new sign-in screen and move dialog have no baseline; adding two is a choice
   for the owner.
7. **Not run in the browser by this session:** a real Google sign-in and one real
   move on production, with the DevTools Application tab showing no planner key.
   That is the person's check after the merge (see Results).

## Results

Run on 2026-11-29 in the batch session's container (Node 24.22.3), at the head
of the branch before the pull request. `npm run serve` was stopped before the
suite.

| Check                                                                              | Result                                                                                                                                                                                                                                                 |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`, `check:pii` | all exit 0                                                                                                                                                                                                                                             |
| `npm run test:unit`                                                                | exit 0: 23 files, 732 tests                                                                                                                                                                                                                            |
| `npm run test:e2e`                                                                 | 248 passed, 10 failed. The 10 are exactly the known container anomalies: 7 in `visual-layout.spec.ts` (pixels) and 3 in `backup-round-trip.spec.ts` (lines 159, 185, 221). `a11y.spec.ts` :140 and :168 passed in this run; they vary from run to run. |
| Stability                                                                          | `move-local-data`, `remote-save`, `remote-load`, `remote-import`, `sign-in-screen` and `sign-in` at `--repeat-each=3`: 150 of 150 (before the review fix; `move-local-data` alone, 16 of 16, after it) passed.                                         |
| The first full run                                                                 | 246 passed, 12 failed: the 10 above and two real failures in `csv-round-trip.spec.ts`, fixed (see the impact analysis).                                                                                                                                |
| CI                                                                                 | _open: the pull request's run._                                                                                                                                                                                                                        |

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
