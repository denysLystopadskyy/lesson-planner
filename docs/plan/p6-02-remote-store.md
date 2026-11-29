# Batch 6.2 — Remote mode in the store

Phase 6 · [Plan home](README.md) · Prev: [6.1](p6-01-documents-api.md) · Next: [6.3](p6-03-move-local-data.md)

**Planned in batch 6.0 on 2026-11-16. Built on 2026-11-16** (Red `dcdaf5f`,
Green `2c8c0e6`, Refactor `74151b2`). The pull request is open; the
orchestrating session merges it on green CI.

**Review fixes, 2026-11-29** (three cycles: Red `2b52b1e`, Green `1f17147`; Red
`d43b9a2`, Green `509951f`; and, after a second review, Red `9752159`, Green
`7c1196f`). The review of
pull request #91 found a stuck save, an indicator that never settled, and a
409 that showed a dialog for no reason. Findings 3b and 5 of that review stay
as recorded known behaviour and are not changed here. See "Review fixes" below.

## Goal

When the teacher is signed in, the app loads her planner from the API before the
first paint, saves each change to the API, and writes no planner key to
`localStorage`. A failed save keeps the edit and retries. Signed out, the app
works exactly as it does today.

## Test basis

- The plan section "Batch 6.2" in
  [the Phase 6 plan](../superpowers/plans/2026-11-15-phase-6-server-first.md),
  with its Interfaces block, and its "Review focus" items 1 to 3 and 5.
- [state-management.md](../../.claude/context/state-management.md), section
  "Decided on 2026-11-15" (the gate, the save rules, the `sync` state).
- [storage-data-contract.md](../../.claude/context/storage-data-contract.md)
  (remote mode writes no planner key; conflicts).
- The API from [6.1](p6-01-documents-api.md).
- RP-09 acceptance criteria 18 (a wiped profile restores by signing in) and 19
  (the indicator does not advance offline).
- The owner's answer of 2026-11-15: a failed save keeps the edit and retries,
  and closing the tab warns.

## Product risks

| Risk | Likelihood | Impact | Risk level | Effect on testing                                                                              |
| ---- | ---------- | ------ | ---------- | ---------------------------------------------------------------------------------------------- |
| R4   | 2–3        | 3      | 6–9 high   | All transitions of the sync state machine, 3-value BVA on retry delays, a fault seeding table. |
| R3   | 2–3        | 3      | 6–9 high   | A 409 never loses an edit silently; the conflict dialog names both sides.                      |
| R7   | TBD        | TBD    | TBD        | A new indicator and dialogs change the layout; the pixel and accessibility specs run again.    |

R7 in this batch: the sync indicator takes the backup indicator's place, with
the same size and colour, in remote mode only. Every pixel baseline is a
signed-out screen, so none changes. The conflict dialog uses the shared
`Dialog` shell and the existing `.modal` and `.dialog-actions` classes; it has
no pixel baseline and no accessibility scan of its own yet.

## Entry criteria

