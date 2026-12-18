# Batch 7.3 — Vite and the Neon sign-in package are up to date

Phase 7 · [Plan home](README.md) · [Plan](../superpowers/plans/2026-12-17-lesson-tracking.md) ·
Prev: [7.2](p7-02-records-and-issues.md) · Next: 7.4 (#111, page not written yet)
· Issue: [#114](https://github.com/denysLystopadskyy/lesson-planner/issues/114)

The issue holds the status. This page holds the design, the test conditions
and the test evidence.

## Goal

The build tool is Vite 8.4.4, and the sign-in client comes from `@neon/auth`
0.9.0, the new name of `@neondatabase/auth`. The security alerts about Vite and
about `better-auth` are gone. Nothing that a user can see changes.

## Test basis

- **Issue [#114](https://github.com/denysLystopadskyy/lesson-planner/issues/114)**
  and section 7.3 of the
  [plan](../superpowers/plans/2026-12-17-lesson-tracking.md).
- **The token rules** in
  [security-auth.md](../../.claude/context/security-auth.md), "Built in batch
  6.2 — how the browser gets its token".
- **DEF-034** in the [DEF registry](def-registry.md): the advisories in the
  chain of `@neondatabase/auth`, accepted on 2026-12-08 until Neon ships a
  release on `better-auth` 1.7.7 or later.
- **The code that exists:** `app/src/auth-client.ts` at `dc688e0`. It is the
  only file that imports the sign-in package. `api/`, `db/`, `scripts/` and
  `e2e/` import neither package (searched on 2026-12-18).
- **The code of both packages**, read on 2026-12-18: the installed
  `@neondatabase/auth` 0.5.0-beta, and `@neon/auth` 0.9.0 unpacked in a scratch
  folder.

### Facts read on 2026-12-18

The issue was checked against the npm registry and GitHub, not trusted.

| Fact                            | The issue says                          | Read on 2026-12-18                                                                                                                                              |
| ------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The Vite version with the fixes | 8.2.5                                   | **The registry has no 8.2.5.** The 8.2 line is 8.2.2, 8.2.4, 8.2.6. `latest` is 8.4.4, published 2026-12-15. GitHub's alerts name 8.2.4 and 8.2.5 as "patched". |
| `@neon/auth`                    | 0.9.0 asks for `better-auth` `~1.7.16`  | True. 0.9.0 is `latest`, published 2026-12-15. It also asks for `zod` `^4.5.4`. It has no `@neondatabase/auth-ui` in its chain.                                 |
| Who publishes `@neon/auth`      | —                                       | The repository is `neondatabase/neon-pkgs`, the same as `@neon/config` and `@neon/env`, which this project already uses.                                        |
| `@neondatabase/auth`            | —                                       | `latest` is still 0.7.0-beta. npm does not mark it as deprecated.                                                                                               |
| Open alerts on GitHub           | 18: 3 critical, 2 high, 9 medium, 4 low | True (`gh api …/dependabot/alerts`). 8 are about Vite, 5 about `better-auth` and its adapters, 2 `minimatch`, 2 `@vitest/mocker`, 1 `esbuild`.                  |
| `npm audit` at `dc688e0`        | —                                       | 22 advisories: 2 critical, 3 high, 15 moderate, 2 low. With `--omit=dev`: 0.                                                                                    |

### What the two packages do (read in their code, then run)

- **The entry points are the same.** Both export `createAuthClient` from the
  package root and `BetterAuthReactAdapter` from `/react/adapters`.
- **The token still comes from `getSession()`.** Both copy the `set-auth-jwt`
  response header into `data.session.token`. Both skip the session cache when a
  request carries `X-Force-Fetch`, and remove that header before the request
  leaves.
- **`/token` changed.** 0.5.0-beta files every URL that contains `/token` under
  `getSession` and can answer it from the cached session. 0.9.0 gives `/token`
  its own handler, and `token()` really asks `GET /token`. The app does not use
  `token()`, and this batch does not start to.
- **Both throw on every answer that is not 2xx.** So a `401` from the auth
  server makes `getAccessToken` throw. The branch in `auth-client.ts` that
  reads `error.status !== 401` is never reached. This is an anomaly, and it is
  the same before and after the swap: DEF-041.

## Existing solutions

Looked up on 2026-12-18, after the owner's rule of the same day: research what
exists before you write your own solution. The swap was already built by then.
The research confirmed it and added one test (C2, the third item).

| Looked at                                                                                                                                   | Found                                                                                                                                                                                                                                                                    | What it means here                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Neon's changelog of `@neon/auth`](https://github.com/neondatabase/neon-pkgs/blob/main/packages/auth/CHANGELOG.md), 0.8.0                   | The package was "migrated from `neondatabase/neon-js` (previously published as `@neondatabase/auth`)", and "versioning continues from the last `@neondatabase/auth` release". Not carried over: the `react/ui` re-exports and the codemod.                               | The rename is documented. The app never used the re-exports. The migration is the two import lines.                                                                                  |
| The same changelog, 0.9.0, and [neondatabase/neon-pkgs#1318](https://github.com/neondatabase/neon-pkgs/pull/1318)                           | "`token()` now requests a fresh JWT from `/token` […]. Before, after a `getSession()` call it resolved to the cached session."                                                                                                                                           | This is the `/token` behaviour that issue #114 warns about. It is a known defect, fixed by Neon in 0.9.0. It matches what was read in the code.                                      |
| [Neon's guide "JWT"](https://neon.com/docs/auth/guides/plugins/jwt), last updated 2026-11-30                                                | The documented way to get the token is `getSession()` → `data.session.token`. The example imports `createAuthClient` from `@neon/auth` and `BetterAuthReactAdapter` from `@neon/auth/react/adapters`. For an app on another origin it asks for `credentials: 'include'`. | `getAccessToken` already does what the guide says. Both packages send `credentials: "include"` by default (measured). A new test holds this, because no other test can see a cookie. |
| A guide on neon.com for the move from `@neondatabase/auth` to `@neon/auth`                                                                  | **None found** (two searches of Neon's documentation). The migration guides there are for Stack Auth and for Supabase.                                                                                                                                                   | The changelog is the only migration note.                                                                                                                                            |
| [neondatabase/neon-pkgs#765](https://github.com/neondatabase/neon-pkgs/issues/765), open: findings copied unchanged from the old repository | `getJWTToken` is documented but `createAuthClient` does not return it. The sign-in popup that the library uses inside an iframe accepts any callback URL.                                                                                                                | The app reads the token from `getSession()`. It cannot run in an iframe (`frame-ancestors 'none'` in `vercel.json`), and its callback URL is the page's own address.                 |
| [neondatabase/neon-js#232](https://github.com/neondatabase/neon-js/issues/232), open                                                        | After a sign-in with a second Google account in the same browser, the client can keep the first account's token for up to 15 minutes. A forced read returns the right one. Reported for 0.4.1-beta; the reporter says 0.5.0-beta looks the same.                         | Not reproduced here and not changed by this batch. A follow-up for the owner to decide.                                                                                              |
| The issue tracker of `better-auth`, for `set-auth-jwt` and the JWT client                                                                   | Nothing found (two searches).                                                                                                                                                                                                                                            | The token behaviour was in Neon's adapter, not in `better-auth`.                                                                                                                     |
| [Vite's changelog](https://github.com/vitejs/vite/blob/main/packages/vite/CHANGELOG.md) from 8.2.2 to 8.4.4                                 | No "breaking changes" section. For the build: `<style>` tags are minified (8.3.0), empty CSS files are not written (8.4.0), a failed CSS preload can be retried (8.4.0). `css.devSourcemap` becomes `dev.sourcemap.css` (8.4.0).                                         | `app/index.html` has no `<style>` tag, the config sets no source map option, and the built style sheet has the same size as before.                                                  |
| The 13 advisories that this batch ends (GitHub's alert list)                                                                                | The 8 for Vite are all about the development server: one lets a network-exposed server run code, the others are about `server.fs` and `launch-editor`. The 5 for `better-auth` are about server code: the OAuth proxy, magic links, rate limits.                         | None of them reached the built app or the API. They matter for `npm run dev:app` on a developer's machine, and for the server that Neon runs.                                        |

**Chosen:** the library as Neon documents it, with the imports of Neon's own
guide. No code of our own was added.

**Looked at and not taken:** `credentials: 'include'` written out in
`auth-client.ts`, as the example in Neon's guide has it. The library's default
is the same value, and the new test fails when that changes.

**Not checked:** which `better-auth` version Neon's server runs for this
project. The changelog says that 0.8.0 and later need a server on 1.7.x for
the account calls (`getUserIdentities`, `unlinkIdentity`). The app does not
use them. C7 shows whether sign-in works.

**Seen on the way:** Vite prints a warning that the config files use ESM
syntax in a CommonJS package, which `configLoader: 'native'` will not accept
in a later major version. It prints with 8.2.2 too. A follow-up before
Vite 9.

## Rulings

Decisions made while writing this page. Each has its reason.

1. **Vite goes to 8.4.4, not to 8.2.6.** Both end the alerts. 8.4 is the line
   that gets releases now (8.4.4 on 2026-12-15). The newest release of the
   8.2 line is 8.2.6, of 2026-11-09. The fallback
   to 8.2.6 was not needed: both suites pass on 8.4.4 and no pixel baseline
   changed.
2. **`@neon/auth` is pinned at 0.9.0 and stays in `devDependencies`**, where
   `@neondatabase/auth` is. Vite bundles it into the app; no server code
   imports it.
3. **There is no Red commit, and the TDD log names an exception.** The swap
   keeps the behaviour, so no test can fail first for a true reason. The tests
   for today's behaviour go in a `Test:` commit before the swap, and a fault
   seeding table shows that each of them can fail.
4. **The new tests run the real library and stub only `fetch`.** The existing
   `auth-client.test.ts` replaces the package with `vi.mock`, so it passes with
   any package. A test that stubs the network runs the code that the swap
   changes.
5. **The sign-in package is inlined in the app's Vitest config**
   (`server.deps.inline`). The library keeps its session cache in a module
   variable. Vitest does not reset a module from `node_modules` between tests
   unless it is inlined. Measured in a spike: without it a token from one test
   was returned in the next test.
6. **Vite is committed before the tests and the swap.** If `@neon/auth` does
   not fit, the swap commit is left out and the Vite update still stands.
7. **The other advisories are not in this batch.** `vitest`, `typescript-eslint`
   and `drizzle-kit` have their own alerts (5 of the 18). They are follow-ups.
8. **DEF-041 is recorded and not fixed here.** A fix changes behaviour and
   needs its own red test. This batch changes none.
9. **`credentials: 'include'` is not written out in `auth-client.ts`.** Neon's
   guide shows it for an app on another origin. Both packages already send it
   by default, so the option would change nothing today. A test holds the
   behaviour instead.

## Product risks

| Risk                                                                                                    | Likelihood | Impact | Risk level  | Effect on testing                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------- | ---------- | ------ | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| New: with the new package, sign-in or the token read fails on production. No spec signs in with Google. | 2          | 3      | 6 high      | Proposed by this session; the owner has not rated it. All transitions for the cache; a fault seeding table; a person signs in on production after merge. |
| R7: a layout change hides or moves a control (the build tool changes the bundle)                        | TBD        | TBD    | medium      | Regression testing: the pixel, geometry and snapshot checks run unchanged. No baseline may change.                                                       |
| R5, R6: the allowlist and the isolation of accounts                                                     | —          | —      | not touched | No server file changes. `api/[...all].ts` imports neither package.                                                                                       |
| Project risk: both releases are three days old (published 2026-12-15)                                   | 1          | 3      | 3 medium    | Exact versions in `package.json`; `npm audit signatures`; the adapter code of 0.9.0 was read; Vite alone is a clean fallback.                            |

## Entry criteria

- [x] Batches 7.1 (#129), 7.2 (#130) and 8.1 (#134) are merged. `main` is at
      `dc688e0` (`git ls-remote`, 2026-12-18).
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships. One
      check cannot be an exit criterion: a real Google sign-in is possible only
      on production, after the merge. It is listed under "Owed after the
      merge", and the issue stays open until it is done.

## Test conditions

The test object of C1 to C5 is `app/src/auth-client.ts` together with the real
sign-in library. Only `fetch` is stubbed. The same tests run before and after
the swap, unchanged.

| ID  | Test condition                                                     | Test level                    | Test type             | Technique                                               | Coverage items                                                                                                                                                                                                                                                                        | File                                     |
| --- | ------------------------------------------------------------------ | ----------------------------- | --------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| C1  | Where `getAccessToken` reads the token                             | Component integration testing | Functional, black-box | Equivalence partitioning on the answer to `get-session` | 3 partitions: a session with the `set-auth-jwt` header → the JWT of the header; a session without the header → the token of the body; `null` → `null`                                                                                                                                 | `app/src/auth-client.http.test.ts`       |
| C2  | Which requests the client sends                                    | Component integration testing | Functional, black-box | Error guessing                                          | 3 listed failures: a read asks a path that contains `/token`; the `X-Force-Fetch` header leaves the browser (a custom header on a cross-origin request needs a CORS preflight); a request leaves without `credentials: "include"`, so the session cookie on Neon's origin is not sent | `app/src/auth-client.http.test.ts`       |
| C3  | The session cache and `fresh`                                      | Component integration testing | Functional, black-box | State transition testing, all transitions               | 6 pairs of state and event. States: empty, cached. Events: read, fresh read, sign-out. Each pair has its number of requests and its next state                                                                                                                                        | `app/src/auth-client.http.test.ts`       |
| C4  | The auth server cannot answer                                      | Component integration testing | Functional, black-box | Equivalence partitioning on the failure                 | 3 partitions: status 500; status 401 (DEF-041); `fetch` rejects. Each makes `getAccessToken` reject. None gives `null`                                                                                                                                                                | `app/src/auth-client.http.test.ts`       |
| C5  | `signOut` over HTTP                                                | Component integration testing | Functional, black-box | Equivalence partitioning on the answer to `sign-out`    | 2 partitions: 200 → resolves after one `POST …/sign-out`; 500 → rejects with the server's message                                                                                                                                                                                     | `app/src/auth-client.http.test.ts`       |
| C6  | `signOut` and a returned `{ error }` (exists; mock target renamed) | Component testing             | Functional, black-box | Equivalence partitioning                                | 2 partitions, as before                                                                                                                                                                                                                                                               | `app/src/auth-client.test.ts`            |
| C7  | Real Google sign-in with the new client                            | System integration testing    | Functional            | Scenario-based testing                                  | 4 steps of the main scenario: sign in with Google; one edit shows "Saved"; a reload keeps her signed in; sign out                                                                                                                                                                     | A person, on production, after the merge |

**Coverage items:** C1 to C5 have 17, all new. C6 has 2, which exist. C7 has 4,
checked by a person. The third item of C2 was added after the swap, from
Neon's guide (see "Existing solutions"). The old package was checked for it
in a scratch folder: it also sends `credentials: "include"` on every request.

**Static testing** (not a row, because no technique applies):
`npm run typecheck:app` shows that the five calls the app uses still exist with
types that fit: `signIn.social`, `getSession`, `signOut`, `deleteUser` and
`useSession`.

## Tasks

- [x] Write this page and commit it. Give 7.3 its own row on the plan hub.
- [x] Update Vite to 8.4.4 (`package.json`, `package-lock.json`). Run every
      check and both suites. Commit.
- [x] Write `app/src/auth-client.http.test.ts` for C1 to C5, and inline the
      package in the Vitest config. The tests pass on 0.5.0-beta.
- [x] Seed the faults of the table below, one at a time. Record which tests
      fail. Commit as `Test: …`.
- [x] Swap the package: `package.json`, `package-lock.json`, the two imports in
      `auth-client.ts`, the two mock targets in `auth-client.test.ts`, the
      inline name in the Vitest config. The tests of C1 to C5 stay as they are.
      Commit as `Refactor: …`.
- [x] Run every check and both suites. Read `npm audit`, `npm audit signatures`
      and the built bundle.
- [x] Update the records: DEF-034, DEF-041, `security-auth.md`, `backend.md`,
      the comments that name the old package.
- [ ] Open the pull request with "Part of #114". Read CI on the final head.

## TDD log

**Exception: tests for existing behaviour.**

The swap is a refactor: one library is replaced by its renamed successor, and
the behaviour of `auth-client.ts` stays the same. No test can fail first for a
true reason. So the tests for today's behaviour were written before the swap
and proven by fault seeding ([testing.md §1.5](../../.claude/context/testing.md#15-how-we-develop-tdd-and-bdd)).
The table has no Red row on purpose.

| Step     | Commit    | Command                                           | Result                                                                                         |
| -------- | --------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Vite     | `3fefb51` | `npm run test:unit` and `npm run test:e2e`        | 920 unit tests pass; 305 end-to-end tests pass and 4 are skipped, as before                    |
| Test     | `c42b23a` | `npx vitest run app/src/auth-client.http.test.ts` | 16 new tests pass on `@neondatabase/auth` 0.5.0-beta; each fails for a seeded fault (below)    |
| Refactor | `af545ef` | `npx vitest run app/src/auth-client.http.test.ts` | the same 16 tests pass on `@neon/auth` 0.9.0; the test file did not change between the commits |
| Test     | `7897967` | `npx vitest run app/src/auth-client.http.test.ts` | one more test, 17 in all, passes on `@neon/auth` 0.9.0; it fails for the seeded fault F10      |

## Acceptance criteria

- [ ] **Given** the teacher is signed in on production, **When** she changes a
      lesson, **Then** the page shows "Saved", as before.
- [ ] **Given** she is signed out, **When** she chooses "Sign in with Google"
      and finishes at Google, **Then** she is back in the planner and sees her
      groups.
- [ ] **Given** she is signed in, **When** she reloads the page, **Then** she
      is still signed in.
- [ ] **Given** she is signed in, **When** she signs out and confirms,
      **Then** the page offers sign-in again.

A person checks all four on production after the merge (C7). The suite checks
the first, the third and the fourth with a stubbed session.

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI.
- [ ] Coverage: covered coverage items ÷ identified coverage items = 19 / 19
      (C1 to C6).
- [ ] The TDD log is complete: the named exception, and a fault seeding table
      in which every new test fails for at least one seeded fault.
- [ ] Every new anomaly has a DEF row or an explanation on this page.
- [ ] Counts: `test:unit` and `test:e2e` are recorded under Results, with the
      counts before. The list of end-to-end tests is the same as before.
- [ ] No pixel baseline changed.
- [ ] `npm audit` lists no advisory for `vite`, `better-auth`, `zod` or a
      package in the `@neondatabase` scope.

## Anomalies

- **DEF-041 (new, open).** A `401` from the auth server makes `getAccessToken`
  throw. Its comment and security-auth.md say that it returns `null` when
  "nobody is signed in", and the code has a branch for status 401. The library
  throws on every answer that is not 2xx, so the branch is never reached. Both
  packages do the same. Better Auth answers "no session" with status 200 and
  `null`, so the `401` case may never happen on production; that was not
  checked. The test for it asserts today's behaviour and names the DEF.
- **The mocked tests describe an answer the real library does not give.**
  `auth-client.test.ts` (C6) lets the client _return_ `{ error }` for a refused
  sign-out. With the real library, old and new, a refused sign-out _throws_.
  `signOut` rejects in both cases, so no user sees a difference. The mocked
  partition stays as a guard for the wrapper's own check. No DEF row: nothing
  behaves wrongly.
- **`npm run format:check` fails in this worktree only.** It names 9 files
  under `.superpowers/sdd/p8-01-week-schedule/`, left by an earlier session.
  Git ignores them and CI never sees them; every tracked file passes. They
  were not touched. A follow-up could add the folder to `.prettierignore`.
- **Production's list of trusted origins has grown again**, from 3 to 12
  (read on 2026-12-18). DEF-033 said it might. It is a line for issue #105,
  not a change in this batch.

## Confirmation and regression testing

**Impact analysis.**

- **Vite** builds the app (`npm run build:app`) and runs the unit tests through
  Vitest. A defect there shows as a build that fails, a unit test that fails,
  or a page that looks or behaves differently. The full Playwright suite runs
  on the built app: 309 tests, with the pixel, geometry and snapshot checks of
  `visual-layout.spec.ts`.
- **The sign-in package** is used by `auth-client.ts` only. Its five calls
  reach the screen through `App.tsx`, `RemoteGate.tsx`, `SignInScreen.tsx` and
  `erase-account.ts`. The end-to-end specs run the real library in a browser
  and stub its HTTP answers by path: `get-session` and `sign-out` in every
  spec, `sign-in/social` in `sign-in-screen.spec.ts`, `delete-user` in
  `account-erasure.spec.ts`, and the fresh token after a `401` from the API in
  `remote-save.spec.ts`.
- **What no suite shows:** that Neon's server and Google accept the new client.
  That is C7.

**Confirmation testing.** None: no defect is fixed. DEF-034 is closed by
`npm audit`, which is not a test.

## Fault seeding

Done on 2026-12-18, on `@neondatabase/auth` 0.5.0-beta, before the swap. Each
fault was put in, `npx vitest run app/src/auth-client.http.test.ts` was run,
and the fault was taken out again. F1 to F6 and F9 are faults in
`app/src/auth-client.ts`. F7 is a fault in the Vitest config. F8 is a fault in
the library's own file in `node_modules`, restored afterwards (same SHA-256).

| Defect put in on purpose                                                            | Result                                                                                                              |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| F1: `getAccessToken` returns `session.id` instead of `session.token`                | 5 of 16 fail: both token partitions of C1; "cached, a read", "empty, a fresh read" and "cached, a fresh read" of C3 |
| F2: `fresh` is ignored: `getSession()` is always called without the header          | 2 fail: "asks only GET …/get-session" (C2, one request instead of two) and "cached, a fresh read" (C3)              |
| F3: `getAccessToken` catches every error and returns `null`                         | 3 fail: all of C4 (status 500, status 401, no answer)                                                               |
| F4: `getAccessToken` reads `client.token()` instead of `getSession()`               | 9 fail: all of C1; "never a path that contains /token" (C2); 5 of the 6 transitions of C3                           |
| F5: `signOut` does not call the client                                              | 4 fail: both of C5; both sign-out transitions of C3                                                                 |
| F6: `signOut` catches the client's error and resolves                               | 1 fails: "rejects … when the answer is status 500" (C5)                                                             |
| F7: the Vitest config does not inline the package                                   | 10 of 16 fail: a token cached in one test is returned in the next. With the 17th test: 9 of 17                      |
| F8: the library does not remove the `X-Force-Fetch` header                          | 1 fails: "removes the X-Force-Fetch header before the request leaves" (C2)                                          |
| F9: every read is a fresh read                                                      | 4 fail: "empty, a read", "cached, a read", "empty, a fresh read" and "cached, a fresh read" (C3)                    |
| F10: the adapter is built with `credentials: "omit"` (seeded on `@neon/auth` 0.9.0) | 1 of 17 fails: "sends every request with credentials, so the session cookie goes along" (C2)                        |

**Every one of the 17 tests fails for at least one fault.** F1 to F6, F8 and
F9 together cover the 16 tests written before the swap; F7 is extra. F10
covers the test that was added after the swap.

**After the swap,** F7 and F8 were seeded again, on `@neon/auth` 0.9.0. The
results are the same: 10 fail without the inline setting, and the header test
fails when the new library's own code no longer removes the header. So the
tests run the new library's code, not a leftover of the old one.

## Results

Measured on macOS on 2026-12-18. CI results are added when the pull request
has run.

| What                               | Before, at `dc688e0`                       | After Vite, at `3fefb51`                   | After the swap, at `af545ef`                                   |
| ---------------------------------- | ------------------------------------------ | ------------------------------------------ | -------------------------------------------------------------- |
| Vite                               | 8.2.2                                      | 8.4.4                                      | 8.4.4                                                          |
| Sign-in package                    | `@neondatabase/auth` 0.5.0-beta            | the same                                   | `@neon/auth` 0.9.0                                             |
| `better-auth` in the lockfile      | 1.6.23 (and 1.7.30 in a nested chain)      | the same                                   | 1.7.30                                                         |
| `zod` in the built script          | 4.3.6                                      | 4.3.6                                      | 4.6.7                                                          |
| `npm run test:unit`                | 920 tests in 30 files pass                 | 920 pass                                   | 936 tests in 31 files pass; 937 with the test added afterwards |
| `npm run test:e2e`                 | 305 pass, 4 skipped, exit 0                | 305 pass, 4 skipped                        | 305 pass, 4 skipped                                            |
| `npm audit`                        | 22: 2 critical, 3 high, 15 moderate, 2 low | 21: 1 critical, 3 high, 15 moderate, 2 low | 15: all moderate                                               |
| `npm audit --omit=dev`             | 0                                          | not read                                   | 0                                                              |
| Packages in `package-lock.json`    | 609                                        | 611                                        | 409                                                            |
| Built script (`index-*.js`), bytes | 592,374 (gzip 163.06 kB)                   | 588,887 (gzip 162.15 kB)                   | 417,678 (gzip 128.80 kB)                                       |
| Built style sheet, bytes           | 10,428                                     | 10,428                                     | 10,428                                                         |

- **The list of end-to-end tests is the same** before and after: 309 tests in
  46 files (`npx playwright test --list`, compared line by line).
- **No pixel baseline changed.** The pixel checks of `visual-layout.spec.ts`
  pass against the committed macOS pictures, and `git status` shows no changed
  picture. The Linux pictures are checked by CI.
- **DEF-040 did not show** in the local runs of the suite (the count of runs
  is in the pull request).
- **The 15 advisories that stay** are all moderate and all in development
  tools: `typescript-eslint` and its parts (with `minimatch`), `eslint`,
  `vitest` with `@vitest/mocker`, `drizzle-kit` with `esbuild`, and `semver`.
  None is in the app or in the API.
- **`npm audit signatures`:** 298 packages have verified registry signatures
  and 97 have verified attestations. It reports no package with a bad
  signature.
- **`npm ci` from the new lockfile works**, and `npm ls` exits 0. At `dc688e0`
  `npm ls` printed "invalid" for packages in the old user-interface chain;
  that chain is gone.
- **What the built script holds now** (read from the source map of a local
  build): `@neon/auth` 0.9.0, `better-auth` 1.7.30, `@better-auth/core` 1.7.30,
  the client part of `@better-auth/oauth-provider` 1.7.30, `better-call`
  1.4.9, `@better-fetch/fetch` 1.3.3, `zod` 4.6.7, `nanostores` 1.5.5,
  `@supabase/auth-js` 2.79.0, `defu`, `tslib`, and React. Before, it held
  `better-auth` 1.6.23 and `zod` 4.3.6.
- **Files where an import changed:** `app/src/auth-client.ts` (two imports)
  and `app/src/auth-client.test.ts` (two mock targets). No other file imports
  the package.
- **GitHub's alert count is not read yet.** GitHub reads the lockfile of
  `main`. Expected after the merge: 18 − 8 (Vite) − 5 (`better-auth` and its
  adapters) = 5 open alerts: 2 `minimatch`, 2 `@vitest/mocker`, 1 `esbuild`.
  This is a prediction, not a measurement.

### Can sign-in be checked on the preview before the merge?

**No, not without a change in Neon or Vercel.** Read on 2026-12-18:

- The preview is built with the same `VITE_NEON_AUTH_URL` as production, so
  its sign-in goes to production's Neon Auth. This is the record of DEF-035
  (2026-12-08).
- Production's Neon Auth trusts 12 origins: the 3 stable ones and 9 URLs of
  earlier deployments. No preview URL of this pull request is among them.
- The Neon–Vercel integration adds a preview's URLs to the trusted origins of
  the preview's **own** Neon branch. The branch of this pull request shows
  it: it has the same 12 and two URLs of its own (read after the preview was
  built). Production's list did not change. The preview app does not use
  that branch's auth.
- `allow_localhost` is off on production (record of 2026-12-08, not read
  again), so a local build cannot sign in either.

**What the preview does show** (read through the Vercel MCP, 2026-12-18): the
preview of commit `3137c55` answers `/api/health` with `ok: true`, region
`fra1`, `db: ok` and `auth: ready`. The Content-Security-Policy header is
unchanged.

A check on the preview would need a write that only the owner can allow: the
preview's origin added to production's trusted origins, and removed again
afterwards. This batch makes no such write.

**Owed after the merge:**

- A person signs in with Google on production and checks C7 (owner). Do it
  before the next pull request merges (see "Merge order").
- The alert count after the merge goes to issue #105 and to DEF-034.
- The Neon branch of this pull request's preview,
  `preview/claude/p7-03-vite-neon-auth-c9fb9f`, is deleted with the owner's
  yes ([deployment.md](../../.claude/context/deployment.md)).

## Merge order and dependencies

Depends on nothing. Batch 7.4 waits for it, because both change
`package.json`. Batch 7.5 needs it.

Deployable: yes. The app is built with the new Vite and holds the new sign-in
client. If sign-in fails on production, the step back is Vercel's Instant
Rollback to the deployment before this merge, and then `git revert` of the
merge commit. Instant Rollback on the Hobby plan reaches only the deployment
just before the current one. So the owner checks sign-in before the next pull
request merges.

The pull request description says `Part of #114`, not `Closes #114`: the issue
stays open until a person has signed in on production.
