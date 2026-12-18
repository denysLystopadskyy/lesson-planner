# Batch 8.3 — Tables for groups and lessons, the conversion, and `open`

Phase 8 · [Plan home](README.md) · Prev: [8.2](p8-02-limits-for-stored-values.md) ·
Next: 8.4 (not written yet)
· Issue: [#121](https://github.com/denysLystopadskyy/lesson-planner/issues/121)

**Merged** on 2026-12-18 in [#151](https://github.com/denysLystopadskyy/lesson-planner/pull/151)
at 20:16 UTC as squash commit `7849a7b` (final pull request head `9677bf3`). Shortened on
2026-12-18; the full page is `7849a7b:docs/plan/p8-03-tables-and-conversion.md`.

## Goal

Tables for planners, groups, month prices, lessons and history. The old `data`
document moves into them once, via `POST /api/planner/open`. Production uses none of it until batch 8.6.

## What landed

- **Tables:** one migration, `db/migrations/0001_curved_joseph.sql`, that only
  creates. Five tables (`planners`, `groups`, `group_months`, `lessons`,
  `row_history`), each keyed by `user_id`. Columns are in `db/schema.ts`.
- **The route:** `POST /api/planner/open`, mounted only by `createApp({ planner: true })`.
- **Tests:** `test:unit` 1069 tests in 39 files; `test:e2e` 282 passed, 5 skipped
  (CI run 50378386288 on `9677bf3`).
- **Records:** three context files have a "Built in batch 8.3" section. Lesson numbers: none.
- **DEF ids:** DEF-046 to DEF-048 stay open. DEF-003 is handled by `withCurrencies`.

## Design

### Tables

Rules from [data-modeling.md](../../.claude/context/data-modeling.md), and how each is met:

- **DM-6, DM-7:** `uuid` ids. The conversion takes `newId`; the server passes `crypto.randomUUID()`.
- **DM-8, DM-9, DM-25:** links are `(user_id, id)` pairs; the database refuses a link to another user's row. Indexes on `lessons` as the design names them.
- **DM-10:** `restrict` on every foreign key, no `cascade`, so batch 8.4 writes each deleted row to `row_history` first. `lessons.moved_to` is not deferrable, so 8.4 writes the new lesson before the old one.
- **DM-11, DM-12:** `not null` unless the empty value is named; named `text` checks; a partial unique index for one active lesson per group and day.
- **DM-13, DM-30, DM-15 to DM-17:** money is `integer` minor units; a lesson has a local date, start time, minutes and zone name; reads cast dates to text (C14).
- **DM-20, DM-21, DM-22, DM-23:** the move is one transaction and the old document does not change; `row_history` exists; every query has `user_id` (C15).

### The conversion — `shared/planner/convert.ts`

- **`fromDocument(data, timeZone, newId)`** makes one group row per group and one lesson per date.
- **`toDocument(groups, lessons)`** keeps planned and completed lessons only (C18).
- **`withCurrencies(data, defaultCurrency)`** fills in the default currency of a legacy group (DEF-003).
- **`refusalsOf(data)`** lists the reasons the tables cannot hold a document. Such a
  document is refused with `422`, never changed. The reasons, one partition each:
  1. a group price that is not 0 to 1,000,000 with at most two decimals;
  2. a month price that breaks the same rule;
  3. a currency that is not three capital letters;
  4. a date that does not exist, such as `2026-02-30` or `0000-01-01`;
  5. a date listed twice in `dates`, or twice in one month row;
  6. a date in a month row of another month;
  7. a date in a month row that is not in `dates`;
  8. a date in `dates` whose month row does not list it;
  9. a field the tables do not hold, on a group or a month row;
  10. a blank name.
- **`documentDifference`** names the first difference in a normal form (date order does not count).

### The route — `POST /api/planner/open`

- **Off in production:** the deployed app is `createApp({ planner: false })`; batch 8.6 changes it.
- **Body:** `OpenRequest` (`timeZone` as an IANA name, optional `confirmFrom`); anything else is `400`.
- **One transaction:** insert `planners` on conflict do nothing, then `select … for update`; a second `open` waits. `locked` gives `503`. Otherwise an empty `moved_at` triggers the move, the comparison and the `moved_at` set. Any refusal (`422`) undoes everything; never `500`, which the app repeats without end.

## Existing solutions

Chosen options, looked at on 2026-12-18. Full list: `7849a7b:docs/plan/p8-03-tables-and-conversion.md`.

- **Two requests moving at once:** a row lock on the `planners` row, as `saveDocument` does. Rejected: an advisory lock, and a marker row with no lock.
- **History:** one `row_history` table, written by the application. Rejected: an audit trigger.
- **Round-trip tests:** [fast-check](https://fast-check.dev/) 4.11.1, a new devDependency ([testing.md](../../.claude/context/testing.md) §2.1).
- **PGlite limit:** it cannot show the row lock. C11 proves only that the second `open` moves nothing.

## Test conditions

Levels: CT is component testing; CIT is component integration testing (with PGlite).

| ID  | Test condition                                                                      | Level   | Type                  | Technique                                    | Coverage items | File                                                      |
| --- | ----------------------------------------------------------------------------------- | ------- | --------------------- | -------------------------------------------- | -------------- | --------------------------------------------------------- |
| C1  | The round trip gives the same document for every stored fixture                     | CT      | functional            | metamorphic testing                          | 3              | `api/planner-convert.test.ts`                             |
| C2  | The round trip holds on random planners (MR1 to MR3, and MR1 on PGlite)             | CT, CIT | functional            | metamorphic testing with random testing      | 4              | `api/planner-convert.test.ts`, `api/planner-open.test.ts` |
| C3  | Money is exact                                                                      | CT      | functional            | 3-value BVA                                  | 7              | `api/planner-convert.test.ts`                             |
| C4  | A document the tables cannot hold is refused with a reason                          | CT      | functional            | equivalence partitioning                     | 11             | `api/planner-convert.test.ts`                             |
| C5  | The comparison counts what matters and only that                                    | CT      | functional            | decision table testing                       | 9              | `api/planner-convert.test.ts`                             |
| C6  | Every `check` constraint holds its limit                                            | CIT     | functional            | 3-value BVA and equivalence partitioning     | 70             | `api/planner-schema.test.ts`                              |
| C7  | The database checks every link (DM-8, DM-10)                                        | CIT     | functional            | equivalence partitioning                     | 8              | `api/planner-schema.test.ts`                              |
| C8  | The migration only adds                                                             | CIT     | functional            | equivalence partitioning: old and new tables | 2              | `api/planner-schema.test.ts`                              |
| C9  | `open` moves the old document once and then only reads                              | CIT     | functional            | state transition testing                     | 4              | `api/planner-open.test.ts`                                |
| C10 | `open` checks the caller and the body                                               | CIT     | functional            | equivalence partitioning                     | 9              | `api/planner-open.test.ts`                                |
| C11 | Two `open` calls at the same time move once                                         | CIT     | functional            | error guessing                               | 1              | `api/planner-open.test.ts`                                |
| C12 | A failed comparison leaves no row                                                   | CIT     | functional            | fault injection                              | 3              | `api/planner-open.test.ts`                                |
| C13 | A refused document leaves no row and the documents unchanged                        | CIT     | functional            | equivalence partitioning                     | 2              | `api/planner-open.test.ts`                                |
| C14 | Every column the planner reads gives the same value through `pg` and PGlite (DM-17) | CIT     | functional, white-box | equivalence partitioning on column types     | 1              | `api/planner-open.test.ts`                                |
| C15 | Every query on the new tables is scoped to the caller                               | static  | white-box             | checklist-based testing                      | 22             | `api/documents-scope.test.ts`                             |
| C16 | The deployed entry answers `404` for `/api/planner/open`                            | CIT     | functional            | equivalence partitioning                     | 2              | `api/deployed-entry.test.ts`                              |
| C17 | The documents API answers exactly as before                                         | CIT     | functional            | regression testing                           | 3              | existing files                                            |
| C18 | The old document keeps planned and completed lessons                                | CT      | functional            | equivalence partitioning                     | 5              | `api/planner-convert.test.ts`                             |
| C19 | A database refusal inside the move is a `422`, never a `500`                        | CIT     | functional            | fault injection                              | 1              | `api/planner-open.test.ts`                                |

Coverage items in total: 167. Covered: 167. C2's four items are MR1 to MR3 on
200 planners, and MR1 on PGlite with 10 planners.

## Fault seeding

Each defect was put into the code by a script, the named file ran, and the code
was restored. Rows 1 to 15 were run at `b52e384`; rows 16 and 17 at `c692785`.
Result: 17 faults, 16 caught. Row 9 is not caught.

| #   | Defect put in on purpose                                             | Caught?                                                      |
| --- | -------------------------------------------------------------------- | ------------------------------------------------------------ |
| 1   | A price rounded down (`Math.floor`)                                  | yes: 2 of 40 fail                                            |
| 2   | `toDocument` drops a group's first date                              | yes: 4 fail                                                  |
| 3   | A month price off by one minor unit in `fromDocument`                | yes: 8 fail                                                  |
| 4   | `toDocument` drops the first month row                               | yes: 2 fail                                                  |
| 5   | Refusal 6 not checked                                                | yes: 1 fails                                                 |
| 6   | The comparison ignores dates                                         | yes: 1 fails                                                 |
| 7   | `open` moves every time (no `moved_at` check)                        | yes: 2 of 20 fail                                            |
| 8   | No `on conflict do nothing` on the `planners` insert                 | yes: 4 fail                                                  |
| 9   | No `for update` (the row lock)                                       | **no**: 20 of 20 pass. PGlite runs one transaction at a time |
| 10  | The move skips the comparison                                        | yes: 3 fail                                                  |
| 11  | `local_date` read without `::text` (DM-17)                           | yes: 1 fails                                                 |
| 12  | The month price read without `user_id`                               | yes: 1 of 27 fails in `documents-scope`                      |
| 13  | The price check left out of the migration                            | yes: 2 of 72 fail                                            |
| 14  | A link without `user_id` (`lessons.group_id` to `groups.id` alone)   | yes: 1 fails                                                 |
| 15  | The deployed entry built with `planner: true`                        | yes: 2 of 15 fail in `deployed-entry`                        |
| 16  | A quoted `sql.raw` in `server/planner/open.ts`                       | yes, after `c692785`: 1 of 27 fails in `documents-scope`     |
| 17  | `from planners, lessons` with one `user_id` predicate (a comma join) | yes, after `c692785`: 1 of 27 fails                          |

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

## Results

- **Local, at `b52e384`:** `test:unit` 39 files, 1066 tests; typechecks, `lint`, `format:check`, `check:pii` exit 0; end-to-end ran only in CI.
- **Before the migration (read only, 2026-12-18):** every data-quality count 0. `documents` 3 rows, `document_versions` 4; md5 `1108ec56…`, `6f5f2a2f…`, `71a7347f…`.
- **Test branches:** the first was discarded after finding 1; the second, `br-young-bar-b1vlaz5c`, matched production.
- **Production migration (owner's yes, 2026-12-18):** `bdef3d02-0d9c-4592-aa57-cf97863f9944` (12 statements) to `production`; the second test branch was deleted. Counts and md5 values are as before; the five new tables are empty. The planning session found every check, link, index and default equal to `0001_curved_joseph.sql`.
- **After the merge (planning session; nine requests, the same answers just before and just after):** `/api/health` 200; `documents` 401, with no token and with a made-up token; `404` for an unknown API path, the test sign-in path, the test-only documents route, and `POST /api/planner/open` with and without a token header; the page 200, with the same script name. After the deployment, `documents` held 3 rows, `document_versions` 4, and the five new tables none.
- **CI on `9677bf3` (run 50378386288):** `checks` passed. `tdd-evidence` passed on its second attempt; the first failed at checkout because the runner could not reach github.com (a runner fault). CI on `main` for `7849a7b` passed.
- **Neon:** preview branch `br-delicate-grass-b1liiucp` deleted on 2026-12-18 with the owner's yes (DEF-035). Neon then held `production` only.
- **The owner's three answers** (18:30, 19:51 and 19:58 UTC on 2026-12-18) are in the batch 8.3 session record.

## Final review

Review of the whole branch on the strongest model (2026-12-18): no high finding.

| #   | Finding                                                                                                | Level  | What was done                                                                                         |
| --- | ------------------------------------------------------------------------------------------------------ | ------ | ----------------------------------------------------------------------------------------------------- |
| 1   | `groups_usual_times_check` accepted `{"1":["17:00"]}`, because the jsonpath ran in lax mode            | medium | Fixed before production: `strict`; C6 gets two array cases (`89b6a59`, `d4acd84`)                     |
| 2   | `backend.md` and `storage-data-contract.md` said the tables were on production before they were        | medium | Reworded to what is true                                                                              |
| 3   | `groups_name_check` (`btrim`) strips spaces only, so a tab-only name passes the database               | low    | Kept, on purpose. The JS checks refuse it first. A stricter SQL check could turn a move into an error |
| 4   | `moved_to` is not tied to the same group and is not unique                                             | low    | [DEF-046](def-registry.md), open                                                                      |
| 5   | The scope checklist missed a quoted `sql.raw` and a comma join                                         | low    | Fixed in `c692785`; fault seeding rows 16 and 17                                                      |
| 6   | `open` reads the `data` document without a lock, so a save during the move could be left behind        | low    | [DEF-047](def-registry.md), open, for batch 8.6                                                       |
| 7   | `timeZone` is stored as sent (`europe/warsaw` passes `Intl`); an unusual browser zone would be a `400` | low    | [DEF-048](def-registry.md), open                                                                      |
| 8   | A database refusal inside the move was a `500`                                                         | low    | Fixed: a `422` that names the rule, C19 (`89b6a59`, `d4acd84`)                                        |

**Finding 6** (checked against `saveDocument`; not run, PGlite cannot run two transactions). Both remedies are needed:

- `open` locks the `data` row `for share`, so a save in flight finishes before the read.
- A save that starts after the move checks `planners.moved_at` inside its own transaction, after its row lock, with a plain `select`. A `410` decided before the transaction is too early.

## Still open

- **DEF-046, DEF-047, DEF-048** stay open (targets above). **R10 and R2** are not rated (TBD).
- **Not verified:** the row lock with two parallel connections; a signed-in load on production after this merge, so the acceptance part "she opens and saves as before" is unverified.
- **Batch 8.6 must:** name the currency change to the owner, cover a no-`data` account, add both DEF-047 remedies.
- **Issue #121:** whether it closed was not checked.

## Merge order and dependencies

Depended on 7.4 and 8.2. The migration reached production first; the live site is unchanged.
