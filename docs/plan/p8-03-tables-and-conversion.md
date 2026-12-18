# Batch 8.3 — Tables for groups and lessons, the conversion, and `open`

Phase 8 · [Plan home](README.md) · Prev: [8.2](p8-02-limits-for-stored-values.md) ·
Next: 8.4 (not written yet)
· Issue: [#121](https://github.com/denysLystopadskyy/lesson-planner/issues/121)

## Goal

The database has tables for planners, groups, month prices, lessons and their
history. The old `data` document can be turned into rows and back with no
difference, and `POST /api/planner/open` does that move once. Production does
not use any of it yet: every `/api/planner` route answers `404` there until
batch 8.6.

## Test basis

- The [plan](../superpowers/plans/2026-12-17-lesson-tracking.md): "Global
  Constraints", "Names that several batches share", section 8.3, and 8.4 to 8.6
  for what comes next.
- The [design](../superpowers/specs/2026-12-17-lessons-and-week-view-design.md):
  "Data", "Rules the database checks", "Choices", "Moving her data", "Going
  back", and risks R10, R2 and R6.
- The data rules DM-1 to DM-31 in
  [data-modeling.md](../../.claude/context/data-modeling.md).
- The stored shapes in `app/src/types.ts` and
  [storage-data-contract.md](../../.claude/context/storage-data-contract.md);
  the server's shape check `server/documents/validate.ts`; the limits in
  `shared/limits.ts` (batch 8.2).
- The hand-over of batch 8.2: its limits do not look for a date in two month
  rows, a date outside its month row, or a date that does not exist, such as
  `2026-02-30`. This batch must refuse those.
- The stored fixtures `e2e/fixtures/storage/*.json`.
- Issue [#121](https://github.com/denysLystopadskyy/lesson-planner/issues/121),
  "Done when".

## Existing solutions

Looked at before writing our own code, on 2026-12-18.

- **A first-time move that two requests can start together.** Three known
  patterns:
  - A row lock: `insert … on conflict do nothing`, then `select … for update`
    ([INSERT, "ON CONFLICT"](https://www.postgresql.org/docs/current/sql-insert.html#SQL-ON-CONFLICT),
    [row-level locks](https://www.postgresql.org/docs/current/explicit-locking.html#LOCKING-ROWS)).
    A second insert of the same key waits for the first transaction, then
    inserts nothing and reads the committed row.
  - A transaction advisory lock, `pg_advisory_xact_lock`
    ([advisory locks](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)).
    It ends with the transaction, so it is safe on a pooled connection (DM-24),
    but it needs the user id hashed to a number.
  - A unique marker row only, with no lock. It stops a second insert of the
    marker, but not a second insert of the groups, because their ids are new
    UUIDs each time.
  - **Chosen: the row lock on the `planners` row**, the same pattern as
    `saveDocument` in `server/documents/store.ts`. The `planners` row is the
    marker, the lock and the state (`moved_at`) in one place.
- **History of rows.** Known patterns: an audit trigger that copies the old
  row as JSON ([Audit trigger 91plus](https://wiki.postgresql.org/wiki/Audit_trigger_91plus)),
  the `temporal_tables` extension ([arkhipov/temporal_tables](https://github.com/arkhipov/temporal_tables)),
  and history rows written by the application in the same transaction.
  Postgres has no SQL:2011 system versioning in core. **Chosen: one
  `row_history` table that the application writes** (the design, DM-21), as
  `document_versions` is written today. Neon offers no extension we would need,
  and a trigger would also copy rows that a runbook changes. Writing it is
  batch 8.4; this batch creates the table.
- **Foreign keys that carry the owner.** A composite key
  `(user_id, group_id) → (user_id, id)` (DM-8; [constraints](https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-FK)).
  Drizzle writes it with `foreignKey({ columns, foreignColumns })` and a partial
  unique index with `uniqueIndex().on().where()`
  ([Drizzle: indexes and constraints](https://orm.drizzle.team/docs/indexes-constraints)).
  Drizzle has no option for a deferrable foreign key, so `moved_to` is not
  deferrable; batch 8.4 writes the new lesson of a move before the old one.
- **One active lesson per group and day.** A partial unique index
  ([partial indexes](https://www.postgresql.org/docs/current/indexes-partial.html)).
- **Many rows in one statement.** `insert … select … from jsonb_to_recordset($1)`
  ([JSON functions](https://www.postgresql.org/docs/current/functions-json.html)).
  One parameter, typed columns, and the user id from the caller as the first
  selected value.
- **Types from two drivers (DM-17).** `pg` turns a column into a value with
  `pg-types`, by type id, from the text the server sends
  ([node-postgres: types](https://node-postgres.com/features/types)). PGlite
  takes a `parsers` option per query. So the test asks PGlite for the raw text
  of every column and gives it to `pg`'s own parsers. `@electric-sql/pglite-socket`
  would let the real `pg` client connect to PGlite; rejected, because it is one
  more dependency for the same check.
- **Two transactions at once on PGlite.** PGlite runs one transaction at a time:
  its `transaction()` waits on a mutex (`_runExclusiveTransaction` in
  `@electric-sql/pglite` 0.5.8, read in `node_modules`). So a PGlite test can
  show that the second `open` moves nothing, but not the row lock itself. See
  C11.
- **Round-trip tests on random data.** The round trip is a known property
  ("there and back again", [F# for fun and profit](https://fsharpforfunandprofit.com/posts/property-based-testing-2/)).
  The project already has `@faker-js/faker`, seeded, in the browser tests. It
  makes values but has no runner and no shrinking: a failure on a planner with
  300 lessons would not be cut down to the one date that breaks. **Chosen:
  [fast-check](https://fast-check.dev/), a new devDependency, pinned at
  `4.11.1`.** 5.0.0 came out on 2026-12-16 and 5.0.1 on 2026-12-17; the 4.x
  line has had 4.11 since 2026-11-21. Recorded in
  [testing.md](../../.claude/context/testing.md) §2.1.

## Design

### Tables

One migration, `db/migrations/0001_*.sql`. It only creates. Every table has
`user_id`, and every primary key starts with it.

| Table          | Primary key                     | Columns and what an empty value means                                                                                                                                                                                                                                                                                        |
| -------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `planners`     | `user_id`                       | `time_zone`, `confirm_from` (empty: not set yet), `revision`, `moved_at` (empty: the old document is not moved yet), `locked`, `updated_at`                                                                                                                                                                                  |
| `groups`       | `(user_id, id)`                 | `id` uuid, `name`, `price_minor`, `currency`, `participants` (empty: not entered yet), `usual_times` jsonb, `usual_minutes`, `position`, `created_at`, `updated_at`                                                                                                                                                          |
| `group_months` | `(user_id, group_id, month)`    | `price_minor`. No time stamps: a month price shares the version of its group                                                                                                                                                                                                                                                 |
| `lessons`      | `(user_id, id)`                 | `group_id`, `local_date` date, `start_time` (empty: no time), `minutes`, `time_zone`, `status`, `moved_to` (empty: not moved), `charged_month`, `still_paid`, `closed_at`, `earned_price_minor`, `earned_participants`, `earned_currency` (the last four empty: not completed or cancelled late), `created_at`, `updated_at` |
| `row_history`  | `(user_id, id)`, id an identity | `table_name`, `row_id`, `body` jsonb, `change`, `changed_at`                                                                                                                                                                                                                                                                 |

How each rule is met:

- **DM-6, DM-7:** ids are `uuid`. The conversion takes a `newId` function;
  the server passes `crypto.randomUUID()`.
- **DM-8:** `group_months` and `lessons` point to `(user_id, id)` of `groups`,
  and `lessons.moved_to` points to `(user_id, id)` of `lessons`. A link to
  another user's row is refused by the database.
- **DM-9, DM-25:** the primary key of `group_months` starts with its foreign
  key. `lessons` gets `(user_id, group_id)`, `(user_id, moved_to)` and
  `(user_id, local_date)`.
- **DM-10: `restrict` on every foreign key, no `cascade`.** A group with
  lessons or month prices cannot be deleted alone; batch 8.4 deletes the
  children and the group in one transaction. Reason: batch 8.4 writes every
  deleted row to `row_history` in the same transaction. A `cascade` would delete
  rows that the application never saw, so their history would be lost.
- **DM-11:** a column is `not null` unless the table above names its empty value.
- **DM-12:** `check` constraints, `text` and not an enum:
  - `name` is not blank; `price_minor`, `group_months.price_minor` and
    `earned_price_minor` are 0 to 100,000,000; `currency` and `earned_currency`
    are three capital letters (compared with `collate "C"`, as the 8.2 count
    does);
  - `participants` and `earned_participants` are 1 to 500; `minutes` and
    `usual_minutes` are 5 to 1440; `position` is 0 or more;
  - `usual_times` is an object whose keys are `1` to `7` and whose values are
    `HH:MM`; `start_time` is `HH:MM`, `00:00` to `23:59`;
  - `month` and `charged_month` have the form `2026-12`;
  - `status` is one of the five; `still_paid` only for `cancelled`;
    `moved_to` is filled exactly when the status is `moved`, and never names
    the lesson itself;
  - `closed_at` and the three `earned_` columns are all filled when the lesson
    is completed or cancelled late, and all empty otherwise (`num_nonnulls`);
  - `row_history.table_name` is one of the four tables; `change` is `update`
    or `delete`.
- **One active lesson per group and day:** a unique index on
  `(user_id, group_id, local_date)` where the status is planned or completed.
- **DM-13, DM-30:** money is `integer` minor units, with the currency in the
  next column. Nothing in this batch multiplies money.
- **DM-15, DM-16:** a lesson has a local date, a local start time, minutes and
  a time zone name. Moments are `timestamptz`.
- **DM-17:** every read casts `date` and `timestamptz` to text in SQL. C14
  sends every column through `pg`'s parsers.
- **DM-20, DM-22:** the move is one transaction, and nothing of the old
  document changes.
- **DM-21:** `row_history` exists. Batch 8.4 writes it.
- **DM-23:** every query has `user_id = ${userId}`, and
  `api/documents-scope.test.ts` now reads the five new tables too (C15).

### The conversion — `shared/planner/convert.ts`

The names `fromDocument` and `toDocument` are as the plan fixes them. Three
more functions are added: `withCurrencies`, `refusalsOf` and
`documentDifference`.

- **`fromDocument(data, timeZone, newId)`** makes one `GroupItem` per group
  (its `position` is its place in the list) and one `LessonItem` per date. A
  lesson is `planned`, has no time, lasts the group's usual 60 minutes, uses
  the planner's time zone, and is charged in the month of its date.
  Participants and usual times stay empty. A price becomes
  `Math.round(price × 100)` minor units: 19.99 is 1999. It throws when
  `refusalsOf` finds anything.
- **`toDocument(groups, lessons)`** makes the old document: groups in
  `position` order; `price` is `priceMinor / 100`; `dates` are the dates of the
  group's **planned and completed** lessons, sorted; one month row for each
  month price, holding that month's dates. The old document cannot hold any
  other status; after batch 8.8 there is no way back to it (design, "Going
  back").
- **A legacy group with no `currency` (DEF-003).** Today the app shows it in
  the default currency of the settings. A `groups` row needs a currency, so
  `withCurrencies(data, defaultCurrency)` writes that currency in before the
  move. It changes nothing else. After the move a later change of the default
  currency no longer changes that group; this follows from the design's
  `currency` column. Batch 8.6 must name it to the owner before the move.
- **`refusalsOf(data)`** lists every reason why a document cannot be held by
  the tables. **A document with any reason is refused, never changed.** The
  move answers `422` with the reasons, and nothing is written. The reasons, one
  equivalence partition each:
  1. a group price that is not 0 to 1,000,000 with at most two decimals;
  2. a month price that breaks the same rule;
  3. a currency that is not three capital letters;
  4. a date that does not exist, such as `2026-02-30` or `0000-01-01`;
  5. a date listed twice in `dates`, or twice in one month row;
  6. a date in a month row of another month;
  7. a date in a month row that is not in `dates`;
  8. a date in `dates` whose month has a row that does not list it;
  9. a field the tables do not hold, on a group or a month row: it would be
     lost silently;
  10. a blank name.
- **`documentDifference(original, rebuilt)`** compares two documents in a
  normal form and names the first difference, or answers `null`. The normal
  form, from the design's "Moving her data", step 3:
  - the order of dates does not count;
  - an absent `monthlyOverrides` and `{}` are the same (the app reads both as
    "no month rows", `schedule.ts`);
  - everything else counts: the order of groups, each name, price, currency,
    date, month row and month price.

### The route — `POST /api/planner/open`

- **Off in production.** `server/app.ts` exports `createApp({ planner })`. The
  planner routes are mounted only when `planner` is `true`. `app`, the
  deployed application, is `createApp({ planner: false })`; batch 8.6 changes
  that line. The tests use `true`.
- **The body** is `OpenRequest`: `timeZone`, an IANA name such as
  `Europe/Warsaw` (an offset such as `+01:00` is refused), and an optional
  `confirmFrom`, a real date. Anything else is `400`.
- **Sign-in and the allowlist** as for the documents: `401`, `403`, `500`.
- **One transaction:**
  1. `insert into planners … on conflict (user_id) do nothing`, then
     `select … for update`. A second `open` waits here.
  2. `locked` set: `503`, "The planner is closed for a few minutes."
  3. `moved_at` empty: read the `data` and `settings` documents, check the
     shape with `validateDocument`, fill in currencies, and refuse with `422`
     if `refusalsOf` finds anything. Write the groups, month prices and
     lessons; read them back; build the document; compare. A difference is a
     `422`. Otherwise set `moved_at`. A user with no `data` document gets an
     empty planner.
  4. `confirmFrom` is saved only when the planner has none.
  5. Answer `200` with the whole `Planner`.
- **Every refusal undoes everything,** the `planners` row included. The old
  documents are never changed.
- `422` and `503` and not `500`, because the app repeats a `500` without end.

## Product risks

| Risk                                                                                  | Likelihood | Impact | Risk level                                 | Effect on testing                                                                                              |
| ------------------------------------------------------------------------------------- | ---------- | ------ | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| R10 (design): the move changes or loses data                                          | TBD        | 3      | proposed high in the design; not rated yet | Metamorphic testing on every fixture and on random planners; a refusal for each partition; fault seeding table |
| R6: another account can read or change her data                                       | 2–3        | 3      | high (owner, 2026-11-15)                   | DM-8 links tested on the database; the scope checklist extended to the new tables; fault seeding               |
| R2: a month has the wrong dates                                                       | TBD        | TBD    | medium until rated                         | 3-value BVA on prices and dates; the round trip keeps every date in its month                                  |
| New, this page: her data moves before batch 8.6, so the app keeps saving the old copy | 1          | 3      | low likelihood, high impact; treated high  | The built entry answers `404` (characterization test with a seeded fault)                                      |
| New, this page: the migration changes an existing table or row                        | 1          | 3      | treated high                               | Schema and rows of the old tables compared before and after, on PGlite and on production                       |

## Entry criteria

- [x] Batch 7.4 is merged (#149): `server/`, `shared/`, the built entry.
- [x] Batch 8.2 is merged (#150): `shared/limits.ts`.
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships. The
      production migration needs the owner's yes; it is an exit criterion,
      not a file from a later batch.

## Test conditions

Levels: CT is component testing (a pure module), CIT is component integration
testing (the Hono app with PGlite). All tests are functional and black-box
unless the row says otherwise.

| ID  | Test condition                                                                              | Test level | Test type             | Technique                                         | Coverage items                                                                                                                                                                                                                                                                                                                                                  | File                                                      |
| --- | ------------------------------------------------------------------------------------------- | ---------- | --------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| C1  | The round trip gives the same document for every stored fixture                             | CT         | functional            | metamorphic testing                               | 3: `empty`, `legacy` (after `withCurrencies`), `realistic`                                                                                                                                                                                                                                                                                                      | `api/planner-convert.test.ts`                             |
| C2  | The round trip holds on random planners                                                     | CT, CIT    | functional            | metamorphic testing with random testing           | 3 MRs on 200 planners (seed fixed): MR1 `toDocument(fromDocument(x))` equals `x`; MR2 another `newId` gives the same document; MR3 shuffled dates give the same document. On PGlite: MR1 through `open`, 10 planners                                                                                                                                            | `api/planner-convert.test.ts`, `api/planner-open.test.ts` |
| C3  | Money is exact                                                                              | CT         | functional            | 3-value BVA                                       | 7 prices: 0, 0.01, 19.99, 999,999.99, 1,000,000 accepted and kept; -0.01 and 1,000,000.01 refused (C4)                                                                                                                                                                                                                                                          | `api/planner-convert.test.ts`                             |
| C4  | A document the tables cannot hold is refused with a reason                                  | CT         | functional            | equivalence partitioning                          | 11 partitions: the valid one, and refusals 1 to 10                                                                                                                                                                                                                                                                                                              | `api/planner-convert.test.ts`                             |
| C5  | The comparison counts what matters and only that                                            | CT         | functional            | decision table testing                            | 9 rules: date order, absent `monthlyOverrides` (no difference); a lost date, a price off by 0.01, a month without its price, an extra month row, group order, a currency, a name (a difference)                                                                                                                                                                 | `api/planner-convert.test.ts`                             |
| C6  | Every `check` constraint holds its limit                                                    | CIT        | functional            | 3-value BVA and equivalence partitioning          | 70 test cases: `groups` 29 (price 6, participants 7, minutes 4, position 1, currency 3, name 1, usual times 7, two of them arrays), `group_months` 6, `lessons` 28 (minutes, start time, month, status, time zone, `still_paid`, `moved_to`, the closed and earned decision table, the earned limits, one active lesson per day), `planners` 4, `row_history` 3 | `api/planner-schema.test.ts`                              |
| C7  | The database checks every link (DM-8, DM-10)                                                | CIT        | functional            | equivalence partitioning                          | 8: a month price, a lesson and `moved_to` to the user's own rows (3, accepted) and to another user's rows (3, refused); deleting a group with a lesson, and with a month price (2, refused)                                                                                                                                                                     | `api/planner-schema.test.ts`                              |
| C8  | The migration only adds                                                                     | CIT        | functional            | equivalence partitioning: old tables / new tables | 2: the columns, constraints and indexes of `documents` and `document_versions`, and one row of each, are the same before and after `0001`                                                                                                                                                                                                                       | `api/planner-schema.test.ts`                              |
| C9  | `open` moves the old document once and then only reads                                      | CIT        | functional            | state transition testing                          | 4 transitions: no planner → moved (with a `data` document); no planner → moved (no document, empty planner); moved → moved (no second move, later documents ignored); locked → `503`                                                                                                                                                                            | `api/planner-open.test.ts`                                |
| C10 | `open` checks the caller and the body                                                       | CIT        | functional            | equivalence partitioning                          | 9: no token, a user who is not allowlisted, not JSON, no time zone, an unknown time zone, an offset, a bad `confirmFrom`; `confirmFrom` saved when none; kept when one exists                                                                                                                                                                                   | `api/planner-open.test.ts`                                |
| C11 | Two `open` calls at the same time move once                                                 | CIT        | functional            | error guessing                                    | 1: two calls in parallel give one planner, one set of groups and lessons, and two equal answers. On PGlite this proves "the second call moves nothing", not the row lock (see Existing solutions)                                                                                                                                                               | `api/planner-open.test.ts`                                |
| C12 | A failed comparison leaves no row                                                           | CIT        | functional            | fault injection                                   | 3 faults put into the conversion through `vi.mock`: a lost date, a price off by one minor unit, a month without its price. Each gives `422` and no row in any of the four tables, `planners` included                                                                                                                                                           | `api/planner-open.test.ts`                                |
| C13 | A refused document leaves no row and the documents unchanged                                | CIT        | functional            | equivalence partitioning                          | 2: a refusal from `refusalsOf`, and a body that fails `validateDocument`                                                                                                                                                                                                                                                                                        | `api/planner-open.test.ts`                                |
| C14 | Every column the planner reads gives the same value through `pg` and through PGlite (DM-17) | CIT        | functional, white-box | equivalence partitioning on column types          | every column of the four reads (planner, groups, month prices, lessons) with every field filled; each type id is one that `pg` returns as text, number or boolean                                                                                                                                                                                               | `api/planner-open.test.ts`                                |
| C15 | Every query on the new tables is scoped to the caller                                       | static     | white-box             | checklist-based testing                           | 22 `sql` templates on the seven tables: 9 of the documents, 13 of the planner (the pinned count was 9)                                                                                                                                                                                                                                                          | `api/documents-scope.test.ts`                             |
| C16 | The deployed entry answers `404` for `/api/planner/open`                                    | CIT        | functional            | equivalence partitioning                          | 2: with no token and with a token header. Characterization test: it passes before the code; its seeded fault is a build with `planner: true`                                                                                                                                                                                                                    | `api/deployed-entry.test.ts`                              |
| C17 | The documents API answers exactly as before                                                 | CIT        | functional            | regression testing                                | `api/documents.test.ts`, `api/validation-parity.test.ts` and `api/limit-count.test.ts` unchanged and passing                                                                                                                                                                                                                                                    | existing files                                            |
| C18 | The old document holds what it can: planned and completed lessons                           | CT         | functional            | equivalence partitioning                          | 5 statuses: planned and completed are kept; cancelled, postponed and moved are left out                                                                                                                                                                                                                                                                         | `api/planner-convert.test.ts`                             |
| C19 | A rule of the database that refuses a row inside the move is a `422`, never a `500`         | CIT        | functional            | fault injection                                   | 1: a group price below 0 put into the conversion through `vi.mock` reaches the database; `422` names `groups_price_minor_check`, and no row is left                                                                                                                                                                                                             | `api/planner-open.test.ts`                                |

Coverage items in total: 3 + 4 + 7 + 11 + 9 + 70 + 8 + 2 + 4 + 9 + 1 + 3 + 2 + 1 + 22 + 2 + 3 + 5 + 1 = 167.

C19 and the two array cases of C6 came from the final review (see below). C18 was added while writing the tests: `toDocument` must say what it does with the statuses the old document cannot hold. The C6 and C7 counts were corrected to the test cases written. C12 is in `planner-open.test.ts`, not in a file of its own, because `vi.mock` passes the real module through unless a test names a fault.

## Tasks

- [x] Commit this page and the hub row first (`f72814a`).
- [x] `Test:` C16 on the built entry (`30a7736`).
- [x] Red: stub `shared/planner/convert.ts`, the planner reads and
      `createApp`; write C1 to C15 and C18; add `fast-check` with its lockfile
      (`e02b0db`). Each Red command failed for its stated reason.
- [x] Green: `shared/planner/types.ts`, `convert.ts`, the schema and
      `npm run db:generate`, the route, `npm run build:api` (`b52e384`).
- [x] Read the generated SQL by eye.
- [x] Run the full local checks (not the end-to-end suite).
- [x] Fault seeding: 17 faults, 16 caught (see the table).
- [x] Owner's yes: test the migration on a Neon branch of production.
- [x] Final review on the strongest model; findings 1, 2, 5 and 8 fixed,
      the corrected migration tested again on Neon (owner's yes).
- [x] Owner's yes: apply it to production (`complete_database_migration`),
      then compare the old tables' schema and row counts with "before".
- [x] Close batch 8.2 in the records (a subagent; its edits read, `5ea8d00`).
- [ ] Open the pull request with `Closes #121`; read CI on the final head.

## TDD log

C16 is a characterization test (testing.md §1.5): it passes before the code,
so it is in the `Test:` commit `30a7736` and has no Red row. Its seeded fault
is row 15 of the fault seeding table.

| Step  | Commit    | Command                                      | Result                                                             |
| ----- | --------- | -------------------------------------------- | ------------------------------------------------------------------ |
| Red   | `e02b0db` | `npx vitest run api/planner-convert.test.ts` | fails with: `Error: not implemented`                               |
| Red   | `e02b0db` | `npx vitest run api/planner-schema.test.ts`  | fails with: `to have a length of 2 but got 1`                      |
| Red   | `e02b0db` | `npx vitest run api/planner-open.test.ts`    | fails with: `AssertionError: expected 404 to be 200`               |
| Red   | `e02b0db` | `npx vitest run api/documents-scope.test.ts` | fails with: `to have a length of 22 but got 9`                     |
| Green | `b52e384` | `npm run test:unit`                          | passes: 39 files, 1066 tests                                       |
| Red   | `89b6a59` | `npx vitest run api/planner-schema.test.ts`  | fails with: `expected 'accepted' to be 'groups_usual_times_check'` |
| Red   | `89b6a59` | `npx vitest run api/planner-open.test.ts`    | fails with: `AssertionError: expected 500 to be 422`               |
| Green | `d4acd84` | `npm run test:unit`                          | passes: 39 files, 1069 tests (run at `c692785`)                    |

- The second cycle (`89b6a59`, `d4acd84`) answers two findings of the final
  review. The `Test:` commit `c692785` widens the scope checklist; it has no
  Red row (rows 16 and 17 of the fault seeding table are its proof).
- At the Red commit the C6 and C7 rows also failed, each on
  `relation "groups" does not exist` (or the table it inserts into). The Red
  row of `planner-schema` names C8's message instead, because it fails the
  same way however `@lesson-planner/db` is resolved.
- The Green commit also changes three test files without changing what they
  test: the test ids lose a 12-digit run that `npm run check:pii` refuses
  (`a00000000001` instead of `000000000001`), and lint asked for three
  rewrites (no unused destructured names, no `delete` of a computed key, a
  typed `pg` parser).

## Acceptance criteria

- [ ] **Given** her account on production, **when** this batch is deployed,
      **then** she opens, edits and saves her planner exactly as before, and
      `POST /api/planner/open` answers `404`.
- [ ] **Given** an account with a `data` document, **when** `open` runs for the
      first time (in the tests, with `planner: true`), **then** the answer holds
      every group in the same order, every date, every price and month price,
      and every currency, and a second `open` moves nothing.
- [ ] **Given** a document the tables cannot hold, **when** `open` runs, **then**
      the answer names each reason, and nothing is written.

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI.
- [x] Coverage: covered coverage items ÷ identified coverage items = 167 / 167.
- [x] The TDD log is complete, with the fault seeding table.
- [x] The migration is applied to production with the owner's yes, and the new
      tables exist there; the old tables have the same schema and row counts
      before and after.
- [x] Every new anomaly has a DEF row or an explanation on this page.
- [ ] Counts: `test:unit` _N_, `test:e2e` _N_.

## Confirmation and regression testing

- **Impact analysis.** The documents routes are not changed. `server/app.ts`
  now builds the application in a function; the deployed `app` mounts the same
  three subjects as before. `app/src/types.ts` re-exports the stored shapes
  from `shared/planner/types.ts`, so the app's code does not change.
- **Regression suites:** `api/documents.test.ts`, `api/validation-parity.test.ts`,
  `api/limit-count.test.ts`, `api/deployed-entry.test.ts` (C1 to C3 there), the
  whole unit suite, and the end-to-end suite in CI.
- No defect is fixed here, so there is no confirmation testing.

## Fault seeding

Each defect was put into the code by a script, the named file ran, and the
code was restored (2026-12-18; rows 1 to 15 at `b52e384`, rows 16 and 17 at
`c692785`).

| #   | Defect put in on purpose                                                 | Result                                                                                                                                                                      |
| --- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | A price rounded down, not to the nearest (`Math.floor`)                  | caught: 2 of 40 fail in `planner-convert` (C2 MR1, C3 19.99)                                                                                                                |
| 2   | A lost date: `toDocument` drops a group's first date                     | caught: 4 fail (C1 legacy and realistic, C2 MR1, C18)                                                                                                                       |
| 3   | A month price off by one minor unit in `fromDocument`                    | caught: 8 fail (C1, C2, C3)                                                                                                                                                 |
| 4   | A month without its price: `toDocument` drops the first month row        | caught: 2 fail (C1 realistic, C2 MR1)                                                                                                                                       |
| 5   | Refusal 6 (a date in the row of another month) not checked               | caught: 1 fails (C4 refusal 6)                                                                                                                                              |
| 6   | The comparison ignores dates                                             | caught: 1 fails (C5 "a lost date")                                                                                                                                          |
| 7   | `open` moves every time (no `moved_at` check)                            | caught: 2 of 20 fail in `planner-open` (C9 moved → moved, C11)                                                                                                              |
| 8   | No `on conflict do nothing` on the `planners` insert                     | caught: 4 fail (C9 twice, C10 `confirmFrom`, C11)                                                                                                                           |
| 9   | No `for update` (the row lock)                                           | **not caught**: 20 of 20 pass. PGlite runs one transaction at a time, so no test on it can show the lock. Postgres documents the behaviour; the code follows `saveDocument` |
| 10  | The move skips the comparison                                            | caught: 3 fail (C12, each fault)                                                                                                                                            |
| 11  | `local_date` read without `::text` (DM-17)                               | caught: 1 fails (C14)                                                                                                                                                       |
| 12  | The month price read without `user_id = ${userId}`                       | caught: 1 of 27 fails in `documents-scope` (C15)                                                                                                                            |
| 13  | The price check left out of the migration                                | caught: 2 of 72 fail in `planner-schema` (C6, the two prices above the limit)                                                                                               |
| 14  | A link without `user_id`: `lessons.group_id` to `groups.id` alone        | caught: 1 fails (C7, a lesson in another user's group)                                                                                                                      |
| 15  | The deployed entry built with `planner: true` (C16's fault)              | caught: 2 of 15 fail in `deployed-entry` (C16, both)                                                                                                                        |
| 16  | A quoted `sql.raw("select id from lessons")` in `server/planner/open.ts` | caught after `c692785`: 1 of 27 fails in `documents-scope` (the raw-text rule). The rule before it read only template literals                                              |
| 17  | `from planners, lessons` with one `user_id` predicate (a comma join)     | caught after `c692785`: 1 of 27 fails (query 7). Before it, a comma join counted as one read                                                                                |

## Results

- **Local, at `b52e384`:** `test:unit` 39 files, 1066 tests passed. The three
  typechecks, `lint`, `format:check` and `check:pii` exit 0. The end-to-end
  suite is not run locally (port 4173 is shared); CI runs it.
- **Generated SQL, read by eye:** five `create table`, three foreign keys that
  each carry `user_id`, four indexes and the partial unique index, every
  `check` with its name, no placeholder. It changes no existing table.
- **Production, read only, counts only, 2026-12-18 before the migration:** no
  group without a currency, no field the tables do not hold (group or month
  row), no date in the row of another month, no row date missing from
  `dates`, no date missing from its month row, no blank name: every count 0.
  With the release-day count of 8.2 (prices, currencies, repeated dates, dates
  that do not exist: all 0), no reason of `refusalsOf` applies to her data
  today. Batch 8.6 counts again on the day of the move.
- **Production before, read only:** `documents` 3 rows, `document_versions` 4
  rows; public tables `document_versions`, `documents`; the md5 of the old
  tables' columns `1108ec56…`, constraints `6f5f2a2f…`, indexes `71a7347f…`.
- **First Neon test branch** (owner's yes in chat, 2026-12-18: "Yes, test on a
  branch"): `prepare_database_migration` made `br-orange-cherry-b19nqjcs`
  (`mcp-migration-2026-12-18T18-31-09`) from `production` and applied the 12
  statements of the first `0001`, migration id
  `fdb8686e-ed3d-48c7-bf20-fc779e77878f`. There: `documents` 3 and
  `document_versions` 4 rows, the same three md5 values; seven public tables;
  69 constraints and 9 indexes on the new tables; no row in them. Postgres
  18.7 evaluates the time and currency checks as PGlite does.
- **That migration was discarded** (owner's yes, 2026-12-18: "Yes, both"),
  because the final review changed `0001` (finding 1). `complete_database_migration`
  with `apply_changes: false`: nothing applied, `br-orange-cherry-b19nqjcs`
  deleted.
- **Second Neon test branch** (the same yes): the corrected
  `0001_curved_joseph.sql` on `br-young-bar-b1vlaz5c`
  (`mcp-migration-2026-12-18T19-52-11`), migration id
  `bdef3d02-0d9c-4592-aa57-cf97863f9944`, 12 statements. There: `documents` 3
  and `document_versions` 4 rows, the same three md5 values as production;
  seven public tables; 69 constraints and 9 indexes on the new tables; no row
  in them; `groups_usual_times_check` holds `strict`, and the strict path finds
  `{"1":["17:00"]}` and not `{"1":"17:00","2":"09:30"}`.
- **Production** (owner's yes in chat, 2026-12-18: "Yes, apply to
  production"): `complete_database_migration` applied migration
  `bdef3d02-0d9c-4592-aa57-cf97863f9944` (12 statements) to `production`
  (`br-polished-term-b1eassui`) and deleted `br-young-bar-b1vlaz5c`. After it,
  read only: `documents` 3 and `document_versions` 4 rows, as before; the md5
  of the old tables' columns `1108ec56…`, constraints `6f5f2a2f…` and indexes
  `71a7347f…`, as before; seven public tables; 69 constraints and 9 indexes on
  the new tables, no row in them; `groups_usual_times_check` holds `strict`.
- **Neon branches after these steps:** `production`, and
  `preview/claude/p8-03-tables-and-conversion-3ac9e8`
  (`br-delicate-grass-b1liiucp`), made by Vercel for this pull request from
  production at 18:23 UTC, before the migration (DEF-035). Not deleted.

## Final review

A review of the whole branch on the strongest model (2026-12-18) found no high
finding. It checked every price from 0 to 1,000,000.00 in steps of 0.01 for
exact minor units, and every JS refusal against the SQL check it protects. It
found no document that the shape check accepts and `refusalsOf` passes which
changes in the round trip or breaks a check.

| #   | Finding                                                                                                   | Level  | What was done                                                                                                                                                                                                                     |
| --- | --------------------------------------------------------------------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `groups_usual_times_check` accepted `{"1":["17:00"]}`: the jsonpath ran in lax mode, which unwraps arrays | medium | Fixed before production: `strict`, `0001` generated again, C6 gets two array cases (`89b6a59`, `d4acd84`)                                                                                                                         |
| 2   | `backend.md` and `storage-data-contract.md` said the tables were on production before they were           | medium | Reworded to what is true; they change again only after the production step                                                                                                                                                        |
| 3   | `groups_name_check` (`btrim`) strips spaces only, so a tab-only name passes the database                  | low    | Kept. The JS checks (`validateDocument`, `refusalsOf`) refuse it first. A stricter check could refuse a name the JS accepts (U+0085 is not trimmed by JS) and turn the move into an error. Every write path must run the JS check |
| 4   | `moved_to` is not tied to the same group and is not unique                                                | low    | [DEF-046](def-registry.md), for batch 8.4 or 8.8: both rules can be added by an add-only migration                                                                                                                                |
| 5   | The scope checklist missed a quoted `sql.raw` and a comma join                                            | low    | Fixed in `c692785`; fault seeding rows 16 and 17                                                                                                                                                                                  |
| 6   | `open` reads the `data` document without a lock, so a document save during the move could be left behind  | low    | [DEF-047](def-registry.md), for batch 8.6, which needs both remedies (see below)                                                                                                                                                  |
| 7   | `timeZone` is stored as sent (`europe/warsaw` passes `Intl`); an unusual browser zone would be a `400`    | low    | [DEF-048](def-registry.md), for batch 8.5 or 8.6: send a canonical name (`Intl.DateTimeFormat().resolvedOptions().timeZone`)                                                                                                      |
| 8   | A database refusal inside the move was a `500`                                                            | low    | Fixed: a `422` that names the rule, C19 (`89b6a59`, `d4acd84`)                                                                                                                                                                    |

**Finding 6, checked against `saveDocument`** (`server/documents/store.ts`,
read on 2026-12-18; not run, because PGlite cannot run two transactions at
once). Neither a `410` nor a lock on the read is enough alone.

- A save that is in flight when `open` reads holds `for update` on the `data`
  row. `open` reads without a lock, so it gets the old body. With `for share`,
  `open` waits for the save and then reads the new body.
- A save that starts after `open` holds that lock waits, and then writes after
  the move. The row did not change, so its `baseUpdatedAt` still matches. It
  must check `planners.moved_at` inside its transaction, after it has its row
  lock, with a plain `select` (a lock on `planners` there could deadlock with
  `open`, which takes the two rows in the other order). A `410` decided before
  the transaction is too early.
- An account with no `data` row has nothing for `open` to lock, so a first
  save could still slip through. Batch 8.6 should cover that case too. It is
  not the teacher's case: she has a `data` document.

## Merge order and dependencies

Depends on 7.4 and 8.2, both merged. Deployable: yes. The deployed entry mounts
no planner route, and the new tables are empty, so the live site serves exactly
as before. The migration must reach production **before** the merge, with the
owner's yes (plan, "Global Constraints").

The pull request description ends with `Closes #121`.
