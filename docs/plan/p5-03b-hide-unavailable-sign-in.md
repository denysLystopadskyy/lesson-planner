# Batch 5.3b — A button that could only fail

Phase 5 · [Plan home](README.md) · Prev: [5.3a](p5-03a-sign-in-ui.md) · Next: [5.4](p5-04-security-review.md)

**Merged** on 2026-09-17 in #71 (`19ff721`); the production result was recorded
in #73. Shortened on 2026-12-09; the full page is
`39106ad:docs/plan/p5-03b-hide-unavailable-sign-in.md`.

## Goal

The app shows no sign-in control when the server cannot honour it.

## What landed

- After [5.3a](p5-03a-sign-in-ui.md), production showed a "Sign in with
  Google" button, and `/api/auth/sign-in/social` and `/api/auth/get-session`
  answered 500: the Neon database had no tables.
- `useSession` exposes `isUnavailable`, from the error the session request
  already reports. When auth is unavailable the banner renders no account
  control.
- `GET /api/health` gained `auth`: `ready`, `no-schema`, `no-database` or
  `error`, checked with `to_regclass`. `db: "ok"` alone was green against an
  empty database.
- Tests: `authHealth` by equivalence partitioning, with a new helper
  `createBarePgliteDb`; an end-to-end spec where every `/api/auth/**` request
  answers 500. 368 unit tests, 199 end-to-end tests.
- Production at `19ff721`: `auth: "no-schema"`, and no `.account-button`. A
  sub-second flash of the control remains before the 500 arrives.

## Decisions

- A control belongs on a deployment only when the deployment can honour it.

## Defects and lessons

None recorded beyond the correction of 5.3a.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
