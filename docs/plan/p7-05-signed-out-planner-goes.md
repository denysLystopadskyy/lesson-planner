# Batch 7.5 — The signed-out planner goes, and local runs get a test sign-in

Phase 7 · [Plan home](README.md) · [The whole plan](../superpowers/plans/2026-12-17-lesson-tracking.md)
· Prev: [7.4](p7-04-server-in-several-files.md) · Next: 7.6
· Issue: [#104](https://github.com/denysLystopadskyy/lesson-planner/issues/104) (closed)

**Merged** on 2026-12-18 in [#148](https://github.com/denysLystopadskyy/lesson-planner/pull/148)
(`8f4eb71`, pull request head `4e21515`). Shortened on 2026-12-18; the full page
is `8f4eb71:docs/plan/p7-05-signed-out-planner-goes.md`.

## Goal

An editable planner never appears without a session. When nobody is signed
in, the app shows the sign-in screen. When the sign-in server cannot answer,
the app says so and offers **Try again**. The planner that kept its data in
`localStorage` (local mode), the move dialog and the code that read old copies
are removed. `npm run serve` and `npm run dev:app` get a local test sign-in, so
a person can open a signed-in planner on their own machine.

## What landed

- **Three results of `startMode`:** planner, sign-in screen, "cannot reach
  sign-in" (with **Try again**, which asks the sign-in server again). The
  decision table has 4 rules (A1 to A4) and 8 cells. Local mode,
  `migration.ts`, `MoveDataDialog.tsx`, the backup reminder and the code that
  read old copies are deleted. An old copy in a browser is **not read and not
  deleted** (the design; C5 proves it byte by byte).
- **The local test sign-in** (`scripts/local-sign-in.mjs`) answers three routes
  under `/__neon-auth` for one test user. It cannot work on production: no
  deployed file imports it, the production app never calls it, its tokens are
  signed with a throwaway key, and it answers `403` with a real database.
  `npm run serve` mounts it; `npm run dev:app` runs `scripts/dev.mjs` (Vite in
  middleware mode with the API), listening on `localhost` only. Research:
  Better Auth's Test Utils plugin and Playwright's stored state do not fit; the
  choice was to stand in for the auth server at its network boundary (full page).
- **Moved here from 7.6:** the 28 spec files that ran signed out now start
  signed in, file by file (`configureTest({ signedIn: true, serverState })`).
  The fixture's default, `plannerState`, testing.md §2.3 and §2.9 and the time
  zone (#113) stay with 7.6. Every `localStorage` oracle became a server read.
- **Tests:** unit 938 to 812, end-to-end 312 to 266 (261 pass, 5 skipped).
  CI on the pull request head `4e21515`: `checks` and `tdd-evidence` passed
  (812 unit tests; 261 end-to-end tests passed, 5 skipped). CI on `main` for
  `8f4eb71` passed (run 50335038124). The exit criterion "the commands exit 0
  in CI" is met by this. The test titles removed and added, and the fault
  seeding table, are in the full page.
- **Records:** [state-management.md](../../.claude/context/state-management.md),
  [storage-data-contract.md](../../.claude/context/storage-data-contract.md),
  [security-auth.md](../../.claude/context/security-auth.md),
  [testing.md](../../.claude/context/testing.md) §2.9 and
  [backend.md](../../.claude/context/backend.md) (`dev:app`).
- **DEF ids:** DEF-029 and DEF-030 closed as "cannot occur"; DEF-042 fixed (its
  pin runs without `test.fixme`); DEF-043 not changed (its pin stays). The rows
  are in [def-registry.md](def-registry.md).
- **Final review** (strongest model, one low defect): `scripts/dev.mjs` listened
  on every network interface; it listens on `localhost` now (checked by hand;
  no automatic test, because a test would start the dev server).
- **On production after the merge (2026-12-18, read in the planning session):**
  signed out, the sign-in screen shows and the session request answers `200`;
  `/__neon-auth/get-session` answers `404`; `/api/health` reports `8f4eb71`.
  The owner opened the planner signed in on the live site and said it opens.
  The preview could not be read for `/__neon-auth/*` (it sits behind Vercel
  Authentication), so that check was made on production after the merge.
- **The preview's Neon branch** `preview/claude/p7-05-signed-out-planner-goes-c96728`
  copies production (DEF-035). Deleting it needs the owner's yes
  ([#144](https://github.com/denysLystopadskyy/lesson-planner/issues/144),
  [#116](https://github.com/denysLystopadskyy/lesson-planner/issues/116)).
  Whether it is deleted now: not checked.

## Rulings

Decisions this page makes where the design is silent. Each names its cost if
it is wrong.

1. **A `401` from the session request counts as "nobody is signed in"**, so
   the app shows the sign-in screen, not "cannot reach sign-in". The server
   did answer, and the sign-in button can work. The library already drops the
   session on a `401`. _Cost if wrong:_ if Neon ever answers `401` during an
   outage, she sees a sign-in button that sends her to Google and back to the
   same screen. Production answers `200` and `null` for "nobody" (read
   2026-12-18, DEF-041), so a `401` is not expected at all. DEF-041
   (`getAccessToken` and `401`) is not changed here.
2. **A build with no sign-in URL shows "cannot reach sign-in".** No such build
   is deployed, and both local commands now set the URL. The text is true:
   there is nothing to reach. _Cost if wrong:_ none for her; a developer who
   runs `npm run build:app` by hand sees the screen.
3. **A held session wins over a failed check.** When the library still holds
   a session but its latest check failed, the planner opens. The gate then
   reads her account; if that fails, the existing "Your planner could not be
   loaded" screen with **Try again** shows. _Cost if wrong:_ a planner opens
   for a session that has just ended; the next save is refused and she is
   asked to sign in (the behaviour of batch 6.2).
4. **Once her planner is open, the session does not take it away** (the latch
   of batch 6.2 stays). A failed session check after the planner opened does
   not replace it with "cannot reach sign-in". _Cost if wrong:_ none to her
   data; she keeps her screen.
5. **Try again asks the sign-in server again (`refetch`)**, and it does not
   reload the page. With no sign-in URL there is nothing to ask, so it reloads.
6. **The "last backup" reminder goes.** It was shown in local mode only, and
   its date was a `localStorage` key. Remote mode already hid it (batch 6.2).
7. **An open planner whose session has ended shows no sign-in button in the
   header.** Before, the header offered "Sign in with Google" there. Now the
   save notice is the way back: "Sign in to save … Open the planner in a new
   tab and sign in there" (`SyncIndicator.tsx`, batch 6.2), and the new tab
   shows the sign-in screen. Signing in in the same tab would leave the page
   and lose the edit. _Cost if wrong:_ she has no header button and must use
   the notice; nothing is lost.
8. **Old data in a browser.** As the design says: **not read and not
   deleted**. After this batch no code reads or writes any planner key, any
   `.pre-import.*` copy, any `.corrupt.backup` copy or the backup date. They
   stay in an old browser, unchanged, until the person clears the browser.
   The JSON backup file stays the way to bring old data in (Backup →
   Load backup). C5 proves the keys are byte-identical after a full signed-in
   session.

## TDD log

The `tdd-evidence` job reads only rows whose step is exactly `Red` or `Green`.
The third red commit has two rows: one for the unit table, one for the browser
tests.

| Step  | Commit                                     | Command                                                      | Result                                                                                                                                                                                                 |
| ----- | ------------------------------------------ | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Red   | `0a5c17cd054149fcf26d5aed66bf2e6d829ec60f` | `npm run test:unit -- scripts/local-sign-in.test.mjs`        | C7. Fails with `expected 500 to be 403`: 8 of 14 fail, because the stub routes throw. The 6 "the deployed app answers 404" tests pass at Red by nature: they check an absence                          |
| Green | `493b4c868125006770ab33eb499b43f35dddde0f` | same command                                                 | C7. Passes: 14 of 14                                                                                                                                                                                   |
| Red   | `dd6ca10df96b8ed1d712dfda16622c7f6962288c` | `npm run test:e2e -- local-sign-in.spec.ts`                  | C8. Fails with `getByTestId('sign-in-screen')`: nothing answers the sign-in routes, so the session request gets a 404, the app counts sign-in as unavailable and opens the local planner               |
| Green | `7045b576297ba88c9bfb8df20e665f61bd7803b6` | same command                                                 | C8. Passes: 1 of 1. `serve.mjs` mounts `local-api.mjs`; `dev:app` runs `scripts/dev.mjs`                                                                                                               |
| Red   | `0b23916be42ff14b95275ea9ecb8bfdc908866cd` | `npm run test:unit -- app/src/start-mode.test.ts`            | C1. Fails with `expected 'local' to be 'planner'` (and `'loading'`, `'sign-in'`, `'cannot-reach-sign-in'`): 8 of 9 fail; the count of combinations passes                                              |
| Red   | `0b23916be42ff14b95275ea9ecb8bfdc908866cd` | `npm run test:e2e -- sign-in-screen.spec.ts sign-in.spec.ts` | C2 to C6. Fails with `expect(locator).toBeVisible() failed`: 14 of 30 fail, among them the DEF-042 pin without `fixme`. C6 passes at Red by nature: the latch of batch 6.2 exists; it guards the Green |
| Green | `0cc8afaf28802fcf34d28f243f7f96233df9e575` | same commands                                                | C1 to C6. Passes: 9 of 9 and 30 of 30                                                                                                                                                                  |
| Red   | `1cf936d13cb1e3ea30e506ea7b127997b1464cb7` | `npm run test:e2e -- account-erasure.spec.ts`                | The erase dialog. Fails with `toContainText(expected) failed`: it says the app keeps copies "before a move", which it no longer does                                                                   |
| Green | `7ee9d1ac56d8681efe54c127f6b8cb67fe3626e1` | same command                                                 | Passes: 11 of 11                                                                                                                                                                                       |

**`Test:` commits** (testing.md §1.5).

- `86aee79` — the 25 spec files that ran signed out start signed in, on the
  old code (C10). Every `localStorage` oracle became a read of the account
  after the save; a "nothing changed" check reads the screen first
  (`expectAccountKeeps`), because the save is debounced. The shape repairs of
  `storage.ts` got the same partitions through `groupsFromValue`. The seven
  macOS pixel baselines changed (C11). The seeded faults are below. Two tests
  stayed signed out in that commit: the backup date (local mode only; deleted
  in Green) and the sign-in screen's testid (still right).
- `b7398fe` — C6 used a `500`, which the library answers by keeping the
  session, so it could not fail. Its later check now answers "nobody is
  signed in" (the case of issue #147), and it waits for that answer to reach
  the screen. Also: a pixel baseline of "cannot reach sign-in", and
  `scripts/local-api.test.mjs` for `prepareLocalEnv` (3 tests). Faults below.
- In the Green commit, seven more tests in `group-name-partitions` and
  `group-regressions` move to signed in the same way. They were not in the
  `Test:` commit by mistake (the list of files given to the subagent missed
  them); they pass on the new code with the same oracles.

## Pictures (pixel baselines)

Seven pixel baselines change and one is new (`cannot-reach-sign-in`), on macOS and Linux. The seven: `main-screen`,
`empty-state`, `group-dialog`, `group-edit-form`, `calendar-editor`,
`template-editor` and `review-dialog`. **The reason:** the screens are signed
in now, so the header shows the save indicator ("Saved 12:00") and the account
button (the test address) where it showed the backup reminder and "Sign in
with Google". A scan of the diff pixels found changes only in the header strip
(rows 20 to 49). The time in the indicator is the server's wall clock, so
`visual-layout.spec.ts` pins it to 12:00 just before each screenshot.

**The owner's answer (2026-12-18, in the batch session): "Approve all".** The
owner saw the eight macOS pictures and the Linux main screen and new screen,
and approved the pictures and the words of the new screen as they are. Linux
baselines: run 50330457430 of `baselines.yml` (mode `changed`) on `daffbb9`.

## Still open

- [#147](https://github.com/denysLystopadskyy/lesson-planner/issues/147): does a
  browser stay signed in after 7.3 (the owner's two-browser test: sign in,
  reload, close and reopen, in Safari and in Chrome). C6 of this batch uses its
  case: a later check that answers "nobody is signed in".
- [#133](https://github.com/denysLystopadskyy/lesson-planner/issues/133): two
  leads from this batch, in a comment. `scripts/serve.mjs` also listens on every
  interface (older than this batch; it needs its own small change with a CI
  run). And the a11y scans that ran during a dialog's 0.2 s fade may be a
  cause of DEF-032; this is **not proven**, so DEF-032 stays open.
- [#123](https://github.com/denysLystopadskyy/lesson-planner/issues/123) (batch
  8.5): `store.ts` still holds state nothing uses (`pending`,
  `storage/flushed`, `storage/failed` and `writeError`); DEF-043 goes with it.
