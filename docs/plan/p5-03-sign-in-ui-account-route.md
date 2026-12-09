# Batch 5.3 — Sign-in UI and the account route

Phase 5 · [Plan home](README.md) · Prev: [5.2](p5-02-better-auth-google-allowlist.md) · Next: [5.4](p5-04-security-review.md)

**Replaced** — done as [5.3a](p5-03a-sign-in-ui.md) and
[5.3b](p5-03b-hide-unavailable-sign-in.md); see the hub. Shortened on
2026-12-09; the full page is
`39106ad:docs/plan/p5-03-sign-in-ui-account-route.md`.

## Goal

A visible "Sign in with Google" button, an account view, and sign-out with a
confirmation. Signed out, the app is exactly the old app.

## What landed

- 5.3a: the `#/account` route, the header button, `app/src/auth-client.ts`, the
  account view, sign-out with a confirmation, the `signedIn` fixture and the
  specs (198 end-to-end tests, up from 189).
- 5.3b: no account control when the server cannot answer.
- The two items left on this page are closed: real Google sign-in on
  production happened on 2026-12-09 ([4.3](p4-03-cutover-to-vercel.md)), and
  the Linux pixel baselines were committed in #70 and replaced in later
  batches.

## Decisions

- The `#/account` route: [react-migration.md](../../.claude/context/react-migration.md).

## Defects and lessons

None of its own; see 5.3a and 5.3b.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