- [x] Batch [6.1](p6-01-documents-api.md) is merged (PR #90, `a2ee808`), and
      its tables exist on Neon `production` (operation recorded on the 6.1
      page).
- [x] The test basis above is written down (it is).
- [x] This batch can pass its own exit criteria with only what it ships: the
      local server mints test tokens (from 6.1), so no spec needs a real
      sign-in.

## Test conditions

| ID  | Test condition                                        | Test level          | Test type              | Technique                                | Coverage items                                                                                                                                                                                                                                                                                                                         | File                                  |
| --- | ----------------------------------------------------- | ------------------- | ---------------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| C1  | `retryDelayMs`                                        | component           | functional, white-box  | 3-value BVA                              | attempts 0, 1, 3, 4, 5, 100 → 1000, 2000, 5000, 10000, then 30000                                                                                                                                                                                                                                                                      | `app/src/remote-sync.test.ts`         |
| C2  | `changedKeys`                                         | component           | functional, white-box  | decision table                           | none, one, all three changed; template null ↔ string                                                                                                                                                                                                                                                                                   | `app/src/remote-sync.test.ts`         |
| C3  | Sync status machine                                   | component (reducer) | functional, white-box  | state transition, all transitions        | off→saving→saved, saving→retrying→saving, saving→conflict→resolved, plus invalid ones ignored; review fixes add `idle`: saving→saved, retrying→saved                                                                                                                                                                                   | `app/src/store.test.ts`               |
| C4  | A wiped profile restores by signing in (RP-09 AC 18)  | system              | functional, black-box  | scenario-based                           | server seeded, local empty → groups shown                                                                                                                                                                                                                                                                                              | `e2e/features/remote-load.spec.ts`    |
| C5  | Remote mode never writes localStorage                 | system              | functional, black-box  | checklist                                | after an add, an edit, a template save and Clear All → no planner key                                                                                                                                                                                                                                                                  | `e2e/features/remote-save.spec.ts`    |
| C6  | Offline keeps the edit (AC 19)                        | system              | functional, black-box  | state transition                         | `setOffline(true)` → "Not saved — retrying", no advance; online → "Saved"                                                                                                                                                                                                                                                              | `e2e/features/remote-save.spec.ts`    |
| C7  | Review focus 1–3                                      | system              | functional, black-box  | error guessing                           | 401 then success; 409 dialog; `beforeunload` dialog fires                                                                                                                                                                                                                                                                              | `e2e/features/remote-save.spec.ts`    |
| C8  | Signed out is unchanged                               | system              | functional, regression | regression                               | the full existing suite, signed out                                                                                                                                                                                                                                                                                                    | the existing `e2e/features/*.spec.ts` |
| C9  | The save loop under React's render lag (review fixes) | component           | functional, white-box  | state transition                         | an edit during an in-flight PUT → second PUT; a retry before the failure is drawn → saved; an undone edit → saved (from saving); an undone edit → saved (from retrying); an edit drawn from a stale state → saving; a refused save whose edit is undone → saved; an edit undone while its PUT is in flight, then the PUT fails → saved | `app/src/remote-save-loop.test.ts`    |
| C10 | A 409 answer against what was sent (review fixes)     | component           | functional, white-box  | equivalence partitioning                 | body equal to the sent one; equal but with the keys in `jsonb` order; equal with a newer edit made meanwhile; different; row gone (`null`); different with a newer edit                                                                                                                                                                | `app/src/remote-save-loop.test.ts`    |
| C11 | Partial failure and refusal (review fixes)            | component           | functional, white-box  | error guessing                           | data saved and template failed → only the template again; a 400 → no timer retry, the next edit sends again                                                                                                                                                                                                                            | `app/src/remote-save-loop.test.ts`    |
| C12 | `sameBody` and `reconcile` (review fixes, round 2)    | component           | functional, white-box  | equivalence partitioning; decision table | `sameBody`: the same data in `jsonb` key order at every level; identical; another array order; another value; an extra or missing key; another type. `reconcile`: equal body in `jsonb` order → saved with the server's stamp; other data → conflict; row gone → conflict; saved → saved                                               | `app/src/remote-sync.test.ts`         |

Interfaces this batch produces (from the plan; later batches rely on them):

- `auth-client.ts`: `getAccessToken(): Promise<string | null>` — `client.getSession()` → `data?.session.token ?? null`.
- `documents-api.ts`: `fetchDocuments(token)`, `putDocument(token, key, body, baseUpdatedAt): Promise<{kind: "saved"; updatedAt} | {kind: "conflict"; document}>`; other failures throw `ApiError {status}`; `type RemoteDocument = {body: unknown; schemaVersion: number; updatedAt: string}`; `type ServerDocuments = Record<DocumentKey, RemoteDocument | null>`.
- `remote-sync.ts` (pure): `documentsOf(state)`, `changedKeys(current, lastSaved)` (compares serialized strings), `retryDelayMs(attempt)`, `loadedFromServer(docs)`.
- `store.ts`: `PlannerState.sync: {status: "off" | "saving" | "saved" | "retrying" | "conflict"; savedAt: string | null; conflict: {key; document} | null}`; actions `remote/saving`, `remote/saved {at}`, `remote/failed`, `remote/conflict {key, document}`, `remote/resolved`. `pendingReducer` stays exhaustive.
- `StoreProvider` takes `persistence: {kind: "local"} | {kind: "remote"; getToken; initial: ServerDocuments}`. Local is today's subscriber, unchanged. Remote writes no `localStorage`; a 1 s debounce sends `changedKeys`; it retries with `retryDelayMs` and on the `online` event; a `beforeunload` guard is on while the status is not `saved` or `off`, or a debounce is pending; a 401 gets one fresh token and one retry, then `retrying` plus the sign-in prompt.
- `RemoteGate`: signed in, it shows "Loading your planner…" until `fetchDocuments` answers, then mounts `StoreProvider` in remote mode. If loading fails it shows an error with **Try again**. In 6.2 it takes the server data as it is; the local-data decision arrives in [6.3](p6-03-move-local-data.md).
- `SyncIndicator` (`#syncIndicator`): "Saving…", "Saved HH:MM", "Not saved — retrying", "Changed on another device". Remote mode only. The "Last backup" indicator is hidden in remote mode.
- `ConflictDialog`: names both sides (counts and time), with **Keep this screen** (PUT with the server's `updatedAt` as base) or **Use the saved version** (`backup/restore` from the server copy).

### Interfaces as built (2026-11-16)

The interfaces above hold. These are the additions, each for a reason the
plan did not foresee:

- **The token method.** `@neondatabase/auth` 0.5.0-beta has **both**
  `getSession()` → `data.session.token` and `token()` → `data.token`. The app
  uses **`getSession()` → `data.session.token`**, as planned: the package's
  fetch hook files every URL containing `/token` under `getSession` and
  answers it from the cached session, so `token()` can return a session
  object, not `{token}`. The package's own `getJWTToken` reads
  `session.token` too. Details in
  [security-auth.md](../../.claude/context/security-auth.md), "Built in batch
  6.2".
- `getAccessToken(options?: {fresh?: boolean})`. `fresh` skips the client's
  session cache (`X-Force-Fetch: true`), because the cache keeps a token until
  just before it expires, so "one fresh token" needs a way past it. It throws
  when the auth server cannot answer, and returns `null` only for "no
  session".
- `documents-api.ts` also exports `withToken(getToken, call)` (the one fresh
  token and one retry, shared by the gate and the store), `isRetryable`,
  `DOCUMENT_KEYS`, `SCHEMA_VERSION` and `type GetToken`. The conflict's
  `document` is `RemoteDocument | null`: the 6.1 API answers `409
{document: null}` when a base is named and the row is gone.
- `remote-sync.ts` also exports `savedAtOf(docs)`, the newest `updatedAt`, so
  the indicator can say "Saved HH:MM" before the first save.
- `store.ts`: `sync` has a fourth field, `problem: {kind: "network"} |
{kind: "sign-in"} | {kind: "refused"; message} | null`, and
  `remote/failed` carries it. `initialState(loaded, savedAt = null)`.
- `StoreProvider.tsx` also exports `useSync()`, `useRemoteControls()` (null in
  local mode) and the `Persistence` and `RemoteControls` types.
- **Added by the review fixes (2026-11-29):** `createRemoteSync` is exported,
  so `remote-save-loop.test.ts` can run the real loop. `store.ts` has a sixth
  sync action, `remote/idle` (a save that found nothing to send: `saving` or
  `retrying` → `saved`, problem cleared, last stamp kept). `remote-sync.ts`
  exports `sameBody(a, b)` (the one rule for "the same body": serialized text with the keys of every object sorted, array order kept; used by
  `changedKeys` too) and `reconcile(result, sent)` (a 409 whose body is the
  body just sent becomes `saved`, with the server's stamp). The decisions are
  in state-management.md and storage-data-contract.md.
- `storage.ts` (not in the plan's list) exports `groupsFromValue` and
  `settingsFromValue`, the local loaders' checks for a value that did not come
  from `localStorage`, so a server body is mended and reported the same way.
- `Toolbar.tsx`: one optional prop, `syncIndicator`, shown in the backup
  indicator's place. Kept small because PR #89 (batch 6.4) also changes this
  file.
- `SyncIndicator.tsx` also holds `SyncNotice`: the alerts "Sign in to save"
  and "the server refused it".
- e2e: a new support module `e2e/ui/support/server-state.ts` (`seedServer`,
  `readServer`, `putServerDocument`) and a `sessionToken` fixture.

**Behaviour decided here, inside the recorded rules** (each is in a context
file, as the decision rule asks):

- The gate shows "Loading your planner…" **while the session is pending**, as
  the recorded `startMode` rule says (the function arrives in 6.3). On the
  Vercel build a signed-out visitor sees that line for one session request
  before the local planner. The GitHub Pages build has no auth client, so it
  starts in local mode at once.
- Once remote, the page stays remote; her own **Sign out** reloads the page
  (state-management.md).
- A `400`, `403` or `413` is not retried on a timer: the same body would be
  refused again. The edit stays, an alert names the reason, and the next edit
  or the `online` event sends it again.
- "Sign in to save" offers sign-in **in a new tab**, because Google sign-in
  leaves the page and would lose the unsaved edit (security-auth.md).
- In remote mode **Save Backup** writes no `groupLessonPlannerLastBackup`, and
  an import writes no `.pre-import.*` snapshot, so it offers no undo until 6.3
  (storage-data-contract.md).
- The indicator turns to "Saving…" as soon as an edit is pending, not when the
  request leaves (state-management.md). Found by the first full e2e run: the
  loaded "Saved" stayed on screen for the second the edit waited.

Files: create `app/src/documents-api.ts`, `remote-sync.ts`, `RemoteGate.tsx`,
`SyncIndicator.tsx` (with a CSS module) and `ConflictDialog.tsx`. Modify
`auth-client.ts`, `store.ts`, `StoreProvider.tsx`, `main.tsx`, `App.tsx`,
`AccountView.tsx` (the text "Your planner is saved in your account"), and
`route.ts` and `types.ts` (their stale "Phase 4" comments, T.10 item 8).
Fixtures: `e2e/ui/support/sign-in.ts` (`stubSession` returns `session.token`
from `mintToken`) and `e2e/ui/fixtures/test.ts` (a new option `serverState`,
seeded through the API).

## Tasks

- [x] Load the skills named in CLAUDE.md. **Not available in this session:**
      `istqb-foundation:istqb-foundation-level`,
      `istqb-test-design:istqb-advanced-level-test-analyst` and
      `superpowers:test-driven-development` are not installed. The batch
      followed testing.md Part 1 instead (techniques §1.4, TDD §1.5).
- [x] Red: unit tests and e2e specs, with stubs for the new modules that throw
      "not implemented". Commit `Red: …` (`dcdaf5f`).
- [x] Green: implement. Update `sign-in.spec.ts` for the remote empty state
      (regression). Commit `Green: …` (`2c8c0e6`).
- [x] Fix the two stale "Phase 4" comments in `route.ts` and `types.ts` in this
      batch's red-green cycle (T.10 item 8): in the Green commit. Both now name
      the Phase 6 decision (no group ids; the shapes are the server's bodies).
- [x] Record in state-management.md whether trigger 2 fired. **It did not**
      (Results).
- [x] Fault seeding: see the table below.
- [x] Open the pull request. The orchestrating session merges it on green CI.
- [x] Review fixes (2026-11-29): Red `2b52b1e`, Green `1f17147`, then Red
      `d43b9a2`, Green `509951f`, then (round 2) Red `9752159`, Green `7c1196f`; the TDD log, the
      test conditions C9 to C11 and the fault seeding table below have the
      evidence. **Skills again not available:** the same three are not
      installed in this session, so testing.md Part 1 was followed.

## TDD log

| Step     | Commit    | Command                                                                                                | Result                                                                                                                                                                                                                                            |
| -------- | --------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red      | `dcdaf5f` | `npm run test:unit -- app/src/remote-sync.test.ts app/src/store.test.ts app/src/documents-api.test.ts` | fails with: `Error: not implemented` — 47 of 90 tests fail: the stubs throw (`remote-sync.ts`, `documents-api.ts`), and the C3 cells fail on assertions such as `expected 'saving' to be 'saved'`, because the stub `syncReducer` changed nothing |
| Green    | `2c8c0e6` | same command                                                                                           | passes: 90 of 90                                                                                                                                                                                                                                  |
| Refactor | `74151b2` | `npx playwright test e2e/features/remote-save.spec.ts`                                                 | passes: 10 of 10. Test code only: the "Saving…" spec now also asserts after the request has left, because fault seeding showed it could not see fault 1 (below)                                                                                   |

### Review fixes (pull request #91, 2026-11-29)

| Step  | Commit    | Command                                                                             | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ----- | --------- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red   | `2b52b1e` | `npm run test:unit -- app/src/remote-save-loop.test.ts app/src/store.test.ts`       | fails with: `expected 'saving' to be 'saved'` — 8 of 62 tests fail: the three `idle` cells of C3 (the stub changes nothing), and 5 of 11 in `remote-save-loop.test.ts`, for example `expected { status: 'retrying', …(3) } to match object { status: 'saved', …(2) }` (the retry before the failure is drawn). The other 6 loop tests pass: they describe behaviour that already works (below).                                                                                                                                                                |
| Green | `1f17147` | same command                                                                        | passes: 62 of 62. The whole `test:unit` run passes: 637 of 637                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Red   | `d43b9a2` | `npm run test:unit -- app/src/remote-save-loop.test.ts`                             | fails with: `expected 'saved' to be 'saving'` — 1 of 12 tests fails: an edit drawn from a state older than `remote/saved` leaves "Saved" on screen next to an unsent edit (`schedule()` trusted `state.sync`). Test only: no stub was needed.                                                                                                                                                                                                                                                                                                                  |
| Green | `509951f` | same command                                                                        | passes: 12 of 12. The whole `test:unit` run passes: 638 of 638                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Red   | `9752159` | `npm run test:unit -- app/src/remote-sync.test.ts app/src/remote-save-loop.test.ts` | fails with: `expected false to be true` — 4 of 46 tests fail: `sameBody` says the same data in `jsonb` key order is another body, `reconcile` keeps that 409 a conflict (`expected { Object (kind, document) } to deeply equal { kind: 'saved', …(1) }`), the loop test shows the dialog (`expected { status: 'conflict', …(3) } to match object { status: 'saved', …(2) }`), and a refused save whose edit is undone stays at `retrying` (`expected { status: 'retrying', …(3) } to match object { status: 'saved', …(2) }`). Tests only: no stub was needed. |
| Green | `7c1196f` | same command                                                                        | passes: 46 of 46. The whole `test:unit` run passes: 650 of 650                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

**A third cycle** (Red `d43b9a2`, Green `509951f`). The first fix left
`schedule()` as it was, because no test could fail: the harness always handed
the loop the newest state. A second look showed that this is a
property of the harness, not of the code. The stale snapshot is reachable in the
app: React can run the effect with a state from before `remote/saved`. Then
`schedule()` skips its dispatch, and the indicator says "Saved" next to an
unsent edit until the debounce ends, which is the R4 defect this batch fixed
once already. The new test reduces an edit without drawing it, lets the save
finish, and then hands the loop the older snapshot.

Six of the eleven loop tests passed at Red, as expected: an edit during an
in-flight PUT, a 409 with a different body, a 409 with the row gone, a 409
after a newer edit, a partial failure and a 400. They are tests of existing
behaviour that the review asked for. The fault seeding below shows each of them
detects a defect, which is what testing.md §1.5 asks of such tests. The Red
commit also exports `createRemoteSync` and adds `remote/idle` as a stub that
changes nothing, so the tests fail on an assertion and not on a missing name.

At the Red commit the e2e specs failed too, for the stated reason:
`npx playwright test e2e/features/remote-load.spec.ts e2e/features/remote-save.spec.ts`
→ 14 of 14 failed on the missing user interface (for example
`expect(locator).toHaveText(expected) failed` on `#syncIndicator`, and
`element(s) not found` for "Loading your planner…"). The seeding through the
API worked at Red.

**The Green commit also changed test code**, found by the first full e2e run:

- three expectations listed cards in the order they were added, but the app
  sorts cards by name;
- the 401 spec now asserts the exact sequence `PUT`, `get-session`, `PUT`;
- the `page` fixture waits for the app's ready signal (testing.md §2.9);
- one cast in `documents-api.test.ts` for ESLint.

## Acceptance criteria

- [x] **Given** a signed-in teacher with data on the server, **when** the app
      opens on a browser with no local data, **then** her groups appear.
      (`remote-load.spec.ts`, C4)
- [x] **Given** remote mode, **when** she adds a group, edits a price, saves the
      template or clears all data, **then** no planner key exists in
      `localStorage`. (`remote-save.spec.ts`, C5)
- [x] **Given** she is offline, **when** she edits, **then** the indicator says
      "Not saved — retrying" and keeps the edit; **when** the network returns,
      **then** it says "Saved". (C6)
- [x] **Given** the token expires, **when** she saves, **then** the app gets a
      new token once and the save goes through; if that fails, the edit stays
      and the app asks her to sign in. (C7, two specs, and `withToken` in
      `documents-api.test.ts`)
- [x] **Given** the same planner changed on another device, **when** she saves,
      **then** a dialog names both sides and nothing is lost silently. (C7, both
      choices)
- [x] **Given** unsaved changes, **when** she closes the tab, **then** the
      browser warns her. (C7: an unanswered save and a retry warn; a saved
      planner does not)
- [x] **Given** she is signed out, **when** she uses the app, **then** it behaves
      exactly as before. (C8: the existing suite. One visible difference on
      the Vercel build only: "Loading your planner…" while the session request
      is out; see "Interfaces as built".)

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI. _Locally all exit 0
      except the 10 known container anomalies in `test:e2e` (Results); CI on
      the pull request is the judge._
- [x] Coverage: covered coverage items ÷ identified coverage items =
      **51 / 51** (25 / 25 before the review fixes). C1 6, C2 4, C3 5, C4 1, C5 4,
      C6 2, C7 3, C8 1, C9 7, C10 6, C11 2, C12 10. C3 covers all 30 cells of its
      transition table (25 before `idle`); C1 adds attempt 2 and −1. C8 is
      covered once CI is green.
- [x] The TDD log is complete.
- [x] The answer on state-management.md trigger 2 is recorded: it did not fire.
- [x] Every new anomaly has a DEF row or an explanation on this page. The
      `tdd-evidence` anomaly is [DEF-031](def-registry.md) (Results); no defect
      in the app. The one defect found while building (the indicator kept "Saved"
      during the debounce) was fixed before the Green commit, so it never
      reached `main`.
- [x] Counts: `test:unit` **620** (77 new: 22 in `remote-sync.test.ts`, 23 in
      `documents-api.test.ts`, 32 in `store.test.ts`), `test:e2e` **222** (15
      new: 4 in `remote-load.spec.ts`, 10 in `remote-save.spec.ts`, 1 in
      `sign-in.spec.ts`). After the review fixes: `test:unit` **651** (31 new:
      15 in `remote-save-loop.test.ts`, 6 in `store.test.ts`, 10 in
      `remote-sync.test.ts`), `test:e2e` still
      **222**.

## Confirmation and regression testing

Impact analysis: `store.ts` and `StoreProvider.tsx` serve every screen, so the
whole suite runs again (C8). The signed-out specs, the storage-contract specs
and the pixel baselines must be unchanged. The serve build has an auth URL, so
a signed-out spec that starts with an empty planner meets the sign-in screen
only from [6.3](p6-03-move-local-data.md), not in this batch.

## Fault seeding

High risk (R4), so required.

Each defect was put into one file alone, the unit tests and
`npx playwright test e2e/features/remote-save.spec.ts e2e/features/remote-load.spec.ts e2e/features/sign-in.spec.ts`
(25 tests) were run, and the file was restored with `git checkout`. Nothing
seeded was committed.

| Defect put in on purpose                                                                                           | Result                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The indicator advances before the server answers (`StoreProvider.tsx`: `remote/saved` dispatched before the `PUT`) | Unit: all pass (the reducer is not the defect). e2e: **5 fail** — C6 offline, review focus 5, both conflict specs, "while retrying, closing the tab warns". **The dedicated "Saving…" spec passed**, because the debounce already shows "Saving…"; it was strengthened (Refactor `74151b2`) and then failed with `Received: "Saved 12:00"`. With it, **6 fail**. |
| The debounce never flushes (`StoreProvider.tsx`: the timer never calls `flush`)                                    | e2e: **9 fail** — C5 checklist, "Saving…", C6, both 401 specs, both conflict specs, "while retrying" and "once saved, no warning".                                                                                                                                                                                                                               |
| The 401 retry loops forever (`documents-api.ts`: `withToken` asks for fresh tokens until one works)                | Unit: **1 fails** — "401 twice → throws 401 after exactly one retry, never a loop" (`expected [ false, true, true, true ] to deeply equal [ false, true ]`). e2e: **1 fails** — review focus 5, "Sign in to save" never appears.                                                                                                                                 |

### Review fixes: fault seeding

Same method, run on 2026-11-29 at Green `1f17147` (F10 at `509951f`): one defect at a time in
`StoreProvider.tsx` (F9 in `store.ts`), then
`npx vitest run --root app src/remote-save-loop.test.ts src/store.test.ts`
(63 tests), then `git checkout` of the file. Nothing seeded was committed. The
first three undo the three fixes in turn; the rest show that the tests of
existing behaviour detect a defect.

| Defect put in on purpose                                                                       | Tests that fail                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1 · fix 1 undone: `flush` sends `remote/saving` only when `state.sync.status` is not `saving` | **1** — "a retry that starts before React has drawn the failure still ends at saved"                                                                                                                                                                                                                                                                                                                                                                                            |
| F2 · fix 2 undone: a flush with nothing pending returns without `remote/idle`                  | **2** at `1f17147`: "an edit undone before the timer fires settles at saved, not saving"; "a failed save whose edit is undone settles at saved when the retry runs". **0 at `7c1196f`**: round 2 made `schedule()` settle first, so neither test reaches this branch any more (a surviving mutant). Closed by one test for existing behaviour (testing.md §1.5, no Red row): "an edit undone while its PUT is in flight, and the PUT fails: the retry settles at saved" — **1** |
| F3 · fix 3a undone: the 409 answer is not reconciled with the sent body                        | **2** — both "equal to what was sent" tests (with and without a newer edit)                                                                                                                                                                                                                                                                                                                                                                                                     |
| F4 · the loop makes one pass only (no second pass for an edit made in flight)                  | **2** — "an edit made while a PUT is in flight is saved by a second PUT"; "equal to what was sent, with a newer edit made meanwhile"                                                                                                                                                                                                                                                                                                                                            |
| F5 · every key is sent, not the changed ones                                                   | **5** — "data saved and template failed: only the template is retried" and four more that count the requests                                                                                                                                                                                                                                                                                                                                                                    |
| F6 · a refusal is retried on a timer (the `refused` guard dropped)                             | **1** — "a 400 is not retried on a timer, and the next edit sends it again"                                                                                                                                                                                                                                                                                                                                                                                                     |
| F7 · the 409 body is compared with the screen, not with the body that was sent                 | **1** — "equal to what was sent, with a newer edit made meanwhile"                                                                                                                                                                                                                                                                                                                                                                                                              |
| F8 · the loop carries on after a conflict (no `return`)                                        | **1** — "a 409 after a newer local edit still shows the conflict, and the newer edit stays on screen"                                                                                                                                                                                                                                                                                                                                                                           |
| F10 · `schedule()` asks `state.sync` before dispatching `remote/saving`                        | **1** — "an edit drawn after the reducer has already moved to saved still shows saving"                                                                                                                                                                                                                                                                                                                                                                                         |
| F9 · `remote/idle` leaves the problem on screen (`store.ts`)                                   | **2** — "retrying + idle settles at saved, keeps the last stamp and clears the problem"; "a failed save whose edit is undone settles at saved when the retry runs"                                                                                                                                                                                                                                                                                                              |

F10 above is the third cycle: the first version of the fix left `schedule()`
alone, and this seeded defect was caught by no test. The harness could not
produce a stale state, so the third cycle added a test that can.

**Round 2 (after the second review), at Green `7c1196f`.** The same method, now
with `src/remote-sync.test.ts` in the run (98 tests). F11 to F13 are the fix for
R1 undone in three ways; F14 is the fix for R2 undone.

| Defect put in on purpose                                                                | Tests that fail                                                                                                                                                                                                                     |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F11 · `sameBody` compares the text as it was serialized (key order counts again)        | **3** — `sameBody` "the same data with the keys in jsonb order…"; `reconcile` "a 409 whose body is the sent data in jsonb order…"; loop "…the order Postgres jsonb returns them: still saved"                                       |
| F12 · `sameBody` ignores the order of arrays (sorts them)                               | **1** — "another order of an array is a different body"                                                                                                                                                                             |
| F13 · `sameBody` does not sort the keys inside arrays (a body is a list of groups)      | **2** — the `reconcile` jsonb-order test and the loop jsonb-order test                                                                                                                                                              |
| F14 · `schedule()` clears the timers but sends no `remote/idle` when nothing is pending | **3** — "a refused save whose edit is undone settles at saved, with no timer left"; "a failed save whose edit is undone settles at saved when the retry runs"; "an edit undone before the timer fires settles at saved, not saving" |

### Known behaviour and open items (review fixes)

Recorded, not changed, in this pull request:

- **A refused save with a newer edit made in flight (review R3).** An edit made
  while a `PUT` is in flight is not scheduled (`schedule()` returns while a
  request is out). If that `PUT` gets a 400, 403 or 413, no timer is set, so the
  newer edit waits for the next edit or the `online` event. The first edit's
  refusal is shown meanwhile. This was already so before the review fixes.
  **The undo variant is the same mechanism and is not covered by R2's fix:** if
  the edit is undone while its `PUT` is in flight and the `PUT` is then
  refused, the screen equals the server, but "Not saved" stays until the next
  edit or the `online` event, because `schedule()` returned early when the
  undo happened and no timer runs after a refusal.
- **One more render per edit while a save is pending.** `flush()` and
  `schedule()` always send `remote/saving` and no longer read `state.sync`
  (state-management.md). The reducer builds a new state object for every
  action, so each edit costs one extra render of a small tree. Judged cheaper
  than a stale indicator. If it ever shows in a profile, the fix is for the
  reducer to return the same state when an action changes nothing.
- **The `jsonb` key order (review R1) is now handled by comparing with sorted
  keys.** The unit tests use the order the reviewer saw from Postgres (shorter
  keys first, then byte order); no test here talks to a real database. A spec
  against the real API would settle it for good.
- **The accessibility contrast reading** (`color-contrast` on "Per lesson: UAH
  250.00", `#6b7787` on `#f8fafc`, 4.35:1 against the 4.5:1 limit). It shows in
  local mode too, it also fails on `7b68f77`, and which dialog fails changes
  from run to run. The orchestrator files its DEF row in a later documentation
  pull request.

## Results

Run on 2026-11-16 in the batch session's container (Node 24.22.3, npm
11.21.2), at Green `2c8c0e6`, and again at Refactor `74151b2` for the e2e
specs it touches.

| Check                   | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run format:check`  | exit 0                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `npm run lint`          | exit 0                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `npm run typecheck`     | exit 0                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `npm run typecheck:app` | exit 0                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `npm run typecheck:api` | exit 0                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `npm run check:pii`     | exit 0                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `npm run test:unit`     | exit 0: 20 files, 620 tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `npm run test:e2e`      | 212 passed, 10 failed. The 10 are exactly the known container anomalies: 7 in `visual-layout.spec.ts`, and 3 in `backup-round-trip.spec.ts` (lines 159, 185, 221). No other failure.                                                                                                                                                                                                                                                                                                                                         |
| Stability               | `remote-save`, `remote-load` and `sign-in` at `--repeat-each=3`: 75 of 75 passed. `remote-save` at `--repeat-each=2` after the Refactor: 20 of 20.                                                                                                                                                                                                                                                                                                                                                                           |
| After merging `main`    | Merge commit `55d7351` brings in batch 6.4 (`bec9b2d`, PR #89). Only the import line of `Toolbar.tsx` conflicted; the Backup menu and the sync indicator both stay. All static checks exit 0, `test:unit` 620 of 620, `test:e2e` 222 passed and 10 failed: the 3 known `backup-round-trip` ones and the 7 `visual-layout` ones. `main` at `bec9b2d` fails the same 7 in this container with the same pixel counts (7564 to 24298 pixels), so this batch changes no signed-out screenshot and no baseline needs re-rendering. |
| CI                      | _open: the pull request's run._                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |

### Results after the review fixes (2026-11-29)

Run in the fix session's container (Node 24.22.3, npm 11.21.2).

| Check                                                                                                   | Result                                                                                    |
| ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`, `check:pii`                      | all exit 0                                                                                |
| `npm run test:unit`                                                                                     | exit 0: 21 files, 638 tests                                                               |
| `npm run test:e2e` (run at Green `1f17147`, before the third cycle, which changes only the remote loop) | 220 passed, 12 failed: the 10 known container anomalies, and `a11y.spec.ts` :140 and :168 |
| `node scripts/check-tdd-evidence.mjs` (run at the second cycle; the third adds a Red row)               | passes: Red `dcdaf5f` and `2b52b1e`, each fails at the red commit and passes at head      |

**The two `a11y.spec.ts` failures are not caused by this change.** The failing
tests change from run to run (3 or 4 of the 9 fail each time), and they fail the
same way on `7b68f77`, the head before the review fixes, in a separate
worktree: three runs, 3, 4 and 4 failures. The reported reading is
`color-contrast` on `Per lesson: UAH 250.00` (`#6b7787` on `#f8fafc`, 4.35:1,
under the 4.5:1 AA limit). So this looks like a **latent contrast defect** that
shows only when the dialog's background is in a certain state, not a flake in
the test. It needs a DEF row and its own batch; it is not in this one. The
pixel anomalies and the three `backup-round-trip` ones are as before.

**Round 2 (2026-11-29).** `format:check`, `lint`, the three typechecks and
`check:pii` exit 0. `test:unit`: 21 files, 651 tests. The `remote-save`,
`remote-load` and `sign-in` specs pass. The full `test:e2e` was not run again:
the round changes `remote-sync.ts` and `StoreProvider.tsx`, which signed-out
mode does not reach.

**Trigger 2 (state-management.md): it did not fire.** The remote save loop is
a plain object that React feeds each new state. Each of its decisions reads
the state after the reducer ran, so a subscriber is enough. No action had to
be intercepted, delayed or rewritten, and the queue is "the screen differs
from what the server last took", not a list of actions. Recorded in
state-management.md, "Built in batch 6.2".

**Specs changed for the regression (C8):**

- `sign-in.spec.ts`: the signed-in block seeds the account (`serverState`); the
  account view's text is "Your planner is saved in your account. Signing out
  does not delete it."; "Her groups are untouched by being signed in" became
  "Her groups come from her account"; one new test for the remote empty state.
- `e2e/ui/fixtures/test.ts`: `serverState`, `sessionToken`, and the wait for
  the app's ready signal after `goto`. Without the wait,
  `a11y.spec.ts:222` and `group-card-keyboard.spec.ts:40` pressed Tab before
  the gate had mounted the planner. Neither spec changed.
- `e2e/ui/support/sign-in.ts`: `stubSession` takes the minted token.

**A person checks on production (risk R4 is high):** not yet. Nobody signs in
on production in remote mode until cutover (4.3, after 6.6). The check is: a
real Google sign-in, one edit, the indicator says "Saved", and the DevTools
Application tab shows no planner key. Record the date here.

**Anomaly in the `tdd-evidence` check (found 2026-11-16, no fix in this
batch).** The orchestrating session asked this batch to fill the 6.1 page's
"check after merge" row. `scripts/check-tdd-evidence.mjs` verifies the Red
rows of **every** batch page a pull request changes. The 6.1 page's Red
commits (`437f268`, `7f1783e`) were squash-merged in PR #90, so they are not on
this branch, and the job would fail with "no such commit in this clone" (seen
locally) or "the commit is not on this branch". So the 6.1 edit is **not in
this pull request**; it goes in a docs-only pull request, which the check
passes because no production code changes. The check's rule "a pull request
may also touch older pages" holds only for pages without Red rows.

**Questions for the owner** (none blocks the merge). **Answered on
2026-11-16:** 1 yes, 2 yes; 3 is not critical and becomes a follow-up in
Phase 6.

1. On the Vercel build, a signed-out visitor now sees "Loading your planner…"
   for one session request before the local planner. This follows the
   recorded `startMode` rule ("pending → loading"). Is that acceptable for
   the signed-out case, or should the local planner paint first while the
   session is pending? **Owner, 2026-11-16: acceptable.**
2. "Sign in to save" offers sign-in in a new tab, so the unsaved edit stays in
   this one. Is that the wording and the flow you want? **Owner, 2026-11-16:
   yes.**
3. Should the `tdd-evidence` check skip, or only warn on, the Red rows of a
   page whose batch is already merged? Today any later edit to such a page
   fails the job (anomaly above). This needs a DEF row and a small batch on
   `scripts/check-tdd-evidence.mjs`. **Owner, 2026-11-16: not critical; a
   follow-up batch that runs in parallel with the rest of Phase 6.** Recorded
   as [DEF-031](def-registry.md). Until then, a merged page with Red rows is edited
   only in a docs-only pull request.

**Note on the TDD record (2026-11-29).** Commit `9f36964`, merged with 6.2,
adds tests for behaviour that already existed. It has no Red row. Owner
decision, 2026-11-29: it falls under the testing.md §1.5 exception
"Characterization tests". Seeded fault F2 proves it: the tests catch the fault
they are meant to catch.

**Open follow-ups from the last 6.2 re-review (minor, none blocks the merge):**

- The wording of testing.md §1.5 needs a second look.
- A `toJSON` comment in `app/src/remote-sync.ts` needs a better explanation.
  It is a code comment, and a later batch will change it.
- The count of 98 tests on this page is not verified. Check it before the
  page is final.

## Merge order and dependencies

Depends on [6.1](p6-01-documents-api.md). Deployable: yes — the GitHub Pages
build has no auth URL and stays in local mode, and on Vercel she signs in only
at cutover.
