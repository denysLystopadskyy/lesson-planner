# Batch 6.6 — Data-layer security check and close-out

Phase 6 · [Plan home](README.md) · Prev: [6.5](p6-05-recovery-erasure.md) · Next: [4.3](p4-03-cutover-to-vercel.md)

**Run on 2026-12-08. Reviewed; the pull request is open, not merged.**
Planned in batch 6.0 on 2026-11-16; this is the old batch 6.5, re-pointed at
server-first. Test conditions C1, C2, C4, C5, C6 and C8 pass, C7 passes with
Dependabot read once, and C3 is partly done: rows 13, 14, 17 and 21 are partly
or not run, because they need a real second account, a real sign-in or the
owner's reading. C2, C4 and C5 ran on a local build and on a preview. The owner
answered the five decisions on 2026-12-08 and they are carried out (D1 and D4
accepted; D2, D3 and D5 done by the orchestrator session). **Open after the
merge:** the owner's real Google sign-in on production (D2); a re-read of the
trusted origins and of the Dependabot count; deleting three branch-scoped
Vercel variables in the dashboard; and the teacher's confirmation in 4.3.

## Goal

The data layer is checked against the security review checklist on production,
the dependencies are current, and the records have no `TBD` without a date and
an owner. After this batch the teacher can move (batch 4.3).

## Test basis

- The plan section "Batch 6.6" in
  [the Phase 6 plan](../superpowers/plans/2026-11-15-phase-6-server-first.md).
- The checklist of [5.4](p5-04-security-review.md), rows 13 to 17 and 20 to 22.
- [security-auth.md](../../.claude/context/security-auth.md), section "Decided
  on 2026-11-15", including its open findings: the Vercel `readable-secret`
  flags, the Organization plugin, the per-deployment trusted origins, the
  no-rate-limit decision.
- The API from [6.1](p6-01-documents-api.md).

## Product risks

| Risk | Likelihood | Impact | Risk level | Effect on testing                                                                           |
| ---- | ---------- | ------ | ---------- | ------------------------------------------------------------------------------------------- |
| R6   | 2–3        | 3      | 6–9 high   | Read every documents query; run the two-user test on a preview; a person checks production. |
| R5   | TBD        | TBD    | TBD        | The allowlist on every request is re-checked (row 13).                                      |

R5's rating is the owner's (testing.md §1.8, `TBD`, owner, raised 2026-10-17).
Until it is given, row 13 is treated as for a high risk.

## Entry criteria

- [x] Batches 6.1 to 6.5 are merged. This is the last batch before the cutover.
      Production reported commit `cf6a30d` (batch 6.5), `db: ok`, `auth: ready`
      on 2026-12-08.
