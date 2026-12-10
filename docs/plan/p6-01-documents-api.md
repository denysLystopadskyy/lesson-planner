# Batch 6.1 — Documents API

Phase 6 · [Plan home](README.md) · Prev: [6.0](p6-00-record-server-first.md) · Next: [6.2](p6-02-remote-store.md) (batch [6.4](p6-04-backup-menu.md) runs in parallel)

**Merged** on 2026-11-16 in #90 (`a2ee808`). The production check was recorded
later in #95 (`982f882`). Shortened on 2026-12-09; the full page is
`39106ad:docs/plan/p6-01-documents-api.md`.

## Goal

A signed-in, allowlisted user can read and write their three documents on the
server, and nobody can read anyone else's. Every write keeps the previous
version. Nothing in the app called the API yet.

## What landed

- **Routes in `api/[...all].ts`:** `GET /api/documents` and
  `PUT /api/documents/:key` with `{body, schemaVersion: 1, baseUpdatedAt}`.
  A save copies the old row to `document_versions` and prunes to 50, in one
  transaction. A stale or missing base answers `409 {document}`; a bad key,
  shape or `schemaVersion` answers 400; more than 262 144 bytes answers 413;
  no or bad token 401; not allowlisted 403.
- **Tables** `documents` (primary key `(user_id, key)`) and
  `document_versions`, from `db/migrations/0000_furry_justice.sql`. The entry
  uses drizzle `sql` templates and does not import the schema (lesson 31).
- `jose` and `@vercel/functions` (`attachDatabasePool`) are runtime
  dependencies. `scripts/serve.mjs` has a throwaway Ed25519 key, a JWKS (JSON Web Key Set) route
  and a test mint route; the mint refuses to run when `DATABASE_URL` is set.
- **Neon migration on `production`, before the merge** (owner's yes in chat):
  `prepare_database_migration` on a temporary branch, then
  `complete_database_migration` on 2026-11-16 at about 10:10 UTC, migration id
  `b213f547-6ec7-4a33-9c7b-e23a0018fdcb`. Both tables were empty. **Do not run
  `npm run db:migrate` against `production`:** Neon has no
  `__drizzle_migrations` record of this migration.
- **System integration check, on production, not on a preview** (2026-11-16,
  10:43 UTC, commit `a2ee808`; the preview answered 401 behind Vercel
  Deployment Protection): `GET /api/documents` with no token → `401`, body
  `{"error":"no token"}`; `/api/health` → `db: ok`, `auth: ready`, region
  `fra1`.
- Counts: `test:unit` 543 (89 new), `test:e2e` 207 (3 new in
  `api-documents.spec.ts`). Coverage 87 / 87. Fault seeding: 8 defects, all
  detected.
- Test conditions: C1 token check, C2 allowlist per request, C3 isolation
  (RP-09 acceptance criterion 21), C4 optimistic concurrency, C5 validation (schemaVersion 0 and
  2 → 400, RP-09 criterion 23), C6 version cap, C7 body limit, C8 validation parity,
  C9 over HTTP, C10 test-token routes.

## Decisions

- The documents API, the token check and the server body are in
  [backend.md](../../.claude/context/backend.md),
  [security-auth.md](../../.claude/context/security-auth.md) and
  [storage-data-contract.md](../../.claude/context/storage-data-contract.md),
  sections "Built in batch 6.1".
- Owner, 2026-11-16: a missing `NEON_AUTH_BASE_URL` answers 500 and nothing is
  read; the 6.3 move uploads the repaired data, and `localStorage` stays
  untouched until the read-back matches.
- Decided in the Red step: a test asks the deployed application for the mint
  and JWKS routes and expects 404 for each.

## Defects and lessons

- No new anomaly. Two gaps were pinned for 6.3 in
  `api/validation-parity.test.ts`: the app keeps U+0000 and a date that is not
  `YYYY-MM-DD`.
- No lesson cites this batch. It applied lessons 26 and 31.

## TDD log

| Step     | Commit    | Command                                                                                                                     | Result                                                                                                                                                                                                                                                                                              |
| -------- | --------- | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red      | `437f268` | `npm run test:unit -- api/documents.test.ts`                                                                                | fails with: `expected 501 to be 200` — 42 of 43 tests fail; the others say `expected 501 to be 401`, `… 403`, `… 409`, `… 400`, `… 413`, or `promise rejected "Error: not implemented"`                                                                                                             |
| Green    | `e2fc0cb` | `npm run test:unit -- api/documents.test.ts`                                                                                | passes: 43 of 43                                                                                                                                                                                                                                                                                    |
| Red      | `7f1783e` | `npm run test:unit -- api/documents.test.ts api/webhook.test.ts api/validation-parity.test.ts scripts/test-tokens.test.mjs` | fails with: `expected 500 to be 400` — 16 of 112 tests fail: the 5 U+0000 cases in C5 (the database refused them with a 500), 5 U+0000 parity cases (`expected true to be false`), the 2 trailing-slash cases (`JWKS fetch failed with 404`), and the 4 test-token tests (`Error: not implemented`) |
| Green    | `537ed70` | same command                                                                                                                | passes: 112 of 112                                                                                                                                                                                                                                                                                  |
| Refactor | –         | –                                                                                                                           | none                                                                                                                                                                                                                                                                                                |

One test passes at Red on purpose (the deployed application has no mint route),
and the review's tests of existing behaviour use the testing.md §1.5 exception,
proven by fault seeding rows A to C.
