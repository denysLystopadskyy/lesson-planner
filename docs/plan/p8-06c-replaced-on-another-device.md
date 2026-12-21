# Batch 8.6c — After a replacement on another device: reload, and no old Undo

Phase 8 · [Plan home](README.md) · Prev: [8.6b](p8-06b-the-switch.md) · Next:
8.7 · Issue: [#160](https://github.com/denysLystopadskyy/lesson-planner/issues/160)

## Goal

Two defects found in the last round of batch 8.6b are fixed:

- **DEF-059:** after another device replaced the whole planner, a device that
  still holds the old planner says so and offers only a reload. No group is
  saved twice.
- **DEF-062:** once the tab has loaded changes from another device, the Undo
  of an import is no longer offered.

**Whose call.**

- DEF-059: **Decided by the owner on 2026-12-21, in chat: "Add the column".**
  The decision and what it means are on
  [#160](https://github.com/denysLystopadskyy/lesson-planner/issues/160#issuecomment-7918565143).
- DEF-062: the planning session asked the owner on 2026-12-19; the owner
  answered "Continue" and chose no option. So the end of the Undo offer is
  **the planning session's call, changeable by the owner.** It is not a
  decision of the owner.

**No pull request yet.** This branch (`claude/p8-06c-replaced-on-another-device`,
cut from `a8c3d69`, the head of [#159](https://github.com/denysLystopadskyy/lesson-planner/pull/159))
opens into `main` only after #159 has merged. A pull request now would make a
Vercel preview and one more Neon copy of production. Until then, the local
checks below are the evidence.

## Test basis

- [DEF-059](def-registry.md) and [DEF-062](def-registry.md), found in the
  planning session's round of [8.6b](p8-06b-the-switch.md) ("The planning
  session's round").
- The design's "Two devices" section
  ([2026-12-17 design](../superpowers/specs/2026-12-17-lessons-and-week-view-design.md)),
  whose sixth row ("It replaced the whole planner") was TBD until this batch.
- The planning session's answers of 2026-12-19 to the five open points of
  step 1 (in "The mechanism for DEF-059").
- The code of 8.6b: `app/src/planner-save-loop.ts`, `app/src/store.ts`,
  `app/src/App.tsx`, `server/planner/save.ts`.

## Existing solutions

**What the project records today** (read in the code at `a8c3d69`):

- `PUT /api/planner` (`replacePlanner` in `server/planner/save.ts`) deletes
  every group and lesson and writes the same `row_history` rows
  (`change: 'delete'`) that an ordinary delete writes. It raises `revision` by
  one, like any save. It marks nothing on the planner row.
- `row_history` allows only `update` and `delete` (a check), and holds a
  `planners` row only when the time zone changes.
- `ChangesRequest` is `{ changes }`; a change carries only its item's `base`
  version. When a conflict happens, the server has nothing to compare with.
- `planners` has `revision`, `moved_at` and `locked`; no column can hold a
  mark of a replacement.

**How sync protocols mark a full replacement:** with a generation (an epoch).
When the server's state is replaced, every older client state becomes invalid,
and the client must start again from a full load.

- WebDAV collection synchronization, [RFC 6578](https://rfc-editor.org/rfc/rfc6578):
  a sync token that is out of date is refused, and the client synchronizes the
  whole collection again with an empty token.
- Replicache: the server answers
  [`ClientStateNotFound`](https://trunk.doc.replicache.dev/api/type-aliases/ClientStateNotFoundResponse)
  when it does not know the client's state any more, and the client resets
  ([the reset strategy](https://doc.replicache.dev/strategies/reset)).
- MongoDB Atlas Device Sync,
  [client reset](https://mongodb.com/docs/atlas/app-services/sync/error-handling/client-resets):
  the mode "discard unsynced changes" is exactly "reload only".

**Looked at again on 2026-12-21, before the code** (a counter beside the
revision that says "start again"):

- **IMAP, the closest match.** Every mailbox has a `UIDVALIDITY` beside its
  message ids. If the ids do not persist, the value must be greater than
  before ([RFC 9051](https://www.rfc-editor.org/rfc/rfc9051.html), section
  2.3.1.1). A client whose stored value **differs** must empty its cache and
  remove its pending actions on those ids
  ([RFC 4549](https://www.rfc-editor.org/rfc/rfc4549.html)). That is "reload
  only": the ids are what makes a pending change meaningful.
- **Google Calendar** answers an old sync token with `410`, and its guide says
  to clear the local store and do a full sync
  ([Synchronize resources efficiently](https://developers.google.com/calendar/api/guides/sync)).
  This project will meet that rule when it connects a calendar.
- **CloudKit** has `changeTokenExpired`: the client fetches again without a
  token
  ([an Apple answer](https://developer.apple.com/forums/thread/813286)).
- **PostgreSQL 18, `ALTER TABLE`:** a column with a constant default is stored in
  the table's metadata, with no rewrite; a new `CHECK` reads the table once
  ([documentation](https://www.postgresql.org/docs/current/sql-altertable.html)).

**Taken:** a whole number beside the revision; compare for "different"; drop
what is pending; say it to the person. **Left:** a date as the value (IMAP's
advice), because the revision already only rises; `410` in place of `409`,
because the app already knows `410` as "this account has moved"; a library,
because the check is one comparison.

**For DEF-062** no library is needed: the planner's `revision` already tells
whether a load brought another device's save (below).

## The mechanism for DEF-059

`planners` gets `replaced_revision integer not null default 0`.
A `PUT` sets it to the revision the `PUT` makes. `open` and `PUT` return it;
the device sends the value it knows in every `POST /api/planner/changes`. If
the value differs from the stored one, the server refuses the whole request
before any item check: `409`, no conflicts and `replaced: true`. (The
proposal also answered the stored value. No device needs it: it loads the
planner, and the value comes with it.) The device then says that the planner was
replaced on another device and that "your unsaved changes on this device" are
lost, and offers only Reload. An ordinary delete keeps the value, so rows 2
and 4 of "Two devices" stay as they are.

**An old tab** (a tab of the version before this change, which sends no
value): a request without the value is refused only when the planner was ever
replaced (the value is above 0). The old app turns a `409` with no conflicts
into a refusal with the server's reason, keeps the edit and does not repeat
it. Two cases then read a wrong reason: the old tab loaded after the
replacement, or it made the replacement itself. A reload ends both.

**Rejected:**

| Alternative                                                                                                     | Why not                                                                                                                                                   |
| --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A guess on the device: "none of my group ids exists any more"                                                   | Wrong for a planner whose only group was deleted on purpose, and when she deletes her last groups on purpose; a version 2 file that keeps ids is not seen |
| An inference on the server from `row_history`: "the item was deleted in a transaction that deleted every group" | Wrong when she deletes her last groups in one request on purpose; depends on the 90-day pruning; a query at every conflict                                |
| A mark in an existing column or a history row (a special `planners` history row at each `PUT`)                  | It changes what the history means, and the restore runbook takes those rows as old versions; not exact either: a time zone change writes the same row     |
| A changes request that carries the device's revision                                                            | It tells that another device saved, not that the planner was replaced                                                                                     |

**The planning session's answers** (2026-12-19, for the case that the owner
says yes): every `PUT` counts as a replacement, also Clear All and a version 2
file that keeps its ids; any unsent change after a replacement is refused, also
a template edit; the sentence says "your unsaved changes on this device"; a
device with nothing unsent sees no dialog and loads as today; the old-tab rule
as above.

**Decided while building** (this session's calls, changeable):

1. **The value is part of `SavedView`**, not a variable of the save loop. It
   then changes only with the ids it belongs to. A newer value beside older
   ids would bring DEF-059 back, and the server could not see it.
2. **"Different", not "older".** After "Delete my account and data" and a new
   start the count is 0 again, below what an old tab knows.
3. **Two more ways to replace a planner set the value**, found by the check of
   the runbooks that step 1 asked for. A move after the way back
   (`return-to-documents.sql`, then `reopen-after-return.sql`) gives every
   item a new id, so `open.ts` sets it; at the first move the revision is 0,
   so nothing changes there. Part B of `restore-planner.sql` ("everything at a
   moment") can bring back the ids from before an import, so it sets it too.
   Part A puts back one row and does not. `return-to-documents.sql` and
   `reopen-after-return.sql` need no change.
4. **Reload closes an open editor.** She can open an editor between her edit
   and the answer. The editor holds a copy of the old planner, and the Reload
   gives the tab the new versions, so its Done would write the old copy over
   the new planner without a question. **This also changes the older dialog of
   8.6b** (her own import met a newer revision), which had the same gap; it is
   outside DEF-059, so the planning session may refuse it.
5. **The check is `replaced_revision >= 0`, no upper bound.** "Not above the
   revision" was built first and removed (`9405133`): a negative revision then
   broke two rules at once, and an older test names the one it expects.
6. **No fallback for a missing column** (see "Release steps").
7. **`PUT` sends no such value.** It already refuses every old revision, and a
   replacement always raises the revision.

**What the rehearsal script compares:** groups, dates, month rows, messages
and the old documents. It never reads the revision or the new value, so its
result does not change. It runs `open`, so with this batch's code the Neon
branch must have the column.

**Known limits:**

- A replacement made while an older version of the code runs is not marked:
  between the migration and this deployment, or after a revert of this batch.
  A tab that holds the planner from before it and edits after the new version
  is live gets the old behaviour.
- After an erased account starts again, an old tab is caught because the
  numbers differ. If the new planner's last replacement has by chance the same
  number, the old tab's changes are compared item by item, as before.

## The mechanism for DEF-062

A load **brings changes from another device** when the planner's `revision`
in the answer is above `revision.base`: the revision of the tab's last
complete load plus its own saves. The revision rises only when something is
saved, so this is exact. A load after the tab was hidden for more than a
minute, when nothing changed, has the same revision and brings nothing new.

- The save loop sends `remote/loaded` with `elsewhere: true` for such a load.
- The store counts the loads from elsewhere that it takes (`elsewhere` in
  `PlannerState`). A load that an edit overtook is not taken and counts
  nothing.
- `App` keeps the count with the Undo memory and offers Undo only while the
  count has not changed. "Use the saved version" and Reload still end the
  offer, as before.

One case ends the offer although no other device saved: a save of this tab
whose answer was lost raises the revision too. Ending the offer then is the
safe side.

## Product risks

| Risk                                                                                                              | Likelihood | Impact | Risk level | Effect on testing                                                                                         |
| ----------------------------------------------------------------------------------------------------------------- | ---------- | ------ | ---------- | --------------------------------------------------------------------------------------------------------- |
| R13 Two devices: a change is lost, or a screen stays old (DEF-062: an Undo replaces another device's later edits) | Low        | High   | Medium     | State transition testing at component level; one system test in the browser                               |
| R16 A group is saved twice and charged twice (DEF-059)                                                            | Low        | High   | Medium     | A decision table of the server's rule; the three ways in against the real server; two tabs in the browser |
| R17 A device is refused that should not be, and she loses an edit                                                 | Low        | Medium | Medium     | The equal and "never replaced" rows of the table; the tests of rows 1 to 5 of "Two devices" run unedited  |
| R18 The code is live before its column: no planner opens                                                          | Low        | High   | High       | Release steps 2 to 4; the older suite run with the column alone                                           |

## Entry criteria

- [x] The batches this depends on: 8.6b (#159) is complete and green, not
      merged. This branch starts from its head; the pull request waits for
      its merge.
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships.
- [x] DEF-059: the owner's answer about the migration (2026-12-21).

## Test conditions

| ID  | Test condition                                                                   | Test level | Test type  | Technique                | Coverage items                                                                                                                                                                                            | File                                 |
| --- | -------------------------------------------------------------------------------- | ---------- | ---------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| C1  | The store counts the loads from another device that it takes (DEF-062)           | CT         | functional | state transition testing | 3: a load from elsewhere raises the count; a load that brings nothing new does not; a load that an edit overtook does not                                                                                 | `app/src/store.test.ts`              |
| C2  | The save loop marks a load from another device by its revision (DEF-062)         | CT         | functional | equivalence partitioning | 2: a load after another device's save (the answer jumped) is from elsewhere; a load after a minute hidden, with nothing new, is not                                                                       | `app/src/planner-save-loop.test.ts`  |
| C3  | The Undo of an import ends when the tab loads another device's changes (DEF-062) | ST         | functional | state transition testing | 3: an import, another device saves, her next save loads it: no Undo; an import, then an edit of hers alone: the Undo stays; a load from elsewhere before the import, then an edit of hers: the Undo stays | `e2e/features/remote-import.spec.ts` |

The rows for DEF-059:

| ID  | Test condition                                                  | Test level | Test type  | Technique                              | Coverage items                                                                                                                                                                                       | File                                                                  |
| --- | --------------------------------------------------------------- | ---------- | ---------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| C4  | The migration adds the column and changes nothing that is there | CIT        | functional | equivalence partitioning, 2-value BVA  | 5: -1, 0 and 1; a row from before it; the insert and update of the code before it                                                                                                                    | `api/planner-schema.test.ts`                                          |
| C5  | The planner keeps the revision of its last replacement          | CIT        | functional | state transition testing               | 6: new; import; import then undo; Clear All; an ordinary save that deletes the last group; a refused replacement                                                                                     | `api/planner-replaced.test.ts`                                        |
| C6  | What a device knows against what the planner holds              | CIT        | functional | decision table testing; error guessing | 7 rules (never or once replaced × nothing, equal, older, other); 3 kinds of change; locked and deleted come first (2)                                                                                | `api/planner-replaced.test.ts`                                        |
| C7  | The form of the value in a request                              | CT         | functional | 2-value BVA, equivalence partitioning  | 8: 0, 1, 2147483647; -1, 2147483648, 1.5, text, empty                                                                                                                                                | `api/planner-changes.test.ts`                                         |
| C8  | What the device sends                                           | CT         | functional | equivalence partitioning, 2-value BVA  | 3: every request of a split save; the view keeps it after a save; the byte limit counts it                                                                                                           | `app/src/planner-sync.test.ts`                                        |
| C9  | The save loop: which value it says, and what "replaced" does    | CT         | functional | state transition testing               | 9: first load; drawn load; **overtaken load keeps the old value**; own replacement; the dialog stops everything; no keep and no saved; Reload; a failed Reload; a replacement under an open conflict | `app/src/planner-save-loop.test.ts`                                   |
| C10 | The ways to replace a planner outside `PUT`                     | CIT        | functional | state transition testing               | 3: the second move; restore part A; restore part B                                                                                                                                                   | `api/return-runbook.test.ts`, `api/planner-history.test.ts`           |
| C11 | Two devices against the real server (DEF-059, confirmation)     | CIT        | functional | scenario-based testing                 | 4: a group edit; a new lesson; after an Undo; the devices that hold the new planner save on                                                                                                          | `api/planner-replace-conflict.test.ts`                                |
| C12 | Two tabs                                                        | ST         | functional | scenario-based testing                 | 3: a rename; an editor opened before the answer; an editor open while her own import is refused                                                                                                      | `e2e/features/two-tabs.spec.ts`, `e2e/features/remote-import.spec.ts` |

**How the three pinned tests change.** In batch 8.6b,
`api/planner-replace-conflict.test.ts` pinned the defect: the reasons
`deleted` and `group-deleted`, then "Keep this screen", then two groups. The
same three ways in now expect a refusal with `replaced`, no conflicts, and one
group on the server.

**Existing tests that were edited, and why:** builders of a planner or a view
got the new field (`planner-sync`, `planner-save-loop`, `store`,
`planner-api`); the byte limit test counts it; the schema test expects three
migrations; one runbook case each checks the value. The browser helper
`putServerDocument`, which acts as another device, now sends the value of the
planner it opened, as a device does. **No test of rows 1 to 5 of "Two devices"
was edited.**

## Tasks

- [x] Step 1: the mechanism for DEF-059 (above); the migration goes to the
      owner.
- [x] DEF-062: Red (C1, C2, C3), then Green.
- [x] Fault seeding of DEF-062's code.
- [x] DEF-059: Red (C4 to C12), the column alone, then Green.
- [x] Fault seeding of DEF-059's code.
- [ ] The release steps (below), after 8.6b is on production.

## TDD log

| Step  | Commit    | Command                                                  | Result                                                                                                   |
| ----- | --------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Red   | `89a3ff4` | `npx vitest run app/src/store.test.ts`                   | fails with: `expected undefined to be 1`                                                                 |
| Red   | `89a3ff4` | `npx vitest run app/src/planner-save-loop.test.ts`       | fails with: `expected undefined to be 1`                                                                 |
| Green | `8b75980` | `npm run test:unit`                                      | passes                                                                                                   |
| Test  | `e331f2c` | `npx playwright test e2e/features/remote-import.spec.ts` | passes (a load from elsewhere before the import, after G5)                                               |
| Red   | `984906f` | `npx vitest run api/planner-replace-conflict.test.ts`    | fails with: `to deeply equal ObjectContaining`                                                           |
| Red   | `984906f` | `npx vitest run api/planner-replaced.test.ts`            | fails with: `expected 400 to be 409`                                                                     |
| Red   | `984906f` | `npx vitest run api/planner-schema.test.ts`              | fails with: `to have a length of 3 but got 2`                                                            |
| Red   | `984906f` | `npx vitest run api/planner-changes.test.ts`             | fails with: `expected { Object (error) } to deeply equal`                                                |
| Red   | `984906f` | `npx vitest run api/planner-history.test.ts`             | fails with: `to have property "replacedRevision"`                                                        |
| Red   | `984906f` | `npx vitest run api/return-runbook.test.ts`              | fails with: `to have property "replacedRevision"`                                                        |
| Red   | `984906f` | `npx vitest run app/src/planner-sync.test.ts`            | fails with: `to match object { replacedRevision: 12 }`                                                   |
| Red   | `984906f` | `npx vitest run app/src/planner-save-loop.test.ts`       | fails with: `expected undefined to be 4`                                                                 |
| Green | `ef83134` | `npm run test:unit`                                      | the column alone: the 42 new-behaviour tests and 1 older one fail (notes)                                |
| Green | `9405133` | `npm run test:unit`                                      | the column alone: 1721 pass; the 42 new-behaviour tests still fail (notes)                               |
| Green | `5253e01` | `npm run test:unit`                                      | passes                                                                                                   |
| Test  | `4a09d72` | `npx playwright test e2e/features/remote-import.spec.ts` | passes (the older dialog's editor, after the Green; it fails when the code is limited to the new dialog) |

Notes on the evidence:

- **DEF-059, Red `984906f`:** the two browser cases of C12 fail there on the
  dialog "Replaced on another device" (not found), run by hand; the evidence
  job does not run Playwright, so they have no row. Three new tests
  pass at Red: an older tab on a planner that was never replaced, and the
  devices that hold the new planner (both are today's behaviour and must
  stay), and "an ordinary save keeps the value", which only compares two
  missing values there. H8 shows that it can fail.
- **The column alone (`ef83134`, `9405133`)** is the evidence that the code of
  today works when the migration goes first. At `9405133`: 1721 passed and 12
  skipped, as before this part, and 42 failed, all of them tests of the new
  behaviour. At `ef83134` one older test failed too, because of the upper
  bound (call 5 above); the fix is `9405133`, and three rows of the schema
  test changed with it. `0002_replaced_revision.sql` was generated again; it
  has run nowhere but in the tests.

- At `89a3ff4` the 3 tests of C1 and the 2 of C2 fail on their assertions.
  The browser case "Another device saves after her import: …" fails there on
  the Undo button (`toHaveCount(0)`), after the other device's group is on
  screen; "Only she edits after her import: …" passes there, and must.
- `e331f2c` is a test written after the Green it tests (G5 showed the gap).
- One run of `npm run test:unit` at `8b75980` reported 5 files failed and 219
  tests skipped (failures in setup, not assertions); its output kept only the
  summary. The two runs after it were green (57 files, 1721 passed, 12
  skipped). Recorded, not explained.

## Acceptance criteria

- [x] **Given** she imported a file on this device, **when** another device
      saves and this tab loads that save, **then** Undo is no longer offered.
- [x] **Given** she imported a file and only she edits, **when** her edits
      are saved, **then** Undo is still offered.
- [x] **Given** another device replaced the whole planner, **when** this tab
      sends an edit from before it, **then** nothing is saved, she reads that
      her unsaved changes on this device are lost, and Reload is the one way
      on.
- [x] **Given** that dialog, **when** she reloads, **then** she sees the saved
      planner, each group once, and nothing is left to send.
- [x] **Given** a group deleted on purpose on another device, **when** this
      tab edits it, **then** rows 2 and 4 of "Two devices" hold as before.

## Release steps for the column

For the day this batch goes out. **Before them:** #159 is merged, both
accounts passed step 10 of [8.6b](p8-06b-the-switch.md), batch 8.7 is not
merged, and this branch is on top of `main`. Every Neon write needs the
owner's yes in the chat, asked for that write.

1. **Read first** (read only): `planners` on production has no column
   `replaced_revision`; note the number of its rows in the chat only. Count
   the Neon branches: step 2 makes one more, and the Free plan stops at 10.
2. **The migration on a Neon branch** (owner's yes):
   `prepare_database_migration` with the text of
   `db/migrations/0002_replaced_revision.sql`, which makes a temporary branch
   of production. Check there with `describe_table_schema`: the column is
   `integer`, not null, default 0, and the check
   `planners_replaced_revision_check` is there. Check with `run_sql` that the
   number of rows is the same and every value is 0.
3. **The migration on production** (owner's yes, asked again):
   `complete_database_migration`. Two short statements: a new column with a
   constant default does not write the table again, and the check reads the
   rows once. Write the migration id on this page.
4. **Check production before anything deploys** (read only). This is the
   entry condition of the merge:
   `select count(*) from information_schema.columns where table_name = 'planners' and column_name = 'replaced_revision'`
   must be 1. **`/api/health` cannot tell:** it says `db: ok` without the
   column too. Then the owner opens the planner on the live app and saves one
   edit: the code of 8.6b works with the column.
5. **Only now push the branch and open the pull request.** Its preview runs
   the new code on a Neon branch. The Neon branch
   `preview/claude/p8-06c-replaced-on-another-device` of 2026-12-19 is a copy
   from before the column, and a preview on it would answer `500`. Delete it
   first (owner's yes). Not verified: whether the integration would use it
   again. The same holds for the preview branch of any other open pull request
   made before step 3, once that one takes this code from `main`.
6. **The owner's go, and the merge** on green CI, before batch 8.7.
7. **After the deployment, every open tab and device is reloaded.** A tab of
   8.6b that stays open sends no value, so it is refused after any import or
   Undo, also its own, with words that say "Reload the page".
8. **The migration changes no file of the way back**, but from here on
   part B of `restore-planner.sql` needs the column.

**If the code is live without the column:** `open`, `changes`, `PUT` and
`DELETE` all answer `500`. She reads "Your planner could not be loaded.", or
"Not saved — retrying" in an open tab. Nothing is written, and once the column
is there everything works again with no other step (tried on PGlite,
2026-12-21, in a test that was not kept). There is no fallback in the code on
purpose: it would be a second path that no test on production could ever show
to be right, and step 4 costs one read.

**How the step is undone:**

- **Before the merge:** do nothing. No code reads the column. Migrations only
  add (DM-22), so it stays.
- **After the merge:** `git revert` of the code, and the column stays. A tab
  of this batch then sends a value the older server does not know, and its
  saves are refused (`400`) with the edit still on screen, until it is
  reloaded. A replacement made meanwhile is not marked (Known limits). The
  revert's pull request meets the open question about the `tdd-evidence`
  check, as step 11 of 8.6b does.
- **To remove the column itself:** `alter table planners drop column
replaced_revision` also drops its check. Only while no deployed code reads
  it, and with the owner's yes. There is no reason to plan it.

## Exit criteria

- [x] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 locally. CI has no run: no
      pull request yet.
- [x] Coverage: DEF-062 8 / 8, DEF-059 53 / 53 coverage items have a passing
      test.
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row or an explanation on this page (the
      one failed unit run is in the TDD log notes).
- [x] Counts: `test:unit` 1763 passed, 12 skipped (58 files); `test:e2e` 307 passed, 4 skipped.
- [ ] The release steps are done, and the migration id is on this page.

## Confirmation and regression testing

DEF-062 has no pinned test in 8.6b (its row says why: the wanted result was
not decided). C1 to C3 are its confirmation tests. Regression: the store and
the save loop suites, and the browser specs of import and two devices.

DEF-059: C11 is the confirmation test, with the three ways in that batch 8.6b
pinned; C12 confirms it in the browser. Regression: the whole of both suites,
and among them the tests of rows 1 to 5 of "Two devices", unedited.

## Fault seeding

| Defect put in on purpose                                                 | Result                                                                                                                           |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| G1: the loop marks no load as from elsewhere                             | caught: 1 fails (C2)                                                                                                             |
| G2: `>=` for `>`: a load with the same revision counts as from elsewhere | caught: 1 fails (C2)                                                                                                             |
| G3: the store does not count                                             | caught: 1 fails (C1)                                                                                                             |
| G4: App offers Undo whatever the count                                   | caught: 1 fails (C3)                                                                                                             |
| G5: App offers Undo only while the count is 0                            | **not caught at first**: no case had a load from elsewhere before the import. Case added (`e331f2c`); run again: caught, 1 fails |

For DEF-059, on 2026-12-21; all 18 were caught at the first run:

| Defect put in on purpose                                          | Result                        |
| ----------------------------------------------------------------- | ----------------------------- |
| H1: `PUT` does not mark the replacement                           | caught: 13 fail (C5, C6, C11) |
| H2: only an older value is refused, not a different one           | caught: 1 fails (C6)          |
| H3: a tab that says nothing is always accepted                    | caught: 1 fails (C6)          |
| H4: a tab that says nothing is always refused                     | caught: 9 fail (C5, C6)       |
| H5: the answer does not say `replaced`                            | caught: 7 fail (C6)           |
| H6: a second move does not count                                  | caught: 1 fails (C10)         |
| H7: restore part B does not count                                 | caught: 1 fails (C10)         |
| H8: every save counts as a replacement                            | caught: 8 fail (C5, C6)       |
| H9: only the last request of a split save says the value          | caught: 1 fails (C8)          |
| H10: the byte limit forgets the value                             | caught: 1 fails (C8)          |
| H11: the value is taken when a load arrives, not when it is drawn | caught: 1 fails (C9)          |
| H12: the loop does not know `replaced`                            | caught: 9 fail (C9)           |
| H13: Reload works only for her own refused replacement            | caught: 2 fail (C9)           |
| H14: Reload leaves an open editor open                            | caught: 2 fail (C12)          |
| H15: after the tab's own replacement it says the old value        | caught: 1 fails (C9)          |
| H16: the dialog shows the text of the other reload                | caught: 1 fails (C12)         |
| H17: the value has no limits                                      | caught: 3 fail (C7)           |
| H18: "replaced" is asked before "closed"                          | caught: 1 fails (C6)          |

## Results

- **DEF-059, local checks** (code at `5253e01`): `format:check`, `lint`, the
  three typechecks and `check:pii` exit 0; `test:unit` 1763 passed, 12 skipped (58 files);
  `test:e2e` 307 passed, 4 skipped.
- **The TDD evidence check** (`BASE_SHA=a8c3d69`, at `16f5aa8`): exit 0; all
  10 Red rows fail at their commit with their message and pass at the head.
- **Pictures:** no screenshot baseline changed. The new dialog has no
  screenshot test.
- **Not verified:** the migration on Neon (it has run only on PGlite); the new
  code on a preview or on production; two saves of one user at the same moment
  (PGlite runs one transaction at a time; the check runs under the row lock
  every save takes first, which is Postgres's documented behaviour); the words
  of the dialog with the teacher; a tab that runs the real build of 8.6b
  against this server (what it shows is read from its code and from the API
  test, not tried).
- **When the branch is brought onto `main`:** the plan hub's line on open
  items still calls the wanted result of DEF-059 "TBD", and step 12 of the
  8.6b page says "Until the owner decides DEF-059". Both are changed then,
  because #159 is still changing those files.

- **DEF-062, local checks** (code at `8b75980`, the browser case `e331f2c`):
  `format:check`, `lint`, the three typechecks and `check:pii` exit 0;
  `test:unit` 57 files, 1721 passed, 12 skipped; `test:e2e` 304 passed, 4
  skipped. At `a8c3d69`: unit 1716 passed and 12 skipped, browser 301 passed
  and 4 skipped.
- **The TDD evidence check** (`scripts/check-tdd-evidence.mjs`,
  `BASE_SHA=a8c3d69`, at `0619055`): exit 0, both Red rows fail at `89a3ff4`
  with their messages and pass at the head.
- **Pictures:** no screenshot baseline changed.
- **No pull request and no CI:** the branch opens into `main` only after
  #159 has merged.
- **A preview and a Neon copy were made anyway, by mistake.** Pushing this
  branch (at `4515bd2`, 2026-12-19 20:09 UTC) started a Vercel preview: the
  preview guard (`scripts/should-build-preview.mjs`) builds for a branch push
  that changes `app/`, as this one does, with or without a pull request. So
  Vercel made the Neon branch `preview/claude/p8-06c-replaced-on-another-device`
  (`br-purple-river-b120dyez`), a copy of production. Not deleted: that is a
  Neon write and needs the owner's yes. The branch is not pushed again until
  the planning session says so; later commits stay local.

## Merge order and dependencies

Depends on 8.6b (#159). The pull request opens into `main` only after #159
has merged; it ends with `Closes #160` once DEF-059 is in it too, else
`Refs #160`.
