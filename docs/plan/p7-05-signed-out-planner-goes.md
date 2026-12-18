# Batch 7.5 — The signed-out planner goes, and local runs get a test sign-in

Phase 7 · [Plan home](README.md) · [The whole plan](../superpowers/plans/2026-12-17-lesson-tracking.md)
· Prev: 7.4 · Next: 7.6
· Issue: [#104](https://github.com/denysLystopadskyy/lesson-planner/issues/104)

## Goal

An editable planner never appears without a session. When nobody is signed
in, the app shows the sign-in screen. When the sign-in server cannot answer,
the app says so and offers **Try again**. The planner that kept its data in
`localStorage` (local mode), the move dialog and the code that read old copies
are removed. `npm run serve` and `npm run dev:app` get a local test sign-in, so
a person can open a signed-in planner on their own machine.

## Test basis

- **Issue [#104](https://github.com/denysLystopadskyy/lesson-planner/issues/104)**
  and its comment of 2026-12-18 (the table of what the app shows today for four
  answers to the session request). The owner chose option B on 2026-12-17.
- **The design**,
  [Lessons and week view](../superpowers/specs/2026-12-17-lessons-and-week-view-design.md),
  section "The signed-out planner goes (issue #104)":
  - "Sign-in cannot be reached": the text _We can't reach sign-in right now.
    Your planner is safe in your account._ and **Try again**.
  - "Signed out": the sign-in screen, always.
  - The old move dialog is removed, and nothing is offered in its place. **An
    old copy in a browser is not read and not deleted** (owner, approval).
  - The local sign-in lives in `scripts/`, is never deployed, and refuses to
    work with a real database, as the token mint does today.
- **The plan**, section 7.5: the files, the test focus ("the decision table of
  `startMode` again, now with three results"), and "Closes DEF-029 and DEF-030
  as cannot occur".
- **DEF rows** in [def-registry.md](def-registry.md): DEF-029, DEF-030, DEF-042
  (its pin: `e2e/features/sign-in-screen.spec.ts` "No planner is offered when
  the session request fails", `test.fixme`, from #145) and DEF-043 (its pin in
  `remote-save.spec.ts` stays as it is).
- **The code that exists:** `app/src/start-mode.ts` (five rules R1 to R5),
  `RemoteGate.tsx`, `StoreProvider.tsx`, `App.tsx`, `storage.ts`,
  `migration.ts`, `MoveDataDialog.tsx`, `auth-client.ts`, `scripts/serve.mjs`,
  `scripts/test-tokens.mjs`.
- **The sign-in library**, read in `node_modules` on 2026-12-18 (`@neon/auth`
  0.9.0 with `better-auth` 1.7.30):
  - `useSession` keeps the old session data on an error, except on a `401`,
    which sets it to `null` (`better-auth/dist/client/query.mjs`, `onError`).
  - A new request clears the error and sets `isPending` only when no session
    is held (`onRequest`).
  - `refetch` is part of the hook's answer.
  - `signIn.social` follows `{ url, redirect: true }` in the answer
    (`fetch-plugins.mjs`, the redirect plugin).

## Existing solutions

The local test sign-in is a new mechanism (sign-in), so the research rule of
CLAUDE.md applies. Looked at on 2026-12-18:

| Option                                                                                                                                                              | Source                                                                                                                                            | Fits here?                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Better Auth's **Test Utils** plugin: `login` creates a session and returns cookies for Playwright                                                                   | [better-auth.com/docs/plugins/test-utils](https://better-auth.com/docs/plugins/test-utils)                                                        | **No.** It is a plugin of the auth **server**. Neon runs that server (batch 5.5), and we cannot add plugins to it.                                        |
| Playwright's **stored session state**: a setup project signs in once and saves cookies and storage to a file                                                        | [playwright.dev/docs/auth](https://playwright.dev/docs/auth)                                                                                      | **No.** There is nothing to sign in to locally, and Neon's session cookie belongs to Neon's origin. It also helps only Playwright, not `npm run dev:app`. |
| A **seeded session row** in the auth database, and its cookie added to the browser ([Answer Overflow thread](https://www.answeroverflow.com/m/1356550334478155836)) | community posts                                                                                                                                   | **No.** The auth tables are Neon's, in production's database. The rule "no test path to a real database" (DEF-028, testing.md §2.9) forbids it.           |
| A **test-only provider** on a local auth server                                                                                                                     | the project's own history: batch 5.8 used an e-mail and password provider before Neon                                                             | **Partly.** No local auth server exists since batch 5.5.                                                                                                  |
| **Stand in for the auth server at its network boundary**: answer the few routes the client calls                                                                    | the project's own `stubSession` (batch 5.8) and the token mint (batch 6.1)                                                                        | **Yes.** It needs no account, no secret and no network.                                                                                                   |
| **Vite in middleware mode** inside our own Node server, so `dev:app` gets the API too                                                                               | [vite.dev/guide/ssr](https://vite.dev/guide/ssr) (`createServer({ server: { middlewareMode: true } })`, `vite.middlewares` is a Connect instance) | **Yes**, for `dev:app`. Today `dev:app` serves no API at all, so a signed-in planner cannot load in it.                                                   |

**What was chosen:**

- **`scripts/local-sign-in.mjs`** answers the four routes the sign-in client
  calls, under `/__neon-auth`:
  - `GET /get-session`: the session of one test user, with a token from the
    existing local mint, or `null`;
  - `POST /sign-in/social`: sets a cookie and answers
    `{ url: callbackURL, redirect: true }`, so the client goes back to the page
    as it does after Google;
  - `POST /sign-out`: removes the cookie.
- The test user is the address the suite already allows
  (`planner-e2e@example.test`, a reserved name that cannot resolve).
- `scripts/serve.mjs` mounts it beside the mint.
- A new `scripts/dev.mjs` runs Vite in middleware mode behind the same routes
  and the API. `package.json` changes in **one line**: `dev:app` runs
  `node scripts/dev.mjs`.
  - **Why `package.json` must change:** `dev:app` started Vite alone, with no
    API. A Vite plugin in `app/vite.config.ts` was the other way. It was
    rejected, because Vitest also starts a Vite server from that file, and the
    plugin would start a database inside the unit tests.
- **The suite keeps `stubSession`** for its own sessions. Evidence: every
  signed-in spec gets a unique `sub` from the mint, so parallel workers never
  share server rows (testing.md §2.9). The local sign-in has one fixed user,
  for people. One spec uses the local sign-in end to end, without the stub
  (C8).

**Why the local sign-in cannot work on production:**

1. **No deployed file imports it.**
   - Vercel serves the built app and one function, `api/[...all].ts`.
   - `api/deployed-entry.test.ts` already proves that the function imports
     published npm packages only, so it cannot import `scripts/`.
   - `scripts/local-sign-in.test.mjs` proves that the deployed application
     answers none of the routes (C7).
2. **The production app never calls it.** Its sign-in URL is Neon's
   (`VITE_NEON_AUTH_URL` on Vercel), not `localhost`.
3. **Its tokens are worthless anywhere else.** They are signed with a
   throwaway key made when the local process starts. Production checks tokens
   against Neon's keys only.
4. **It refuses a real database.** With `DATABASE_URL` set, every route
   answers `403`, as the mint already does (C7).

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

## Product risks

| Risk                                                                                                                                                                                | Likelihood | Impact | Risk level | Effect on testing                                                                                                                                               |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------ | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A sign-in outage shows an empty planner she can edit, and she makes a second copy (DEF-042; [testing.md §1.8](../../.claude/context/testing.md#18-product-risks) R8 is the nearest) | 2          | 3      | 6 high     | Decision table testing on `startMode` (all cells); EP on the session answer; state transitions of Try again; DEF-042 pin as confirmation testing; fault seeding |
| Her data is changed or lost by the removal (R3, R8)                                                                                                                                 | 1          | 3      | 3 medium   | No code reads or writes a planner key; C5 checks old keys byte by byte; the converted specs check every edit on the server                                      |
| The local test sign-in works on a deployment (new)                                                                                                                                  | 1          | 3      | 3 medium   | Three guarantees above, each tested in C7; a person reads the deployed preview once                                                                             |
| Coverage is lost when the signed-out specs move to signed in (new)                                                                                                                  | 2          | 2      | 4 medium   | Test titles before and after, a reason for every difference; every `localStorage` oracle moved to a server read; fault seeding on the moved oracles             |
| A layout changes with the signed-in header (R7)                                                                                                                                     | 3          | 1      | 3 medium   | Pixel baselines change on purpose; the owner looks at every changed picture                                                                                     |

## Entry criteria

- [x] 7.3 is merged (#143, `cafc868`). The plan names 7.3 as the only need.
- [x] The test basis above is written down.
- [x] **This batch can pass its own exit criteria with only what it ships —
      after one move.** The plan gives batch 7.6 the job "tests start signed
      in". Without the signed-out planner, the 28 spec files that run signed
      out would all show the sign-in screen and fail. So this batch **moves
      the conversion of those specs here**, as CLAUDE.md asks ("move the file
      or move the criterion"). It converts them **file by file**
      (`configureTest({ signedIn: true, serverState })`). It does **not**
      change the fixture's default, the `plannerState` option or
      `testing.md` §2.3 and §2.9: that stays with 7.6, together with the time
      zone (#113) and the CI time.
- [x] #145 (the DEF-042 pin) is merged into `main` (`fdb5272`) and then into
      this branch (`5960ebc`, a merge).

## Test conditions

The technique is in the `describe` title of each coverage group.

| ID  | Test condition                                                                            | Test level            | Test type               | Technique                                        | Coverage items                                                                                                                                                                    | File                                  |
| --- | ----------------------------------------------------------------------------------------- | --------------------- | ----------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| C1  | `startMode` chooses one of three results, or loading, from the session                    | component             | functional, black-box   | decision table testing                           | 4 rules, all 8 cells of 3 inputs written out (3 cells are infeasible in the library and still get a defined result)                                                               | `app/src/start-mode.test.ts`          |
| C2  | What the app shows for each answer to the session request                                 | system                | functional, black-box   | equivalence partitioning                         | 5 partitions: `200` with a session, `200` and `null`, `401`, `500`, no answer (aborted)                                                                                           | `e2e/features/sign-in-screen.spec.ts` |
| C3  | "Cannot reach sign-in" and Try again                                                      | system                | functional, black-box   | state transition testing                         | 0-switch: cannot reach → loading → planner, → sign-in screen, → cannot reach again (3 transitions); the screen's words and button                                                 | `e2e/features/sign-in-screen.spec.ts` |
| C4  | An editable planner never appears without a session                                       | system                | functional, black-box   | error guessing; EP on the browser's contents     | DEF-042 pin (empty browser, `500`); signed out with an old copy → sign-in screen; failed request with an old copy → cannot reach (3 items)                                        | `e2e/features/sign-in-screen.spec.ts` |
| C5  | An old copy in a browser is not read and not deleted                                      | system                | functional, black-box   | error guessing                                   | the three planner keys, a `.pre-import.*` copy, a `.corrupt.backup` copy and the backup date, byte-identical after: open signed in, edit, save, Clear All data, sign out (1 item) | `e2e/features/sign-in-screen.spec.ts` |
| C6  | Once the planner is open, a later session check that ends the session does not replace it | system                | functional, black-box   | state transition testing (an invalid transition) | 1 item                                                                                                                                                                            | `e2e/features/sign-in-screen.spec.ts` |
| C7  | The local test sign-in: routes, cookie, token, refusal, absence from the deployed app     | component integration | functional, black-box   | state transition testing; EP on `DATABASE_URL`   | signed out → sign in → signed in → sign out (3 transitions); `DATABASE_URL` set or unset (2 partitions); the deployed app answers none of the 3 routes (3 items)                  | `scripts/local-sign-in.test.mjs`      |
| C8  | A person signs in locally, end to end, with no stub                                       | system                | functional, black-box   | scenario-based testing                           | main scenario: sign-in screen → Sign in with Google → planner, signed in as the test address → Sign out → sign-in screen (1 scenario)                                             | `e2e/features/local-sign-in.spec.ts`  |
| C9  | `npm run dev:app` opens a signed-in planner with hot reload                               | system                | functional              | checked by hand                                  | 1 item, recorded under Results                                                                                                                                                    | —                                     |
| C10 | The specs that ran signed out run signed in and still find what they found                | system                | regression              | the existing techniques of each spec             | test titles before and after, with a reason for every difference                                                                                                                  | `e2e/features/*`                      |
| C11 | The screens look right signed in                                                          | system                | non-functional (layout) | pixel comparison                                 | every changed baseline, macOS and Linux, seen by the owner                                                                                                                        | `e2e/features/visual-layout.spec.ts`  |

**C1, the decision table.** Inputs: _P_ the session request is on its way;
_S_ a session is held; _U_ sign-in is unavailable (no sign-in URL, or the
request failed with anything but `401`).

| Rule | P   | S   | U   | Result               |
| ---- | --- | --- | --- | -------------------- |
| A1   | yes | –   | –   | loading              |
| A2   | no  | yes | –   | planner              |
| A3   | no  | no  | yes | cannot reach sign-in |
| A4   | no  | no  | no  | sign-in screen       |

There is no "local" result any more, and the browser's own contents are no
longer an input. The library makes three cells of A1 infeasible: a request on
its way never holds a session (`isPending` is set only with no data), and it
never has an error (`onRequest` clears it). They still get a defined result,
and the test writes them out.

**The old table for comparison** (rules R1 to R5 of batch 6.3): R1 "no auth
or a failed request → local", R4 "signed out with data here → local". Both
results were an editable planner with no session. R2 becomes A1, R3 becomes
A2, R5 becomes A4, and R1 and R4 are gone.

## Tasks

1. **Page** (this page) and the hub row. Commit before any code.
2. **`Test:` the signed-out specs run signed in** (C10), on the current code,
   while local mode still exists. Each `localStorage` oracle becomes a server
   read. A converted spec that fails would show a real difference between the
   two modes. New pixel baselines for the signed-in header (C11).
3. **Red: the local test sign-in** (C7): `scripts/local-sign-in.test.mjs`
   against a stub module that throws `not implemented`.
4. **Green: the local test sign-in**, `serve.mjs`, `dev.mjs`, the
   `dev:app` line. C8's spec.
5. **Red: three results** (C1 to C6): the new table, the DEF-042 pin without
   `fixme`, the new cells.
6. **Green: the signed-out planner goes.** `start-mode.ts`, `RemoteGate.tsx`
   (the cannot-reach screen, no move gate), `StoreProvider.tsx` (remote only),
   `App.tsx` (no local branches), `storage.ts` (no local persistence),
   `auth-client.ts` (`401` and `retry`). Deleted: `migration.ts`,
   `migration.test.ts`, `MoveDataDialog.tsx`, `move-local-data.spec.ts`, and
   the tests of local mode only (listed under Results).
7. **Records:** `state-management.md`, `storage-data-contract.md`,
   `security-auth.md`, `testing.md` §2.9 (the local sign-in), `backend.md`
   (`dev:app`), DEF-029, DEF-030 and DEF-042 rows, the plan's 7.5 and 7.6
   lines, the hub.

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

## Acceptance criteria

- [ ] **Given** she is signed out, **when** she opens the app, **then** she
      sees the sign-in screen, whatever this browser holds.
- [ ] **Given** the sign-in server cannot answer, **when** she opens the app,
      **then** she reads "We can't reach sign-in right now. Your planner is
      safe in your account." and sees **Try again**, and no planner.
- [ ] **Given** that screen, **when** she presses Try again and the server
      answers with her session, **then** her planner opens.
- [ ] **Given** an old browser that still holds a planner from before her
      move, **when** she signs in, uses the planner and signs out, **then**
      nothing of that old copy was read, changed or deleted.
- [ ] **Given** a developer on a fresh clone, **when** they run
      `npm run serve` or `npm run dev:app` and press Sign in with Google,
      **then** a planner opens, signed in as the test address.

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI.
- [ ] Coverage: _covered ÷ identified coverage items_ for C1 to C8.
- [ ] The TDD log is complete.
- [ ] Every new anomaly has a DEF row or an explanation on this page.
- [ ] Test titles before and after are listed, with a reason for every
      difference.
- [ ] The owner has seen every changed picture; the answer and date are
      below.
- [ ] Counts: `test:unit` _N_, `test:e2e` _N_.

## Confirmation and regression testing

- **Confirmation testing:** the DEF-042 pin loses `test.fixme` and passes.
  DEF-029 and DEF-030 close as "cannot occur": no code writes a
  `.pre-import.*` copy any more, and Undo after an import is the in-memory
  undo of remote mode, which works on an empty planner (`remote-import.spec.ts`
  C7).
- **Regression testing:** the whole unit suite and the whole browser suite.
  Impact analysis: every spec that ran signed out (C10); `remote-*.spec.ts`
  and `account-erasure.spec.ts`, which run through the changed gate and
  provider; `auth-client.http.test.ts` (the library's real requests);
  `api/documents.test.ts` (the mint's absence from the deployed app).

## Fault seeding

Each fault was put in, the named tests were run, and the fault was taken out
again (the file compared equal to git afterwards).

| Defect put in on purpose                                                                                                     | Result                                                                                                                                                                                                                                                                                |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The save loop sends nothing (`changedKeys` in `remote-sync.ts` always empty)                                                 | 13 of 26 tests in 6 converted files fail: every test that waits for its edit on the server (`data-reset`, `csv-round-trip`, `group-form-exits`, `pricing-bulk-scope`, `template-review-dialogs`, `calendar-edit-transitions`). The 13 that pass check the screen or "nothing changed" |
| A refused CSV import still empties the planner (`importCsv` in `App.tsx`)                                                    | 7 of 10 in `csv-import-safety.spec.ts` fail: every "refused and keeps the existing data" partition, through `expectAccountKeeps`                                                                                                                                                      |
| The group repair forgets the date list (`validateGroups` in `storage.ts`)                                                    | 3 of 82 in `storage.test.ts` fail, among them the moved "gives a group with no dates array an empty one, so it counts no lessons"                                                                                                                                                     |
| A3 gives the sign-in screen: `startMode` ignores "unavailable"                                                               | `start-mode.test.ts`: 1 of 9 fails (A3). Browser: 8 of 30 fail (C2 500 and no answer, all four of C3, C4, and "the app says it cannot reach sign-in"). The DEF-042 pin passes: it asserts only that no planner is offered, and the sign-in screen offers none                         |
| A `401` counts as unavailable (`useSession` in `auth-client.ts`)                                                             | 1 of 30 fails: C2 "401: sign-in"                                                                                                                                                                                                                                                      |
| Try again does nothing (`retry` in `useSession`)                                                                             | 3 of 30 fail: the three Try again transitions of C3                                                                                                                                                                                                                                   |
| The app removes one old key when her planner opens (`RemoteGate.tsx`)                                                        | 1 of 19 in `sign-in-screen.spec.ts` fails: C5                                                                                                                                                                                                                                         |
| The gate follows the session after her planner opened (`RemoteGate.tsx` renders the sign-in screen when `startMode` says so) | C6 fails                                                                                                                                                                                                                                                                              |
| `prepareLocalEnv` loses its `DATABASE_URL` guard                                                                             | 1 of 3 in `local-api.test.mjs` fails: "DATABASE_URL set: fills nothing"                                                                                                                                                                                                               |

## Results

### Coverage

| ID  | Covered ÷ identified                                 | Note                                                                                                                                                                                                                                                                                                        |
| --- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | 8 / 8 cells (4 / 4 rules)                            | 3 cells infeasible in the library, tested anyway                                                                                                                                                                                                                                                            |
| C2  | 5 / 5 partitions                                     |                                                                                                                                                                                                                                                                                                             |
| C3  | 4 / 4 (the words, and 3 transitions out)             |                                                                                                                                                                                                                                                                                                             |
| C4  | 3 / 3                                                | the DEF-042 pin, an old copy signed out, an old copy with a failed request                                                                                                                                                                                                                                  |
| C5  | 1 / 1                                                | the planner keys are compared as a set and byte by byte; the sign-in library's own key (`better-auth.message`) is not the planner's                                                                                                                                                                         |
| C6  | 1 / 1                                                | the later check answers "nobody" (a `500` keeps the session in the library, so it would not test the latch); the library asks again on `visibilitychange` only outside its cache and a 5-second limit; the test moves the pinned clock past both                                                            |
| C7  | 8 / 8 (3 transitions, 2 partitions, 3 routes absent) |                                                                                                                                                                                                                                                                                                             |
| C8  | 1 / 1                                                |                                                                                                                                                                                                                                                                                                             |
| C9  | 1 / 1, by hand                                       | 2026-12-18: `npm run dev:app` on port 5173 answered `/api/health` (`db: ok`, `auth: ready`) and `get-session` (`null`). In the browser pane, Sign in with Google opened the planner as `planner-e2e@example.test`, and Vite's hot reload connected (`[vite] connected.`). The server was stopped afterwards |

### Counts

- **Unit (`test:unit`):** 938 before (at `fdb5272`), **812** after. All pass.
- **Browser (`test:e2e`):** 312 before, **266** after: 261 pass and 5 are
  skipped (the `test.fixme` pins of DEF-036, DEF-037, DEF-039 and DEF-043, and
  one more of batch 8.1). Full local run on the final head: see "Final run" below.

### Test titles before and after

Before: `npx playwright test --list` and `vitest --reporter=verbose` at
`fdb5272` (`main` with #145). After: the same at `0cc8afa`.

**Browser — 64 titles removed:**

| Titles                                                                                                                                                                                                                                                                                                                                | Reason                                                                                             | What still covers the risk                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `move-local-data.spec.ts`, all 36                                                                                                                                                                                                                                                                                                     | The move dialog is gone (design: nothing is offered in its place)                                  | C5: an old copy is not read and not deleted                                                                       |
| `storage-guards.spec.ts`, all 7                                                                                                                                                                                                                                                                                                       | They tested the `localStorage` reader and writer: corrupt copies, repairs on load, a refused write | The repairs: `storage.test.ts` "Groups and settings from her account" (11); a refused save: `remote-save.spec.ts` |
| `storage-contract.spec.ts`, 7 of 8                                                                                                                                                                                                                                                                                                    | They tested reading and writing the three keys                                                     | C5; `remote-save.spec.ts` C5 (no planner key written); `api/validation-parity.test.ts`. The empty case stays      |
| The "local mode" twins: 2 in `group-name-partitions`, 5 in `group-price-boundaries`, 1 in `group-regressions`                                                                                                                                                                                                                         | Local mode is gone                                                                                 | Their signed-in twins, unchanged                                                                                  |
| `backup-round-trip` "Records when it was made, and updates the indicator"                                                                                                                                                                                                                                                             | The backup date and reminder existed only in local mode (ruling 6)                                 | none needed: the feature is gone                                                                                  |
| `sign-in` "The header offers Google, and does not start sign-in by itself"                                                                                                                                                                                                                                                            | The header's sign-in button went with the signed-out planner                                       | `sign-in-screen` "Sign-in starts from the button and from nothing else"                                           |
| Renamed or moved, with a new expected result (4): in `sign-in`, "The account view is not reachable signed out" (moved to a new describe title) and "No sign-in button, and the planner is untouched"; in `sign-in-screen`, "Local mode, as today, and no screen"; in `remote-load`, "…does not open until she has chosen (batch 6.3)" | The behaviour changed on purpose                                                                   | The new titles below                                                                                              |

**Browser — 18 titles added:** C2 (5), C3 (4), C4 (1), C5 (1), C6 (1), C8
(1), `visual-layout` "Sign-in cannot be reached" (1), and the 4 new titles of the changed tests: `sign-in` "The account view is
not reachable signed out" (in "Signed out — the sign-in screen, whatever the
link") and "No sign-in button and no planner: the app says it cannot reach
sign-in"; `sign-in-screen` "The sign-in screen, and nothing of the old copy";
`remote-load` "The account's planner opens, and this browser's copy is not
read (batch 7.5)". 312 − 64 + 18 = 266. The 25 + 7 converted files kept every
title.

**Unit — 163 removed, 37 added:**

| Titles                                                                                                                                                                                                                                              | Reason                                                                                                                     |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `migration.test.ts`, all 74                                                                                                                                                                                                                         | The move is gone                                                                                                           |
| `start-mode.test.ts`, the old 17                                                                                                                                                                                                                    | Replaced by the new table (9)                                                                                              |
| `storage.test.ts`, 65: reading, saving and clearing the keys, the refused write, the corrupt copy, persistent storage, `clearLocalPlannerData`, `listCorruptCopies`, `readLocalSnapshot`, and the old repair partitions read through `localStorage` | That code is gone. The repair partitions moved to "Groups and settings from her account" (11, added in the `Test:` commit) |
| `backup.test.ts` "How long ago the last backup was", all 7                                                                                                                                                                                          | `backupAge` went with the reminder                                                                                         |
| Added: `start-mode` (9), the moved repair partitions (11), `local-sign-in.test.mjs` (14), `local-api.test.mjs` (3)                                                                                                                                  |                                                                                                                            |

938 − 163 + 37 = 812.

### Pictures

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

### The preview and its Neon branch

- **Pull request:** [#148](https://github.com/denysLystopadskyy/lesson-planner/pull/148).
- **Neon preview branch:** `preview/claude/p7-05-signed-out-planner-goes-c96728`
  (`br-little-recipe-b14rf3c6`), made by the Vercel integration on
  2026-12-18 at 15:32 UTC. It copies production (DEF-035). It is not deleted
  here; deleting it needs the owner's yes.
- **The preview was not read for `/__neon-auth/*`** (risk table, "a person
  reads the deployed preview once"). The preview is behind Vercel
  Authentication: `curl` got `302` for `/__neon-auth/get-session` and for
  `/api/health`. Reading it needs a share link, and a share link needs the
  owner's yes. What stands instead: the deployed application answers `404`
  to the three routes (`local-sign-in.test.mjs`), and no deployed file
  imports `scripts/`. **Not verified on a deployment.**

### Final review

One review of the whole branch, on the strongest model, after the pull
request opened (2026-12-18). Found **one low-severity defect**:

- **`scripts/dev.mjs` listened on every network interface.** Plain Vite, which
  `dev:app` ran before, listens on `localhost` only. So the new local test
  sign-in and the mint were reachable from the local network.
  **Fixed:** it listens on `localhost`. No automatic test: a test would start
  the dev server. **Checked by hand** on 2026-12-18: `lsof` shows
  `[::1]:5173` only; `localhost:5173/api/health` answers `200`; the machine's
  LAN address gets no answer.
- **Not changed, follow-up:** `scripts/serve.mjs` also listens on every
  interface. That is older than this batch (the mint was already there), and
  binding it to `localhost` could change how Playwright waits for port 4173
  in CI. It needs its own small change with a CI run.

Checked and clean: no planner without a session; no state where the gate is
stuck; no `localStorage` read or write left in `app/src`; the hook rules in
`useSession`; no reference to a deleted module.

### Anomalies

- **The a11y scans could run during a dialog's fade-in** (0.2 s) and read the
  text at part opacity: 3 failures in 6 runs once the specs were signed in.
  `a11y.spec.ts` now waits until no animation runs (55 of 55 in 5 repeats).
  This is most likely also DEF-032 (contrast failures that change from run to
  run in the cloud container). That is **not proven** there, so DEF-032 stays
  open.
- **The `Test:` commit missed 22 signed-out tests** in files that also had a
  signed-in test (`group-name-partitions`, `group-regressions`, `a11y`,
  `routing`, `smoke`, `group-management`, `response-headers`). The list given
  to the subagent was "files with no `signedIn: true`". They moved to signed
  in in the Green commit, with server reads where they read `localStorage`.
- **Two Red tests were wrong in small ways** and were fixed in the Green
  commit: C5 chose the currency EUR, which the app does not offer, and did not
  close the group dialog before Clear All. Neither changed what C5 checks.
- **What stays in `store.ts` unused:** `pending`, `storage/flushed`,
  `storage/failed` and `writeError` (state-management.md). Left for batch 8.5.

## Merge order and dependencies

Depends on 7.3 (merged) and #145 (the DEF-042 pin). Batches 7.6 and 8.2 wait
for this one. Deployable: yes. Her planner is in her account since
2026-12-09, and a signed-in teacher sees no change. Only a signed-out visitor
and an outage look different.

The pull request description ends with `Closes #104`.
