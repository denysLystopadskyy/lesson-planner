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

| Fact                            | The issue says                          | Read on 2026-12-18                                                                                                                                                            |
| ------------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The Vite version with the fixes | 8.2.5                                   | **The registry has no 8.2.5.** The 8.2 line is 8.2.0, 8.2.1, 8.2.2, 8.2.4, 8.2.6. `latest` is 8.4.4, published 2026-12-15. GitHub's alerts name 8.2.4 and 8.2.5 as "patched". |
| `@neon/auth`                    | 0.9.0 asks for `better-auth` `~1.7.16`  | True. 0.9.0 is `latest`, published 2026-12-15. It also asks for `zod` `^4.5.4`. It has no `@neondatabase/auth-ui` in its chain.                                               |
| Who publishes `@neon/auth`      | —                                       | The repository is `neondatabase/neon-pkgs`, the same as `@neon/config` and `@neon/env`, which this project already uses.                                                      |
| `@neondatabase/auth`            | —                                       | `latest` is still 0.7.0-beta. npm does not mark it as deprecated.                                                                                                             |
| Open alerts on GitHub           | 18: 3 critical, 2 high, 9 medium, 4 low | True (`gh api …/dependabot/alerts`). 8 are about Vite, 5 about `better-auth` and its adapters, 2 `minimatch`, 2 `@vitest/mocker`, 1 `esbuild`.                                |
| `npm audit` at `dc688e0`        | —                                       | 22 vulnerable packages: 2 critical, 3 high, 15 moderate, 2 low. With `--omit=dev`: 0.                                                                                         |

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
- **Both send every request with `credentials: "include"`**, and both switch
  the session cache off when a sign-out starts and on again only when it
  succeeds (measured for both, after the swap).
- **The way back from Google changed.** Both send the verifier of the address
  with `get-session`. The old package took it out of the address after an
  answer with a session. The new one does it in another hook, for an answer
  that is 2xx or a 4xx with one of a fixed list of codes.
- **The `X-Neon-Client-Info` header has a new value.** Its name is the same.
  The value now names `@neon/auth` 0.9.0 and has two new fields,
  `betterAuthVersion` and `adapter`.

## Existing solutions

Looked up on 2026-12-18, after the owner's rule of the same day: research what
exists before you write your own solution. The swap was already built by then.
The research confirmed it and added one test (C2, the third item).
An independent review of the branch came after it; what it added is under
"Test conditions".

