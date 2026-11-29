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

| Step  | Commit    | Command                                                                                                         | Result                                                                                                                                                                                                                                                                           |
| ----- | --------- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red   | `5ba8cef` | `npm run test:unit -- app/src/start-mode.test.ts app/src/migration.test.ts app/src/storage.test.ts`            | fails with: `Error: not implemented` — 77 of 128 tests fail: every test that calls a stub (`startMode`, `decideStart`, `prepareUpload`, `uploadAndVerify`, `moveLocalData`, `clearLocalPlannerData`, `readLocalSnapshot`). The 51 that pass are the storage tests that already existed. |
| Green | `f027142` | same command                                                                                                    | passes: 128 of 128. The whole `test:unit` run passes                                                                                                                                                                                                                             |

At the Red commit the new e2e specs failed too, for the stated reason:
`npx playwright test e2e/features/move-local-data.spec.ts e2e/features/remote-import.spec.ts e2e/features/sign-in-screen.spec.ts e2e/features/testid-contract.spec.ts`
→ 23 failed, 8 passed, because the sign-in screen, the move dialog and the
remote undo did not exist. The 8 that passed describe behaviour that already
worked (6.2's remote mode): "Saying no to the confirmation changes nothing", the
two "empty browser" and "server holds" cells, and the signed-in sign-out and
local-data cells of C9 (testing.md §1.5: tests of existing behaviour, listed so
nobody mistakes them for Red evidence).

The Red commit also carries the `sign-in-screen` testid in
`testid-contract.spec.ts` and in testing.md §2.2, in the same commit.

**Later commits.** `560009c` (specs that start empty, the context files, the
DEF rows) and the commit after it (the CSV round-trip specs) change specs and
docs only, driven by the first full e2e run; no production code changed in them.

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

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI.
- [ ] Coverage: covered coverage items ÷ identified coverage items = _N / N_.
- [ ] The TDD log is complete.
- [ ] The affected specs are listed under Results.
- [ ] Every new anomaly has a DEF row or an explanation on this page.
- [ ] Counts: `test:unit` _N_, `test:e2e` _N_.
- [ ] Locally, `move-local-data`, `remote-save`, `remote-load` and
      `remote-import` are green at `--repeat-each=3`.

## Confirmation and regression testing

- Confirmation: DEF-029 and DEF-030 in remote mode (C6, C2). Local mode keeps
  both defects until Pages retires in 4.4.
- Regression: the whole e2e suite, especially the specs named above and the
  pixel baselines. Stop any `npm run serve` before the suite.

## Fault seeding

High risk (R8), so required.

| Defect put in on purpose           | Result |
| ---------------------------------- | ------ |
| Clear `localStorage` before verify |        |
| Compare only the group count       |        |
| Skip the template in the read-back |        |

## Results

_Filled in by the session that runs this batch. After merge, a person checks on
production: a real Google sign-in, one move, and the DevTools Application tab
shows no planner key. Record the date._

## Merge order and dependencies

Depends on [6.2](p6-02-remote-store.md). Deployable: yes — the Pages build has
no auth URL and stays in local mode.
