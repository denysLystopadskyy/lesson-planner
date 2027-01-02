# Backend: functions, database access, migrations, local serving

Decisions about the server side that arrives with plan Phases 4–6. Referenced
from [CLAUDE.md](../../CLAUDE.md). Background: the
[RP-10 service evaluation](../../docs/research/rp10-service-evaluation/rp10-service-evaluation.md)
(2026-09-09). The batches that create each part are named. `api/` and
`scripts/serve.mjs` arrived with batch
[4.2](../../docs/plan/p4-02-api-skeleton-local-server.md), and `db/` with batch
[5.1a](../../docs/plan/p5-01a-database-plumbing.md). `server/` and `shared/`
arrived with batch [7.4](../../docs/plan/p7-04-server-in-several-files.md);
read that section first.

## Decided on 2026-12-18 — the server in several files (batch 7.4)

Batch [7.4](../../docs/plan/p7-04-server-in-several-files.md), issue #111.
Where this section and an older one disagree, this section is right. The
research and the options that were rejected are on the batch page.

- **The server source is in `server/`, split by subject:** `app.ts` (mounts
  the routes under `/api`), `db.ts` (the seam), `allowlist.ts`,
  `neon-keys.ts`, `webhook.ts`, `identify.ts`, `health.ts`, and
  `documents/` (`routes.ts`, `store.ts`, `validate.ts`). Each subject is one
  `Hono` instance mounted with `app.route("/", …)`, the pattern of Hono's
  guide for larger applications. `server/index.ts` is the public surface.
- **`shared/` exists** and holds code that the app and the server both use.
  This ends "`shared/` is not created" of 2026-11-15. The first file is
  `shared/documents.ts` (`DocumentKey`, `DOCUMENT_KEYS`, `SCHEMA_VERSION`).
  Code in `shared/` imports nothing from `app/` or `server/` and nothing that
  needs the DOM or Node. Shared files import each other as `./x.ts`; when the
  first one does, `app/tsconfig.json` needs `allowImportingTsExtensions`
  (`noEmit` is already on). The app imports shared code without an extension.
- **The deployed entry is built and committed: `api/[...all].js`.**
  `npm run build:api` (`scripts/build-api.mjs`) bundles `server/index.ts`
  and everything it imports from `server/` and `shared/` with Vite's
  `build()` (Rolldown). Every bare specifier (an npm package or a `node:`
  builtin) stays an import. So Vercel receives one file that imports
  published packages only — the shape production has run since batch 5.1b.
  No new dependency: Vite is already pinned.
- **Why committed, and not built on Vercel:** Vercel does not document
  whether a file that the build command writes into `api/` becomes a
  function, or the order of the builds. A committed file needs no such
  fact.
- **Two guards against a stale entry.** `api/deployed-entry.test.ts` (C1)
  builds into a scratch folder and compares the bytes. `npm run build:app`,
  Vercel's build command, starts with `node scripts/build-api.mjs --check`,
  so a stale entry fails the Vercel build and the live deployment stays. The
  second guard was added when CI was advisory (CI is a required check since
  2026-12-21); it stays as a second guard.
- **The entry is checked as the deployment has it.** It is loaded alone from
  a folder with only `node_modules` around it, and asked `GET /api/health`
  and `GET /api/documents` (C2). Every import must be a `node:` builtin or a
  package in `dependencies` (C3: lessons 26, 30, 31). Its text must not
  contain PGlite, `__neon-auth`, the mint or the local test user (C4).
- **The rule "the deployed entry imports published npm packages only" still
  holds**, now for the built file. The source may import `server/` and
  `shared/` by relative paths. It may still not import a devDependency
  (lesson 30), and nothing in `scripts/` or `db/testing.ts`.
- **A Vite or Rolldown version bump can change the built bytes.** Then the
  committed entry no longer matches a fresh build, and `build:app` fails on
  Vercel, for `main` too. So a pull request that bumps Vite (or anything that
  changes how Rolldown bundles) runs `npm run build:api` and commits the
  result. C1 fails locally and in CI first, which is the reminder.
- **One module instance per process.** The API unit tests import
  `server/index.ts`. The local servers (`scripts/local-api.mjs`) import the
  built entry, so the end-to-end suite runs the bytes that deploy. No process
  imports both: each copy has its own database seam.
- **`npm run serve` and `npm run dev:app` run `build:api` first.** A local
  server never runs an old entry.
- **TypeScript and ESLint.** `api/tsconfig.json` includes `../server` and
  excludes the built file; `server/tsconfig.json` only extends it, because
  ESLint's `projectService` finds a project by walking up from a file.
  `shared/` is in the root project. `server/` and `shared/` each have a
  `package.json` with `"type": "module"`, as `api/` has: without it,
  `nodenext` reads them as CommonJS, and `drizzle-orm` resolves to its
  CommonJS types, which do not match the ESM ones. Still three typecheck
  commands. The built file is in `.prettierignore` and ESLint's `ignores`.
- **The guards that read paths know the new folders:** the preview guard
  (`should-build-preview.mjs`), the TDD evidence check and the PII scan.
  `api/documents-scope.test.ts` reads every file under `server/`.
- **Where later batches put code.** A route goes in `server/<subject>/` and
  is mounted in `server/app.ts`. Validation that only the server does goes
  beside its routes (as `server/documents/validate.ts`). A rule both sides
  apply — a price limit (batch 8.2), the planner types and the conversion
  (batch 8.3) — goes in `shared/`. Shared code gets its tests in `api/`, or
  beside an app module that uses it (batch 8.2, `app/src/limits.test.ts`),
  until a Vitest project for `shared/` exists (none collects
  `shared/**/*.test.ts` yet).

## Built in batch 8.11 (2027-01-01) — three columns for the cancel rule

Batch [8.11](../../docs/plan/p8-11-cancel-rule.md), DM-47 to DM-50.

- **`db/migrations/0004_cancel_rule.sql`** adds `lessons.called_off`,
  `lessons.free_for` and `lessons.free_written_off`, one link, one index and five
  checks. It replaces two checks by wider ones, for the status `written_off`. It
  changes no row. **It is on production since 2027-01-01,** about 23:51 UTC, and the
  new columns are empty. The batch page has the release steps and their results.
- **The server reads and writes the columns, so they must be on production before
  this code is deployed.** Without them every load of the planner answers `500`.
  So the migration ran first, with the owner's yes, and the merge came after it
  (#197, `cebb25c`, 2027-01-02). A green `/api/health` does not prove the columns:
  it stays green without them.
- **A migration that must be atomic runs through `run_sql_transaction`** of Neon,
  with `set local lock_timeout` as its first statement. `prepare_database_migration`
  and `complete_database_migration` split the text at every semicolon and do not
  promise one transaction. Use them only when each statement is safe alone.
- **Before a revert or a rollback to the code of before, the four counts on the
  batch page must be 0.** The server and the backup import accept the new fields
  from the merge on, and the old code would charge a free lesson.
- **The code of before works with the columns:** its whole unit suite passed on the
  new tables, except two tests that count the migration files.
- **A free lesson and its lesson are checked together** (`freeLessonsProblem`), in
  `changes` and in `PUT`. A request that breaks the pair is a `400` and nothing is
  saved. Two devices can meet this (DEF-093): open, for batch 8.8b.
- **`db/runbooks/restore-planner.sql` needs the columns.** Its head says what to do
  on a database without them.

## Built in batch 10.4, rules (2027-01-01) — two columns for the sign of a group

Batch [10.4](../../docs/plan/p10-04-calendar.md), DM-46.

- **`db/migrations/0003_group_signs.sql`** adds `groups.color` (1 to 8) and
  `groups.letters` (one or two characters), both empty by default. It changes no
  row. **It is on production since 2027-01-01, about 17:49 UTC**, run with the
  owner's yes ([#179](https://github.com/denysLystopadskyy/lesson-planner/issues/179)
  has the record).
- **The code of that day works with the columns:** the whole unit suite passed with
  them alone. A save leaves a stored sign as it is, and a replacement of the whole
  planner empties it.
