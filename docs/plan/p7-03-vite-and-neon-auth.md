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
| Open alerts on GitHub           | 18: 3 critical, 2 high, 9 medium, 4 low | True (`gh api …/dependabot/alerts`). 9 are about Vite, 5 about `better-auth` and its adapters, 2 `minimatch`, 2 `@vitest/mocker`, 1 `esbuild`.                  |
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

## Rulings

Decisions made while writing this page. Each has its reason.

1. **Vite goes to 8.4.4, not to 8.2.6.** Both end the alerts. 8.4 is the line
   that gets releases now (8.4.4 on 2026-12-15). The newest release of the
   8.2 line is 8.2.6, of 2026-11-09. If a suite
   or a pixel test fails on 8.4.4, the batch falls back to 8.2.6 and this
   ruling is rewritten.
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

| ID  | Test condition                                                     | Test level                    | Test type             | Technique                                               | Coverage items                                                                                                                                                                 | File                                     |
| --- | ------------------------------------------------------------------ | ----------------------------- | --------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| C1  | Where `getAccessToken` reads the token                             | Component integration testing | Functional, black-box | Equivalence partitioning on the answer to `get-session` | 3 partitions: a session with the `set-auth-jwt` header → the JWT of the header; a session without the header → the token of the body; `null` → `null`                          | `app/src/auth-client.http.test.ts`       |
| C2  | Which requests a token read makes                                  | Component integration testing | Functional, black-box | Error guessing                                          | 2 listed failures: a read asks a path that contains `/token`; the `X-Force-Fetch` header leaves the browser (a custom header on a cross-origin request needs a CORS preflight) | `app/src/auth-client.http.test.ts`       |
| C3  | The session cache and `fresh`                                      | Component integration testing | Functional, black-box | State transition testing, all transitions               | 6 pairs of state and event. States: empty, cached. Events: read, fresh read, sign-out. Each pair has its number of requests and its next state                                 | `app/src/auth-client.http.test.ts`       |
| C4  | The auth server cannot answer                                      | Component integration testing | Functional, black-box | Equivalence partitioning on the failure                 | 3 partitions: status 500; status 401 (DEF-041); `fetch` rejects. Each makes `getAccessToken` reject. None gives `null`                                                         | `app/src/auth-client.http.test.ts`       |
| C5  | `signOut` over HTTP                                                | Component integration testing | Functional, black-box | Equivalence partitioning on the answer to `sign-out`    | 2 partitions: 200 → resolves after one `POST …/sign-out`; 500 → rejects with the server's message                                                                              | `app/src/auth-client.http.test.ts`       |
| C6  | `signOut` and a returned `{ error }` (exists; mock target renamed) | Component testing             | Functional, black-box | Equivalence partitioning                                | 2 partitions, as before                                                                                                                                                        | `app/src/auth-client.test.ts`            |
| C7  | Real Google sign-in with the new client                            | System integration testing    | Functional            | Scenario-based testing                                  | 4 steps of the main scenario: sign in with Google; one edit shows "Saved"; a reload keeps her signed in; sign out                                                              | A person, on production, after the merge |

**Coverage items:** C1 to C5 have 16, all new. C6 has 2, which exist. C7 has 4,
checked by a person.

**Static testing** (not a row, because no technique applies):
`npm run typecheck:app` shows that the five calls the app uses still exist with
types that fit: `signIn.social`, `getSession`, `signOut`, `deleteUser` and
`useSession`.

## Tasks

- [ ] Write this page and commit it. Give 7.3 its own row on the plan hub.
- [ ] Update Vite to 8.4.4 (`package.json`, `package-lock.json`). Run every
      check and both suites. Commit.
- [ ] Write `app/src/auth-client.http.test.ts` for C1 to C5, and inline the
      package in the Vitest config. The tests pass on 0.5.0-beta.
- [ ] Seed the faults of the table below, one at a time. Record which tests
      fail. Commit as `Test: …`.
- [ ] Swap the package: `package.json`, `package-lock.json`, the two imports in
      `auth-client.ts`, the two mock targets in `auth-client.test.ts`, the
      inline name in the Vitest config. The tests of C1 to C5 stay as they are.
      Commit as `Refactor: …`.
- [ ] Run every check and both suites. Read `npm audit`, `npm audit signatures`
      and the built bundle.
- [ ] Update the records: DEF-034, DEF-041, `security-auth.md`, `backend.md`,
      the comments that name the old package.
- [ ] Open the pull request with "Part of #114". Read CI on the final head.

## TDD log

**Exception: tests for existing behaviour.**

The swap is a refactor: one library is replaced by its renamed successor, and
the behaviour of `auth-client.ts` stays the same. No test can fail first for a
true reason. So the tests for today's behaviour were written before the swap
and proven by fault seeding ([testing.md §1.5](../../.claude/context/testing.md#15-how-we-develop-tdd-and-bdd)).

| Step     | Commit | Command | Result |
| -------- | ------ | ------- | ------ |
| Vite     |        |         |        |
| Test     |        |         |        |
| Refactor |        |         |        |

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
- [ ] Coverage: covered coverage items ÷ identified coverage items = 18 / 18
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

- **DEF-041 (new).** A `401` from the auth server makes `getAccessToken` throw.
  Its comment and security-auth.md say that it returns `null` when "nobody is
  signed in", and the code has a branch for status 401. The library throws on
  every answer that is not 2xx, so the branch is never reached. Both packages
  do the same. Better Auth answers "no session" with status 200 and `null`, so
  the `401` case may never happen on production; that was not checked.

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

Each fault is put into `app/src/auth-client.ts` on 0.5.0-beta, the suite of
`auth-client.http.test.ts` is run, and the fault is taken out again.

| Defect put in on purpose                                                   | Result |
| -------------------------------------------------------------------------- | ------ |
| F1: `getAccessToken` returns `session.id` instead of `session.token`       |        |
| F2: `fresh` is ignored: `getSession()` is always called without the header |        |
| F3: `getAccessToken` catches every error and returns `null`                |        |
| F4: `getAccessToken` reads `client.token()` instead of `getSession()`      |        |
| F5: `signOut` does not call the client                                     |        |
| F6: `signOut` catches the client's error and resolves                      |        |
| F7: the Vitest config does not inline the package                          |        |

## Results

**Before the change, at `dc688e0`, on macOS, 2026-12-18:**

- `npm run test:unit`: 920 tests in 30 files passed.
- `npm run test:e2e`: 309 tests in 46 files; 305 passed, 4 skipped, exit 0.
- `npm audit`: 22 advisories (2 critical, 3 high, 15 moderate, 2 low).
- GitHub: 18 open alerts (3 critical, 2 high, 9 medium, 4 low).

**After the change:** filled in when each step is done.

**Owed after the merge:**

- A person signs in with Google on production and checks C7 (owner).
- GitHub reads the alerts again only from `main`. The count after the merge
  goes to issue #105 and to DEF-034.
- The Neon branch of this pull request's preview is deleted, with the owner's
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
