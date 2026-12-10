# Batch 5.2 — Better Auth server: Google sign-in with an allowlist

Phase 5 · [Plan home](README.md) · Prev: [5.1](p5-01-neon-database-plumbing.md) · Next: [5.3](p5-03-sign-in-ui-account-route.md)

**Replaced** — done as [5.2a](p5-02a-better-auth.md) and
[5.2b](p5-02b-api-routing-and-rate-limit.md), then replaced by
[5.5](p5-05-switch-to-neon-auth.md) to [5.7](p5-07-neon-auth-client.md); see
the hub. Shortened on 2026-12-09; the full page is
`39106ad:docs/plan/p5-02-better-auth-google-allowlist.md`.

## Goal

Two people can sign in with Google, and nobody else can, enforced on the
server.

## What landed

- 5.2a built a self-run Better Auth server with the allowlist; 5.2b fixed its
  routing and its rate-limit table.
- 5.5 moved sign-in to Neon Auth, 5.6 made the allowlist a webhook, and 5.7
  removed the self-run server. The Google Cloud console tasks and the five
  Better Auth and Google variables on this page no longer apply.
- The page asked for `api/auth.ts`. There is no such file: every `.ts` under
  `api/` is a public function (lesson 28), and the entry may not import project
  TypeScript (lesson 31).

## Decisions

- Sign-in as it runs now:
  [security-auth.md](../../.claude/context/security-auth.md).

## Defects and lessons

None of its own; see 5.2a and 5.2b.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
