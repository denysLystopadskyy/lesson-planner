# Batch 8.4 — The server saves changes, replaces and deletes the planner

Phase 8 · [Plan home](README.md) · Prev: [8.3](p8-03-tables-and-conversion.md) ·
Next: 8.5 (not written yet)
· Issue: [#122](https://github.com/denysLystopadskyy/lesson-planner/issues/122)

## Goal

The server can save the planner in the tables: `POST /api/planner/changes`
saves changed items, `PUT /api/planner` replaces everything, and
`DELETE /api/planner` deletes everything. Every change keeps the old row in
`row_history`, and a runbook restores one row or everything at a given time.
Production does not use any of it yet: every `/api/planner` route answers
`404` there until batch 8.6.

## Test basis

- The [plan](../superpowers/plans/2026-12-17-lesson-tracking.md): "Global
  Constraints" (the limits 256 KB and 500 items, 2 MB), "Names that several
  batches share" (`Change`, `ReplaceRequest`, `ChangesAnswer`, `Conflict`),
  and section 8.4.
- The [design](../superpowers/specs/2026-12-17-lessons-and-week-view-design.md):
  "Data" (history, 90 days), "How it is saved", "Two devices" (the table of
  four cases), "Moving her data" and "Going back" (the planner row and
  `locked`); risks R13, R14, R15 and R6.
- The data rules in [data-modeling.md](../../.claude/context/data-modeling.md):
  DM-8, DM-10, DM-12, DM-17, DM-18 to DM-21, DM-23, DM-24 and DM-31.
- The [8.3 page](p8-03-tables-and-conversion.md): the tables, `open`, the row
  lock, and the final review (findings 3, 4 and 6).
- Issue [#122](https://github.com/denysLystopadskyy/lesson-planner/issues/122)
  and its comment: `restrict` links, DEF-046, the row lock, the name check, the
  scope checklist, and "a database refusal is never a `500`".
- [DEF-046](def-registry.md) (`moved_to` not tied to one group, not unique).

## Existing solutions

Looked at before writing our own code, on 2026-12-18.

- **A change that names the version it replaces (optimistic concurrency).**
  HTTP has it as a conditional request: `If-Match` with an entity tag, and
  `409 Conflict` when the request conflicts with the state of the resource
  ([RFC 9110](https://www.rfc-editor.org/rfc/rfc9110)). The project already
  does the same per document with `baseUpdatedAt` (`saveDocument`, DM-19).
  **Chosen: the same rule per item.** Each change carries `base`, the
  `updatedAt` it replaces. One request holds many items, so one header cannot
  carry the versions; they go in the body. A version is the database clock to
  the millisecond and always at least one millisecond after the old one
  (`greatest(clock_timestamp(), updated_at + 1 ms)`, as `saveDocument` does),
  so a transaction that waited for the lock never writes an older stamp.
- **The same request sent twice is saved once (idempotency).** The known
  patterns are an `Idempotency-Key` header with a stored answer
  ([IETF draft](https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/),
  still a draft; [Stripe](https://docs.stripe.com/api/idempotent_requests)
  keeps the first answer for 24 hours). That needs a table of keys and answers
  and a rule for when they expire. **Chosen: the design's rule, "an item that
  is already on the server exactly as sent counts as saved"** (today's
  `reconcile` rule). It needs no new table: the item itself is the record. A
  repeated request writes nothing, raises nothing and answers the stored
  `updatedAt`. Two values are compared in a normal form (keys sorted, times as
  ISO 8601 with milliseconds).
- **Many rows in one statement, insert or update.** `insert … on conflict do
update` gives an atomic insert or update
  ([INSERT, "ON CONFLICT"](https://www.postgresql.org/docs/current/sql-insert.html#SQL-ON-CONFLICT)),
  fed by `jsonb_to_recordset` as `open` does.
- **When Postgres checks a rule.** A `unique` index that is not deferrable is
  checked at once for each row; a foreign key that is not deferrable is checked
  after each statement
  ([CREATE TABLE](https://www.postgresql.org/docs/current/sql-createtable.html)).
  The partial unique index "one active lesson per group and day" cannot be
  deferred, and Drizzle cannot write a deferrable foreign key (8.3). So **the
  server orders its writes** (see "The order of the writes" below) and checks
  the final state in JavaScript first. A data-modifying `WITH` would run
  several statements as one, but its parts run in an order that cannot be
  predicted
  ([WITH queries](https://www.postgresql.org/docs/current/queries-with.html#QUERIES-WITH-MODIFYING));
  rejected.
- **The body size limit.** Hono has a `bodyLimit` middleware
  ([Body Limit](https://hono.dev/docs/middleware/builtin/body-limit)); it is
  part of `hono`, a production dependency, so it adds nothing to the bundle's
  imports. **Chosen for the two new routes**, with `413`. The older routes keep
  their own reader.
- **Checking the shape of a body.** Libraries such as Zod or Valibot would be a
  new production dependency, and batch 8.5 must run the same checks in the
  browser. **Chosen: plain functions in `shared/planner/changes.ts`**, in the
  style of `server/documents/validate.ts` and `shared/limits.ts`.
- **History and its clean-up.** 8.3 chose one `row_history` table that the
  application writes. For the clean-up, `pg_cron` on Neon runs only while the
  compute is active ([pg_cron](https://neon.com/docs/extensions/pg_cron)), and
  partitions by time are far too much for one teacher. **Chosen: the design's
  rule, removed on a save**, in the same transaction.
- **Going back to a moment.** Neon can restore a whole branch to an earlier
  moment within its history window
  ([Instant restore](https://neon.com/docs/introduction/branch-restore)). That
  restores every user and only inside the window. **Chosen: a runbook that
  rebuilds one user's rows from `row_history`**, as
  `restore-document-version.sql` does for one document. A month price has no
  time stamps (8.3), so **a group's history row holds its month prices** under
  `months`; `group_months` gets no history row of its own.

## Design

### Names — `shared/planner/changes.ts`

The plan fixes `ItemKind`, `Change`, `ReplaceRequest`, `ChangesAnswer` and
`Conflict`. This batch adds:

- `ChangesRequest = { changes: Change[] }`, the body of `changes`.
- `ConflictAnswer = { revision: number | null; conflicts: Conflict[]; error?: string }`,
  the body of every `409`.
- The checks `parseChanges`, `parseReplace`, `groupProblem`, `lessonProblem`
  and `isTimeZone`, and `sameValue`, the normal-form comparison. They are pure,
  so batch 8.5 can run them in the browser.
- The limits `CHANGES_MAX_BYTES` (262,144), `CHANGES_MAX_ITEMS` (500) and
  `REPLACE_MAX_BYTES` (2,097,152).

**The form of a change.** `kind` is one of the five. A group or a lesson has a
lower-case UUID as `id`, and its `value.id` is the same. `settings`,
`template` and `timeZone` use their kind as `id`. `base` is `null` or a time
exactly as the server hands it out (`2026-12-18T10:00:00.000Z`). A change has
either `value` or `deleted: true`, never both; only a group or a lesson can be
deleted. An item appears once in a request.

**The form of a value** mirrors every `check` of the tables, and also what the
database refuses before any check: a string with U+0000 or a lone surrogate,
an integer above 2,147,483,647, a date that does not exist, a year 0000. A
field the tables do not hold is refused, because it would be lost. The group
name check is the JavaScript one (`trim()`), which also refuses a tab-only name
that the `btrim` check lets through (8.3, finding 3). The settings use
`validateDocument` and the 8.2 limit rule (DM-31) through `saveDocument`.

### `POST /api/planner/changes`

1. Sign-in and the allowlist: `401`, `403`, `500` as for the documents.
2. Body above 256 KB or more than 500 changes: `413`. Not JSON or a bad form:
   `400`, and the message names the change.
3. **One transaction.** First `select … for update` on the `planners` row: from
   this batch on, that lock is what orders two saves. No row, or `moved_at`
   empty: `409` "Open the planner first." `locked`: `503`.
4. Read only what the request touches: the groups it names (and the groups of
   its lessons), their month prices, every lesson of those groups, and the
   `settings` and `template` documents it names (`for update`).
5. Decide each change against the **final state** of the request:

   | Order | Question                                                                    | Answer                                                         |
   | ----- | --------------------------------------------------------------------------- | -------------------------------------------------------------- |
   | 1     | A lesson (not a deletion) whose group is gone and not created here?         | conflict `group-deleted`, `current: null`                      |
   | 2     | The item is on the server exactly as sent (a deletion: the item is absent)? | saved, nothing written; `updatedAt` as stored (`null` if gone) |
   | 3     | `base` is set and the item is gone?                                         | conflict `deleted`, `current: null`                            |
   | 4     | The item exists and `base` is not its `updatedAt` (or `base` is `null`)?    | conflict `newer`, `current` as stored                          |
   | 5     | An active lesson whose group and day another active lesson holds?           | conflict `day-taken`, `current` is that other lesson           |
   | 6     | Otherwise                                                                   | written                                                        |

   A request that contradicts itself is `400`: two active lessons on one day,
   a lesson in a group the same request deletes, a lesson that moves to another
   group, a `movedTo` that is not a lesson of the same group, or two lessons
   that move to one lesson (DEF-046).

6. **Any conflict: `409` with every conflict, and nothing is written** (DM-20).
7. Otherwise write in the order below, then raise `revision` by one if
   anything was written, remove history older than 90 days, and answer `200`
   `ChangesAnswer`.
8. A rule of the database that still refuses (SQLSTATE class 23): `409` with
   no conflicts and an `error` that names the rule. Never a `500`, because the
   app repeats a `500` without end.

**The order of the writes.** The partial unique index is checked for each row,
and `moved_to` after each statement. So the writes go in this order (changed
after the final review, finding 1):

1. the old rows go to `row_history`;
2. groups (insert or update), then their month prices;
3. every **stored** lesson that the request changes or deletes becomes a
   neutral row: cancelled, with no link and nothing closed. That frees its day
   and its link. Its version is not touched;
4. the deleted lessons, in one statement;
5. every sent lesson, in one statement. No row can meet the unique index on
   the way, because the final state was checked and every other lesson of the
   request is neutral; `moved_to` is checked at the end of the statement;
6. deletions of groups: their lessons, then their month prices, then the group;
7. settings and template (`saveDocument`'s steps inside this transaction, with
   `document_versions`), then the time zone.

A rule of the database can still refuse when the request deletes a lesson that
an unchanged lesson moves to; the DEF-046 check refuses that first with `400`,
so C10 reaches it only with a fault put into that check.

### `PUT /api/planner`

The body is `ReplaceRequest`, at most 2 MB. It must be complete in itself: ids
are unique, every lesson's group is in the body, and the rules of the request
above hold. In one transaction, after the `planners` lock: no planner `409`,
`locked` `503`. **A `revision` that is not the stored one is `409`, and nothing
is replaced** (design, "Two devices"). Otherwise every group (with its month
prices) and every lesson goes to `row_history` as `delete`, all of them are
deleted, and the body is written as new rows: every item gets a new version.
Settings, template and time zone are saved as changes. The revision rises by
one, old history is removed, and the answer is the whole `Planner`.

### `DELETE /api/planner`

Deletes every row of the caller in all seven tables: `row_history`,
`lessons`, `group_months`, `groups`, `planners`, `document_versions` and
`documents`. **The documents go too:** without the `data` document and
`moved_at`, the next `open` would move the old document again. It takes the
`planners` lock first and works when the planner is `locked`. An account with
no planner row gets one (`insert … on conflict do nothing`) so that there is a
row to lock: a first `open` that starts at the same time waits, and then finds
no documents (final review, finding 9). The counts leave that row out. With
nothing to delete it answers `200` with zero counts, so a repeat is safe.

### History

- Every update or deletion of a group, a lesson or the time zone writes the
  old row to `row_history` in the same transaction: `change` is `update` or
  `delete`, `body` is the row as JSON. A creation writes none.
- **A group's body holds its month prices** under `months`, because a month
  price shares the version of its group and has no time stamps.
- **The planner row** gets a history row only when the time zone changes. The
  revision is a counter, not her data.
- **Raising the revision does not change `planners.updated_at`**, because that
  column is the version of the time zone (`readPlanner`).
- Settings and template keep `document_versions` (50 per key), as today.
- **Clean-up:** on every save that writes, `delete … where changed_at <
cutoff`, with `cutoff` = the server's clock minus exactly 90 days. A version
  exactly 90 days old stays; one a millisecond older goes. The cut-off comes
  from the server's clock (JavaScript), so a test can name the boundary; the
  stamps come from the database clock. They differ by the clock skew between
  Vercel and Neon, which is far below a day.

### The runbook — `db/runbooks/restore-planner.sql`

Two parts; a maintainer runs **one** of them, each one transaction. Each
part first locks the `planners` row, as every route does, so no save commits
between keeping a row and replacing it (final review, finding 2).

- **Part A, one row:** `{{SUB}}` and `{{HISTORY_ID}}`. The row as it is now
  goes to `row_history`, then the body of that history row is written back (a
  group with its month prices). A history id of another user changes nothing.
- **Part B, everything at a moment:** `{{SUB}}` and `{{AT}}`. For each group
  and lesson, the state at `{{AT}}` is the body of its first history row after
  `{{AT}}`, or the row as it is now when it has none; a row created after
  `{{AT}}` (its `created_at`) is left out. Every row as it is now goes to
  `row_history`, all are deleted, and the state at `{{AT}}` is written. The
  time zone goes back too.
- A row that a part **inserts** gets a new `created_at`, as after a `PUT`. So
  part B can undo a restore: at a moment before the restore, the row did not
  exist (final review, finding 3).
- Part B refuses a moment without an offset, and one older than 90 days,
  which the history no longer reaches (finding 6).
- Both move `updated_at` forward and raise `revision`, so an open tab meets a
  conflict or reloads. Settings and template are not touched; they have
  `restore-document-version.sql`. Part A does not check the moves of the
  lesson it puts back (DEF-046); the header says what to check after it.

### DEF-046 is enforced by the server

`changes` and `PUT` are the only writers of `moved_to` (`open` writes none,
and the runbook writes back states that were valid). Both refuse a `movedTo`
that is not a lesson of the same group, and two lessons that move to one
lesson (`400`). **No migration in this batch:** a database rule would need a
new unique key on `(user_id, group_id, id)` and a production migration, and
batch 8.8 is the first to write moves from the app. The DEF row is closed as
fixed by the server's check; batch 8.8 may add a database rule.

## Product risks

| Risk                                                                              | Likelihood | Impact | Risk level                  | Effect on testing                                                                        |
| --------------------------------------------------------------------------------- | ---------- | ------ | --------------------------- | ---------------------------------------------------------------------------------------- |
| R13 (design): two devices — a change is lost, or a screen stays old               | TBD        | 3      | proposed high in the design | Decision table: the four cases × keep mine or use saved; versions and revision; C7 to C9 |
| R6: another account can read or change her data                                   | 2–3        | 3      | high (owner, 2026-11-15)    | Isolation tests through the routes (C18); the scope checklist (C17); fault seeding       |
| R15 (design): a stored value blocks every save                                    | TBD        | 3      | proposed high               | Every refusal is `400` or `409`, never `500`: BVA, error guessing, random bodies (C2–C5) |
| R14 (design): the way back loses a change                                         | TBD        | 3      | proposed high               | The runbook runs on PGlite as state transitions (C23, C24); history for every change     |
| New, this page: a `500` makes the app repeat the save without end                 | 2          | 2      | medium                      | C5 random bodies; C10 a database rule is a `409`                                         |
| New, this page: a delete leaves the old `data` document, and `open` moves it back | 2          | 3      | treated high                | C20: delete, then `open` gives an empty planner                                          |
| The planner routes reach production before 8.6                                    | 1          | 3      | low likelihood, high impact | C16: the built entry answers `404` for every new route (characterization, seeded fault)  |

## Entry criteria

- [x] Batch 8.3 is merged (#151): the tables, `open`, `createApp`.
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships. It
      needs no migration (DEF-046 above), so nothing waits for production.

## Test conditions

Levels: CT is component testing (a pure module), CIT is component integration
testing (the Hono app or the store with PGlite). All tests are functional and
black-box unless the row says otherwise.

| ID  | Test condition                                                 | Test level | Test type  | Technique                                | Coverage items                                                                                                                                                                                                                                                                                                                             | File                                                      |
| --- | -------------------------------------------------------------- | ---------- | ---------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| C1  | A changes body with a bad form is refused, a good one accepted | CT         | functional | equivalence partitioning                 | 39: 7 valid forms (6 kinds and an empty list), 23 invalid forms, more than 500 changes, the change named by its place; `isTimeZone` 7                                                                                                                                                                                                      | `api/planner-changes.test.ts`                             |
| C2  | Every limit of a group value holds                             | CT         | functional | 3-value BVA and equivalence partitioning | 50: price 8, participants 7, usual minutes 6, position 4, currency 4, name 4, usual times 8, months 6, id 1; a field too many, a field missing                                                                                                                                                                                             | `api/planner-changes.test.ts`                             |
| C3  | The rules of a lesson value hold                               | CT         | functional | decision table testing and 3-value BVA   | 46: 17 rules of the decision table status × still paid × closed and earned × moved to; 29 limits (minutes, start time, date, month, status, time zone, ids, earned)                                                                                                                                                                        | `api/planner-changes.test.ts`                             |
| C4  | What the database cannot hold is a `400`, never a `500`        | CT, CIT    | functional | error guessing                           | 22: 13 in the checks (U+0000, lone surrogates, Infinity, NaN, year 0000, closed time forms, nesting 5,000 levels, an emoji kept, the template) and 9 through the route (not JSON, U+0000, a lone surrogate, nesting 5,000 levels, position 2³¹, 0000-01-01, a day twice, a lesson in a deleted group, a lesson that changes group)         | `api/planner-changes.test.ts`, `api/planner-save.test.ts` |
| C5  | No body ever answers `500`                                     | CIT        | functional | random testing                           | 1 property, 150 bodies (seed 84): random JSON, random lists, and a valid change with one field replaced; random testing has no coverage criterion                                                                                                                                                                                          | `api/planner-save.test.ts`                                |
| C6  | The size limits                                                | CIT        | functional | 2-value BVA                              | 6: 500 and 501 changes; 262,144 and 262,145 bytes; 2,097,152 and 2,097,153 bytes                                                                                                                                                                                                                                                           | `api/planner-save.test.ts`                                |
| C7  | The four two-device cases × keep mine or use saved             | CIT        | functional | decision table testing                   | 11: the 8 rules (15 tests: each case also checks its `409`), plus `group-deleted` before `deleted`, a deletion that meets a newer item, and the time zone and settings                                                                                                                                                                     | `api/planner-save.test.ts`                                |
| C8  | All or nothing                                                 | CIT        | functional | equivalence partitioning                 | 2: a conflict among valid changes; a refusal inside the transaction (a new settings value out of limits)                                                                                                                                                                                                                                   | `api/planner-save.test.ts`                                |
| C9  | The same change sent twice is saved once                       | CIT        | functional | equivalence partitioning                 | 9: a new group, a changed lesson, a deleted lesson, the settings and template, the time zone; `sameValue` 4                                                                                                                                                                                                                                | `api/planner-save.test.ts`                                |
| C10 | A rule of the database that refuses is a `409`, never a `500`  | CIT        | functional | fault injection                          | 1: a fault put into the DEF-046 check lets a request delete a lesson that a saved lesson moves to; `409` names `lessons_moved_to_fk`, nothing is saved                                                                                                                                                                                     | `api/planner-save.test.ts`                                |
| C11 | The writes go in an order the database accepts                 | CIT        | functional | scenario-based testing                   | 10: a move, the undo of a move, a move moved again, a day freed by a cancel, by a deletion and by a move; two moves into each other's days, the undo of a move and a new move into that day, the undo of a move and of a cancel on its day, two lessons that trade days                                                                    | `api/planner-save.test.ts`                                |
| C12 | Deleting a group deletes its lessons and month prices          | CIT        | functional | equivalence partitioning                 | 1: a group with two month prices and three lessons, one moved to another                                                                                                                                                                                                                                                                   | `api/planner-save.test.ts`                                |
| C13 | Every update and deletion keeps the old row                    | CIT        | functional | equivalence partitioning                 | 6: a creation writes none; a group update (with months); a lesson update and deletion; a group deletion with its lessons; the time zone, and a save without it; the settings in `document_versions`                                                                                                                                        | `api/planner-history.test.ts`                             |
| C14 | Versions and the revision move forward                         | CIT        | functional | state transition testing                 | 4: an update gets a later version and the revision rises by one; nothing written, no rise; a clock ahead still moves forward; the time zone's version stays                                                                                                                                                                                | `api/planner-save.test.ts`                                |
| C15 | History older than 90 days is removed on a save                | CIT        | functional | 3-value BVA                              | 6: 89 days, exactly 90 days (kept); 90 days and 1 ms, 91 days (removed); another user's old row kept; a save that writes nothing removes nothing                                                                                                                                                                                           | `api/planner-history.test.ts`                             |
| C16 | The deployed entry answers `404` for the new routes            | CIT        | functional | equivalence partitioning                 | 6: three routes, each with and without a token header. Characterization test (`Test:` commits `9a4fe2d`, `11d629a`); its seeded fault is a build with `planner: true`                                                                                                                                                                      | `api/deployed-entry.test.ts`                              |
| C17 | Every new query is scoped to the caller                        | static     | white-box  | checklist-based testing                  | 48 `sql` templates (the pinned count was 22): 26 new, each scoped                                                                                                                                                                                                                                                                          | `api/documents-scope.test.ts`                             |
| C18 | User B can never read or change user A's rows                  | CIT        | functional | equivalence partitioning                 | 6: B changes A's group, deletes A's lesson, adds a lesson to A's group, moves to A's lesson, creates a group with A's id, replaces and deletes its own planner; each checks A's planner and B's answer                                                                                                                                     | `api/planner-save.test.ts`                                |
| C19 | `PUT` replaces everything, or nothing with an old revision     | CIT        | functional | state transition testing                 | 22: 5 through the route (the right revision, Clear All, an old revision, a body that contradicts itself, settings out of limits) and 17 in `parseReplace`                                                                                                                                                                                  | `api/planner-save.test.ts`                                |
| C20 | `DELETE` removes everything, and `open` then starts empty      | CIT        | functional | state transition testing                 | 2: a moved account with history and documents; nothing to delete                                                                                                                                                                                                                                                                           | `api/planner-save.test.ts`                                |
| C21 | The state of the planner and the caller decide the answer      | CIT        | functional | state transition testing                 | 10: no token and not on the allowlist (3 routes each), no planner (changes, `PUT`), `moved_at` empty, locked                                                                                                                                                                                                                               | `api/planner-save.test.ts`                                |
| C22 | Every route takes the planner row lock first                   | CIT        | white-box  | checklist-based testing                  | 4: changes, `PUT`, `DELETE`, and `DELETE` for an account with no planner row (it makes the row, then locks it). Seeded faults 17 and 31. The lock itself is proven on Postgres 18.7 (Results)                                                                                                                                              | `api/planner-save.test.ts`                                |
| C23 | The runbook restores one row                                   | CIT        | functional | state transition testing                 | 4: an updated lesson, a deleted lesson, a group with its month prices, a history id of another user                                                                                                                                                                                                                                        | `api/planner-history.test.ts`                             |
| C24 | The runbook restores everything at a moment                    | CIT        | functional | state transition testing                 | 7: the file's two parts, placeholders and first statement (the lock); updated, deleted and created rows and the time zone (with rows made and changed after the moment); a moment before the first save; moved lessons with their links; a restore undone by a later part B; a moment without an offset and one older than 90 days refused | `api/planner-history.test.ts`                             |
| C25 | A move points to one lesson of the same group (DEF-046)        | CIT        | functional | equivalence partitioning                 | 3 through the route (another group, two moves in one request, a target already used) and 2 in `parseReplace`                                                                                                                                                                                                                               | `api/planner-save.test.ts`                                |
| C26 | The documents API and `open` answer as before                  | CIT        | functional | regression testing                       | existing files                                                                                                                                                                                                                                                                                                                             | existing files                                            |

Coverage items in total: 39 + 50 + 46 + 22 + 1 + 6 + 11 + 2 + 9 + 1 + 10 + 1 +
6 + 4 + 6 + 6 + 48 + 6 + 22 + 2 + 10 + 4 + 4 + 7 + 5 = 328. C26 is the
regression suites. Three conditions grew while writing the tests: C1 took the
time zone check, C9 the normal form `sameValue`, and C19 the checks of
`parseReplace`. Fault seeding after Green added one test and extended
another (C14, a clock ahead; C24, rows made and changed after the moment).
The final review added C4, C11, C22 and C24 cases and changed C10 to fault
injection (see "Final review").

## Tasks

- [x] Commit this page and the hub row first (`0cf9643`).
- [x] `Test:` C16 on the built entry (`9a4fe2d`, typed in `11d629a`).
- [x] Red: stubs for `shared/planner/changes.ts`, `server/planner/save.ts` and
      the runbook; the tests C1 to C15 and C17 to C25 (`e49475c`).
- [x] Green: the checks, the store, the routes, the runbook,
      `npm run build:api` (`bd684e0`).
- [x] The full local checks (not the end-to-end suite).
- [x] Fault seeding: 31 faults; 28 caught at the final head, 2 for replaced
      code, 1 equivalent (see the table).
- [x] The row lock on Postgres 18.7 in local Docker (owner's yes).
- [x] The records: `backend.md`, `data-modeling.md`,
      `storage-data-contract.md`, `CLAUDE.md`, the DEF registry (DEF-046,
      DEF-049), the hub (`5b04c41`).
- [x] Final review on the strongest model; findings 1 to 4, 6, 8, 9 and 11
      fixed in a second TDD cycle (`2e4b975`, `2d5ca57`); 5 and 7 kept; 10 is
      a question for the owner.
- [x] Merge `main` (batch 7.6, `4b63b54`) and close the 7.6 page and its hub
      row (a subagent on a cheap model; its edits read).
- [ ] Open the pull request with `Closes #122`.

## TDD log

C16 is a characterization test (testing.md §1.5): it passes before the code,
so it is in the `Test:` commits `9a4fe2d` and `11d629a` and has no Red row. Its
seeded fault is row 18 of the fault seeding table.

| Step  | Commit    | Command                                      | Result                                                     |
| ----- | --------- | -------------------------------------------- | ---------------------------------------------------------- |
| Red   | `e49475c` | `npx vitest run api/planner-changes.test.ts` | fails with: `Error: not implemented`                       |
| Red   | `e49475c` | `npx vitest run api/planner-save.test.ts`    | fails with: `AssertionError: expected 404 to be 200`       |
| Red   | `e49475c` | `npx vitest run api/planner-history.test.ts` | fails with: `Error: not implemented`                       |
| Red   | `e49475c` | `npx vitest run api/documents-scope.test.ts` | fails with: `to have a length of 46 but got 22`            |
| Green | `bd684e0` | `npm run test:unit`                          | passes: 42 files, 1357 tests                               |
| Red   | `2e4b975` | `npx vitest run api/planner-changes.test.ts` | fails with: `RangeError: Maximum call stack size exceeded` |
| Red   | `2e4b975` | `npx vitest run api/planner-save.test.ts`    | fails with: `expected 409 to be 200`                       |
| Red   | `2e4b975` | `npx vitest run api/planner-history.test.ts` | fails with: `instead of rejecting`                         |
| Green | `2d5ca57` | `npm run test:unit`                          | passes: 42 files and 1 skipped, 1370 tests and 1 skipped   |

- At the Red commit the route tests answer `404`, because the routes are not
  mounted; the pure checks and the store throw `not implemented`; the runbook
  is an empty file with its two markers.
- The Green commit also reformats `api/planner-save.test.ts` (Prettier only;
  no test changes). The scope count was planned as 46 before the code and is
  46 after it.
- The `Test:` commit `ac4670d` adds one test and extends another after Green,
  found by fault seeding (rows 20, 21 and 24). They pass on the Green code;
  the seeded faults fail them.
- The second cycle (`2e4b975`, `2d5ca57`) answers the final review. The Green
  commit also moves the scope checklist from 46 to 48 queries: the neutral
  update and `DELETE`'s insert are new. `4b63b54` merges `main` (batch 7.6)
  between the two cycles.
- `api/documents-unstorable-text.test.ts` pins DEF-049 with `it.skip`. With
  the flag removed it fails with `expected 500 to be 400`.

## Acceptance criteria

- [ ] **Given** her account on production, **when** this batch is deployed,
      **then** she opens, edits and saves her planner exactly as before, and
      every `/api/planner` route answers `404`.
- [ ] **Given** two devices that changed the same item (in the tests, with
      `planner: true`), **when** the second one saves, **then** it gets a `409`
      that names the item and what the server holds, and nothing of its request
      is saved.
- [ ] **Given** a save whose answer was lost, **when** the app sends it again,
      **then** it is saved once and answered as saved.
- [ ] **Given** a change she regrets, **when** the maintainer runs the
      runbook, **then** the row is back as it was.

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI.
- [ ] Coverage: covered coverage items ÷ identified coverage items = _N / N_.
- [ ] The TDD log is complete, with the fault seeding table.
- [ ] Every new anomaly has a DEF row or an explanation on this page.
- [ ] Counts: `test:unit` _N_, `test:e2e` _N_.

## Confirmation and regression testing

- **Impact analysis.** `saveDocument` is split so that its body runs inside
  another transaction; the documents route calls it exactly as before. `open`
  moves its database-refusal helper to a shared file. No other existing code
  changes.
- **Regression suites:** `api/documents.test.ts`, `api/validation-parity.test.ts`,
  `api/limit-count.test.ts`, `api/planner-open.test.ts`,
  `api/deployed-entry.test.ts`, the whole unit suite, and the end-to-end suite
  in CI.
- **Confirmation testing:** C25 is the test of DEF-046's code fix.

## Fault seeding

Each defect was put into the code by a script, the named files ran, and the
code was restored (2026-12-18). The results are at `2d5ca57` unless the row
says otherwise; the first run was at `bd684e0`. 31 faults: 28 caught at the
final head, 2 belong to code that was replaced, and 1 is an equivalent change.

| #   | Defect put in on purpose                                               | Result                                                                                                                                                     |
| --- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | No version check: an old base is written over a newer item             | caught: 6 of 81 fail in `planner-save` (C7)                                                                                                                |
| 2   | No "already saved": a repeated change is a conflict                    | caught: 6 fail (C9)                                                                                                                                        |
| 3   | Conflicts do not stop the writes                                       | caught: 18 fail (C7, C8, C18)                                                                                                                              |
| 4   | The revision rises when nothing is written                             | caught: 6 fail (C9, C14)                                                                                                                                   |
| 5   | No history row for a lesson update                                     | caught: 11 of 19 fail in `planner-history` (C13, C23, C24). At `bd684e0` the first script did not remove the call; fixed                                   |
| 6   | A group's history row without its month prices                         | caught: 4 fail (C13, C23, C24)                                                                                                                             |
| 7   | The clean-up removes a version exactly 90 days old (`<=` for `<`)      | caught: 1 fails (C15)                                                                                                                                      |
| 8   | The clean-up is not scoped to the user                                 | caught: 1 fails in `planner-history` (C15) and 1 in `documents-scope` (C17)                                                                                |
| 9   | (at `bd684e0`) Moved lessons written before the new lesson of the move | caught then: 13 fail. That write order was replaced in `2d5ca57`; rows 25 and 26 seed the new one                                                          |
| 10  | (at `bd684e0`) Every lesson deletion done early                        | caught then: 2 fail. Replaced in `2d5ca57`, as row 9                                                                                                       |
| 11  | No `day-taken` check: the database refuses instead                     | caught: 1 fails (C7 R5)                                                                                                                                    |
| 12  | No `group-deleted` check: the database refuses instead                 | caught: 3 fail (C7 R7, C18)                                                                                                                                |
| 13  | DEF-046 not checked                                                    | caught: 4 fail (C18, C25)                                                                                                                                  |
| 14  | A lone surrogate accepted                                              | caught: 3 of 169 fail in `planner-changes` (C4) and 1 in `planner-save` (C4)                                                                               |
| 15  | A position above 2,147,483,647 accepted                                | caught: 1 fails in each of `planner-changes` (C2) and `planner-save` (C4)                                                                                  |
| 16  | `DELETE` leaves the documents                                          | caught: 1 fails (C20)                                                                                                                                      |
| 17  | No `for update` on the `planners` row                                  | caught: 4 fail (C22). The same fault on Postgres 18.7 loses an update (Results)                                                                            |
| 18  | The deployed entry built with `planner: true` (C16's fault)            | caught at `ac4670d`: 8 of 21 fail in `deployed-entry` (C16, and 8.3's two)                                                                                 |
| 19  | A database refusal not turned into a `409`                             | caught: 1 fails (C10)                                                                                                                                      |
| 20  | A version from the clock alone, not past the old one                   | caught: 1 fails (C14, a clock ahead). **Not caught at `bd684e0`**; the test was added in `ac4670d`                                                         |
| 21  | Runbook part B keeps lessons created after the moment                  | caught: 6 fail (C24). **Not caught at `bd684e0`**; the case was added in `ac4670d`                                                                         |
| 22  | A lesson may move to another group                                     | caught: 1 fails (C4)                                                                                                                                       |
| 23  | Runbook part A does not keep the row it replaces                       | caught: 5 fail (C23, C24)                                                                                                                                  |
| 24  | Runbook part B keeps groups created after the moment                   | caught: 1 fails (C24)                                                                                                                                      |
| 25  | No neutral rows: the stored lessons keep their days and links          | caught: 7 fail (C10, C11)                                                                                                                                  |
| 26  | Every sent lesson written before the deletions                         | **not caught**: 81 of 81 pass. An equivalent change: once the stored lessons are neutral, a deleted lesson holds no day and no link, so this order is free |
| 27  | No depth limit in the checks                                           | caught: 1 fails in each of `planner-changes` and `planner-save` (C4)                                                                                       |
| 28  | The runbook without its planner row lock                               | caught: 1 fails (the file test)                                                                                                                            |
| 29  | The runbook inserts a restored group with its old `created_at`         | caught: 1 fails (C24, a restore undone)                                                                                                                    |
| 30  | The runbook accepts a moment older than 90 days                        | caught: 1 fails (C24)                                                                                                                                      |
| 31  | `DELETE` counts the row it made for an account with no planner         | caught: 2 fail (C20, C22)                                                                                                                                  |

## Results

- **Local, at `2d5ca57`:** `test:unit` 42 files passed and 1 skipped; 1370
  tests passed and 1 skipped (DEF-049's pin). At `5b04c41`, before the final
  review: 1358 passed and 1 skipped. The three typechecks, `lint`,
  `format:check` (tracked files) and `check:pii` exit 0. The end-to-end suite
  is not run locally (port 4173 is shared with batch 7.6); CI runs it.
- **The row lock on Postgres 18.7** (owner's yes in chat, 2026-12-18: "Yes,
  local Docker"). A throwaway container of the official `postgres:18` image,
  the real migrations, and `saveChanges` on two `pg` connections. Save A and
  save B change one group with the same base; A waits 1.5 s after deciding and
  before writing; B starts 300 ms after A.
  - **With the lock:** B passes its first statement at 1535 ms, when A has
    committed, and answers `409 newer`. The stored name is A's; one history
    row.
  - **Without `for update`** (fault 17): B passes its first statement at
    334 ms and answers `200` at 343 ms; A answers `200` at 1538 ms and its
    name is stored. B's change is lost without a conflict.
  - The container and the image were deleted afterwards. The script is in the
    planning session's notes folder (`batch-8-4-lock-proof.mjs`), for batch
    8.6. The DEF-047 case (a document save during the move) is not part of it.
- **`scripts/check-tdd-evidence.mjs`, run locally** at `b48e350`
  (`BASE_SHA=7849a7b`): every Red row of the first cycle fails at `e49475c`
  with its stated message and passes at the head. CI runs it again on the
  final head, with the second cycle.
- **No migration.** Production's schema is not changed by this batch.
- **No Neon or Vercel write.**

## Final review

A review of the whole branch at `b48e350` on the strongest model available to
this session (Opus 5.5, 2026-12-18) found no high finding. It ran probes on
PGlite with the real code and found sound: the order of the conflict rules, the
"already saved" rule (it cannot hide a lost change), all or nothing, every
accepted value against the column types, the scope of every query, and the
counts on this page. Its fixes are the second TDD cycle (`2e4b975`, `2d5ca57`).

| #   | Finding                                                                                                                                                        | Level  | What was done                                                                                                                             |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | The write order refused valid requests: the undo of a move with a new move into the same day, the undo of a move and of a cancel, two lessons that trade days  | medium | Fixed: stored lessons that change become neutral first, then one delete and one write (C11, four new cases; C10 now uses fault injection) |
| 2   | The runbook took no planner row lock, so a save between keeping a row and replacing it could be lost                                                           | medium | Fixed: each part locks the row first (C24, the file test)                                                                                 |
| 3   | A restore could not be undone: inserted rows kept their old `created_at`                                                                                       | medium | Fixed: an inserted row gets a new `created_at` (C24, a new case)                                                                          |
| 4   | A value nested about 5,000 levels deep made the checks overflow the stack: a `500`                                                                             | low    | Fixed: values deeper than 8 levels are refused (C4, two new cases)                                                                        |
| 5   | Part B at a moment inside one save restores a state that never existed, because each statement reads the clock                                                 | low    | Kept. The window is a few milliseconds and a maintainer names moments in minutes. Recorded here                                           |
| 6   | Part B accepted a moment older than 90 days, or one without an offset                                                                                          | low    | Fixed: both are refused (C24, two new cases)                                                                                              |
| 7   | Part A can write back a move that breaks DEF-046                                                                                                               | low    | Kept: the runbook's header tells the maintainer what to check after part A                                                                |
| 8   | When no settings or template row exists, a first save of it through the old documents route during a planner save made a `400`                                 | low    | Fixed by reading: a `409` conflict with the saved value. Not tested: PGlite cannot run the two saves at once. The old route goes in 8.6   |
| 9   | `DELETE` took no lock for an account with no planner row, so a first `open` at the same moment could move the old document after the delete                    | low    | Fixed: `DELETE` makes the row and locks it (C22, a new case)                                                                              |
| 10  | A group deleted on an older device deletes lessons that another device added to it, with no conflict                                                           | low    | **A question for the owner.** The design table has no case for it. Not changed; see below                                                 |
| 11  | Records: DEF-046 "stays open" on the page but "fixed" in the registry; the C2 breakdown; the C2 test titles; `ac4670d` adds one test, not two; the 8.3 hub row | low    | Fixed on this page and in the tests; the hub row came with the merge of `main`                                                            |

**Finding 10, for the owner.** A group delete names the group's version, not
its lessons. If the phone adds a lesson to a group and the laptop then deletes
the group from an older screen, the delete succeeds and the new lesson goes
with it (into `row_history`). The runbook can bring it back. A stricter rule
would make a delete a conflict when the group has a lesson the deleting device
has not seen. That needs the browser to send what it knows (batch 8.5) and a
fifth row in the design's table.

## Merge order and dependencies

Depends on 8.3, merged. Batch 7.6 merges before this batch. Deployable: yes.
The deployed entry mounts no planner route, so the live site serves exactly as
before. No migration.

The pull request description ends with `Closes #122`.
