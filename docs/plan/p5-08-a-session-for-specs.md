# Batch 5.8 — How a spec holds a session

Phase 5 · [Plan home](README.md) · Prev: [5.6](p5-06-allowlist-webhook.md) · Next: [5.7](p5-07-neon-auth-client.md)

**Merged** on 2026-09-17 in #77 (`c80196e`). Shortened on 2026-12-09; the full
page is `39106ad:docs/plan/p5-08-a-session-for-specs.md`.

## Goal

The suite holds a session without our own sign-in server, before
[5.7](p5-07-neon-auth-client.md) removes it.

## What landed

- The `signedIn` fixture stubs the session at the network boundary: Playwright
  answers the client's `get-session` request, matched on the path, not the
  origin. `@neondatabase/auth` uses `better-auth`'s `createAuthClient` over
  HTTP, so a stubbed answer looks real to the app.
- No `AUTH_TEST_MODE`, no password provider and no test address in
  `ALLOWED_EMAILS` are needed. Deployed code has no test-only door.
- Ten sign-in specs, all client-side; none calls our API.
- Fault seeding: with the stub removed, 6 specs fail; with a stub that never
  signs out, exactly 1 fails (the sign-out spec); restored, 10 pass.
- 384 unit tests, 204 end-to-end tests.

## Decisions

- Tests never sign in for real; a person checks real Google sign-in on
  production ([security-auth.md](../../.claude/context/security-auth.md),
  [testing.md](../../.claude/context/testing.md)).
- A named coverage loss: nothing in the suite runs a real sign-in any more.

## Defects and lessons

None.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
