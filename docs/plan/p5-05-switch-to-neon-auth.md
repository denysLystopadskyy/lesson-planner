# Batch 5.5 — Switch to Neon Auth, and park the self-run server

Phase 5 · [Plan home](README.md) · Prev: [5.4a](p5-04a-response-headers.md) · Next: [5.4](p5-04-security-review.md)

**Merged** on 2026-09-17 in #74 (`f7fc1de`). Shortened on 2026-12-09; the full
page is `39106ad:docs/plan/p5-05-switch-to-neon-auth.md`.

## Goal

Sign-in moves to Neon's Managed Better Auth (Neon Auth). The self-run server of
[5.2a](p5-02a-better-auth.md) and [5.3a](p5-03a-sign-in-ui.md) is parked, then
removed in [5.7](p5-07-neon-auth-client.md).

## What landed

- The decision and its costs. No application code changed.
- Checked in the Neon CLI: OAuth sign-ups cannot be restricted, but
  `user.before_create` is a blocking webhook event, so the allowlist can be a
  webhook in our API function ([5.6](p5-06-allowlist-webhook.md)).
- The open door closed: the e-mail/password provider disabled, with
  `--disable-sign-up true` as a second lock. The trusted domain set to
  `https://lesson-planner-lac.vercel.app`. `allow_localhost` stayed on; it was
  turned off on 2026-12-08 ([6.6](p6-06-security-closeout.md), D3).
- The Neon Auth configuration, which `neon.ts` cannot hold: provider
  `better_auth` on branch `br-polished-term-b1eassui`; Google through Neon's
  shared OAuth application; read back with `neon neon-auth status`.

## Decisions

- Neon Auth replaces RP-10's choice. The reason is delivery speed: Neon's
  shared Google application removes the Google Cloud console work
  (owner, 2026-09-17; [security-auth.md](../../.claude/context/security-auth.md)).
- The costs, recorded before building: the gate fires on creation only, so the
  API checks the allowlist on every request; a blocking webhook must fail
  closed and be idempotent; the session is a token from a third-party origin;
  the client SDK is `@neondatabase/auth@0.5.0-beta`; Neon Auth's settings leave
  the repository.

## Defects and lessons

- [Lesson 35](lessons-learned.md): moving auth to Neon broke the policy of
  [5.4a](p5-04a-response-headers.md).

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
