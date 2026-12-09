# Batch 6.2 — Remote mode in the store

Phase 6 · [Plan home](README.md) · Prev: [6.1](p6-01-documents-api.md) · Next: [6.3](p6-03-move-local-data.md)

**Merged** on 2026-11-29 in #91 (`317fad5`). Follow-ups were recorded later in
#95 (`982f882`). Shortened on 2026-12-09; the full page is
`39106ad:docs/plan/p6-02-remote-store.md`.

## Goal

When the teacher is signed in, the app loads her planner from the API before the
first paint, saves each change to the API, and writes no planner key to
`localStorage`. A failed save keeps the edit and retries. Signed out, the app
works as before.

## What landed

- New modules in `app/src/`: `documents-api.ts` (`fetchDocuments`,
  `putDocument`, `withToken`: one fresh token and one retry after a 401),
  `remote-sync.ts` (`changedKeys`, `retryDelayMs`, `sameBody`, `reconcile`),
  `RemoteGate.tsx` ("Loading your planner…", then remote mode),
  `SyncIndicator.tsx` (`#syncIndicator`) and `ConflictDialog.tsx`.
- `store.ts` has a `sync` state and the `remote/*` actions; `StoreProvider`
  takes `persistence: local | remote`. Remote mode sends changed keys after a
  1 s debounce, retries, and warns on `beforeunload` while a save is pending.
- The token is read from `getSession()` → `data.session.token`.
- The two stale "Phase 4" comments in `route.ts` and `types.ts` are fixed (T.10
  item 8).
- Review fixes, 2026-11-29 (three cycles, the last after a second review): a
  stuck save, an indicator that never settled, and a 409 that showed a dialog
  for no reason.
- Counts after the review fixes: `test:unit` 651, `test:e2e` 222. Coverage
  51 / 51. Fault seeding: the three first-round defects and F1 to F14 are all
  caught; F2 needed one more test of existing behaviour.
- Test conditions: C1 `retryDelayMs`, C2 `changedKeys`, C3 sync status
  machine, C4 a wiped profile restores by signing in (RP-09 acceptance criterion 18), C5 remote
  mode never writes `localStorage`, C6 offline keeps the edit (criterion 19), C7 review
  focus 1–3, C8 signed out is unchanged, C9 the save loop under React's render
  lag, C10 a 409 against what was sent, C11 partial failure and refusal, C12
  `sameBody` and `reconcile`.

## Decisions

- The gate, the save rules, the token and what remote mode does not write:
  [state-management.md](../../.claude/context/state-management.md),
  [security-auth.md](../../.claude/context/security-auth.md) and
  [storage-data-contract.md](../../.claude/context/storage-data-contract.md),
  sections "Built in batch 6.2". **Trigger 2 for Redux Toolkit did not fire.**
- Owner, 2026-11-16: "Loading your planner…" for a signed-out visitor on the
  Vercel build is acceptable; "Sign in to save" opens sign-in in a new tab.

## Defects and lessons

- Found here: the `tdd-evidence` anomaly, recorded as DEF-031 and fixed in
  [DEF-031](def-031-tdd-evidence-merged-pages.md). The `color-contrast` reading
  (4.35:1) became DEF-032 in #95.
- Known behaviour, recorded and not changed: a refused save with a newer edit
  made in flight waits for the next edit or the `online` event; one more render
  per edit while a save is pending; the `jsonb` key order is handled, but no
  test talks to a real database.
- No lesson cites this batch.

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

Commit `9f36964`, merged with 6.2, adds tests for existing behaviour with no Red
row: the "Characterization tests" exception (owner, 2026-11-29), proven by the
seeded fault F2.

## Open after the merge

- **The R4 production check is owed:** a real Google sign-in, one edit, the
  indicator says "Saved", and the DevTools Application tab shows no planner
  key. The page records no date. A person (not named).
- Three minor follow-ups from the last re-review (who: not named): give the
  wording of testing.md §1.5 a second look; explain a `toJSON` comment in
  `app/src/remote-sync.ts` better; verify the count of 98 tests in the round-2
  fault seeding (full page).