- [x] The test basis above is written down (it is).
- [x] This batch can pass its own exit criteria with only what it ships. It
      reads the live system, so it needs production and a preview. **Met after
      the owner's approvals:** production was readable; a preview with two
      users needed writes that the owner approved on 2026-12-08 (Results, "The
      preview run"), and C2, C4 and C5 ran on it.

## Test conditions

| ID  | Test condition                        | Test level         | Test type                        | Technique               | Coverage items                                                                 | File                   |
| --- | ------------------------------------- | ------------------ | -------------------------------- | ----------------------- | ------------------------------------------------------------------------------ | ---------------------- |
| C1  | Queries are scoped by `sub`           | static testing     | non-functional, security, review | checklist               | every documents query in `api/[...all].ts` carries `WHERE user_id = …`         | `api/[...all].ts`      |
| C2  | Two users on a preview                | system integration | functional, security             | scenario-based          | two test tokens: B cannot read or change A's rows                              | this page, Results     |
| C3  | Checklist rows 13–17 and 20–22        | system integration | non-functional, security         | checklist               | 8 rows of the 5.4 checklist, each with a result and evidence on production     | this page, Results     |
| C4  | The 256 KB limit holds                | system integration | non-functional, security         | boundary value analysis | a body just over 262 144 bytes → 413 on a preview                              | this page, Results     |
| C5  | The version cap holds                 | system integration | functional                       | boundary value analysis | after 51 saves of one key, 50 previous versions remain                         | this page, Results     |
| C6  | The no-rate-limit decision is re-read | static testing     | non-functional, security, review | checklist               | the reasons in security-auth.md still hold                                     | `security-auth.md`     |
| C7  | Dependencies are current              | static testing     | non-functional, tool-based       | checklist               | `npm audit`; Dependabot; `@neondatabase/auth` and `jose` at their latest patch | `package.json`         |
| C8  | No `TBD` without a date and an owner  | static testing     | non-functional, review           | checklist               | every `TBD` in the context files                                               | `.claude/context/*.md` |

Also decided here: the Vercel `readable-secret` finding (record or setting), the
review of Neon Auth's Organization plugin, and the replacement of the
per-deployment trusted origins with one wildcard. **The wildcard cannot be
done as planned** (Results, decision D3).

## Tasks

- [x] Load the skills named in CLAUDE.md. `istqb-foundation-level`,
      `istqb-advanced-level-test-analyst` and `superpowers:test-driven-development`
      were all available and loaded.
- [x] Read every documents query (C1). One new guard test keeps it true.
- [x] Run the two-user test on a preview with two test tokens. Done on
      2026-12-08, after the owner's writes (Results, "The preview run"), and
      locally over HTTP before that (Results, C2).
- [x] Check the 256 KB limit and the version cap on a preview. Done on
      2026-12-08 (Results, C4 and C5, and "The preview run").
- [ ] Re-check rows 13 to 17 and 20 to 22 of the 5.4 checklist on production;
      record each result. Done for 15, 16, 20 and 22, and for part of 13.
      Rows 14 and 17, the live half of 13 and the reading half of 21 are not
      run (Results, C3).
- [x] Re-read the no-rate-limit decision (C6).
- [x] Run `npm audit`; check Dependabot; update `@neondatabase/auth` and `jose`
      to their latest patch (C7). Dependabot alerts were **disabled** at first;
      the owner turned them on (2026-12-08) and the first read is in Results.
      `@neondatabase/auth` has no later patch.
- [x] Decide the `readable-secret` finding; review the Organization plugin;
      replace the per-deployment origins with one wildcard (owner's yes in chat
      for any Neon or Vercel write). The owner answered on 2026-12-08. D1 and
      D4 are accepted; D2, D3 and D5 are done on 2026-12-08 (Results, "Writes
      done"). The wildcard cannot be done (D3). **Still owed:** a real owner
      Google sign-in on production, to check D2.
- [x] Close-out: no `TBD` without a date and an owner (C8); update the
      CLAUDE.md description and the phase line; the hub's Phase 6 gate status.
      The gate itself is **not ticked**: it needs the teacher's confirmation in
      4.3 and rows 13, 14, 17 and 21 of the 5.4 checklist.
- [x] Open the pull request. This batch is the review, so it has no separate
      review session.

## TDD log

This batch changes no production code. It adds one test and changes the lockfile
and `package.json`. `scripts/check-tdd-evidence.mjs` passes when no production
code changed; the named exceptions are recorded here instead.

| Step     | Commit    | Command                                      | Result                                                                                                                                  |
| -------- | --------- | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Red      | none      | n/a                                          | No Red row: no file under `app/`, `api/`, `db/` or `scripts/` changed except a test.                                                    |
| Test     | `b9d8fd0` | `npx vitest run api/documents-scope.test.ts` | _characterization test (testing.md §1.5); passes at once, so it is proven by seven seeded faults, below_                                |
| Green    | `a1fbc34` | `npm run test:unit`                          | _configuration only: `package.json` and the lockfile (`jose` 6.2.19, `hono` 4.13.24, `@hono/node-server` 2.1.11); 832 pass_             |
| Green    | `4a9b828` | `npm run test:unit` and `npm run test:e2e`   | _configuration only: the lockfile (`npm audit fix`, no `package.json` change); 844 unit pass, 292 end-to-end pass, 7 known pixel fails_ |
| Refactor | none      | n/a                                          | n/a                                                                                                                                     |

**How the configuration-only commits were checked** (testing.md §1.5 asks for
this): `npm ci` from the changed lockfile; the three typechecks, `lint`,
`test:unit` and `test:e2e`; the `resolved` host of every changed lockfile entry
is `registry.npmjs.org`; and the built app bundle has the same file name and
size (`index-CRgCtlVF.js`, 261.59 kB) before and after, so the Pages app is
byte-identical (the sign-in build is, too: Results, C7). The API entry is covered by `api/deployed-entry.test.ts` in the
unit run.

## Acceptance criteria

- [ ] **Given** the checklist rows 13 to 17 and 20 to 22, **when** the batch
      closes, **then** each has a dated result and evidence. **Not met:** rows
      14 and 17 are not run, and rows 13 and 21 have a half that is not run.
      Each says so, with the reason, in Results.
- [x] **Given** two accounts on a preview, **when** one reads or changes the
      other's documents, **then** the API refuses. **Met** on the preview on
      2026-12-08 (Results, "The preview run"), on a local build over HTTP, and
      by `api/documents.test.ts` (C3).
- [x] **Given** the context files, **when** a reader looks for a `TBD`, **then**
      each has a date and an owner (Results, C8).
- [ ] **Given** Phase 6, **when** the gates are read, **then** RP-09 AC 18, 19
      and 21 are green specs, the remote-mode no-localStorage check is green,
      and the drills are recorded. **The specs are green** (Results, "Phase 6
      gate"). The gate as a whole stays open: it also needs the teacher's
      confirmation in 4.3. The owner's decisions are answered and carried out.

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI. Local run: see Counts.
      CI is the owner's check on the pull request.
- [ ] Coverage: covered coverage items ÷ identified coverage items, by
      condition. C1: 8 of 8 queries. C3: 4 of 8 rows done (15, 16, 20, 22), 4
      partly or not run (13, 14, 17, 21). C6: 2 of 2 re-read (no rate limit;
      the 15-minute token). C7: 4 of 4 checks (audit, `jose`,
      `@neondatabase/auth`, Dependabot read once). C8: 15 of 15 open items, see
      C8. C2, C4 and C5: 3 of 3 on a preview (2026-12-08) and locally. **Not
      met as a whole:** C3 is partly done, so this box stays open.
- [x] The TDD log is complete, or names its exception.
- [x] Every new anomaly has a DEF row or an explanation on this page. DEF-033,
      DEF-034 and DEF-035 are new.
- [x] Counts: see Counts.

## Confirmation and regression testing

Impact analysis: dependency updates can break the build or the entry, so the
whole suite and `api/deployed-entry.test.ts` ran again after each of the two
dependency commits. The unit suite and the end-to-end suite gave the same
results before and after, and the app bundle is byte-identical (Pages and sign-in builds).

Confirmation testing is not needed: this batch fixes no defect that has a
`test.fixme`.

## Fault seeding

The batch changes no documents query. It adds a guard test, which cannot fail
first, so it is proven by faults put in on purpose in `api/[...all].ts`. Each
fault was put in alone, the test was run, and the file was restored (`git
checkout`; `git status` was clean after each). Seven faults, all caught. The
last two were added in the review round of 2026-12-08, one for each of the
rules "compares `user_id` to nothing but the caller's id" and "never builds a
query from raw text".

| Defect put in on purpose                                                      | Result                                                                                                             |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| the `update documents` query loses `user_id = ${userId} and`                  | **caught:** `query 5 has a caller predicate…` fails                                                                |
| the `GET /documents` query loses `where user_id = ${caller.userId}`           | **caught:** `query 2 has a caller predicate…` fails                                                                |
| the version copy (`insert into document_versions … select`) loses its `where` | **caught:** `query 4 has a caller predicate…` fails                                                                |
| the user id is made from `user.email` instead of `user.sub`                   | **caught:** `is made in one place, from the token's sub` fails                                                     |
| a ninth query, `select * from documents`, is added                            | **caught:** `finds every query on the two tables` fails (the count is 9, not 8), and query 7 fails                 |
| `selectDocument` compares `user_id = ${key}` (the key, not the caller)        | **caught:** `compares user_id to nothing but the caller's id` fails, and so does `query 1 has a caller predicate…` |
| a `sql.raw(\`select * from documents\`)` is added                             | **caught:** `never builds a query from raw text that names the tables` fails                                       |

## Results

Run on 2026-12-08 on the maintainer's Mac, from commit `cf6a30d` plus this
branch. Production is `https://lesson-planner-lac.vercel.app`. Neon project
"Lesson Planner", branch `production`. Every Neon and Vercel call in this batch
was a read until the owner's answers; the writes made afterwards are listed in
"Writes done" below, with who made each. Every SQL statement was a count or a
column list. **No document body and no row of `neon_auth.user` was read. No
secret value was decrypted or printed.**

### Summary

| ID  | Result                       | Notes                                                                                             |
| --- | ---------------------------- | ------------------------------------------------------------------------------------------------- |
| C1  | **Pass**                     | 8 of 8 queries scoped; a guard test now keeps it true                                             |
| C2  | **Pass (local and preview)** | Local HTTP run 6 of 6 steps; preview run 7 of 7 steps, 2026-12-08                                 |
| C3  | **Partly**                   | Rows 15, 16, 20, 22 done (15 failed, fixed 2026-12-08, DEF-033). 13, 14, 17, 21 partly or not run |
| C4  | **Pass (local and preview)** | 2 of 2 steps: 262 144 bytes → 200; 262 145 bytes → 413, on a local build and on the preview       |
| C5  | **Pass (local and preview)** | 2 of 2 steps: 51 further saves of one key leave 50 versions, on a local build and the preview     |
| C6  | **Holds, with one change**   | Reasons re-read; one reason is weaker than recorded (see C6)                                      |
| C7  | **Pass**                     | Audit run and fixed where non-breaking; Dependabot on since 2026-12-08, first read recorded       |
| C8  | **Pass**                     | 22 `TBD` lines, 15 open items; each has a date and an owner now                                   |

### C1 — every documents query is scoped (static)

Read on 2026-12-08. The file holds 9 `sql` templates. One is `select 1` (the
health check). **8 touch `documents` or `document_versions`.** No other file
touches the tables: `db/` holds the schema, the migration and one runbook
(`db/runbooks/restore-document-version.sql`: each statement is scoped to `'{{SUB}}'` — the `update` through `d.user_id = '{{SUB}}'` and `v.user_id = d.user_id` — checked in 6.5), and `scripts/test-tokens.mjs` only names
the tables in a comment.

| #   | Where (`api/[...all].ts`)     | Statement                                    | How it is scoped                                                             |
| --- | ----------------------------- | -------------------------------------------- | ---------------------------------------------------------------------------- |
| 1   | `selectDocument`, line 638    | `select … from documents`                    | `where user_id = ${userId} and key = ${key}`                                 |
| 2   | `GET /documents`, line 653    | `select … from documents`                    | `where user_id = ${caller.userId}`                                           |
| 3   | `saveDocument`, line 703      | `insert into documents`                      | **no `WHERE`:** `user_id` is the first value, `${userId}`                    |
| 4   | `saveDocument`, line 722      | `insert into document_versions … select`     | copies `user_id` from `from documents where user_id = ${userId} and key = …` |
| 5   | `saveDocument`, line 729      | `update documents`                           | `where user_id = ${userId} and key = ${key}`                                 |
| 6   | `saveDocument`, line 740      | `delete from document_versions` (+ subquery) | `user_id = ${userId}` in the delete **and** in the subquery                  |
| 7   | `DELETE /documents`, line 857 | `delete from document_versions`              | `where user_id = ${caller.userId}`                                           |
| 8   | `DELETE /documents`, line 864 | `delete from documents`                      | `where user_id = ${caller.userId}`                                           |

Where the id comes from: `userId` is made in one place, `identify()`, as
`userId: user.sub`, and only after the token, the issuer, the audience and the
allowlist have passed. No route reads a user id from the path, the query string
or the body. There is no admin route and no user listing.

The new test `api/documents-scope.test.ts` (12 tests) runs this checklist on
every build. It pins the count at 8, so a new query makes the build fail until
someone reads the file. It checks the text of the source; it does not run the
queries. `api/documents.test.ts` runs them (C3 isolation, 6.1 and 6.5).

### C2, C4, C5 — local run, over HTTP (before the preview run)

Run on 2026-12-08 against `npm run serve` (the built app, the real API entry and
an in-process PGlite database), with two tokens from the local test mint
(`scripts/test-tokens.mjs`, off whenever `DATABASE_URL` is set). Both addresses
were on the allowlist. The server was stopped after the run. This is the same
code as production, with a different database and a local key set, so it is
**evidence for the logic, not for the deployment.**

| Step                                                                     | Result                                        |
| ------------------------------------------------------------------------ | --------------------------------------------- |
| C2: A creates `template`                                                 | 200                                           |
| C2: B reads                                                              | `template: null` (none of A's rows)           |
| C2: B saves `template` with **A's** `updatedAt` as base                  | 409, and `document: null` (A's row not shown) |
| C2: A reads again                                                        | unchanged, same `updatedAt`                   |
| C2: B erases B's account                                                 | `deleted: 0 documents, 0 versions`            |
| C2: A reads again                                                        | A's row still there                           |
| C4: a body of exactly 262 144 bytes                                      | 200                                           |
| C4: a body of 262 145 bytes                                              | **413**                                       |
| C5: 51 further saves of one key (each with the last `updatedAt` as base) | all 200                                       |
| C5: versions kept for that key, counted by the erasure answer            | **50** (and 1 document)                       |

**Run on the preview as well**, on 2026-12-08 (below, "The preview run"): all
11 steps passed, so the difference between the local setup and a deployment
(the database, the key set, the Vercel body handling) is now checked, too. The
body limit is 262 144 bytes and Vercel's own limit is 4.5 MB, so Vercel cannot
refuse first.

### C3 — checklist rows on production, 2026-12-08

| Row | Result                                | Evidence, or why not run                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 13  | **Partly**                            | Live, three `GET /api/documents` requests to production: no token → `401 no token`; a token signed by a **fresh key** with the right issuer and audience → `401 invalid token`; a malformed token → `401 invalid token`. So a forged token is refused by the live key check. **Not run live:** a valid token from an address that is not on the allowlist → 403. It needs a real second account; `api/documents.test.ts` covers it (`not listed: 403 on GET and PUT`).                                                                                                                                                                            |
| 14  | **Not run**                           | Neon's session lifetime and refresh defaults are Neon's, and the page asks the owner to read and record them. Not read here. For scale: `neon_auth.session` holds 2 rows.                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 15  | **Fail → fixed 2026-12-08 (DEF-033)** | **Read on 2026-12-08, before the fix:** the trusted-origin list had **28 entries**: 3 stable ones (`lesson-planner-lac`, `lesson-planner-denys13` and `lesson-planner-git-main-denys13`, all on `vercel.app`) and 25 per-deployment URLs (`lesson-planner-<hash>-denys13.vercel.app`). On 2026-09-17 it had 10. All are under this team's project, so an outsider cannot claim one, but the list cannot be audited. `allow_localhost` was **on** for production. **Fixed the same day (D3):** 25 entries deleted, 3 left, `allow_localhost` off. **Re-read after the next production deployment**, because the integration may add origins again. |
| 16  | **Holds** (see C6)                    | Sign-in rate limiting is Neon's. Not configurable or observable from here.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 17  | **Not run**                           | Sign-out invalidation needs a real session; this batch has none. Check it during the teacher's first real sign-in (4.3). A token already issued is not revoked by sign-out and lives up to 15 minutes (recorded, accepted; see C6).                                                                                                                                                                                                                                                                                                                                                                                                               |
| 20  | **Pass (a spot check)**               | Hobby keeps runtime logs for one hour. The 45 minutes read held one record: the `pg` SSL deprecation warning on `/api/health`. No address, no token, no template text. **Also by code:** `api/[...all].ts` has no `console.*` call, so the entry writes no log line of its own.                                                                                                                                                                                                                                                                                                                                                                   |
| 21  | **Partly**                            | Regions: the function reports `fra1`; the Neon project is `aws-eu-central-1` (Frankfurt). **Reading** Neon's and Vercel's terms and subprocessor lists, and recording the date, is the owner's. Not done.                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 22  | **Pass**                              | `neon_auth.user` holds the same 11 columns as in 5.4. Phase 6 adds `public.documents` (`user_id, key, body, schema_version, updated_at`) and `public.document_versions` (`id, user_id, key, body, schema_version, updated_at, saved_at`). Counts on `production`: 1 user, 1 account, 2 sessions, **0 documents, 0 versions**, 0 organizations, 0 members, 0 invitations. Nothing else is stored.                                                                                                                                                                                                                                                  |

### C6 — the no-rate-limit decision, re-read

The decision (security-auth.md): "No rate limit in code. Only allowlisted people
get past the first check, and Vercel Hobby has no shared state for a counter."
It **still holds**, with one reason weaker than recorded.

- **Holds:** `identify()` runs first on all three documents routes, before any
  body is read and before any database call. A request with no token, or a bad
  one, costs one token check and no database work. The live checks in row 13
  show this. An unknown key id makes `jose` fetch Neon's key set again, but not
  more than once every 30 seconds per instance (its default cooldown, read in
  `node_modules/jose`).
- **Holds:** the people who can reach the database are the allowlisted
  accounts, and the Neon plan has its own compute and storage limits.
- **Weaker than recorded:** "Vercel Hobby has no shared state for a counter" is
  about a counter _in code_. Vercel's firewall has rate-limit rules that need no
  code (Vercel documentation, read 2026-12-08). **Whether the Hobby plan
  includes one was not checked here**, and the firewall configuration was not
  read. This is a cheap option for the owner if flooding ever matters. The
  residual risk is a flood of unauthenticated requests using up the Hobby
  plan's function invocations: an availability risk, not a data risk.
- **Also re-read — the 15-minute token** that sign-out does not revoke: it
  still holds for one trusted user. The 5.4 row 17 check during the first real
  sign-in will show what Neon does on sign-out.

### C7 — dependencies

`npm audit` on 2026-12-08 found **29** advisories (2 critical, 7 high). Two
commits changed that.

| Step                               | Commit    | Result                                                                                                                                                       |
| ---------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `jose` 6.2.17 → **6.2.19**         | `a1fbc34` | The latest patch of 6.2. 6.3.0 is a minor release and was left alone.                                                                                        |
| `hono` 4.13.8 → **4.13.24**        | `a1fbc34` | Fixes six advisories that audit lists for `hono`. This is the runtime. 5.0.0 was **not** taken (a major release).                                            |
| `@hono/node-server` 2.1.1 → 2.1.11 | `a1fbc34` | A direct dependency with an advisory.                                                                                                                        |
| `npm audit fix` (lockfile only)    | `4a9b828` | 27 → **21** advisories. **Production dependencies (`npm audit --omit=dev`): 1 critical (cross-spawn) → 0.** No `package.json` change. Bundle byte-identical. |

- **`@neondatabase/auth` stays at 0.5.0-beta.** It has no later patch: the next
  releases are 0.6.0-beta and 0.7.0-beta (npm audit marks 0.7.0-beta as a
  breaking change). **Trial, not shipped:** 0.7.0-beta passed `typecheck`,
  844 unit tests and the same 292 end-to-end tests (which run the sign-in
  build against a stubbed session), but the audit still lists 26 advisories,
  including the critical `better-auth` one, so it fixes nothing. The sign-in
  bundle was **not** compared. The trial was reverted.
- **The remaining 21 are all in dev tools or in `@neondatabase/auth`'s chain.**
  The 1 critical is `better-auth` (OAuth proxy, magic link and device login).
  The 4 high are `vite` (dev server and `launch-editor`), `zod`,
  `@neondatabase/auth` and `@neondatabase/auth-ui`. **What ships, read from
  the source map of the build that Vercel makes** (with
  `VITE_NEON_AUTH_URL` set; 589.77 kB): the browser bundle **does** hold
  `zod` 4.3.6 (76 files, below the fixed 4.6.6) and the `better-auth` 1.6.23
  **client** (33 files, including the `admin`, `email-otp`, `jwt`,
  `magic-link`, `organization` and `phone-number` client plugins). It holds
  **no** `oauth-proxy`, no `device-authorization` and no `drizzle` adapter
  code. So the `better-auth` advisories are about server code that Neon runs,
  and the one `zod` advisory (memory use when validating oversized arrays) is
  in the browser, where it could only be reached by data that Neon's server
  sends. Judged low; not proven unreachable. The Pages build, which has no
  sign-in (the teacher's build today), holds none of this (261.59 kB).
  Recorded as DEF-034.
- **The shipped bundle did not change.** With sign-in on, the JavaScript built
  at `cf6a30d` and at this branch's head has the same SHA-256 (`19ebf6d9…`).
  The Pages build has the same file name and size (`index-CRgCtlVF.js`)
  before and after.
- **Dependabot: first read after it was turned on.** At first `gh api
…/dependabot/alerts` answered 403, _"Dependabot alerts are disabled for this
  repository."_ The owner turned them on on 2026-12-08. The first read and what
  this branch fixes are in "Writes done and not done" below.

### C8 — no `TBD` without a date and an owner

The rule used (the page does not define it, so this is recorded): an open `TBD`
names **its owner** and **the date it was raised**, and, where the records
already say so, **the batch that needs the answer**. A due date was **not
invented**; where none is recorded, the line says so. This is the owner's rule
to confirm.

`grep -n TBD .claude/context/*.md` finds **22 lines** after this batch's edits
(counted again after the review round of 2026-12-08, which moved D1 to D5 out
of the `TBD` list and added one item). The lines were classified one by one.
There are **15 open items** (the 90-day question is listed in both backend.md
and security-auth.md, and counted in both): 2 in agentic-setup.md, 5 in
deployment.md, 2 in backend.md, 4 in security-auth.md (the DPA date, retention,
the 90-day question, and the fix for DEF-035) and 2 in testing.md (the
comment-only change, and the ratings of R1, R2, R5 and R7). **Each has an owner
and the date it was raised.** A `needed by` is given only where the records name a batch or
a phase (the five Phase 4 items, the comment-only change, and D1 to D3, which
this batch's goal ties to 4.3). No answer was decided or guessed. The five findings that this
page carries (D1 to D5) were `TBD — owner`; the owner answered them on
2026-12-08 (see the decisions below). security-auth.md records them in its
section "Decided on 2026-12-08", and they are no longer in its `TBD` list.

### Owner decisions (answered on 2026-12-08)

The orchestrator session relayed the owner's answers on 2026-12-08, quoted from
its chat. The recommendations below are the ones the owner was asked about.

| #   | Decision                                               | Owner's answer (2026-12-08)                                                 | State                                                                                                                                 |
| --- | ------------------------------------------------------ | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | the `readable-secret` flags                            | "Accept both (Recommended)": change the record, not the setting             | **Done:** recorded as an accepted exception, with its reason and the date, in security-auth.md, deployment.md and backend.md          |
| D2  | Organization plugin                                    | off                                                                         | **Done 2026-12-08** (organization plugin `enabled: false`). A real owner Google sign-in on production is **still owed**               |
| D3  | `allow_localhost`; prune the 25 per-deployment origins | off; prune the 25, after looking for the integration setting                | **Done 2026-12-08** (`allow_localhost: false`; the list holds the 3 stable origins). **The owner's condition was not met:** see below |
| D4  | `@neondatabase/auth` advisories                        | "Accept both (Recommended)": re-check when Neon ships `better-auth` ≥ 1.7.7 | **Done:** recorded in security-auth.md and DEF-034                                                                                    |
| D5  | Dependabot alerts                                      | on                                                                          | **Done 2026-12-08** (alerts on; the API answers 204)                                                                                  |

**D1 — the Vercel `readable-secret` flags.** _Observed (reads only):_ the
flag is on `DATABASE_URL` and `DATABASE_URL_UNPOOLED` for Production and for
every branch-scoped Preview copy, and on `NEON_AUTH_BASE_URL`. These three have
the type `encrypted`, not `sensitive`. The database pair is **created and
refreshed by the Neon integration** (each has an integration id and the comment
"The Neon Postgres integration sets this environment variable automatically"),
not by hand. `NEON_AUTH_BASE_URL` was made by the owner with visibility
`config`. The `Development` copies of the database pair are not flagged. The
Vercel team has **one member**, the owner. No value was decrypted.
_Recommendation:_ **change the record, not the setting.** (a) `NEON_AUTH_BASE_URL`
is a public URL (its key set is public); the inventory already calls it
configuration. Record it as `config` and accept the flag. (b) The database pair
holds a real password. The integration owns them, and a new Preview copy is made
for every branch, so marking them Sensitive by hand would not last. With a
one-member team, "readable" means readable by the owner. Record the exception
and its reason. _If the owner prefers the strict rule,_ the one change worth
making is the **Production** pair, by hand in the dashboard, after checking that
the integration does not write them back. _Owner's call._

**D2 — Neon Auth's Organization plugin.** _Observed:_ it is **on**
(`organization_limit` 10, `membership_limit` 100, `creator_role` owner). No file
in `api/`, `app/src` or `scripts/` mentions an organization. The API reads two
claims only, `sub` and `email`. The organization, member and invitation tables
hold **0 rows**. _Recommendation:_ **turn it off.** It adds endpoints that any
signed-in user can call to create organizations, for a feature this app does not
use. The allowlist already limits who can sign in, so the risk is low, but the
plugin has no use. Turn it off on `production`, then sign in once to check that
nothing depended on it. _Write:_ `update_auth_plugins_organization`,
`enabled: false`, branch `production`. _Owner's call._

**D3 — the trusted origins ("one wildcard").** _Observed and read in Neon's
documentation (revision of 2026-11-20):_ a wildcard must be **the whole leftmost
label** of the host, so `https://lesson-planner-*-denys13.vercel.app` is
**rejected**. The only pattern that matches Vercel's generated hosts is
`https://*.vercel.app`, which trusts every site on Vercel, including other
people's. **The plan's "one wildcard" cannot be done.** _What adds the
per-deployment entries:_ the Neon–Vercel integration, most likely. Evidence from
2026-12-08: when this pull request's preview branch was made, its list held the
28 entries of `production` **plus two new ones**, the branch alias and the
first (cancelled) deployment URL of this pull request. Nobody added them by
hand. This is consistent with the integration adding each deployment's URL to
its branch's list; I did not read the integration's settings. If so, deleting
the 25 entries on `production` is **undone on the next production deployment**
unless the integration's behaviour is switched off, which is a setting in the
Vercel–Neon integration (owner). The list had 28 entries on the morning of 2026-12-08, before the fix (10 on 2026-09-17).
_Recommendation:_ (1) the owner looks for that integration setting first;
(2) then delete the 25 per-deployment entries and keep the three stable ones;
(3) if there is no such setting, accept the growth and prune on a schedule,
because every entry is under this team's project and an outsider cannot claim
one. A custom domain (deployment.md `TBD`) would let a real wildcard work.
Separately: **`allow_localhost` is on for production.** Neon's production
checklist says to turn it off, and 5.5 left it on until 5.7 decided. No decision
is recorded. _Recommendation:_ turn it off on `production`; keep it on for
preview branches. _Writes:_ `delete_auth_trusted_domain` ×25,
`update_auth_allow_localhost`. _Owner's call._

**D3, the owner's condition, as it happened.** The owner approved "D3: prune
25 origins" on a question that said "after first checking the Vercel–Neon
integration setting that keeps adding them". **The owner did not look.** This
session looked in Vercel's record of the Neon integration, and that record shows
only its scopes and projects: no such setting was found there (the setting may
exist in Neon's console, which this session did not read). The orchestrator then
pruned anyway, reading the approval as covering the prune. The owner was told
afterwards that the list may grow again. A preview branch's list gained its own
deployment URLs by itself during the preview run, so it probably does.

**D4 — `@neondatabase/auth` and the advisories in its chain (DEF-034).**
_Recommendation:_ **do nothing now.** The `better-auth` advisories are about
server code that Neon runs (its plugins are not in the bundle, only the client is); the one `zod` advisory
is in the browser bundle and could only be reached by data that Neon sends.
0.7.0-beta fixes none of them. Re-check when Neon publishes a release that
depends on `better-auth` 1.7.7 or later. _Owner's call._

**D5 — Dependabot alerts.** Turn them on (repository settings, owner).
_Recommendation:_ turn on alerts, not automatic pull requests, so a human reads
each one.

### The plan of writes, as first written

Everything in this table is a **write**. It is the plan as written in the
morning of 2026-12-08: the smallest set that makes C2, C4 and C5 run on this
pull request's preview, then the decisions. **What was done differs in three
places, and "The preview run" and "Writes done" below say what was done:** W3
was the webhook off, not repointed; W4 and W5 were the sign-up API with
verification off, not `create_auth_user` (which makes users without a
password); W7 was a Vercel share link, not the bypass secret.

**What a preview trusts (read on 2026-12-08, and it changes the list).** The
preview branch `preview/claude/p6-06-security-closeout`
(`br-red-moon-b1puqd0w`) was made by the integration, and it has **its own Neon
Auth**: the base URL ends `ep-steep-cherry-b1l7b79e…/neondb/auth`, not
production's `ep-blue-leaf-b1tc3hq3…`. But the Vercel variables
`NEON_AUTH_BASE_URL`, `VITE_NEON_AUTH_URL` and `ALLOWED_EMAILS` are each set
**once, for Preview and Production together, with no branch** (and are not
managed by the integration). So **this preview verifies tokens from
production's auth and checks production's allowlist**, and its sign-in button
talks to production's auth. Users made on the preview branch's own auth would
get 401. The two choices are:

- **Option P (recommended): branch-scoped overrides.** Three Vercel variables
  scoped to the git branch `claude/p6-06-security-closeout` point the preview
  at its own branch's auth and allowlist. **Nothing here writes to
  production's database or auth.**
- **Option Q: use production's auth.** Create the two test users in
  **production's** Neon Auth, and add their addresses to the shared
  `ALLOWED_EMAILS`, which is production's allowlist too. This **touches
  production** and is not recommended.

The preview branch also copied production's webhook URL
(`https://lesson-planner-lac.vercel.app/api/hooks/neon-auth`), so creating a
test user on the branch would ask **production** to allow the address.

| #   | Tool                                                                                                                                                                       | Target                                                                         | Values (no secrets)                                                                                                                                                                                       | Why                                                                                          |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| W1  | `create_project_env` (Vercel) ×3                                                                                                                                           | project `lesson-planner`, Preview, git branch `claude/p6-06-security-closeout` | `NEON_AUTH_BASE_URL` and `VITE_NEON_AUTH_URL` = the preview branch's auth URL (same form as production's current values, which I did not read); `ALLOWED_EMAILS` = the two test addresses and no real one | Points the preview at its own auth and allowlist (Option P).                                 |
| W2  | a redeploy of the preview (`create_deployment`, or a new commit)                                                                                                           | this pull request's preview                                                    | none                                                                                                                                                                                                      | Environment variables apply only to a new deployment.                                        |
| W3  | `update_auth_webhooks`                                                                                                                                                     | preview Neon branch `br-red-moon-b1puqd0w`                                     | `webhook_url` = the new preview deployment's `/api/hooks/neon-auth`                                                                                                                                       | Otherwise a new test user is checked against production.                                     |
| W4  | `update_auth_email_and_password`                                                                                                                                           | the same branch                                                                | `enabled: true`, sign-up off                                                                                                                                                                              | A script can then sign a test user in and get a token. Google sign-in needs a browser.       |
| W5  | `create_auth_user` ×2                                                                                                                                                      | the same branch                                                                | two addresses on `example.test`; passwords generated and kept out of the chat                                                                                                                             | User A and user B.                                                                           |
| W6  | the preview's own API (`PUT`, `DELETE`)                                                                                                                                    | the preview branch's database                                                  | test documents only, `template` and `settings` keys; one 262 145-byte body; 52 saves of one key                                                                                                           | This **is** C2, C4 and C5. It writes test rows to the preview branch, never to `production`. |
| W7  | none (a header)                                                                                                                                                            | Vercel Authentication on the preview                                           | the Protection Bypass header, from the owner's `VERCEL_AUTOMATION_BYPASS_SECRET`; I have no copy                                                                                                          | Previews sit behind Vercel Authentication.                                                   |
| W8  | clean-up: `delete_auth_user` ×2, `update_auth_webhooks`, `update_auth_email_and_password`; the three Vercel variables in the dashboard (the Vercel MCP has no delete tool) | the same targets                                                               | put back to what they were                                                                                                                                                                                | Leave nothing behind. The preview branch goes with the pull request branch.                  |
| D1  | the dashboard, or `edit_project_env`                                                                                                                                       | Production `DATABASE_URL`, `DATABASE_URL_UNPOOLED`                             | only if the owner picks the strict rule in D1                                                                                                                                                             | D1.                                                                                          |
| D2  | `update_auth_plugins_organization`                                                                                                                                         | `production`                                                                   | `enabled: false`                                                                                                                                                                                          | D2. **Done 2026-12-08.**                                                                     |
| D3  | `delete_auth_trusted_domain` ×25, `update_auth_allow_localhost`                                                                                                            | `production`                                                                   | the 25 per-deployment origins; `allow_localhost: false`                                                                                                                                                   | D3. `allow_localhost` **done 2026-12-08**; origins: see below.                               |
| D5  | repository settings (GitHub)                                                                                                                                               | `denysLystopadskyy/lesson-planner`                                             | Dependabot alerts: on                                                                                                                                                                                     | D5. **Done 2026-12-08.**                                                                     |

The preview's trusted origins already hold its branch alias
(`lesson-planner-git-claude-p6-06-security-closeout-denys13.vercel.app`), so no
`add_auth_trusted_domain` is needed for the sign-in `Origin` check. W1 to W5 can
be cut down if the owner signs in on the preview with Google for user A (a real
session). User B still needs W1 to W5.

**Branch count.** Neon was at 10 of 10 branches (the Free plan's limit) after
the preview was made: 9 before this pull request (`production`, two live
`preview/claude/…` branches and six archived ones) plus the preview branch.
Nothing else could be created, and that blocked other sessions' previews too.
Archived branches count. **On 2026-12-08 the orchestrator deleted the five
branches of merged batches** (p6-01, p6-02, p6-04, p6-05, p5-03a; their pull
requests #90, #91, #89, #96 and #70 were checked as merged first). Neon is now
at **5 of 10**.

### Writes done (2026-12-08, after the owner's answers)

The orchestrator relayed the owner's approval of W1 to W8 (Option P, with a
temporary Vercel share link instead of the bypass secret for W7), of D2, D3 and
D5, of deleting five Neon preview branches, and of accepting D1 and D4. In the
first turn the session's permission check refused the first two writes on
`production`, and I made no write. The orchestrator then made them itself, and
later the owner told this session to go ahead as well. So the production writes
were **made by the orchestrator at about 07:57 to 08:00 UTC on 2026-12-08**,
and **I repeated three of them at about 09:10 UTC**; the repeats changed
nothing (the same values came back).

| Write                                                               | Target                       | By whom and when                                                                                                       | State                                                                                                                                                           |
| ------------------------------------------------------------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `update_auth_plugins_organization` `enabled: false` (D2)            | `production` branch          | Orchestrator, ~07:57 to 08:00 UTC. Repeated by me, ~09:10                                                              | **Done.** Both answers show `enabled: false`; `get_neon_auth_config` read back the same                                                                         |
| `update_auth_allow_localhost` `false` (D3)                          | `production` branch          | Orchestrator, same time. Repeated by me, ~09:10                                                                        | **Done.** Read back: `allow_localhost: false`                                                                                                                   |
| `delete_auth_trusted_domain` ×25 (D3)                               | `production` branch          | Orchestrator, same time. Not made by me                                                                                | **Done.** A re-list shows 3 origins: `lesson-planner-lac`, `lesson-planner-denys13`, `lesson-planner-git-main-denys13`, all on `vercel.app`                     |
| Dependabot alerts on (D5)                                           | the GitHub repository        | Orchestrator, same time. Repeated by me, ~09:10                                                                        | **Done** (`PUT …/vulnerability-alerts` answers 204; a read gives 204 too)                                                                                       |
| Delete 5 Neon preview branches (p6-01, p6-02, p6-04, p6-05, p5-03a) | the Neon project             | Orchestrator, same time. Not made by me. The five pull requests (#90, #91, #89, #96, #70) were checked as merged first | **Done.** Five branches are left (`production`, this pull request's preview, `practical-dijkstra`, `p4-03-teacher-steps`, `vercel-dev`). Neon is at **5 of 10** |
| Production `/api/health` after these writes                         | production                   | Orchestrator                                                                                                           | commit `cf6a30d`, database ok, auth ready                                                                                                                       |
| W1 to W8 (the preview run)                                          | preview, preview Neon branch | see "The preview run" below                                                                                            | **Done**, including the clean-up W8 (below); three Vercel variables remain                                                                                      |

### The preview run (2026-12-08, C2, C4 and C5 on the preview)

**Result: C2, C4 and C5 pass on the preview.** 11 of 11 steps passed (7 for C2, 2 for C4, 2 for C5; the script prints a twelfth line, which only checks that the test body has the right size), run at
about 09:30 UTC on the deployment of commit `c319c78` (its `/api/health`
answered `commit c319c78…`, `db: ok`, `auth: ready`; the preview Neon branch
`br-red-moon-b1puqd0w`).

The owner's second answer, relayed by the orchestrator, was "Approve the 3
writes (Recommended)": on the preview Neon branch only, e-mail sign-up on,
e-mail verification off, and its webhook off, each put back afterwards. The
first attempt at W1 by this session was refused by the permission check. The
orchestrator then made W1, W3 and W4 (about 09:15 UTC) and asked this session
to go on.

| #   | Write                                                                                                                                                                                                                                                                                                                      | By whom and when                                         | State                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| W1  | `create_project_env` ×3, Preview, git branch `claude/p6-06-security-closeout`, type `sensitive`: `NEON_AUTH_BASE_URL` and `VITE_NEON_AUTH_URL` = the preview branch's auth URL, `ALLOWED_EMAILS` = the two test addresses (ids `DErY3JLBQNhUCj1m`, `f8epwoTBXzXFWV0t`, `axS2SYnXZFDUTI10`)                                 | Orchestrator, ~09:15 UTC. This session's try was refused | **Done.** None failed                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| W2  | a new deployment: an empty commit, `c319c78`                                                                                                                                                                                                                                                                               | This session, ~09:20 UTC                                 | **Done.** Vercel status `success`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| W3  | `update_auth_webhooks`, `br-red-moon-b1puqd0w`: `enabled: false`                                                                                                                                                                                                                                                           | Orchestrator, ~09:15 UTC                                 | **Done.** Before: `enabled: true`, URL `https://lesson-planner-lac.vercel.app/api/hooks/neon-auth` (production's), event `user.before_create`, timeout 10                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| W4  | `update_auth_email_and_password`, the same branch: `enabled: true`, `disable_sign_up: false`, `require_email_verification: false`, `send_verification_email_on_sign_up: false`                                                                                                                                             | Orchestrator, ~09:15 UTC                                 | **Done.** Before: `enabled: false`, sign-up off, `require_email_verification: true`, `send_verification_email_on_sign_up: false`, `otp`, `auto_sign_in_after_verification: true`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| W5  | sign-up of `a-c2@example.test` and `b-c2@example.test` through the preview branch's auth API (`POST <auth URL>/sign-up/email`); passwords generated and kept in a mode-0600 file in the scratchpad, never printed; **the file was deleted by this session on 2026-12-08, with the debug scripts that held the share link** | This session, ~09:25 UTC                                 | **Done.** Both answered 200                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| W6  | the preview's own API, C2, C4 and C5 (below). A Vercel temporary share link (`get_access_to_vercel_url`, expires 2026-12-09 08:19 UTC) was used for Vercel Authentication; the bypass secret was not used                                                                                                                  | This session, ~09:30 UTC                                 | **Done**, 11 of 11 steps passed. The two test users' rows were erased by the script; a read of the preview branch's database afterwards showed 0 documents and 0 versions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| W8  | clean-up on `br-red-moon-b1puqd0w`: `delete_auth_user` ×2; `update_auth_webhooks` and `update_auth_email_and_password` back to the "before" values; the three Vercel variables                                                                                                                                             | Orchestrator, ~09:40 UTC (the variables: owner, later)   | **Done, except the variables.** The two users are deleted; a read-back of `neon_auth."user"` shows 0 `example.test` users. The 2 sessions left were copied from production when the branch was made; none is orphaned and none was made after 09:00. W4 is back to `enabled: false`, `disable_sign_up: true`, `require_email_verification: true`, `send_verification_email_on_sign_up: false`; W3 is back to `enabled: true`, production's `/api/hooks/neon-auth`, event `user.before_create`, timeout 10 (each answer echoed the values). **Open:** the three branch-scoped Vercel variables (ids `DErY3JLBQNhUCj1m`, `f8epwoTBXzXFWV0t`, `axS2SYnXZFDUTI10`). The Vercel MCP has no delete tool, so the owner deletes them in the dashboard after the merge. The share link expires by itself on 2026-12-09 08:19 UTC |

| Step                                                                     | Result on the preview                         |
| ------------------------------------------------------------------------ | --------------------------------------------- |
| C2: no token                                                             | 401                                           |
| C2: A creates `template`                                                 | 200                                           |
| C2: B reads                                                              | `template: null` (none of A's rows)           |
| C2: B saves `template` with **A's** `updatedAt` as base                  | 409, and `document: null` (A's row not shown) |
| C2: A reads again                                                        | unchanged, same `updatedAt`                   |
| C2: B erases B's data                                                    | `deleted: 0 documents, 0 versions`            |
| C2: A reads again                                                        | A's row still there                           |
| C4: a body of exactly 262 144 bytes                                      | 200                                           |
| C4: a body of 262 145 bytes                                              | **413**                                       |
| C5: 51 further saves of one key (each with the last `updatedAt` as base) | all 200                                       |
| C5: versions kept for that key, counted by the erasure answer            | **50** (and 1 document)                       |

**Two things learned.** (1) The documents API takes the **JWT**, not the
session token. `GET <auth URL>/get-session` returns an opaque session token in
`session.token` (one part, the API answers 401 "invalid token") and the JWT in
the `set-auth-jwt` response header; `GET <auth URL>/token` also returns it.
(2) The preview's list of trusted origins gained the new deployment's URL by
itself (it held 33 entries before this run, 25 or so of them per deployment),
which supports the D3 finding that the integration adds them.

**After D3: the integration may add origins again.** The integration's setting
was not found (D3, the owner's condition). If the integration adds each
deployment's URL (the evidence is in D3), the list grows again at the next
deployment. **Re-read the list after this pull request is merged and
deployed**, and say so here if it grew.

**Dependabot, read after it was turned on (2026-12-08).** 34 alerts are open
on `main`: 2 critical, 8 high, 19 medium, 5 low. They come from `main`'s
lockfile, not from this branch's. Comparing the versions in the two lockfiles:
`cross-spawn` (7.0.6 on `main`, 7.1.2 here; fixed in 7.1.1), `follow-redirects`
(1.16.0, 1.16.3; fixed in 1.16.2) and `source-map-js` (1.2.1, 1.3.0; fixed in
1.2.2) are fixed by this branch. **Not fixed here:** `vite` 8.2.2 (the alert
says 8.2.4; dev tool only) and the two nested `better-auth` 1.6.23 copies
under `@neondatabase/auth` (D4, accepted). Both critical alerts are `cross-spawn`
(fixed here) and a `better-auth` one (D4). **Re-read the alert count after the
merge**; I did not run it again. `npm audit --omit=dev` on this branch: 0.

**The gap in the preview plan, and how it was closed.** The Neon tool
`create_auth_user` makes a user **with no password**, and the shared mail
sender cannot reach an `example.test` address, so the plan's W4 and W5 could
not give a token. The way round was the preview branch's own sign-up API, with
sign-up on and e-mail verification off (the second approval), and the webhook
off, because Vercel Authentication would block Neon's call to the preview and
the copied URL pointed at production.

**Open after the merge.** (1) The owner's real Google sign-in on production,
to check that turning off the Organization plugin broke nothing (D2). (2) A
re-read of the trusted origins on `production` and of the Dependabot count.
(3) The owner deletes the three branch-scoped Vercel variables in the
dashboard. (4) Row 17 of the 5.4 checklist, at the teacher's first real
sign-in (4.3). (5) The fix for DEF-035 (security-auth.md `TBD`), and **re-assess DEF-035
before 4.3** (owner, raised 2026-12-08): see the DEF-035 note above.

### Phase 6 gate — what is green and what is not

| Gate item (README)                                       | State on 2026-12-08                                                                                                 |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| RP-09 AC 18 (a wiped profile restores by signing in)     | **Green:** `e2e/features/remote-load.spec.ts`                                                                       |
| RP-09 AC 19 (the indicator does not advance offline)     | **Green:** `e2e/features/remote-save.spec.ts`, "C6 Offline keeps the edit"                                          |
| RP-09 AC 21 (a second account cannot read the data)      | **Green:** `api/documents.test.ts`, "C3 isolation — CRUD matrix"; local HTTP run; **preview run 2026-12-08: pass.** |
| Remote-mode check: no planner key reaches `localStorage` | **Green:** `e2e/features/move-local-data.spec.ts`, "Move to my account…"                                            |
| The recovery drills are recorded, with dates             | **Done:** [6.5](p6-05-recovery-erasure.md), drills A and B 2026-11-30, C1 and C2 2026-12-07                         |
| No `TBD` lacks a date and an owner                       | **Done** (C8)                                                                                                       |
| The teacher confirms the move in 4.3                     | Not yet (4.3)                                                                                                       |

The five remote-mode spec files (`remote-load`, `remote-save`, `move-local-data`,
`remote-import`, `account-erasure`) ran with `--repeat-each=3`: **201 passed**.

### Counts

Run on 2026-12-08, on the maintainer's Mac, on this branch (the lockfile from
`4a9b828`, after a clean `npm ci`):

- `test:unit`: **844** pass, 28 files (the 832 of before this batch, plus 12 in
  `api/documents-scope.test.ts`). Local run, not CI.
- `test:e2e`: **299**: 292 pass and **7 `visual-layout` fail**, the known pixel
  failures. The 3 `backup-round-trip` failures and the contrast case did not
  occur on this Mac. Local run, not CI.
- Before this batch, on the same Mac (6.5, 2026-12-07): 829 unit (3 `scripts`
  tests failed there only because of a `~/.npmrc` line) and 299 end-to-end.

### Anomalies

- **DEF-033** — the trusted-origin list is unauditable (28 entries) and
  `allow_localhost` is on for production. **Fixed 2026-12-08** (D3); re-read
  after the next production deployment.
- **DEF-034** — 21 open `npm audit` advisories, all in dev tools or in
  `@neondatabase/auth`'s chain. The `better-auth` ones are about server code;
  the sign-in bundle holds `zod` 4.3.6 and the `better-auth` client (C7).
  **Accepted** (D4); re-check at `better-auth` ≥ 1.7.7.
- **DEF-035** — every preview Neon branch copies production's auth webhook, and
  the auth variables are shared between Preview and Production, so a user made
  on a preview is checked against production's allowlist. Found while
  preparing the preview run. **Open;** the fix is `TBD` in security-auth.md
  (owner, raised 2026-12-08). "No data of hers is reachable" is true only while
  production holds 0 documents: after the move in 4.3, every new preview branch
  copies her rows, and its API accepts her production token. **Re-assess
  DEF-035 before 4.3** (owner, raised 2026-12-08).
- The 6.0 plan says "replace the per-deployment origins with one wildcard". It
  cannot be done on Vercel's hosts (D3). The record says so now.

## Merge order and dependencies

Depends on [6.5](p6-05-recovery-erasure.md). Closes Phase 6 **once the owner's
Google sign-in on production is checked** (D2, D3, D5, the preview run and the
preview clean-up are done), and then unlocks
[4.3](p4-03-cutover-to-vercel.md). Deployable: yes; the change that
ships is the dependency update (`jose`, `hono`, `@hono/node-server` and the
lockfilelockfile) and no behaviour change.
