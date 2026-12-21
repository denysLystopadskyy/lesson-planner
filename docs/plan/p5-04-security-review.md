# Batch 5.4 — Security review I: secrets, deployment, the Google OAuth flow

Phase 5 · [Plan home](README.md) · Prev: [5.3](p5-03-sign-in-ui-account-route.md) · Next: [5.9](p5-09-review-and-records.md)

**Merged** on 2026-10-17 in #79 (`a003ce0`); rows were first written in #73
and #76. Shortened on 2026-12-09; the full page, with the evidence for every
row, is `39106ad:docs/plan/p5-04-security-review.md`.

## Goal

Before any of the teacher's data is stored on a server, a person checks every
row of the review checklist against the live system and writes down what they
saw. Every row got a result.

## What landed

| #   | Check                                                         | Result                                                                                                                                  |
| --- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Secrets on Vercel are Sensitive; no secret has a `VITE_` name | Partly — owner. The `VITE_` half passes. Delete the five dead Better Auth and Google variables.                                         |
| 2   | `.env.local` ignored; no secret ever in git history           | Pass                                                                                                                                    |
| 3   | Each GitHub Actions secret is named with its consumer         | Fail — `NEON_API_KEY` exists and no workflow uses it. Owner.                                                                            |
| 4   | Rotation procedure written                                    | Pass — below                                                                                                                            |
| 5   | Previews need Vercel Authentication; bypass secret scoped     | Pass — previews answer 302 to `vercel.com/sso-api`; no bypass secret existed. 2026-10-17: [4.3b](p4-03b-deployment-probe.md) names one. |
| 6   | A red suite cannot publish                                    | Fail — `main` is not protected. Owner.                                                                                                  |
| 7   | Node 24 agrees everywhere                                     | Pass                                                                                                                                    |
| 8   | Lockfile; `npm audit` recorded; Dependabot alerts on          | Partly — Dependabot was off. Turned on 2026-12-08 ([6.6](p6-06-security-closeout.md), D5).                                              |
| 9   | MFA on the Vercel, Neon and GitHub accounts                   | Owner — not readable from here                                                                                                          |
| 10  | Redirect URIs                                                 | Rewritten — Neon's shared OAuth application, no redirect URI of ours. Superseded 2026-11-15 (security-auth.md).                         |
| 11  | `state` and PKCE in the authorization request                 | Pass — `code_challenge_method=S256`                                                                                                     |
| 12  | Scopes `openid`, `email`, `profile` only                      | Pass                                                                                                                                    |
| 13  | Allowlist enforced on creation and on every request           | Partly — creation proven 2026-09-17 by a real `user.before_create` call ([5.6](p5-06-allowlist-webhook.md))                             |
| 14  | Session transport, lifetime and storage                       | Rewritten — Neon's. Owner reads the lifetime defaults.                                                                                  |
| 15  | Trusted origins list only our origins                         | Partly — the list grew per deployment. Pruned 2026-12-08 (6.6, D3).                                                                     |
| 16  | Rate limiting on sign-in                                      | Rewritten — Neon's                                                                                                                      |
| 17  | Sign-out invalidates the session                              | **Pass, 2026-12-09** (owner, in chat): checked at the teacher's first real sign-in ([4.3](p4-03-cutover-to-vercel.md))                  |
| 18  | HSTS, `nosniff`, `Referrer-Policy` on `/` and `/api/health`   | Pass — read at `36b27e5`. Read `x-vercel-cache` when repeating.                                                                         |
| 19  | Content-Security-Policy decided                               | Pass — set; `connect-src` gained `https://*.neon.tech` in [5.7](p5-07-neon-auth-client.md)                                              |
| 20  | Runtime logs hold no e-mail, token or template text           | Pass — two hours read 2026-09-17                                                                                                        |
| 21  | Processors, regions and agreements                            | Partly — regions verified (`fra1`, Frankfurt). Nothing to "accept": the DPAs apply from signup. Owner reads them.                       |
| 22  | Only the listed account data is stored                        | Pass — `neon_auth.user` columns listed; no planner data on a server then                                                                |
| 23  | Non-sensitive env vars; account recovery path written         | Partly — owner: delete the dead variables, write the recovery path                                                                      |

**Check 6, checked again on 2026-12-21** ([#101](https://github.com/denysLystopadskyy/lesson-planner/issues/101), [the record](https://github.com/denysLystopadskyy/lesson-planner/issues/101#issuecomment-7918563205)):
`main` now has classic branch protection that binds administrators and
requires one job, `checks`, so a pull request needs it green to merge. It was
set at 16:12 UTC with `checks` and `tdd-evidence`, and changed at 16:37 UTC to
`checks` only (owner, in chat: "Checks only"; [the record](https://github.com/denysLystopadskyy/lesson-planner/issues/101#issuecomment-7919318164)), because
`tdd-evidence` fails a revert. **Seen:** pull request #164, with its `checks`
job still running, was "blocked" under both settings, and #159, with `checks`
green, stayed "clean". **Not shown:** a pull request with a red `checks` job
was not tried, no revert pull request was opened, and Dependabot's pull
requests are not verified. The row above is the
earlier result and is left as it was.

**Rotating a credential.** The database password: reset in the Neon console,
redeploy, check `db: "ok"`. `ALLOWED_EMAILS`: edit on Vercel, redeploy, test a
refused sign-up and an allowed one. `NEON_AUTH_BASE_URL` / `VITE_NEON_AUTH_URL`:
read `neon neon-auth status`, set both, redeploy. `NEON_API_KEY`: first find
out whether anything needs it. `VERCEL_AUTOMATION_BYPASS_SECRET`: revoke and
regenerate on the Deployment Protection card, replace it in `.env.local`, check
with `npm run probe:deployment`.

## Decisions

- No batch that stores her data on a server starts before every row has a
  result. Rows 3 and 6 did not block Phase 6. Rules:
  [security-auth.md](../../.claude/context/security-auth.md).

## Defects and lessons

- [Lesson 34](lessons-learned.md) (row 18: the edge served the previous
  deployment). [Lesson 35](lessons-learned.md) (row 19).

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).

## Open after the merge

- Rows **1, 3, 9 and 23** (owner): Sensitive flags and the dead variables,
  `NEON_API_KEY`, MFA, the account recovery path.
- Row **13**: a valid token from an address not on the allowlist gets 403,
  live. Row **14**: the session lifetime. Row **21**: the processors' terms.
  Owner.
- Row **6**: the CI gate, `TBD` in
  [deployment.md](../../.claude/context/deployment.md). Owner.