| Looked at                                                                                                                                   | Found                                                                                                                                                                                                                                                                    | What it means here                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Neon's changelog of `@neon/auth`](https://github.com/neondatabase/neon-pkgs/blob/main/packages/auth/CHANGELOG.md), 0.8.0                   | The package was "migrated from `neondatabase/neon-js` (previously published as `@neondatabase/auth`)", and "versioning continues from the last `@neondatabase/auth` release". Not carried over: the `react/ui` re-exports and the codemod.                               | The rename is documented. The app never used the re-exports. The migration is the two import lines.                                                                                   |
| The same changelog, 0.9.0, and [neondatabase/neon-pkgs#1318](https://github.com/neondatabase/neon-pkgs/pull/1318)                           | "`token()` now requests a fresh JWT from `/token` […]. Before, after a `getSession()` call it resolved to the cached session."                                                                                                                                           | This is the `/token` behaviour that issue #114 warns about. It is a known defect, fixed by Neon in 0.9.0. It matches what was read in the code.                                       |
| [Neon's guide "JWT"](https://neon.com/docs/auth/guides/plugins/jwt), last updated 2026-11-30                                                | The documented way to get the token is `getSession()` → `data.session.token`. The example imports `createAuthClient` from `@neon/auth` and `BetterAuthReactAdapter` from `@neon/auth/react/adapters`. For an app on another origin it asks for `credentials: 'include'`. | `getAccessToken` already does what the guide says. Both packages send `credentials: "include"` by default (measured). A new test checks this, because no other test can see a cookie. |
| A guide on neon.com for the move from `@neondatabase/auth` to `@neon/auth`                                                                  | **None found** (two searches of Neon's documentation). The migration guides there are for Stack Auth and for Supabase.                                                                                                                                                   | The changelog is the only migration note.                                                                                                                                             |
| [neondatabase/neon-pkgs#765](https://github.com/neondatabase/neon-pkgs/issues/765), open: findings copied unchanged from the old repository | `getJWTToken` is documented but `createAuthClient` does not return it. The sign-in popup that the library uses inside an iframe accepts any callback URL.                                                                                                                | The app reads the token from `getSession()`. It cannot run in an iframe (`frame-ancestors 'none'` in `vercel.json`), and its callback URL is the page's own address.                  |
| [neondatabase/neon-js#232](https://github.com/neondatabase/neon-js/issues/232), open                                                        | After a sign-in with a second Google account in the same browser, the client can keep the first account's token for up to 15 minutes. A forced read returns the right one. Reported for 0.4.1-beta; the reporter says 0.5.0-beta looks the same.                         | Not reproduced here and not changed by this batch. A follow-up for the owner to decide.                                                                                               |
| The issue tracker of `better-auth`, for `set-auth-jwt` and the JWT client                                                                   | Nothing found (two searches).                                                                                                                                                                                                                                            | The token behaviour was in Neon's adapter, not in `better-auth`.                                                                                                                      |
| [Vite's changelog](https://github.com/vitejs/vite/blob/main/packages/vite/CHANGELOG.md) from 8.2.2 to 8.4.4                                 | No "breaking changes" section. For the build: `<style>` tags are minified (8.3.0), empty CSS files are not written (8.4.0), a failed CSS preload can be retried (8.4.0). `css.devSourcemap` becomes `dev.sourcemap.css` (8.4.0).                                         | `app/index.html` has no `<style>` tag, the config sets no source map option, and the built style sheet has the same size as before.                                                   |
| The 13 advisories that this batch ends (GitHub's alert list)                                                                                | The 8 for Vite are all about the development server: one lets a network-exposed server run code, the others are about `server.fs` and `launch-editor`. The 5 for `better-auth` are about server code: the OAuth proxy, magic links, rate limits.                         | None of them reached the built app or the API. They matter for `npm run dev:app` on a developer's machine, and for the server that Neon runs.                                         |

**Chosen:** the library as Neon documents it, with the imports of Neon's own
guide. No code of our own was added. No other library was looked for: the
batch replaces one package with its renamed successor and adds no mechanism
of its own.

**Looked at and not taken:** `credentials: 'include'` written out in
`auth-client.ts`, as the example in Neon's guide has it. The library's default
is the same value, and the new test fails when that changes.

**Not measured:** which `better-auth` version Neon's server runs for this
project. Two texts of Neon give a number for the service, and the numbers
differ:

- [About Neon Auth](https://neon.com/docs/auth/about) (last updated
  2026-12-02, read on 2026-12-18) says that the managed server runs Better
  Auth 1.7.12, that Neon upgrades it, and that an app should use `@neon/auth`
  0.8.1 or later.
- The changelog of `@neon/auth` 0.9.0 (2026-12-15) says that its floor,
  1.7.16, matches the Neon Auth server.

Both say 1.7.x, and 0.9.0 is inside "0.8.1 or later". Neither is a read of
this project's server: the auth settings that the Neon MCP (Model Context
Protocol) server returns for the production branch have no version field. So
the item stays "not verified". The changelog also says that 0.8.0 and later
need a server on 1.7.x for the account calls (`getUserIdentities`,
`unlinkIdentity`). The app does not use them. C7 shows whether sign-in works.

**Also noticed:** Vite prints a warning that the config files use ESM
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
   not fit, the swap commit is left out and the Vite update stays.
7. **The other alerts are not in this batch.** `vitest`, `typescript-eslint`
   and `drizzle-kit` have their own (5 of the 18). They are follow-ups.
8. **DEF-041 is recorded and not fixed here.** A fix changes behaviour and
   needs its own red test. This batch changes none.
9. **`credentials: 'include'` is not written out in `auth-client.ts`.** Neon's
   guide shows it for an app on another origin. Both packages already send it
   by default, so the option would change nothing today. A test checks the
   behaviour instead.

## Product risks

| Risk                                                                                                    | Likelihood | Impact | Risk level  | Effect on testing                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------- | ---------- | ------ | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| New: with the new package, sign-in or the token read fails on production. No spec signs in with Google. | 2          | 3      | 6 high      | Proposed by this session; the owner has not rated it. All transitions for the cache; a fault seeding table; a person signs in on production after merge. |
| R7: a layout change hides or moves a control (the build tool changes the bundle)                        | TBD        | TBD    | medium      | Regression testing: the pixel, geometry and snapshot checks run unchanged. No baseline may change.                                                       |
| R5, R6: the allowlist and the isolation of accounts                                                     | —          | —      | not touched | No server file changes. `api/[...all].ts` imports neither package.                                                                                       |
| Project risk: both releases are three days old (published 2026-12-15)                                   | 1          | 3      | 3 medium    | Exact versions in `package.json`; `npm audit signatures`; the adapter code of 0.9.0 was read; Vite alone is a clean fallback.                            |

## Entry criteria

- [x] Batches 7.1 (#129), 7.2 (#130) and 8.1 (#134) are merged. `main` was at
      `dc688e0` when the batch started (`git ls-remote`, 2026-12-18). It moved
      to `d8c19e2` (#142, documents only), which is merged into this branch.
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships. One
      check cannot be an exit criterion: a real Google sign-in is possible only
      on production, after the merge. It is listed under "Owed after the
      merge", and the issue stays open until it is done.

## Test conditions

The test object of C1 to C5 is `app/src/auth-client.ts` together with the real
sign-in library. Only `fetch` is stubbed. The tests name no package.

| ID  | Test condition                                                     | Test level                    | Test type             | Technique                                               | Coverage items                                                                                                                                                                                                                                                                                                                                                     | File                                     |
| --- | ------------------------------------------------------------------ | ----------------------------- | --------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| C1  | Where `getAccessToken` reads the token                             | Component integration testing | Functional, black-box | Equivalence partitioning on the answer to `get-session` | 3 partitions: a session with the `set-auth-jwt` header → the JWT of the header; a session without the header → the token of the body; `null` → `null`                                                                                                                                                                                                              | `app/src/auth-client.http.test.ts`       |
| C2  | Which requests the client sends                                    | Component integration testing | Functional, black-box | Error guessing                                          | 4 listed failures: a read asks a path that contains `/token`; the `X-Force-Fetch` header leaves the browser (a custom header on a cross-origin request needs a CORS preflight); a request leaves without `credentials: "include"`, so the session cookie on Neon's origin is not sent; after a sign-out that the server refused, a read is answered from the cache | `app/src/auth-client.http.test.ts`       |
| C3  | The session cache and `fresh`                                      | Component integration testing | Functional, black-box | State transition testing, all transitions               | 6 pairs of state and event. States: empty, cached. Events: read, fresh read, a sign-out that succeeds. Each pair has its number of requests and its next state                                                                                                                                                                                                     | `app/src/auth-client.http.test.ts`       |
| C4  | The auth server cannot answer                                      | Component integration testing | Functional, black-box | Equivalence partitioning on the failure                 | 3 partitions: status 500; status 401 (DEF-041); `fetch` rejects. Each makes `getAccessToken` reject. None gives `null`                                                                                                                                                                                                                                             | `app/src/auth-client.http.test.ts`       |
| C5  | `signOut` over HTTP                                                | Component integration testing | Functional, black-box | Equivalence partitioning on the answer to `sign-out`    | 2 partitions: 200 → resolves after one `POST …/sign-out`; 500 → rejects with the server's message                                                                                                                                                                                                                                                                  | `app/src/auth-client.http.test.ts`       |
| C6  | `signOut` and a returned `{ error }` (exists; mock target renamed) | Component testing             | Functional, black-box | Equivalence partitioning                                | 2 partitions, as before                                                                                                                                                                                                                                                                                                                                            | `app/src/auth-client.test.ts`            |
| C7  | Real Google sign-in with the new client                            | System integration testing    | Functional            | Scenario-based testing                                  | 5 steps of the main scenario: start sign-in on a route such as `#/account`; back from Google she is on that route, signed in, and the address has no `neon_auth_session_verifier`; one edit shows "Saved"; a reload keeps her signed in; sign out                                                                                                                  | A person, on production, after the merge |
| C8  | The return from Google, in the browser                             | System testing                | Functional, black-box | Scenario-based testing                                  | 3 expected results of the main scenario: the verifier of the address is sent with `get-session`; she is signed in on the route she started from; the address no longer has the verifier                                                                                                                                                                            | `e2e/features/sign-in-screen.spec.ts`    |

**Coverage items:** C1 to C5 have 18 and C8 has 3, all new. C6 has 2, which
exist. C7 has 5, checked by a person.

**What was added after the swap, and why:**

- The third item of C2 (`credentials`) came from Neon's guide (see "Existing
  solutions").
- The fourth item of C2 (a refused sign-out) and C8 came from the independent
  review of the branch. The review named the return from Google as the path
  that changed in the new library and that no test reached.
- For each of them the old package was checked too: `credentials` and the
  refused sign-out in a scratch folder with the same request recorder, and C8
  by running the spec in a temporary checkout of `c42b23a`, the commit before
  the swap. All three behave the same with both packages.

**What the model of C3 leaves out:** a sign-out that the server refuses (it
puts the library's cache into a third state, "off"; C2 has a test for it), and
the end of the cache when the JWT expires.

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
- [x] Open the pull request with "Part of #114": #143.
- [x] Research existing solutions (the owner's rule of 2026-12-18) and add the
      test that came out of it.
- [x] Merge `main` (`d8c19e2`) into the branch.
- [x] Have the whole branch reviewed by an independent reviewer, and apply the
      findings: two false comments, three tests, and corrections on this page.
- [x] Read CI on `422e585`, the last commit that changes code or tests.

## TDD log

**Exception: tests for existing behaviour.**

The swap is a refactor: one library is replaced by its renamed successor, and
the behaviour of `auth-client.ts` stays the same. No test can fail first for a
true reason. So the tests for today's behaviour were written before the swap
and proven by fault seeding ([testing.md §1.5](../../.claude/context/testing.md#15-how-we-develop-tdd-and-bdd)).
The table has no Red row on purpose.

| Step     | Commit    | Command                                                                                                         | Result                                                                                                                 |
| -------- | --------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Vite     | `3fefb51` | `npm run test:unit` and `npm run test:e2e`                                                                      | 920 unit tests pass; 305 end-to-end tests pass and 4 are skipped, as before                                            |
| Test     | `c42b23a` | `npx vitest run app/src/auth-client.http.test.ts`                                                               | 16 new tests pass on `@neondatabase/auth` 0.5.0-beta; each fails for a seeded fault (below)                            |
| Refactor | `af545ef` | `npx vitest run app/src/auth-client.http.test.ts`                                                               | the same 16 tests pass on `@neon/auth` 0.9.0; the test file did not change between the commits                         |
| Test     | `7897967` | `npx vitest run app/src/auth-client.http.test.ts`                                                               | one more test, 17 in all, passes on `@neon/auth` 0.9.0; it fails for the seeded fault F10                              |
| Test     | `09add8b` | `npx vitest run app/src/auth-client.http.test.ts` and `npx playwright test e2e/features/sign-in-screen.spec.ts` | 18 unit tests and the new end-to-end test pass on `@neon/auth` 0.9.0; they fail for the seeded faults F11, F12 and F13 |
| Comments | `237fc3f` | `npm run test:unit`                                                                                             | comments only in `auth-client.ts` and `auth-client.test.ts`; 938 unit tests pass                                       |

**The commit `237fc3f` changes only comments in a production file.**
[testing.md §1.5](../../.claude/context/testing.md#15-how-we-develop-tdd-and-bdd)
has an open owner decision for such a change. Until it is decided, §1.5 says
to make the change in a batch that changes the same file with a red commit.
This batch changes the same file, but it has no red commit. So the comments
are covered by the named exception above, and the owner reviews them with it.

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
the first, the third and the fourth with a stubbed session, and the browser's
half of the second (C8).

## Exit criteria

- [x] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI, on the last commit
      that changes code or tests: `422e585`, run 50274356012. The one commit
      after it changes only this page.
- [x] Coverage: covered coverage items ÷ identified coverage items = 23 / 23
      (C1 to C6 and C8).
- [x] The TDD log is complete: the named exception, and a fault seeding table
      in which every new test fails for at least one seeded fault.
- [x] Every new anomaly has a DEF row or an explanation on this page.
- [x] Counts: `test:unit` and `test:e2e` are recorded under Results, with the
      counts before. The list of end-to-end tests is the list from before plus
      the one test of C8.
- [x] No pixel baseline changed.
- [x] `npm audit` lists no vulnerable package named `vite`, `better-auth` or
      `zod`, and none in the `@neondatabase` scope.

## Anomalies

- **DEF-041 (new, open).** A `401` from the auth server makes `getAccessToken`
  throw. Its comment and security-auth.md say that it returns `null` when
  "nobody is signed in", and the code has a branch for status 401. The library
  throws on every answer that is not 2xx, so the branch is never reached. Both
  packages do the same.
  - **What production answers today:** asked without a cookie, production's
    Neon Auth answers `get-session` with status 200 and `null` (one request,
    2026-12-18). So "nobody is signed in" does return `null`. Whether the
    server ever answers `401`, for example for a damaged cookie, is not known.
  - **The test asserts today's behaviour, and this departs from
    [testing.md §1.7](../../.claude/context/testing.md#17-defect-management).**
    §1.7 allows that only for a component test under an end-to-end pin. There
    is no pin here, because the desired behaviour is not decided: return
    `null`, or delete the branch. The comment in the test names the DEF and
    says which expectation the fixing batch changes. `format.test.ts` does the
    same for the rest of DEF-003.
- **Two comments said the opposite of what the library does; corrected in
  `237fc3f`.** `auth-client.ts` and `auth-client.test.ts` said that the client
  _returns_ `{ error }` for a refused sign-out and does not throw. With the
  real library, old and new, a refused sign-out _throws_. `signOut` rejects in
  both cases, so no user sees a difference. The check for a returned
  `{ error }` stays as a guard, and the mocked tests (C6) check that guard
  only. No DEF row: after the correction nothing is wrong. DEF-041 is
  different, because there the function does not do what its comment promises.
- **`npm run format:check` fails in this worktree only.** It names 9 files
  under `.superpowers/sdd/p8-01-week-schedule/`, left by an earlier session.
  Git ignores them and CI never sees them; every tracked file passes. They
  were not touched. A follow-up could add the folder to `.prettierignore`.
- **Production's list of trusted origins grows by one with each production
  deployment.** It holds 13 origins (read on 2026-12-18, after 09:51 UTC): the
  3 stable ones and 10 deployment URLs. The 10 are exactly the 10 production
  deployments made since the clean-up of 2026-12-08 (decision D3 of batch
  6.6), from `ef98buntq` (#97, 2026-12-08 09:38 UTC) to `odgsb3zej` (#142,
  commit `d8c19e2`, 2026-12-18 09:51 UTC). The deployment before them,
  `a540uf7n1` (#96, 2026-12-07), is not in the list. An earlier read on the
  same day gave 12: it was made before #142 merged. By this rule the merge of
  this pull request makes it 14 (expected, not read). No URL of this pull
  request is in production's list. DEF-033 said the list might grow. It is a line for issue #105, not a
  change in this batch.
- **A session request that fails opens the local planner, and in an empty
  browser that is an empty planner.** Found while answering a question of the
  planning session. It is rule R1 of `startMode`, not a change of this batch.
  It is [DEF-042](def-registry.md), opened on 2026-12-18 after this batch
  merged. See "What the teacher sees if the new client cannot read her
  session".

## Confirmation and regression testing

**Impact analysis.**

- **Vite** builds the app (`npm run build:app`) and runs the unit tests through
  Vitest. A defect there shows as a build that fails, a unit test that fails,
  or a page that looks or behaves differently. The full Playwright suite runs
  on the built app, with the pixel, geometry and snapshot checks of
  `visual-layout.spec.ts`.
- **The sign-in package** is used by `auth-client.ts` only. Its five calls
  reach the screen through `App.tsx`, `RemoteGate.tsx`, `SignInScreen.tsx` and
  `erase-account.ts`. The end-to-end specs run the real library in a browser
  and stub its HTTP answers by path: `get-session` and `sign-out` in every
  spec, `sign-in/social` in `sign-in-screen.spec.ts`, `delete-user` in
  `account-erasure.spec.ts`, and the fresh token after a `401` from the API in
  `remote-save.spec.ts`.
- **What changed in the new library on the way back from Google.** The old
  library took the verifier out of the address after a `get-session` that
  returned a session. The new one does it in another hook, when the answer is
  2xx or a 4xx with one of a fixed list of codes. C8 covers the 2xx case in a
  browser.
- **What no suite shows.** In the end-to-end suite the auth server is on the
  app's own origin (`http://localhost:4173/__neon-auth`). So these are checked
  only by C7, on production:
  - that Neon's server and Google accept the new client;
  - the request to another origin: CORS, the cookie that must travel with it,
    and `connect-src https://*.neon.tech` of the Content-Security-Policy;
  - the new value of the `X-Neon-Client-Info` header. The header's name is the
    same as before. Its value now says `@neon/auth` 0.9.0, and it has two new
    fields, `betterAuthVersion` and `adapter`;
  - the new client plugin for OAuth providers. It acts only when the address
    has a `sig` parameter, which this app never has.

**Confirmation testing.** None: no defect is fixed. The alerts of DEF-034 are
ended by the new versions; `npm audit` shows it, and that is not a test.

## Fault seeding

Each fault was put in, the test file was run, and the fault was taken out
again. Done on 2026-12-18.

- **F1 to F9** were seeded on `@neondatabase/auth` 0.5.0-beta, before the
  swap, against the 16 tests of that time. F1 to F6 and F9 are faults in
  `app/src/auth-client.ts`. F7 is a fault in the Vitest config.
- **F8 and F11 to F13** are faults in the library's own file in
  `node_modules`. After each one the file was restored and its SHA-256 was the
  same as before.
- **F10 to F13** were seeded on `@neon/auth` 0.9.0, after the swap.

| Defect put in on purpose                                                   | Result                                                                                                              |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| F1: `getAccessToken` returns `session.id` instead of `session.token`       | 5 of 16 fail: both token partitions of C1; "cached, a read", "empty, a fresh read" and "cached, a fresh read" of C3 |
| F2: `fresh` is ignored: `getSession()` is always called without the header | 2 of 16 fail: "asks only GET …/get-session" (C2, one request instead of two) and "cached, a fresh read" (C3)        |
| F3: `getAccessToken` catches every error and returns `null`                | 3 of 16 fail: all of C4 (status 500, status 401, no answer)                                                         |
| F4: `getAccessToken` reads `client.token()` instead of `getSession()`      | 9 of 16 fail: all of C1; "never a path that contains /token" (C2); 5 of the 6 transitions of C3                     |
| F5: `signOut` does not call the client                                     | 4 of 16 fail: both of C5; both sign-out transitions of C3                                                           |
| F6: `signOut` catches the client's error and resolves                      | 1 of 16 fails: "rejects … when the answer is status 500" (C5)                                                       |
| F7: the Vitest config does not inline the package                          | 10 of 16 fail: a token cached in one test is returned in the next. With 17 tests: 9 fail                            |
| F8: the library does not remove the `X-Force-Fetch` header                 | 1 of 16 fails: "removes the X-Force-Fetch header before the request leaves" (C2)                                    |
| F9: every read is a fresh read                                             | 4 of 16 fail: "empty, a read", "cached, a read", "empty, a fresh read" and "cached, a fresh read" (C3)              |
| F10: the adapter is built with `credentials: "omit"`                       | 1 of 18 fails: "sends a read, a fresh read, a deletion and a sign-out with credentials" (C2)                        |
| F11: the library does not switch its cache off when a sign-out starts      | 1 of 18 fails: "asks the server on every read after a sign-out that the server refused" (C2)                        |
| F12: the library does not send the verifier with `get-session`             | The test of C8 fails: the first `get-session` carries no verifier                                                   |
| F13: the library does not take the verifier out of the address             | The test of C8 fails: the address still has the verifier                                                            |

**Every new test fails for at least one fault:** the 16 first tests for F1 to
F6, F8 or F9; the two later unit tests for F10 and F11; the end-to-end test
for F12 and F13. F7 is extra.

**After the swap,** F7 and F8 were seeded again, on `@neon/auth` 0.9.0. The
results are the same: 10 of 16 fail without the inline setting, and the header
test fails when the new library's own code no longer removes the header. So
the tests run the new library's code.

**The independent reviewer seeded F1 to F3 and F5 to F10 again on 0.9.0**, by
another method (in memory, without changing a file). The counts were the same.
With the 17th test in the file, two more tests fail than the table says: one
for F2 and one for F5, because the `credentials` test also makes a fresh read
and a sign-out. F4 gives 10 of 16 on 0.9.0, not 9, because `/token` works
differently there.

## Results

Measured on macOS on 2026-12-18. The CI results are below the table.

| What                                                  | Before, at `dc688e0`                                                                                        | After Vite, at `3fefb51`                   | After the swap, at `af545ef` | At `237fc3f`                   |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------ | ---------------------------- | ------------------------------ |
| Vite                                                  | 8.2.2                                                                                                       | 8.4.4                                      | 8.4.4                        | 8.4.4                          |
| Sign-in package                                       | `@neondatabase/auth` 0.5.0-beta                                                                             | the same                                   | `@neon/auth` 0.9.0           | the same                       |
| `better-auth` in the lockfile                         | 1.6.23 under the sign-in package and under its user-interface package; 1.7.30 at the top, for another chain | the same                                   | 1.7.30 only                  | the same                       |
| `zod` in the built script                             | 4.3.6                                                                                                       | 4.3.6                                      | 4.6.7                        | the same                       |
| `npm run test:unit`                                   | 920 tests in 30 files pass                                                                                  | 920 pass                                   | 936 tests in 31 files pass   | 938 tests in 31 files pass     |
| `npm run test:e2e`                                    | 309 tests: 305 pass, 4 skipped                                                                              | the same                                   | the same                     | 310 tests: 306 pass, 4 skipped |
| `npm audit`, vulnerable packages                      | 22: 2 critical, 3 high, 15 moderate, 2 low                                                                  | 21: 1 critical, 3 high, 15 moderate, 2 low | 15: all moderate             | the same                       |
| `npm audit --omit=dev`                                | 0                                                                                                           | not read                                   | 0                            | the same                       |
| Packages in `package-lock.json`                       | 609                                                                                                         | 611                                        | 409                          | the same                       |
| Built script (`index-*.js`), bytes, with a source map | 592,374 (gzip 163.06 kB)                                                                                    | 588,887 (gzip 162.15 kB)                   | 417,678 (gzip 128.80 kB)     | not built again                |
| Built style sheet, bytes                              | 10,428                                                                                                      | 10,428                                     | 10,428                       | 10,428                         |

- **`npm audit` counts vulnerable packages, not advisories.** The 15 packages
  that stay are all moderate and all development tools: `typescript-eslint`
  and its parts (with `minimatch`), `eslint`, `vitest` with `@vitest/mocker`,
  `drizzle-kit` with `esbuild`, and `semver`. None is in the app or in the
  API. The independent reviewer counted 6 advisories behind them.
- **`npm audit --omit=dev` cannot see the browser script.** React and
  `@neon/auth` are in `devDependencies`, because Vite bundles them. So the 0
  is about the API's packages only. The line "What the built script contains"
  below is the check for the browser.
- **How the script sizes were measured:** with
  `npx vite build --config app/vite.config.ts --sourcemap --outDir <scratch folder>`
  and the auth URL of the local server, to read the source map. That build
  ends with a line that names the map. The normal build of `npm run serve`
  has no such line and is 43 bytes smaller: 417,635 bytes at the last commit.
- **The list of end-to-end tests** is the list from before plus one test:
  309 tests in 46 files before, 310 now (`npx playwright test --list`,
  compared line by line). The new test is the one of C8.
- **No pixel baseline changed.** The pixel checks of `visual-layout.spec.ts`
  pass against the committed macOS pictures, and `git status` shows no changed
  picture. The Linux pictures are checked by CI.
- **DEF-040 did not show** in six full local runs of the suite, nor in the
  two CI runs below.
- **CI on `3137c55`** (the first pushed head, run 50267345872, Linux):
  `checks` passed, with 309 end-to-end tests (305 passed, 4 skipped) against
  the Linux pixel baselines; `tdd-evidence` passed with its note that a person
  reviews the named exception.
- **CI on `422e585`** (run 50274356012, Linux), the last commit that changes
  code or tests: `checks` passed, with 938 unit tests and 310
  end-to-end tests (306 passed, 4 skipped); `tdd-evidence` passed with
  the same note. The run on `8eb8f6e` was cancelled when the next commit was
  pushed. The commit after `422e585` changes only this page.
- **After the merge of `main` (`d8c19e2`)**, on macOS: all unit tests pass and
  the end-to-end suite passes, with the counts of the last column.
- **`npm audit signatures`:** 298 packages have verified registry signatures
  and 97 have verified attestations. It reports no package with a bad
  signature. `@neon/auth` 0.9.0 has a registry signature and no provenance
  attestation; `@neondatabase/auth` 0.5.0-beta and `@neon/config` 1.7.0 have
  none either. Vite 8.4.4 has one.
- **`npm ci` from the new lockfile works**, and `npm ls` exits 0. At `dc688e0`
  `npm ls` printed "invalid" for packages in the old user-interface chain;
  that chain is gone.
- **Other changes in the lockfile.** No package of the `dependencies` block
  changed its version. `kysely` goes from 0.29.6 to 0.29.10; it is an optional
  peer of `drizzle-orm`, and nothing in `api/`, `db/` or `scripts/` imports
  it. Two packages are there twice, because `better-auth` 1.7.30 asks for
  exact versions: `better-call` (1.4.6 and 1.4.9) and `@better-auth/utils`
  (0.5.2 and 0.5.3). Vite adds two optional packages for other platforms.
- **What the built script contains now** (read from the source map):
  `@neon/auth` 0.9.0, `better-auth` 1.7.30, `@better-auth/core` 1.7.30, the
  client part of `@better-auth/oauth-provider` 1.7.30, `better-call` 1.4.9,
  `@better-fetch/fetch` 1.3.3, `zod` 4.6.7, `nanostores` 1.5.5,
  `@supabase/auth-js` 2.79.0, `defu`, `tslib`, and React. Before, it had
  `better-auth` 1.6.23 and `zod` 4.3.6.
- **Files where an import changed:** `app/src/auth-client.ts` (two imports)
  and `app/src/auth-client.test.ts` (two mock targets). No other file imports
  the package.
- **GitHub's alert count is not read yet.** GitHub reads the lockfile of
  `main`. Expected after the merge: 18 − 8 (Vite) − 5 (`better-auth` and its
  adapters) = 5 open alerts: 2 `minimatch`, 2 `@vitest/mocker`, 1 `esbuild`.
  This is a prediction, not a measurement.
- **GitHub's own comparison supports it.** The dependency review of `d8c19e2`
  against `8eb8f6e` (`gh api …/dependency-graph/compare/…`) lists five
  packages with known vulnerabilities, and all five are removed: `vite`
  8.2.2, `better-auth` 1.6.23, its drizzle and kysely adapters 1.6.23, and
  `zod` 4.3.6. It lists no added package with a known vulnerability.

### Can sign-in be checked on the preview before the merge?

**No, not without a change in Neon or Vercel.** Read on 2026-12-18:

- **The preview's script is built with production's sign-in address**, so its
  sign-in goes to production's Neon Auth. DEF-035 recorded this on
  2026-12-08. Now it is read:
  - The Neon MCP gives two addresses. Production's Neon Auth is on the host
    `ep-blue-leaf-…`. The Neon Auth of this pull request's branch is on
    another host, `ep-weathered-star-…`.
  - Vercel's build log of the newest preview (deployment `7zo1i0mc5`, commit
    `5066e60`) names the script `index-WewI0bHP.js`, 417.68 kB. The end of
    the name is a hash of the file's content.
  - A local build of `5066e60` with production's address gives the same
    name, `index-WewI0bHP.js` (417,683 bytes). A local build with the
    branch's address gives another name, `index-C4xRaKn_.js` (417,688
    bytes).
  - **The limit of this proof:** the deployed script itself was not read,
    because that needs a new share link. The proof is the equal file name.
- Production's Neon Auth trusts 13 origins: the 3 stable ones and the URLs of
  10 production deployments (see "Anomalies"). No URL of this pull request is
  among them.
- The Neon–Vercel integration adds a preview's URLs to the trusted origins of
  the preview's **own** Neon branch. The branch of this pull request shows
  it. At commit `5066e60` it held 17: the 12 that production had when the
  branch was made, the branch alias, and 4 deployment URLs of this pull
  request. Production's list did not get them. The preview app does not use
  that branch's auth. The rule is not "one for each deployment": the pull
  request had 5 deployments then, the URL of one (`56cw7iadu`) is not in the
  branch's list, and the URL of a cancelled one (`pr72uro73`) is.
- `allow_localhost` is off on production and on the branch (read on
  2026-12-18), so a local build cannot sign in either.
- **Not read:** which `NEON_AUTH_BASE_URL` and `ALLOWED_EMAILS` the preview's
  API uses. That needs the list of Vercel's variables, and this session does
  not list them. `/api/health` says only `auth: ready`.

**DEF-035 and issue #102 against these reads.** Two statements of DEF-035 are
confirmed by a read today: the shared `VITE_NEON_AUTH_URL` (above), and the
copied webhook. The Neon Auth of this pull request's branch has production's
webhook URL, and the webhook is on. The statements about `NEON_AUTH_BASE_URL`
and `ALLOWED_EMAILS` were not read. Nothing in DEF-035 was found false.

One sentence of issue #102 does not match the branch list of today. It says
that each preview Neon branch is deleted after its pull request merges. The
list holds three preview branches with no open pull request:
`p4-03-teacher-steps` (#87, merged 2026-10-17), `p6-06-security-closeout`
(#97, merged 2026-12-08) and `practical-dijkstra-jq0hmt` (no pull request
found). All three were made before 2026-12-09, the day she moved. Their rows
were not read. Deleting them needs the owner's yes.

One note for the fix: Neon's page for the
[Vercel-managed integration](https://neon.com/docs/guides/vercel-managed-integration)
(updated 2026-12-17) says that it gives each preview its own
`NEON_AUTH_BASE_URL` and `VITE_NEON_AUTH_URL`. This project uses the
[Neon-managed integration](https://neon.com/docs/guides/neon-managed-vercel-integration)
([backend.md](../../.claude/context/backend.md)), and today's build shows
that its preview got production's `VITE_NEON_AUTH_URL`.

**What the preview does show** (read through the Vercel MCP, 2026-12-18): the
preview of commit `3137c55` answers `/api/health` with `ok: true`, region
`fra1`, `db: ok` and `auth: ready`. The Content-Security-Policy header is
unchanged. The preview of `422e585` answers the same.

A check on the preview would need a write that only the owner can allow: the
preview's origin added to production's trusted origins, and removed again
afterwards. This batch makes no such write.

### What the teacher sees if the new client cannot read her session

The planning session asked this on 2026-12-18. `startMode`
(`app/src/start-mode.ts`) decides by the answer to the session request and by
what her browser holds:

| The session request               | Her browser holds no planner data                                       | Her browser holds a copy                                                    |
| --------------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| answers 200 and `null` ("nobody") | R5: the sign-in screen.                                                 | R4: that copy, as a local planner. The header offers "Sign in with Google". |
| fails: a 500, a 401, or no answer | R1: an empty planner, with "No groups yet" and "+ Add Group". No alert. | R1: that copy, as a local planner.                                          |

**The sign of the second row, in both columns:** the planner is open, and the
header has no account button and no "Sign in with Google" button.

- **Evidence for the first column:** a probe on the local build of `5066e60`
  (`@neon/auth` 0.9.0), with an empty browser and the session request stubbed
  in these four ways. It counted the sign-in screen, "No groups yet", the
  "+ Add Group" button, the two header buttons, the loading line and elements
  with the role `alert`. The probe ran once and is not committed. The old
  package was not probed.
- **Evidence for the second column:** `sign-in.spec.ts`, "When sign-in cannot
  work — the app does not offer it" (a 500, in a browser that holds a group),
  and "Signed out — the planner is what it always was".
- **Which column is hers on production is not read.** The move removes the
  browser's copy, and remote mode keeps no planner key in `localStorage`. But
  "Not now" and a clean-up that fails leave a copy, and the check on
  production ("no planner key in `localStorage`") is still open in issue
  #105.
- **Read in the code, not run:** her account is not touched in any of the
  four cells, because local mode sends nothing to the documents API. What she
  adds in the second row is saved in this browser only. At her next sign-in
  the move dialog asks her what to do with it (`decideStart`).
- **This is rule R1, not a change of this batch.** `start-mode.test.ts` pins
  R1 for every state of the browser. No spec shows it in an empty browser.
  The record of 2026-11-15
  ([state-management.md](../../.claude/context/state-management.md)) names
  only "no auth URL" for this rule. The code also counts an auth server that
  cannot answer (`useSession` in `auth-client.ts`, a rule of batch 5.3b). Both
  are older than her move on 2026-12-09.
- **It is [DEF-042](def-registry.md), and the plan already has the fix.**
  Batch 7.5 (#104) gives `startMode` a third result, "cannot reach sign-in",
  and says that an editable planner never appears without a session. The
  owner asked for the DEF row on 2026-12-18. It was added after this batch
  merged, with a pinned test in `sign-in-screen.spec.ts`, "No planner is
  offered when the session request fails". Run once without its flag, the
  test fails for the stated reason: `locator('#addGroupBtn')`, expected 0,
  received 1.
- **For the check after the merge:** a planner on production with no account
  button and no "Sign in with Google" button in the header is a reason to
  roll back, like a sign-in that fails.

**If `getAccessToken` throws while she is signed in** (read in the code, not
run):

- **While her planner loads:** "Your planner could not be loaded. Nothing has
  been changed.", with the error text and a **Try again** button
  (`RemoteGate.tsx`). `remote-load.spec.ts` pins the same message for a 503
  from the documents API.
- **While she edits:** the edit stays on screen, the indicator says "Not
  saved — retrying", and the save is tried again. `problemOf` in
  `StoreProvider.tsx` counts every failure that is not an answer of the
  documents API as a network problem.

**Owed after the merge:**

- A person signs in with Google on production and checks the five steps of C7
  (owner). Do it before the next pull request merges (see "Merge order").
- The alert count after the merge goes to issue #105 and to DEF-034.
- The Neon branch of this pull request's preview,
  `preview/claude/p7-03-vite-neon-auth-c9fb9f`, is deleted with the owner's
  yes ([deployment.md](../../.claude/context/deployment.md)).

## Merge order and dependencies

Depends on nothing. Batch 7.4 waits for it, because both change
`package.json`. Batch 7.5 needs it.

Deployable: yes. The app is built with the new Vite and has the new sign-in
client. If sign-in fails on production, or the planner opens with no account
button and no "Sign in with Google" button in the header, the rollback is
Vercel's Instant Rollback to the deployment before this merge, and then
`git revert` of the
merge commit. Instant Rollback on the Hobby plan reaches only the deployment
just before the current one. So the owner checks sign-in before the next pull
request merges.

The pull request description says `Part of #114`, not `Closes #114`: the issue
stays open until a person has signed in on production. The owner's brief for
this batch asked for these words; the template's word for the same is `Refs`.
