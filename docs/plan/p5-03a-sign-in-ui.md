# Batch 5.3a — Sign-in UI, the account route, and a session for the suite

Phase 5 · [Plan home](README.md) · Prev: [5.2b](p5-02b-api-routing-and-rate-limit.md) · Next: [5.3](p5-03-sign-in-ui-account-route.md)

**Merged** on 2026-09-17 in #70 (`8673468`). Shortened on 2026-12-09; the full
page is `39106ad:docs/plan/p5-03a-sign-in-ui.md`.

## Goal

A "Sign in with Google" button, an account view at `#/account`, and sign-out
with a confirmation. Signed out, the planner is exactly what it was.

## What landed

- `#/account` in the `Route` union, `parseRoute` and `formatRoute`.
- `app/src/auth-client.ts` with no `baseURL` (same origin), `AccountView` and
  its CSS module, the account control in the banner, and sign-out that asks
  first (RP-07 §4).
- The `signedIn` fixture and `e2e/features/sign-in.spec.ts`, nine specs. No new
  `localStorage` key: the session was a cookie.
- Five defects the suite found: a blank header slot while the session loaded;
  a blank page at `#/account` when signed out; empty Google credentials;
  rate limiting with no client IP, which then throttled the suite (429); and
  the allowlist blocking the test-only path, fixed with the fake address
  `planner-e2e@example.test`.
- The bundle criterion was restated: `app/dist` holds no secret **value**.
  `BETTER_AUTH_SECRET` appears only as a getter name in a library shim that
  reads `{}`. The main chunk grew from about 231 KB to 258 KB.
- 198 end-to-end tests, 365 unit tests. The darwin pixel baselines were
  regenerated and proven; the Linux ones were committed in this pull request.

## Defects and lessons

- The page said "deployable: yes". That was wrong: on production every
  `/api/auth/` route answered 500, so the new button could only fail.
  Corrected in [5.3b](p5-03b-hide-unavailable-sign-in.md).

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