- **The app and the server read and save them since 2027-01-02** (the screens of the
  batch). Both fields are optional, and a missing one keeps what is stored (DM-54),
  also in a replacement: there the group is found by its id. `alreadySaved` compares
  with the stored sign filled in, so a repeated save of an old tab is no conflict.
- **The first edit gives every group its sign, so every group gets a new version.** An
  open tab on another device then meets a `409` at its next change of anything, because
  that change carries the signs of all groups too. The app asks nothing when only the sign
  is new, there or here (`withoutNewSigns` in `app/src/planner-sync.ts`): a real change of
  one device stays, field by field (`withStoredSigns`), and a group that the other device
  deleted goes. The stored sign stays, also when the two devices worked out different ones
  (DM-46); only letters that she typed herself go over it.
- **Three limits with tabs of another version:** a tab from before this batch does not
  know that rule, so it can ask once "Changed on another device"; a group that such a tab
  adds gets its sign at the next edit in the new version; and after a revert of the code, the
  old server refuses a tab of this version ("not a field the planner holds") until she
  reloads it.
- **`db/runbooks/restore-planner.sql` needs the columns.** Its head says what to
  do on a database without them.

## Built in batch 8.6c (2026-12-21 to 2026-12-31) — a device from before a replacement saves nothing

Batch [8.6c](../../docs/plan/p8-06c-replaced-on-another-device.md), DEF-059.
**Decided by the owner on 2026-12-21, in chat: "Add the column"**: the column,
raised by a replacement; the value sent with every request; an older value
refused; only Reload offered. The details below that go further are the
planning session's answers or the builder's calls, listed on the batch page.

- **`planners.replaced_revision`** is the **number of the last replacement**
  of the whole planner. Every replacement adds one. A new planner starts at a
  random number from 1 to 2^30 (`FIRST_NUMBER` in `server/planner/open.ts`),
  so after "Delete my account and data" and a new start it is not the number
  that an old tab knows. 0 is a planner from before the column that was not
  replaced since. Only "the same or not" means something. `open` and `PUT`
  answer it as `replacedRevision`.
- **`POST /api/planner/changes` takes `replacedRevision`**, the value that
  came with the sender's planner. A **different** value, not only an older
  one, is a `409` with no conflicts and
  `replaced: true`, before any item is compared; nothing is written. `PUT`
  takes it too, because after a deletion the revision starts at 0 again and
  an old one can fit; a different value is the `409` of an old revision. The
  order of the checks: no row, `locked` (`503`), not moved, replaced, items.
- **A tab from before this batch sends no value.** Its changes are
  saved only while the planner holds the 0 of the migration; else it is
  refused, with words that say "Reload the page". Such a tab can read a
  reason that is not true for it: it loaded after the replacement, it made it,
  or it opened a new planner. A reload ends all three. Its `PUT` is checked
  by the revision alone.
- **Two more ways to replace a planner add one:** every move
  (`server/planner/open.ts`; it matters after `return-to-documents.sql`), and
  part B of `restore-planner.sql`.
