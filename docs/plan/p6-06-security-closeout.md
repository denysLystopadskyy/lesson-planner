# Batch 6.6 — Data-layer security check and close-out

Phase 6 · [Plan home](README.md) · Prev: [6.5](p6-05-recovery-erasure.md) · Next: [4.3](p4-03-cutover-to-vercel.md)

**Merged** on 2026-12-08 in #97 (`39106ad`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p6-06-security-closeout.md`.

## Goal

The data layer is checked against the security review checklist on production,
the dependencies are current, and the records have no `TBD` without a date and
an owner. After this batch the teacher could move (batch 4.3).

## What landed

- **C1:** all 8 queries on `documents` and `document_versions` in
  `api/[...all].ts` carry the caller's `user_id`, made in one place from the
  token's `sub`. `api/documents-scope.test.ts` (12 tests) pins the count at 8.
- **C2, C4 and C5 on a preview** (2026-12-08, commit `c319c78`, 11 of 11 steps)
  and on a local build: user B cannot read or change A's rows; 262 144 bytes →
  200 and 262 145 → 413; after 51 saves of one key, 50 versions remain.
- **C3, the 5.4 checklist rows, on 2026-12-08:** 13 partly (forged tokens get
  401 live; the 403 for an address not on the allowlist was not run live); 14
  not run; 15 failed and was fixed the same day (DEF-033); 16 holds; 17 not run;
  20 passes; 21 partly (regions `fra1` and Frankfurt; the terms not read); 22
  passes (production held 0 documents and 0 versions).
- **C6:** the no-rate-limit decision holds; one reason is weaker (Vercel's
  firewall has rate-limit rules that need no code; not checked for Hobby).
- **C7:** `jose` 6.2.19, `hono` 4.13.24 and `@hono/node-server` 2.1.11
  (`a1fbc34`); `npm audit fix` in the lockfile (`4a9b828`): production
  dependencies 0 advisories, 21 left in dev tools and `@neondatabase/auth`'s
  chain (DEF-034). The shipped bundle did not change. Dependabot: 34 alerts on
  `main` at the first read.
- **C8:** 22 `TBD` lines and 15 open items, each with an owner and a date.
- **Writes done on 2026-12-08** (owner's yes): Organization plugin off (D2);
  `allow_localhost` off and the 25 per-deployment trusted origins deleted, 3
  left (D3); Dependabot alerts on (D5); five Neon preview branches of merged
  batches deleted (Neon is at 5 of 10 branches). For the preview run (W1 to
  W8): three branch-scoped Vercel variables; on the preview Neon branch, the
  webhook off, e-mail sign-up on and verification off; two test users. All was
  put back, except the three Vercel variables. D1 and D4 were accepted.
- Counts: `test:unit` 844, `test:e2e` 299 (292 pass; 7 known pixel failures).
  Seven seeded faults in `api/[...all].ts`, all caught.
- Test conditions: C1 queries scoped by `sub`, C2 two users on a preview, C3
  checklist rows 13–17 and 20–22, C4 the 256 KB limit, C5 the version cap, C6
  the no-rate-limit decision, C7 dependencies, C8 no `TBD` without a date and
  an owner.
- **Recorded on 2026-12-09 (owner, in chat, 2026-12-09):** the teacher moved
  her data into her account and confirmed it ([4.3](p4-03-cutover-to-vercel.md));
  sign-out was checked, so 5.4 row 17 passes; the owner signed in with Google
  on production, so D2 is checked. Production then held 3 documents from 2
  users (read 2026-12-09). The hub records the Phase 6 gate as met on
  2026-12-09.

## Decisions

- D1 to D5 (owner, 2026-12-08):
  [security-auth.md](../../.claude/context/security-auth.md), "Decided on
  2026-12-08". D1, the `readable-secret` flags, is an accepted exception, also
  in [deployment.md](../../.claude/context/deployment.md) and
  [backend.md](../../.claude/context/backend.md). D4: re-check DEF-034 when Neon
  ships `better-auth` 1.7.7 or later.
- **"One wildcard" for the trusted origins cannot be done:** Neon accepts a
  wildcard only as the whole leftmost label, so only `https://*.vercel.app`
  matches. The owner's condition for D3 (look for the integration setting
  first) was not met; the 25 were pruned anyway.

## Defects and lessons

- DEF-033 (the trusted-origin list, `allow_localhost`): fixed 2026-12-08.
- DEF-034 (21 advisories): accepted.
- DEF-035 (every preview copies production's auth webhook and auth variables):
  open. Re-rated high on 2026-12-09, and partly mitigated by
  [DEF-035a](def-035-skip-docs-previews.md) (#98).
- No lesson cites this batch.

## TDD log

| Step     | Commit    | Command                                      | Result                                                                                                                                  |
| -------- | --------- | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Red      | none      | n/a                                          | No Red row: no file under `app/`, `api/`, `db/` or `scripts/` changed except a test.                                                    |
| Test     | `b9d8fd0` | `npx vitest run api/documents-scope.test.ts` | _characterization test (testing.md §1.5); passes at once, so it is proven by seven seeded faults, below_                                |
| Green    | `a1fbc34` | `npm run test:unit`                          | _configuration only: `package.json` and the lockfile (`jose` 6.2.19, `hono` 4.13.24, `@hono/node-server` 2.1.11); 832 pass_             |
| Green    | `4a9b828` | `npm run test:unit` and `npm run test:e2e`   | _configuration only: the lockfile (`npm audit fix`, no `package.json` change); 844 unit pass, 292 end-to-end pass, 7 known pixel fails_ |
| Refactor | none      | n/a                                          | n/a                                                                                                                                     |

The configuration-only commits were checked with `npm ci`, the three
typechecks, `lint`, both suites, the lockfile hosts and a byte-identical bundle.
Seven seeded faults prove `b9d8fd0`, all caught: three queries each lose
their `user_id` predicate, the id comes from `email`, a ninth query is added,
`selectDocument` compares `user_id` to the key, and a `sql.raw` query is
added.

## Open after the merge

- 5.4 checklist rows still open: 13 (a valid token from an address not on the
  allowlist gets 403, live), 14 (Neon's session lifetime, read and recorded by
  the owner), 21 (the processors' terms, read and dated by the owner).
- The owner deletes the three branch-scoped Vercel variables in the dashboard
  (ids `DErY3JLBQNhUCj1m`, `f8epwoTBXzXFWV0t`, `axS2SYnXZFDUTI10`).
- Re-read the trusted origins on `production` (DEF-033), because the
  integration may add them again, and re-read the Dependabot count. Who: not
  named.
- The fix for DEF-035: `TBD` in security-auth.md. Owner.
- Re-check DEF-034 when `better-auth` reaches 1.7.7. Owner.
