# Batch 7.3 — Vite and the Neon sign-in package are up to date

Phase 7 · [Plan home](README.md) · [Plan](../superpowers/plans/2026-12-17-lesson-tracking.md) ·
Prev: [7.2](p7-02-records-and-issues.md) · Next: 7.4 (#111, page not written yet)
· Issue: [#114](https://github.com/denysLystopadskyy/lesson-planner/issues/114) (closed)

**Merged** on 2026-12-18 in #143 (`cafc868`, pull request head `284957c`).
Shortened on 2026-12-18; the full page is
`cafc868:docs/plan/p7-03-vite-and-neon-auth.md`.

## Goal

The build tool is Vite 8.4.4, and the sign-in client comes from `@neon/auth`
0.9.0, the new name of `@neondatabase/auth`. The security alerts about Vite and
about `better-auth` are gone. Nothing that a user can see changes.

## What landed

- **Vite** 8.2.2 to 8.4.4 (the registry has no 8.2.5). **The sign-in package**
  `@neondatabase/auth` 0.5.0-beta to `@neon/auth` 0.9.0. In
  `app/src/auth-client.ts` only the two imports changed; the two mock targets in
  `auth-client.test.ts` and the inline setting of the Vitest config changed too.
- **Tests:** `app/src/auth-client.http.test.ts` (18 tests, the real library,
  `fetch` stubbed) and one end-to-end test of the return from Google. Unit tests
  920 to 938; end-to-end tests 309 to 310. No pixel baseline changed.
- **Alerts:** `npm audit` 22 to 15 vulnerable packages, all moderate
  development tools. On GitHub, 18 open alerts to 5, all medium: 2
  `minimatch`, 2 `@vitest/mocker`, 1 `esbuild` (read on 2026-12-18, after the
  merge).
- **Records:** [security-auth.md](../../.claude/context/security-auth.md),
  "Built in batch 7.3" (the token, the credentials rule, the preview proof, the
  trusted origins, the session lifetime);
  [testing.md](../../.claude/context/testing.md) §2.9 (the real library in
  tests).
- **DEF ids:** DEF-034 (partly fixed here), DEF-041 (opened here), DEF-042
  (found here, row added in #145). DEF-035 and
  [#102](https://github.com/denysLystopadskyy/lesson-planner/issues/102): the
  full page holds what was read about previews.
- **DEF-041 departs from [testing.md §1.7](../../.claude/context/testing.md#17-defect-management):**
  `auth-client.http.test.ts` asserts today's behaviour (a `401` rejects) with no
  end-to-end pin, because the desired behaviour is not decided: return `null`,
  or delete the branch. The comment in the test names the DEF.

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

**Fault seeding** (2026-12-18). F1 to F9 ran on 0.5.0-beta against 16 tests; F7
and F8 ran again on 0.9.0 with the same result. F10 to F13 ran on 0.9.0.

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

## Acceptance criteria

The owner was asked on 2026-12-18 to count the sign-in check on production as
passed, and answered "Yes, passed". What was seen:

- **The owner** saw a new Google sign-in work, in a private window.
- **The planning session** saw, signed out and with empty storage: the sign-in
  screen, `get-session` answering 200, and no error in the console.
- **Nobody reported** the "Saved", reload and sign-out steps one by one. Their
  boxes are ticked on the owner's answer, not on an observation. With a stubbed
  session the suite checks them.

- [x] **Given** the teacher is signed in on production, **When** she changes a
      lesson, **Then** the page shows "Saved", as before.
- [x] **Given** she is signed out, **When** she chooses "Sign in with Google"
      and finishes at Google, **Then** she is back in the planner and sees her
      groups.
- [x] **Given** she is signed in, **When** she reloads the page, **Then** she
      is still signed in.
- [x] **Given** she is signed in, **When** she signs out and confirms,
      **Then** the page offers sign-in again.

## Open

- **An older browser of the owner showed the signed-out planner after the
  merge.** It held a local copy, so a signed-out answer shows that copy (rule
  R4). One sign-in session of that account had ended on 2026-12-15, before the
  swap, which would explain it. But a session made on 2026-12-18 at 09:30 UTC,
  also before the swap, was still valid, and the owner said the browser was
  signed in recently. Which session that browser held is not read, so the cause
  is **not proven**.
- DEF-041 (no issue yet) and DEF-042
  ([#104](https://github.com/denysLystopadskyy/lesson-planner/issues/104),
  fixed in batch 7.5).
- The 15 development-tool packages of DEF-034 and the trusted origins:
  [#105](https://github.com/denysLystopadskyy/lesson-planner/issues/105).
- The preview Neon branch `preview/claude/p7-03-vite-neon-auth-c9fb9f` is
  deleted with the owner's yes
  ([deployment.md](../../.claude/context/deployment.md)).
- A token of a first Google account can stay for up to 15 minutes after a
  sign-in with a second one
  ([neondatabase/neon-js#232](https://github.com/neondatabase/neon-js/issues/232);
  not reproduced here; the owner decides).
- Vite warns that the config files use ESM syntax in a CommonJS package. A
  follow-up before Vite 9.