- **The migration, `db/migrations/0002_replaced_revision.sql`, goes to
  production before the code** (the steps are in the section "Decided on
  2026-11-15" below, and as a list on the batch page). The code before it
  works with the column. The code after it does **not** work without it: every
  planner route answers `500`, and an account that has not moved stays as it is.
- **The move writes the same rows as before** (`groups`, `group_months`,
  `lessons`). Only the row of `planners` is written differently: the number.
  An account that moved before the migration, or after it with the code of
  8.6b, holds 0. `api/planner-move-column.test.ts` compares every order of the
  move and the column with rows that the deployed code of 8.6b wrote.

## Built in batch 8.6b (2026-12-19) — the switch: `planner: true`

Batch [8.6b](../../docs/plan/p8-06b-the-switch.md).

- **The deployed entry is `createApp({ planner: true })`** (`server/app.ts`,
  `api/[...all].js` rebuilt). Every planner route of batches 8.3 and 8.4 is
  live: `POST /api/planner/open`, `POST /api/planner/changes`,
  `PUT /api/planner` and `DELETE /api/planner`. `api/deployed-entry.test.ts`
  (C16) checks that each exists and refuses a request with no token.
- **The app uses only the planner routes to save.** No app file imports the
  documents save or delete (`app/src/planner-switched-off.test.ts`, C13).
  The one read of `/api/documents` left is the backup that the screen of a
  failed move offers, for an account that has not moved.
- **Erasure is `DELETE /api/planner`**: the planner, its history and the old
  documents with their versions; then the Neon Auth user, then sign-out
  (batch 6.5's order).
- **A planner closed after a return** (`locked`) answers `503` on `open` and
  on the saving routes. The app says "Your planner is closed for a few
  minutes" at start, and retries a save on its timer. After the way back she
  reloads the page (release-day list).
- **The rehearsal guard** (`scripts/rehearsal-guard.mts`) refuses a
  connection string with a space, a tab or a new line (DEF-057), an endpoint
  id written with `-pooler` (DEF-058), and `localhost` without
  `--on-a-local-container`; before it moves anything the script asks the
  server whether it is Neon (`neon.timeline_id`), so a tunnel to production
  through `localhost` is refused.

## Built in batch 8.6a (2026-12-19) — the old routes close after the move, and the way back

Batch [8.6a](../../docs/plan/p8-06a-server-ready-for-the-move.md), the server
half of the switch. The deployed entry used `planner: false` until batch 8.6b;
for an account that has not moved nothing below changes an answer.

- **`410` on the old routes after the move.** For an account whose
  `planners.moved_at` is set, `GET /api/documents`, `PUT /api/documents/:key`
  and `DELETE /api/documents` answer `410` with "Your planner has moved to the
  new version of the app. Reload the page." Nothing is read, written or
  deleted (`server/documents/moved.ts`). The planner's own saves of the
  settings and the template go through `saveDocumentIn`, which has no such
  check, on purpose.
- **The move lock (DEF-047).** `open` takes a per-user advisory lock,
  `pg_advisory_xact_lock(hashtextextended('planner-move:' || user_id, 0))`,
  before it moves, and reads the old documents `for share`. Every old route
  that writes takes the same lock first, then its row lock, then reads
  `moved_at` with a plain `select`. The advisory lock is the part that covers
  an account with no `data` row: there is no row to lock, and another
  transaction's insert is invisible until it commits. Proven on Postgres 18.7
  with two connections (`scripts/proofs/move-lock-proof.mts`); the page
  records which lock guards which case.
- **The way back: `db/runbooks/return-to-documents.sql`**, one transaction
  for one user. It writes the old `data` document from the tables (the
  previous one becomes a version), keeps every lesson, group and the planner
  row in `row_history`, removes the rows, clears `moved_at` and sets
  `locked`. It refuses what the old document cannot hold: a lesson that is not
  planned, has a time, is not 60 or 90 minutes (the two lengths a conversion wrote) or is charged in another month than
  its date, or a group with participants, usual times or another usual
  length (so it works only until the first such value of batch 8.7 is saved). **`db/runbooks/reopen-after-return.sql`**
  clears `locked` after a release that moves again; it is a file of its own,
  so that running the return file whole can never clear the lock.
  `api/return-runbook.test.ts` runs both files on PGlite. After the return
  comes `git revert` of the switch, not Vercel's Instant Rollback
  ([deployment.md](deployment.md)). The revert is a pull request: it merges when
  its `checks` job is green, the time of one CI run, and a direct push to
  `main` is refused (see "The `checks` job is a required check on `main`"
  there).
- **The rehearsal: `scripts/rehearse-move.mts`.** Run by the owner on a Neon
  branch of production. The connection string is read with `read -s` into
  `REHEARSAL_DATABASE_URL` (never printed, not in the shell history);
  it runs only on the endpoint named in `REHEARSAL_BRANCH_ENDPOINT`, refuses
  the one named in `REHEARSAL_PRODUCTION_ENDPOINT`, and needs `--on-a-branch`
  (`scripts/rehearsal-guard.mts`). A run that compares no account fails. It runs the move, the way back and the
  move again, and prints only "equal" or "not equal" with one hash per
  account; an error prints its kind and SQLSTATE only.

## Built in batch 8.5 (2026-12-19) — the fifth conflict, and the browser's client

Batch [8.5](../../docs/plan/p8-05-browser-side-of-saving.md). The routes stay
off in production: `server/app.ts` and C16 of `api/deployed-entry.test.ts` do
not change.

- **A group deletion lists the lessons it knows** (the owner's decision of
  2026-12-19, "Make it a conflict"). The change is
  `{ kind: "group", id, base, deleted: true, lessons: [{ id, base }] }`;
  `lessons` is required on a group deletion and refused on every other
  change. A stored lesson of the group that is not in the list, or is there
  with another version, makes the deletion a `409` conflict
  `lessons-changed`, which carries the group as stored and every stored
  lesson of the group. A lesson another device changed counts like an added
  one; a listed lesson that is already gone is not a conflict. The rule is
  row 4 of the decision table, after "already saved" and "deleted" and before
  "newer", so one conflict carries a renamed group and its new lesson.
- **The answer says whether the request wrote** (`written` in
  `ChangesAnswer`, final review of 8.5, finding 4). The revision rises by one
  exactly when it did. Without it the browser could not tell "this request
  wrote" from "nothing written, and another device saved once", and a
  replacement could overwrite the other device.
- **Known, for 8.8b:** a stale edit of a moved lesson is a `400`, not a `409`
  (DEF-050), and "keep mine" after two moves into one day can be refused
  (DEF-051). The app first writes moves in 8.8b.
- **The server does not check the steps of a lesson's life** (the owner,
  2026-12-31, on a question card: "In the app only (Recommended)"; batch
  [8.8a](../../docs/plan/p8-08a-lesson-rules.md)). It gets lessons, not steps,
  and "keep mine" may replace any state by any other. So the life table is
  enforced by `shared/planner/lesson-life.ts` in the app. The server checks the
  form of each lesson, one active lesson for each group and day, and the links
  of moves.
- **No new query and no migration.** `readStored` already read every lesson
  of a group the request names; the pinned count of 48 in
  `api/documents-scope.test.ts` stays.
- **The browser's client is `app/src/planner-api.ts`**, with the same
  `ApiError` as the documents API. It sends the canonical time zone name
  (DEF-048, the browser's half), checked with the server's `isTimeZone`,
  because `Intl` also accepts an offset such as `+01:00`. Its tests run it
  against the Hono app on PGlite (`api/planner-sync.test.ts`).
- **The app's TypeScript project accepts `.ts` import names**
  (`allowImportingTsExtensions` in `app/tsconfig.json`), as foreseen in the
  7.4 decision above: the browser modules import `shared/planner/changes.ts`.

## Built in batch 8.4 (2026-12-18) — the saving routes, switched off

Batch [8.4](../../docs/plan/p8-04-saving-routes.md). Mounted only by
`createApp({ planner: true })`, like `open`: production answers `404` until
batch 8.6.

- **`POST /api/planner/changes`** saves changed items, all or nothing.
  `PUT /api/planner` replaces everything when its `revision` is the stored
  one. `DELETE /api/planner` deletes every row of the caller in all seven
  tables, **the documents included**, so that `open` cannot move the old
  `data` document again. The checks are `shared/planner/changes.ts`, and the
  store is `server/planner/save.ts`.
- **The `planners` row lock comes first** in every transaction (`select …
for update`). It orders two saves of one user. **Proven on Postgres 18.7** in
  a local Docker container (owner's yes, 2026-12-18): with the lock, the second
  save waits and answers `409`; without it, both answer `200` and the first
  overwrites the second. PGlite cannot show this; a test checks that the lock
  is the first statement (C22).
- **Answers:** `200`; `400` for a body with a bad form, or a request that
  contradicts itself; `409` for conflicts (each with its reason and what the
  server holds), an old revision, "Open the planner first.", or a rule of the
  database that refused (SQLSTATE class 23); `413` above 256 KB or 500
  changes (2 MB for `PUT`), with Hono's `bodyLimit`; `503` when `locked`.
  Never a `500` for a body: the checks refuse what Postgres cannot store
  (U+0000, a lone surrogate, an integer above 2,147,483,647, the year 0000).
- **Versions:** `greatest(clock_timestamp(), old + 1 ms)` to the millisecond,
  as `saveDocument`. A change already stored exactly as sent counts as saved
  and writes nothing. The revision rises by one per save that writes; it does
  not change `planners.updated_at`, the version of the time zone.
- **The order of the writes** follows the immediate checks: a unique index
  for each row, a foreign key after each statement. Every stored lesson that
  the request changes or deletes first becomes a neutral row (cancelled, no
  link, nothing closed); then the deleted lessons go in one statement, and
  every sent lesson is written in one statement.
- **History:** the old row of every update and deletion goes to `row_history`
  in the same transaction; a group's row holds its month prices. Versions
  older than 90 days (by the server's clock) are removed on a save that
  writes. The settings and the template keep `document_versions`:
  `saveDocument` is split into `saveDocumentIn`, which runs inside the
  planner's transaction.
- **The runbook `db/runbooks/restore-planner.sql`** restores one row (part A)
  or every group, lesson and the time zone as they were at a moment (part B).
  Each part first takes the planner row lock. A row it inserts gets a new
  `created_at`, so part B can undo a restore. It is tested on PGlite (C23,
  C24); run it on a Neon branch first.
- **`DELETE` makes a planner row when there is none**, so that it always holds
  the lock; a first `open` at the same moment then waits and finds nothing.

## Built in batch 8.3 (2026-12-18) — the planner tables and `open`, switched off

Batch [8.3](../../docs/plan/p8-03-tables-and-conversion.md).

- **`createApp({ planner })`** in `server/app.ts` builds the application. The
  planner routes (`server/planner/`) are mounted only with `planner: true`.
  The deployed `app` is `createApp({ planner: false })`, so production answers
  `404` for every `/api/planner` route until batch 8.6 changes that one line.
  `api/deployed-entry.test.ts` checks the built file. The tests use `true`.
- **`POST /api/planner/open`** moves the old `data` document into the tables
  the first time and answers the whole planner every time. One transaction:
  `insert into planners … on conflict do nothing`, then `select … for update`,
  then the move only when `moved_at` is empty. The move writes the rows, reads
  them back, rebuilds the document and compares; any difference, or any
  reason from `refusalsOf`, is `422` and undoes everything, the `planners` row
  included. `locked` is `503`. Neither is a `500`, because the app repeats a
  `500` without end.
- **Many rows in one statement:** `insert … select ${userId}, … from
jsonb_to_recordset(${json}::jsonb)`. The scope checklist accepts that shape.
- **Reads cast every `date` to text and format every `timestamptz` in SQL**
  (DM-17). A test sends each column through `pg`'s own type parsers.
- **PGlite runs one transaction at a time** (`_runExclusiveTransaction`), so a
  PGlite test can show that a second `open` moves nothing, not that the row
  lock works. The lock is Postgres's documented behaviour.
- **The migration is `db/migrations/0001_curved_joseph.sql`.** It only
  creates. It reached production on 2026-12-18 through the Neon MCP steps
  above, with the owner's yes, before the batch merged; the migration id is on
  the batch page.
- **A rule of the database that refuses a row inside the move is a `422`**
  that names the rule (SQLSTATE class 23), and the transaction leaves no row.
  The conversion refuses everything a rule would refuse first; this keeps a
  missed case from becoming a `500`.

## Built in batch 8.2 (2026-12-18) — `PUT` refuses a new value out of limits

- `server/documents/store.ts` checks the limits under the row lock, after the
  `baseUpdatedAt` check. So a stale base is still a `409`, never a `400`.
- A body may add no break to the stored document, **or** none to the newest
  kept version before it. The second case is Undo after an import, which sends
  the planner from before the import. Only then is `document_versions` read.
- A break is matched by kind, month and value, not by group name, so renaming
  or reordering a group blocks nothing. The server is therefore wider than the
  app: a request made by hand could move a stored bad value to another group.
- A refusal is `400` with the group and the value, and nothing is written. The
  app shows the message under "the server refused it".
- Batch 8.6 retires these routes. The planner routes of 8.3 and 8.4 need the
  same rule, from `shared/limits.ts`.

## The API as it runs now (batch 5.7) — read this first

Written in batch [5.9](../../docs/plan/p5-09-review-and-records.md). Several
sections below describe the self-run Better Auth server that batch 5.7
removed. They are kept for the history and marked **Superseded**.

- **Routes:** `GET /api/health` and `POST /api/hooks/neon-auth` (the allowlist
  webhook, batch 5.6). There is no `/api/auth/*` route any more: Neon runs
  sign-in on its own origin.
- **Health:** `db` is `ok | error | unconfigured`; `auth` is
  `ready | unconfigured`. `auth` is `ready` when `NEON_AUTH_BASE_URL` is set,
  because then the webhook can check that a request came from Neon. The check
  makes no network call.
- **Schema:** `db/schema.ts` exports nothing. Neon owns the sign-in tables in
  its `neon_auth` schema. The app's own tables arrive in Phase 6.
- **Production dependencies:** `hono`, `@hono/node-server`, `pg` and
  `drizzle-orm`.
- **Environment variables:** `.env.example` holds the current names. The rules
  are in [security-auth.md](security-auth.md).

## Built in batch 6.1 (2026-11-16) — the documents API as it runs

Batch [6.1](../../docs/plan/p6-01-documents-api.md). Where this section and
"The API as it runs now (batch 5.7)" above disagree, this section is right.

- **Routes:** `GET /api/health`, `POST /api/hooks/neon-auth`,
  `GET /api/documents` and `PUT /api/documents/:key`. Still one entry, one
  function.
- **Production dependencies:** `hono`, `@hono/node-server`, `pg`,
  `drizzle-orm`, `jose` (the token check) and `@vercel/functions` (for
  `attachDatabasePool`). Both new ones are published packages, and
  `api/deployed-entry.test.ts` resolves every import of the entry to
  JavaScript.
- **Schema:** `db/schema.ts` defines `documents` and `document_versions`. The
  first migration is `db/migrations/0000_furry_justice.sql`. `drizzle-kit`
  writes `db/migrations/meta/`, and `.prettierignore` skips that folder,
  because the next `db:generate` rewrites it.
- **No migration runs in the build.** The build command is `npm run build:app`
  (deployment.md). The SQL reaches `production` through the Neon MCP steps
  above, so Neon has no `__drizzle_migrations` record of it. **Do not run
  `npm run db:migrate` against `production`**: drizzle-kit would try to apply
  `0000` again and fail on the existing tables. The record of applied
  migrations on Neon is the operation ids on each batch page.
- **The `Db` seam is wider:** `execute` and `transaction`. Both drizzle
  instances (node-postgres and PGlite) satisfy it with no cast. A test that
  injects a fake database must give both (`api/health.test.ts` does).
- **Queries read `body::text` and parse it in the entry, and format
  `updated_at` in SQL** (`to_char(... 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`), so
  the two drivers cannot return different shapes. `updated_at` is the database
  clock truncated to the millisecond, and a save always moves it on by at
  least one millisecond, so the string a client sends back as `baseUpdatedAt`
  names exactly one version.
- **`PUT` order:** token and allowlist, then the key, then the size, then the
  JSON, then the shape, then the save. So an unauthenticated caller learns
  nothing about the key or the size limit.
- **Status codes beyond the plan's list:** a missing `NEON_AUTH_BASE_URL` is a
  `500` with nothing read, as in the webhook (the deployment's fault, not the
  caller's). **Owner decision, 2026-11-16.** A `PUT` with a `baseUpdatedAt` while no row exists is a `409` with
  `{document: null}`: the client's base names a version the server does not
  have.
- **`DELETE /api/documents`** arrived in batch 6.5 (below). There is still no
  per-key delete: `DELETE /api/documents/:key` answers `404`.

## Built in batch 6.5 (2026-11-30) — erasure and the recovery drills

Batch [6.5](../../docs/plan/p6-05-recovery-erasure.md).

### Erasure

- **`DELETE /api/documents`** removes every `documents` row and every
  `document_versions` row of the token's `sub`, in one transaction, versions
  first. Both deletes carry `WHERE user_id = <sub>`; the `sub` comes from the
  verified token. It runs the same `identify()` as GET and PUT: no token and a
  bad token are `401`, an address off the allowlist is `403`, a missing
  `NEON_AUTH_BASE_URL` is `500`, and in every one of those nothing is deleted.
  Success is `200 {deleted: {documents, versions}}`; an account with nothing to
  delete gets `200` with zeros, so a retry after a lost answer is safe. There is
  no body and no per-key form.
- **The Neon Auth user.** `@neondatabase/auth` 0.5.0-beta (`@neon/auth` 0.9.0
  since batch 7.3, with the same call) **has a client call**:
  `client.deleteUser()` (Better Auth's `POST /delete-user`, in the installed
  package's types). **Whether Neon's managed auth server accepts it is not known
  and was not tested**: Better Auth refuses it unless the server enables user
  deletion, and it asks for a password or a fresh session. A Google-only user
  has no password. Neon's Auth settings shown by `get_neon_auth_config` should
  be read before the first real use. The decision, owner-visible:
  - The app calls it **after** the rows are deleted, then signs out
    (`app/src/erase-account.ts`). Only the answer "User deleted" counts as
    deleted: Better Auth also answers success with "Verification email sent",
    meaning nothing was deleted. A refusal is a result, not an error: the dialog
    says the sign-in record could not be deleted and that the owner removes it.
  - **The fallback is the owner's: the Neon MCP `delete_auth_user`**, an MCP
    write that needs the owner's yes in chat. Until the first real erasure shows
    that `deleteUser` works on production, assume it does not.
- **What erasure does not reach:** Neon's own history. A deleted row stays in
  Neon's point-in-time restore window (6 hours on the Free plan, 2026-09-09)
  until the window passes, and any branch or snapshot made from `production`
  holds a copy until it is deleted. Backups she downloaded are hers.
- **Order and failure** (`app/src/erase-account.ts`): rows, then the user, then
  sign-out. If the rows cannot be deleted, nothing else runs and the dialog says
  nothing was deleted. A token for the account stays valid for up to 15 minutes
  after the rows are gone (the JWT is not revoked); a `PUT` with it would create
  a new, empty-based row. The page reloads only when she clicks Close, so a
  pending save can run between the delete and the sign-out, and the server does
  not refuse that token (open, `R6`).

### Drills

Each drill is practised once, on test data, and recorded on the batch page with
its date and result. A drill that needs a Neon write is **run by the
orchestrator with the owner's yes** and is not done until the page says so.

- **Drill A, sign in on a wiped profile.** A browser that holds nothing signs
  in; the groups, settings and template come back from the account. Runs in e2e
  against the local build: `e2e/features/remote-load.spec.ts`
  (C4, "A wiped profile restores by signing in"). By hand on production, the
  teacher or the owner clears the site data, signs in, and counts the groups.
- **Drill B, JSON import into the account.** Signed in, **Load Backup** with a
  backup file: the account's planner is replaced after one confirmation, and
  **Undo** returns it. The counts on the screen, in the file, and in the account
  match. Runs in e2e: `e2e/features/remote-import.spec.ts` (C6, C7).
- **Drill C1, restore one document from one version.** The SQL is
  `db/runbooks/restore-document-version.sql`, and
  `api/restore-runbook.test.ts` runs that file against PGlite on every test
  run. A maintainer follows it like this, **on a Neon branch of `production`
  first**, then on `production`:
  1. Find the user's id: `select id, email from neon_auth."user";`. The `sub`
     of her token is that `id`.
  2. List the versions:
     `select id, key, updated_at, saved_at from document_versions where user_id = '<sub>' and key = '<key>' order by saved_at desc, id desc limit 20;`
  3. Look at the body you will restore:
     `select body from document_versions where id = <id>;`
  4. Paste the file with `{{SUB}}`, `{{KEY}}` and `{{VERSION_ID}}` replaced. It
     runs in one transaction: the document as it is now becomes a version, the
     chosen body goes back, and `updated_at` moves forward, so a browser that
     still holds the old stamp meets a conflict on its next save and she
     chooses. Read the counts: `INSERT 0 1` and `UPDATE 1` mean it worked.
  5. Read the document back through the app (**Reload**) and check it.
     The run on Neon needs `run_sql` writes: **to be run by the orchestrator with
     the owner's yes.**
- **Drill C2, Neon point-in-time restore on a branch.** For damage that is not
  one document, or when the versions are gone too. Inside the restore window
  (6 hours on Free): create a branch of `production` at a time before the
  damage, read the rows
  on that branch with `run_sql`, and copy the wanted rows back with the C1
  statements, or with `INSERT ... SELECT` between two reads. **Prefer copying
  rows back over `reset_from_parent` or restoring the whole branch**: a whole
  restore also removes every save made since. Delete the branch when done. The
  Neon MCP `create_branch` has **no timestamp field**, so create the branch
  through the Neon API instead: `POST /projects/{project_id}/branches` with
  `branch.parent_timestamp` set to a time before the damage (the MCP `call_api`
  tool can send it). The response gives the parent LSN. Check the branch with a
  read before you copy anything. This is a Neon write: **run by the
  orchestrator with the owner's yes, on test data.** It ran on 2026-12-07
  (batch 6.5 page, Results).
- **Drill: erasure.** Runs in e2e against the local build:
  `e2e/features/account-erasure.spec.ts` and the route tests in
  `api/documents.test.ts` (C1, C2). On production it is the owner's decision and
  needs the Neon user deleted too (above).

## Decided on 2026-11-15 — the documents API (batch 6.0)

Owner decisions, confirmed in chat on 2026-11-15 and 2026-11-16. Plan:
[Phase 6 server-first](../../docs/superpowers/plans/2026-11-15-phase-6-server-first.md). Where this section and an older one disagree,
this section is right.

- **Routes added in Phase 6, still in the one entry `api/[...all].ts`:**
  - `GET /api/documents` and `PUT /api/documents/:key` (batch 6.1);
  - `DELETE /api/documents` for erasure (batch 6.5).

  `key` is `data`, `settings` or `template`. The function budget stays at 1 of 12.

- **Tables (batch 6.1):** `documents(user_id, key, body jsonb, schema_version,
updated_at)` with primary key `(user_id, key)`, and `document_versions`
  (the previous bodies, capped at 50 per key). The entry queries with drizzle
  `sql` templates and does not import `db/schema.ts`, because the deployed entry
  may import published packages only (lesson 31). The PGlite tests run the real
  migration, so a drift between the SQL and the schema fails a test.
- **Token check:** `jose` is a new runtime dependency. The rules are in
  [security-auth.md](security-auth.md).
- ~~**Validation is written inside the entry.**~~ **Superseded on
  2026-12-18 (batch 7.4):** `shared/` exists, and validation is in
  `server/documents/validate.ts`. The 2026-11-15 text was: validation is
  written inside the entry, because `shared/` is not created; this replaced
  "`shared/` holds validation code used by both `app/` and `api/` (batch
  6.2)" above. The parity test that runs the app's fixtures
  (`e2e/fixtures/storage/*.json`) through both validators stays.
- **Status codes:** `400` for an unknown key, a bad shape, text that Postgres
  cannot store (U+0000 or a lone surrogate, DEF-049) or `schemaVersion`
  other than 1; `401` for no or an invalid token; `403` for a user who is not
  allowlisted; `409` with the server copy when `baseUpdatedAt` does not match;
  `413` above 262 144 bytes.
- **The database pool is attached with `attachDatabasePool`** from
  `@vercel/functions`, a published package.
- **Database migrations go to production before the batch that needs them
  merges.** The steps, each an MCP write that needs the owner's yes in the
  chat:
  1. Test the SQL on a temporary branch of `production` with
     `prepare_database_migration`, over the direct connection.
  2. Check both tables with `describe_table_schema`.
  3. Apply it to `production` with `complete_database_migration`.

  **A migration that must be atomic does not use these two tools.** They do not
  promise one transaction. It runs through `run_sql_transaction`, on the
  temporary branch and on `production` ("Built in batch 8.11" above).

  Preview branches inherit the tables. This resolves the TBD below on
  preview branches: **each preview gets its own Neon branch, made by the Vercel
  integration** (`preview/<git-branch>`, from `production`). Since 2027-01-01 a
  pull request gets no preview, and so no Neon branch, unless one is asked for
  (DEF-035b, in [deployment.md](deployment.md)).

- **Restoring from `document_versions`** is a developer SQL runbook. Batch 6.5
  wrote it: see "Built in batch 6.5" below.
- **The local server mints test tokens.** `scripts/serve.mjs` makes a throwaway
  Ed25519 key per process; see [testing.md §2.9](testing.md#29-the-api-and-sign-in-in-tests).
- **Both local commands serve the API and a test sign-in (batch 7.5,
  2026-12-18).** `scripts/local-api.mjs` builds one Hono app: the test-token
  routes, the local test sign-in (`scripts/local-sign-in.mjs`) and the API,
  on PGlite when `DATABASE_URL` is unset. `scripts/serve.mjs` (port 4173)
  adds the response headers of `vercel.json` and the built app.
  **`npm run dev:app` now runs `scripts/dev.mjs`** (port 5173): Vite in
  middleware mode (https://vite.dev/guide/ssr) behind the same routes, with
  hot reload and without the `vercel.json` headers, whose
  Content-Security-Policy would block Vite's own client. Before 7.5,
  `dev:app` ran Vite alone with no API, and the planner opened signed out.
  The one-line change to `package.json` is the reason that file changed; a
  Vite plugin was rejected because Vitest starts a Vite server from the same
  config.

## Decided on 2026-09-09

- **One Hono application is the whole backend, mounted as one Vercel
  function.** It hosts ~~the Better Auth handler at `/api/auth/*`~~ (superseded
  in 5.7: the allowlist webhook instead), the documents API (Phase 6) and
  `GET /api/health`. Why one app: Vercel Hobby caps a deployment at 12
  functions, and one is easy to count; and Hono runs the same code on Vercel,
  on Node (for local work and the e2e suite) and on Cloudflare Workers — the
  hedge for the hosting risk recorded in [deployment.md](deployment.md).
  Handlers use the Web-standard `Request` and `Response` only; nothing imports
  a Vercel-only helper. Arrives in plan batch
  [4.2](../../docs/plan/p4-02-api-skeleton-local-server.md).
- **Layout:** `api/` holds the entry file and the Hono app; `db/` holds the
  Drizzle schema and migrations (batch 5.1); `shared/` holds validation code
  used by both `app/` and `api/` (**superseded on 2026-11-15: `shared/` is not created**); `scripts/serve.mjs` is the local
  server. Each has TypeScript coverage and a typecheck script; CI runs
  `typecheck:app` and `typecheck:api`.
- **Local serving:** `npm run serve` builds the app and runs `scripts/serve.mjs`,
  which serves `app/dist` as static files and mounts the same Hono app under
  `/api` on port 4173. Playwright's `webServer` is unchanged. No Vercel CLI is
  needed to run or test the project.
- **Database access:** `pg` over TCP against Neon's **pooled** connection
  string, from one module-scope pool. Not the Neon HTTP driver: its pool must
  be opened and closed per request, which does not suit an auth library that
  holds one pool. This is also Neon's own guidance for Vercel's default compute
  model (RP-10 database page).
- **Schema and migrations: Drizzle with drizzle-kit.** One tool for ~~the Better
  Auth tables (generated with the Better Auth CLI into the Drizzle schema) and
  for~~ the app's tables (superseded in 5.7: Neon owns the sign-in tables). Migrations run in the Vercel build command before
  `vite build`, against the deployment's own database — production, or the
  preview branch. **Migrations are additive only:** never drop or rename a
  column that running code still reads. Arrives in batch
  [5.1](../../docs/plan/p5-01-neon-database-plumbing.md).
- **Tests run against Postgres without infrastructure: PGlite.** Vitest and the
  local server use an in-process PGlite database with the same migrations
  applied. No Docker, no service container, no CI secret. If a Postgres feature
  PGlite lacks is ever needed, the fallback is a Postgres service container in
  CI — recorded here when it happens.
- **Region and account:** the Neon project lives in Frankfurt
  (`aws-eu-central-1`) under the maintainer's own Neon account, connected to
  Vercel through the Neon-managed integration (env vars injected; account and
  billing stay with the maintainer). Functions run in `fra1`, the same AWS
  region.
- **Environment variables** (names only; values live in Vercel as Sensitive and
  in `.env.local`; **exception, decided 2026-12-08 (owner):** the Neon-made
  database pair and the public `NEON_AUTH_BASE_URL` keep the `readable-secret`
  flag, see security-auth.md): `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_BRANCH`,
  `NEON_AUTH_BASE_URL`, `ALLOWED_EMAILS`, and the public build value
  `VITE_NEON_AUTH_URL`. `.env.example` lists them. The rules
  for secrets are in [security-auth.md](security-auth.md). **Corrected on
  2026-10-17:** until then this list still named `GOOGLE_CLIENT_ID`,
  `GOOGLE_CLIENT_SECRET`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` and
  `AUTH_TEST_MODE`, which the self-run server read until batch 5.7 removed it.
  `.env.example` also names `VERCEL_AUTOMATION_BYPASS_SECRET`, but no API code
  reads it: its one reader is `scripts/probe-deployment.mjs`, and its decision
  is in security-auth.md.
- **Health check:** `GET /api/health` reports `ok`, the commit, the region and,
  from batch 5.1, `db: "ok"` with the query time. It reads no app data and no
  secret beyond the connection string.
- **Data model on the server:** one row per storage key plus an append-only
  history table — see [storage-data-contract.md](storage-data-contract.md).
  Authorization is one `WHERE user_id = ?` on every query; there is no admin
  route and no user listing.
- **Function budget:** 1 of 12. Adding a second function needs a reason
  recorded here.
- **`api/` is Vercel's routing table, not a source folder.** Every `.ts` file in
  it becomes a function at its own public path. Anything there that is not the
  entry must be listed in `.vercelignore`, and `api/one-function.test.ts` fails
  if it is not. The first deployment carried four functions — the entry, both
  test files and the Vitest config — against a budget of one; `/api/health.test`
  was a real route. They failed on invocation because `vitest` is not a
  production dependency, which is luck, not design: `deployed-entry.test.ts`
  spawns a compiler. Lesson 28.

## Decided on 2026-09-15 — in batch 4.2, while building it

- **The Vercel entry exports the application object: `export default app`,
  never `export default app.fetch`.** Vercel's Web-standard export is an
  _object carrying a `fetch` method_; a bare function is read as the other
  supported shape, a Node.js `(request, response)` handler. A Hono app is
  already the first of those.
  Getting this wrong fails **silently**. Vercel calls the bare function with
  Node's `IncomingMessage` and `ServerResponse`, discards the `Response` that
  comes back, and waits for a `response.end()` that a Web-standard handler never
  calls — so every request hangs until the function times out, with no error and
  no log line. `hono/vercel`'s `handle()` is a bare function too and is not the
  fix; it is exactly `(req) => app.fetch(req)`, the same thing by a longer name.
  Found by the second failed deployment; see lesson 27.
- **Corrected 2026-09-17 in batch 5.2b: the catch-all matches one segment, and
  `vercel.json` now carries a rewrite.** `{"source": "/api/:path*",
"destination": "/api/[...all]"}`. Measured on production before the fix:
  `/api/health` and `/api/nope` reached the function, `/api/auth/get-session`
  and `/api/a/b/c` returned Vercel's own `NOT_FOUND` and never did. The original
  claim below was true of every path anyone had tried, and every path anyone had
  tried was one segment deep, because for three batches there was only one
  route. **This cannot be checked locally** — `scripts/serve.mjs` routes with
  Hono and is green either way — so a change to API routing is verified against
  a deployment by requesting a deep path and reading the body. Lesson 33.
- ~~**The catch-all name `api/[...all].ts` is proven**~~, and no `vercel.json`
  rewrite is needed. The first deployment answered `/api/health` and `/api/nope`
  with a _function_ error rather than the static site's 404, which is only
  possible if Vercel matched the catch-all and invoked it.

- **`api/` declares its own module type**, in a three-line `api/package.json`
  holding `{ "type": "module" }`. Node resolves module type from the nearest
  `package.json`, so this makes Node and TypeScript agree that the backend is
  ESM without touching anything else.
  **Do not move this to the root `package.json` instead.** It was tried, and it
  costs 693 type errors: the root `tsconfig.json` uses `module: nodenext`, where
  ESM forbids extensionless relative imports, and every one of the end-to-end
  specs uses them (34 at the time; 38 at batch 5.7). The repository already scopes module type this way in the
  other direction — `docs/research/tools/package.json` pins `"type": "commonjs"`.
- **Superseded on 2026-12-18 (batch 7.4): the local servers import the
  built `api/[...all].js`.** The text below is history.
  **`scripts/serve.mjs` imports `api/[...all].ts` directly.** Node 24 strips
  the types at import time, so the local server has no build step and cannot
  serve a stale compiled copy.
  **This was first written as "no build step between the local server and the
  code that runs in production", and that half was wrong.** Vercel _does_
  compile — per file, transpiling `api/[...all].ts` to `api/[...all].js`, not
  bundling. Production and the local server therefore run the same source
  through two different loaders, which is a difference the suite has to check
  rather than assume: `api/deployed-entry.test.ts` compiles the entry and runs
  the output.
- **Superseded on 2026-12-18 (batch 7.4):** the source in `server/` imports
  by relative paths, and a bundler makes the one deployed file. The rule
  below still describes why the deployed file itself has no relative import.
  **Nothing under `api/` may import a sibling by a relative path.** No spelling
  works in both places — `./x.ts` resolves only under type stripping, `./x.js`
  and `./x` only after compilation — so the application and the Vercel entry
  are one file. When `db/` and `shared/` arrive in Phases 5 and 6, give them
  bare specifiers (workspace packages), which resolve identically either way.
  Discovered by a failed deployment; see lesson 26.
- **The local server refuses a busy port** and exits non-zero, which is the
  `--strictPort` behaviour `vite preview` used to provide.
  `playwright.config.ts` waits on a TCP listen at 4173, not on an HTTP
  response, and `reuseExistingServer` is on outside CI; a server that bound
  somewhere else would let the whole suite run green against the wrong bytes.
- **`GET /api/health` reports `null`, not a placeholder,** for the commit and
  the region when it is not running on a deployment. A caller can then tell
  "not deployed" from "deployed and the region is wrong" — and the region is
  the thing batch 4.1 asks this route to prove.

## Decided on 2026-09-17 — in batch 5.0, while linking the project

- **`neon.ts` is the config-as-code surface, and it is deliberately empty.**
  `neon config init` scaffolds a policy that declares `auth: false` and a branch
  policy with a TTL. That scaffold was replaced with `defineConfig({})`. The two
  are not the same thing: `auth: false` **manages** auth and turns it off, while
  an empty policy leaves every service **unmanaged**. Unmanaged is what this
  project wants today, because the database shape is batch 5.1's decision and
  not this batch's.
- **An empty policy is inert, and that was proven rather than assumed.** Neon's
  own documents disagree on the point: the `neon.ts` announcement describes
  reconciliation as additive, while `@neon/config-runtime` documents a
  `PushConflictError` when a branch has drifted from the policy. `neon config
plan` against `production` answered "No changes — branch production already
  matches the policy", and `neon deploy` then reported the same. **Run `neon
config plan` before every `neon deploy`.** It changes nothing, and it is the
  only honest way to know what the apply will do.
- **`neon.ts` and drizzle-kit do not overlap.** `neon.ts` describes the branch
  and service shape of the Neon project. drizzle-kit owns the schema, and still
  runs in the Vercel build command as decided on 2026-09-09. Neither one reads
  the other.
- **The Neon CLI is local tooling only.** It is installed globally on the
  maintainer's machine, never as a project dependency. No file in
  `.github/workflows/` calls it, and the Vercel build does not. A machine without the CLI can still run every `npm run` script here.
- **`neon deploy` writes `.env.local`, and it merges rather than replaces.** It
  pulls `DATABASE_URL`, `DATABASE_URL_UNPOOLED` and `NEON_BRANCH` from the
  linked branch; `neon env pull` writes the same three. Both rewrite those three
  lines and **leave every other line alone.** This was tested, not assumed: a
  hand-written line was added, `neon env pull` was run, and the line was still
  there. So Phase 5's auth variables can be hand-written into the same file,
  and only the three names above are the CLI's to own. `neon link` is still run
  with `--no-env-pull`, because its own default target is `.env` — a second
  local secrets file would split the one location the secrets inventory names.
- **`@neon/config` and `@neon/env` are devDependencies.** `neon config init`
  installs both into `dependencies`; they were moved. Nothing under `api/` or
  `app/` imports either one. The production dependency set stayed at exactly
  `hono` and `@hono/node-server` then; batch 5.1a added `pg` and
  `drizzle-orm`.
- **`neon.ts` is listed in the root `tsconfig.json`.** A root-level TypeScript
  file that belongs to no project fails typed linting **on the file rather than
  on its contents** — the same failure `eslint.config.mjs` already records for
  itself and for `scripts/`. It was confirmed here before the fix: "was not
  found by the project service". Adding the file to the root project's `include`
  keeps it type-checked, which an ESLint `ignores` entry would not.
- **`.neon` and `skills-lock.json` are ignored.** `.neon` pins this checkout's
  org, project and branch. `skills-lock.json` pins the Neon agent skills, whose
  content installs into `.claude/skills/` and is ignored already — 21 markdown
  files and no script, so nothing there can change how this machine builds or
  tests. Tracking
  either would pin one machine's setup for everyone. The Neon CLI appends
  `.neon` to `.gitignore` itself, as a bare line; it was rewritten into the
  commented block that the rest of the file uses.
- **The project has two branches today:** `production` (the default) and
  `vercel-dev`, both created on 2026-09-17. This does **not** settle the preview
  question in the TBD list below — that stays batch 5.1's decision — but it
  records what exists.

## Decided on 2026-09-17 — in batch 5.1a, the database plumbing

- **Superseded on 2026-09-17 by batch 5.1b — the workspace package does not
  work on Vercel.** The deployment returned `ERR_MODULE_NOT_FOUND` for
  `/var/task/node_modules/@lesson-planner/db/index.ts`: the package directory
  was traced and created, and no TypeScript source was shipped into it. **The
  deployed entry may import published npm packages and nothing else** — not a
  sibling, and not a workspace package of this repository. The database seam
  therefore lives inside `api/[...all].ts`, where its imports (`pg`,
  `drizzle-orm`, `hono`) are ordinary dependencies that `npm ci` installs as
  real JavaScript. `db/` still holds the schema, the migrations and the PGlite
  helper; nothing deployed loads any of them. `api/deployed-entry.test.ts`
  resolves every import in the entry and fails on one that lands on a `.ts`
  file. Lesson 31. The original entry is kept below because the reasoning that
  produced it was sound and only its conclusion was wrong.
- ~~**`db/` is an npm workspace package, `@lesson-planner/db`, and that is how
  `api/` reaches it.**~~ Lesson 26 predicted a bare specifier would work "because
  a package name resolves the same either way". It was measured before anything
  was built on it: Node 24 strips types inside `node_modules`, so a symlinked
  workspace package's `.ts` files load; and `tsc` leaves a bare specifier
  untouched in its output, so the file Vercel compiles resolves the same
  specifier the source did. `api/deployed-entry.test.ts` covers it **in both
  directions** — swapped for `../db/index.ts` it fails, restored it passes.
- **That platform question is now answered: tracing does not ship it.** It was
  deliberately asked while the teacher was still on GitHub Pages, so a broken
  `/api/health` cost nothing; after the 4.3 cutover it would have been an
  outage. The recorded fallback — move the pool and `pingDb` into
  `api/[...all].ts` — is what shipped, in batch 5.1b.
- **The production path never names PGlite.** `db/index.ts` holds the `pg` pool
  and nothing else; `db/testing.ts` holds PGlite and is imported only by the
  tests and `scripts/serve.mjs`, which call `setDb()`. `@electric-sql/pglite`
  is a devDependency, so it is absent from a deployment — a module that names
  it, even on a branch that never runs, is a module the function cannot load.
- **`Db` is a narrow structural type, not drizzle's database type.** The
  node-postgres and PGlite instances are different types, and this batch needs
  one operation from either. ESLint confirmed the type is genuinely structural
  by rejecting an `as unknown as Db` cast as unnecessary. Widen it when a batch
  needs more; a cast becoming necessary later is the seam reporting that the
  two drivers have actually diverged.
- **`db/**` and `drizzle.config.ts` are in the root TypeScript project**, for
  the reason batch 5.0 recorded for `neon.ts`: a file in no project fails typed
  linting on the file rather than on its contents. A `db/tsconfig.json` would
  also work and would make a fourth project and a fourth typecheck script for
  two files. There are still three.
- **Migrations are SQL files plus a programmatic apply, never `drizzle-kit
push`.** PGlite has to run the same migrations the deployment does, in Vitest
  and in `scripts/serve.mjs`, and `push` cannot do that.
- **Migrations are additive only.** Never drop or rename a column that running
  code still reads.
- **`drizzle.config.ts` reads `DATABASE_URL_UNPOOLED`.** Neon's pooled host runs
  PgBouncer in transaction mode and cannot run what a migration needs. Pooled
  for the running function, direct for migrations and `pg_dump`.
- **There is no schema yet, and that is a decision.** `db/schema.ts` defines no
  tables: the Better Auth tables are batch 5.2's and are generated from the
  library, and `documents`/`document_versions` are Phase 6's with their shape
  already set in storage-data-contract.md. `drizzle-kit generate` accordingly
  emits no SQL — confirmed, not assumed. So **5.1's "the migrations apply on
  PGlite" gate moves to 5.2**, which brings the first real migration.
- **Production reaches Neon, measured 2026-09-17.** `GET /api/health` on
  `lesson-planner-lac.vercel.app` answers
  `{"ok":true,"commit":"6154f9b…","region":"fra1","db":"ok","dbQueryMs":3}`.
  So `DATABASE_URL` is set in Vercel's production environment — batch 5.0's
  Neon integration injects it — and the function in `fra1` reaches the database
  in Frankfurt in 3 ms. The equivalent check on a **preview** is not available:
  previews are protected by Vercel Authentication and `/api/health` returns 302
  to `vercel.com/sso-api`, so it needs the bypass secret that security-auth.md
  deliberately has not created yet. **Named on 2026-10-17** (batch
  [4.3b](../../docs/plan/p4-03b-deployment-probe.md)): once the owner has
  created it, `npm run probe:deployment -- <preview URL>` reads a preview's
  health, and without it the probe names the wall instead of failing on HTML.
  The Vercel MCP's `web_fetch_vercel_url` reads a preview with no secret at all
  — measured 2026-10-17 on batch 4.3b's own preview: `db: "ok"` in 60 ms,
  `auth: "ready"`.
- **First request after ten quiet minutes: 426 ms total, of which the database
  query was 30 ms.** A request three seconds later: 302 ms total, 3 ms query.
  Both against production on 2026-09-17.
  **This is not proof of a cold start, and it should not be recorded as one.**
  Two things could not be controlled. Vercel's Fluid Compute reuses function
  instances, so the first request may well have hit a warm one; and production
  is a public URL, so other traffic may have kept the function and the database
  awake. What can be said is narrower and still useful: _no request observed on
  production has cost anything like the 1197 ms that Neon's scale-to-zero wake
  measurably costs_, so nothing here resembles the number RP-05 rejected this
  shape on. The TBD below stays open until someone can hold the deployment
  genuinely idle and watch the first request — which needs a quiet window, not
  a better command.
- **Measured on 2026-09-17.** Neon `vercel-dev`, through the real `pg` path:
  **1197 ms** for the first query after idle (the scale-to-zero wake) and
  **35 ms** warm. RP-10 predicted "about one second in total"; that is met.
  This is the _database_ wake and not the function cold start, which stays TBD
  below. PGlite costs 3794 ms for the first database in a process and ~1500 ms
  for each one after, which is why `api/vitest.config.ts` sets
  `testTimeout: 30000` — a measurement, not a workaround for a flaky test.
  **A hook has its own limit** (decided in batch
  [DEF-066](../../docs/plan/def-066-hook-time-limit.md), 2026-12-21):
  `hookTimeout` is 10 seconds by default and `testTimeout` does not change it.
  Thirteen test files start a PGlite database in `beforeAll`. On a busy machine
  they failed in setup, with all their tests skipped. So `api/vitest.config.ts`
  and `scripts/vitest.config.mjs` both set `hookTimeout: 60000`, and
  `scripts/hook-timeout.test.mjs` pins it. A new project whose tests start a
  database in `beforeAll` sets `hookTimeout` as well.
- **`pg` 8.23 connects under a stricter SSL mode than the string asks for.** It
  warns that "'prefer', 'require', and 'verify-ca' are treated as aliases for
  'verify-full'". Neon's string says `require`; the connection is made and
  works. Nothing to do. It is here because a future `pg` major changing this
  again would look like an unrelated connection failure.
- **A conflict this batch surfaced and did not resolve.** This file says
  migrations "run in the Vercel build command before `vite build`".
  deployment.md records the project's build command as `npm run build:app`.
  Those do not agree, and the build command is a dashboard setting. Batch 5.1
  decides: either `build:app` grows the migrate step, where it is testable, or
  the owner edits the dashboard.

## Decided on 2026-09-17 — in batch 5.2a, the sign-in server (superseded in 5.7)

Batch 5.7 removed this server, its tables and `api/auth.test.ts`. The
allowlist tests moved to `api/webhook.test.ts`. Kept for the history.

- **The Better Auth tables are defined in `api/[...all].ts`, and `db/schema.ts`
  re-exports them.** It looks backwards and it is forced by two constraints that
  point opposite ways. The deployed entry may not import project TypeScript
  (lesson 31, one production outage). And drizzle-kit cannot read the entry:
  its `schema` option is a **glob**, and `api/[...all].ts` contains `[...]`,
  which glob reads as a character class — "No schema files found for path
  config", tried rather than assumed. So the definitions sit where the function
  needs no import at all, and drizzle-kit reads them through a file whose name
  it can glob. One definition, two readers.
- **The schema is verified against the real adapter, not trusted.** The four
  tables were transcribed by hand from Better Auth's core schema, so
  `api/auth.test.ts` runs the actual Drizzle adapter against a PGlite database
  with the actual migration applied, creating a user and reading it back by
  e-mail. A wrong column name fails a test instead of a sign-in.
- **The auth instance is built lazily, and `buildAuth` is exported.** Lazily
  because `GET /api/health` shares this file and must answer on a deployment
  with no auth configured; exported so a test can build a configuration and
  inspect it without touching module state.
- **Rate limiting stores counters in the database.** In memory they do not
  survive a serverless instance, so a burst of attempts can simply land on a
  fresh one.
- **`npm audit --omit=dev` stopped reporting zero, and drizzle-kit did not
  change.** `better-auth` is a production dependency with an **optional** peer
  dependency on `drizzle-kit`, so npm now walks that edge into the production
  tree. Nothing imports it: no file under `better-auth/dist/` or the drizzle
  adapter references it, and loading the entry does not pull it into
  `process.moduleLoadList`. Recorded rather than fixed — the only offered fix is
  thirteen minor versions back.

## Measured on 2026-09-17, after batch 5.2b — the state of sign-in on production (superseded in 5.7)

The `/api/auth/*` route measured here no longer exists. Kept for the history.

- **Deep API paths reach the function now.** `/api/a/b/c` returns Hono's
  `404 Not Found` where it returned Vercel's `NOT_FOUND` before the rewrite.
  That one change is the whole proof that `vercel.json`'s rewrite works.
- **`/api/auth/*` answers 500 on production, and that is the DPA gate holding,
  not a fault.** The Neon production database has **no tables** —
  `information_schema.tables` returns nothing — so Better Auth refuses to start
  for want of its schema. Locally the same routes answer 200, because PGlite
  applies the migrations on every start and nothing applies them to Neon.
  Batch 5.1a decided that deliberately: a migration against a real Neon branch
  is a write, and the first write waits for the owner to accept Neon's and
  Vercel's data processing agreements. The gate is failing **visibly**, which is
  the better direction.
- **The build-command conflict is now the last thing between an accepted DPA and
  a working sign-in**, and it is still undecided. This file says migrations run
  in the Vercel build command; deployment.md records that command as
  `npm run build:app`, which runs none. Either `build:app` grows the step — in
  the repository, where it is testable — or the owner edits the dashboard.
  Whichever is chosen must not run before the DPAs are accepted.

## Decided on 2026-09-17 — in batch 5.3b, after a button shipped that could not work

- **`GET /api/health` reports `auth` as well as `db`, and they are different
  questions.** `SELECT 1` succeeds against a completely empty database, so
  production reported `db: "ok"` while every route under `/api/auth/` answered
  500 for want of its tables. ~~`auth` is `ready | no-schema | no-database |
error`, tested with `to_regclass`, which returns null for a missing table
  rather than throwing.~~ Since batch 5.7, `auth` is `ready | unconfigured`
  (see the first section). It reads no row and no application data.
- **A control belongs on a deployment only when the deployment can honour it.**
  The app reads the _error_ from the session request — a state distinct from
  "nobody is signed in", which is a successful `null` — and renders no account
  control at all when the server cannot answer. The planner then works from
  `localStorage` exactly as it did before sign-in existed. No extra request is
  made to find this out; the session fetch that happens anyway is the signal.
- **"Deployable" is not the same as "right to ship".** It has meant _the live
  site still serves correctly_, and batch 5.3a satisfied that while putting a
  visible button on production that could only fail. Judge a user-facing control
  against the environment it will land in, not only against the suite.

## TBD (all assigned to Phases 4–6)

Each open item names its owner and the date it was raised (batch 6.6 rule,
2026-12-08).

- **Backups that reach back further than 6 hours** (batch 7.7, #103): the
  mechanism is `TBD`. Owner: owner. Raised 2026-12-17. **Postponed by the owner
  on 2026-12-19, in chat: "Postpone backups as post steps in our plan".** It
  runs after batch 8.10 and is no longer a condition of the switch (batch 8.6).
  Until then, three steps cover the switch: the move rehearsed on a Neon branch
  of `production` on the day of the merge, one Neon snapshot before the merge
  (the Free plan allows one manual snapshot), and the teacher's backup file.
  **The cost:** a mistake noticed later than 6 hours after it happened rests
  only on that snapshot, on her backup file, and on `row_history`, which lives
  in the same database as the rows it protects.

- The measured cold start on production (first request after five idle
  minutes) — batch 5.1. Owner: the maintainer; it is a read-only measurement.
  Raised 2026-09-09. No due date recorded.
- ~~Whether a preview deployment gets its own Neon branch through the
  integration, or a fixed `preview` branch — batch 5.1.~~ Resolved on
  2026-11-15: one branch per preview, made by the integration.
- Neon's 90-day inactivity sentence: whether it applies outside Azure regions,
  and whether a monthly keep-alive cron is added — **open owner question,
  recorded in batch 6.5** (raised 2026-11-30; owner: owner; no due date
  recorded): the owner asks Neon. Until it is answered, a
  deployment the teacher does not open for 90 days may be paused or lose its
  data, so do not rely on her being away.
