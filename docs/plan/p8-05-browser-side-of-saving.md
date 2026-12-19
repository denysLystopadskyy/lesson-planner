# Batch 8.5 — The browser side of saving, not switched on

Phase 8 · [Plan home](README.md) · Prev: [8.4](p8-04-saving-routes.md) ·
Next: 8.6 (not written yet) · Issue: [#123](https://github.com/denysLystopadskyy/lesson-planner/issues/123) (closed)

**Merged** on 2026-12-19 in [#155](https://github.com/denysLystopadskyy/lesson-planner/pull/155)
at 09:34 UTC as squash commit `40adafb` (final pull request head `14fff42`). Issue #123
closed with the merge. Shortened on 2026-12-19; the full page is
`14fff42:docs/plan/p8-05-browser-side-of-saving.md`.

## Goal

The app has the browser half of the new saving, used only by tests: it finds
the items that changed, splits a large save, follows the planner's revision,
answers a conflict with "keep mine" or "use the saved one", and reads and
writes backup files of version 2. The server gets one new conflict, decided by
the owner: a group deleted from an older screen no longer deletes lessons that
another device added or changed. The planner the teacher sees does not change.

## What landed

- **Server:** the fifth conflict, `lessons-changed`, for a group deletion.
  `lessons` is required on a group deletion. No migration, no new query, no
  route change. The answer says whether the request wrote (`written`).
- **Browser, three modules, not imported by the app:** `app/src/planner-sync.ts`,
  `app/src/planner-api.ts` (the HTTP client, and the canonical time zone of
  DEF-048) and `app/src/planner-backup.ts` (backup version 2, and version 1
  converted). Only tests import them (C13).
- **The built app is the same**, byte for byte, at `141a906` and at
  `origin/main` (Results). `app/tsconfig.json` changed, for the typecheck only.
- **DEF ids:** DEF-043 and DEF-047 to DEF-055 stay open (Still open).
  **Lesson numbers:** none on this page.

## Test basis

- The [plan](../superpowers/plans/2026-12-17-lesson-tracking.md) ("Global Constraints",
  "Names that several batches share", section 8.5) and the [design](../superpowers/specs/2026-12-17-lessons-and-week-view-design.md)
  ("How it is saved", "Two devices", "Backup, CSV and deleting", "App state";
  risks R13 and R10).
- The [8.4 page](p8-04-saving-routes.md), and issue [#123](https://github.com/denysLystopadskyy/lesson-planner/issues/123)
  with the owner's decision of 2026-12-19, **"Make it a conflict"**.
- [DEF-043 and DEF-048](def-registry.md), and [state-management.md](../../.claude/context/state-management.md).

## Existing solutions

Looked at on 2026-12-19, before writing our own code.

- **Finding what changed.** WatermelonDB marks records `created`, `updated` or
  `deleted` ([frontend](https://watermelondb.dev/docs/Sync/Frontend),
  [backend](https://watermelondb.dev/docs/Sync/Backend)); [microdiff](https://github.com/AsyncBanana/microdiff)
  reports changes by path. **Chosen: compare each item with the last version the
  server gave, with `sameValue` from `shared/planner/changes.ts`.** It is the
  server's own "already saved" rule. No new dependency.
- **Queueing and splitting a save.** PowerSync's upload queue is first-in,
  first-out, and one refused entry blocks it ([Writing client changes](https://docs.powersync.com/handling-writes/writing-client-changes)).
  **Chosen: our own grouping.** Changes that share a lesson id, a move target, or
  a group and day form one unit. Groups and single items go first; units are
  packed in order into requests of at most 500 items and 256 KB.
- **Following another device.** Replicache's global version ([docs](https://doc.replicache.dev/strategies/global-version))
  and TanStack Query's focus refetching ([docs](https://tanstack.com/query/latest/docs/framework/react/guides/window-focus-refetching))
  neither fits a server we already have, and either would be a new production
  dependency. **Chosen: a small state machine of our own.**
- **The version of a write.** HTTP's `If-Match` and `409` ([RFC 9110](https://www.rfc-editor.org/rfc/rfc9110)), as in 8.4.

## Design

### The fifth conflict — the server

A group deletion carries `lessons`: every lesson of the group that the browser
knows, with the version it knows. Example: `{ "kind": "group", "id": "…",
"base": "…", "deleted": true, "lessons": [{ "id": "…", "base": "…" }] }`.

- `lessons` is required on a group deletion and refused on any other change.
  Each entry has exactly `id` (a lower-case UUID) and `base`; no id twice.
- **The rule:** a group deletion is a conflict `lessons-changed` when a stored
  lesson of the group is not in `lessons`, or is there with another version.
  A lesson that another device changed counts like an added one (my call; the
  planning session read this as the owner's intent, and the owner can narrow it
  later to status changes only). A known lesson that is gone from the server is
  not a conflict (my call).
- The conflict carries the group as stored and every stored lesson, with versions.
  No migration, no new query; the pinned count of 48 in `api/documents-scope.test.ts` stays.

**The decision table of `changes`, now with seven rows.** Rows 2 and 3 come
before the new row 4, so a repeated delete of a group that is already gone is
still "saved". Row 4 comes before row 5, so a rename and an added lesson from
the other device make one conflict, not two.

| Order | Question                                                                                        | Answer                                                         |
| ----- | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| 1     | A lesson (not a deletion) whose group is gone and not created here?                             | conflict `group-deleted`, `current: null`                      |
| 2     | The item is on the server exactly as sent (a deletion: the item is absent)?                     | saved, nothing written; `updatedAt` as stored (`null` if gone) |
| 3     | `base` is set and the item is gone?                                                             | conflict `deleted`, `current: null`                            |
| 4     | **New.** A group deletion, and a stored lesson of the group is not in `lessons` at its version? | conflict `lessons-changed`, the group and all its lessons      |
| 5     | The item exists and `base` is not its `updatedAt` (or `base` is `null`)?                        | conflict `newer`, `current` as stored                          |
| 6     | An active lesson whose group and day another active lesson holds?                               | conflict `day-taken`, `current` is that other lesson           |
| 7     | Otherwise                                                                                       | written                                                        |

### `app/src/planner-api.ts` — HTTP only

Like `documents-api.ts`: it knows the paths and what each status means, and
throws `ApiError` for anything else.

| Function         | Route                       | Answers                                                                  |
| ---------------- | --------------------------- | ------------------------------------------------------------------------ |
| `openPlanner`    | `POST /api/planner/open`    | `200` the planner; every other status `ApiError`                         |
| `sendChanges`    | `POST /api/planner/changes` | `200` saved; `409` conflict with its `ConflictAnswer`; others `ApiError` |
| `replacePlanner` | `PUT /api/planner`          | `200` the planner; `409` conflict; others `ApiError`                     |
| `deletePlanner`  | `DELETE /api/planner`       | `200` with the seven counts; an answer without them is an `ApiError`     |

**DEF-048, the browser's half.** `browserTimeZone()` sends the canonical name
(`europe/warsaw` becomes `Europe/Warsaw`); a name that `Intl` does not know
becomes `UTC`. The row stays open until 8.6 sends it.

### `app/src/planner-sync.ts` — what to send, and what an answer means

Pure functions; the clock and the visibility are inputs.

- `changesOf(items, view)` lists the changed items. A removed group is one
  deletion with its known lessons.
- `requestsOf(changes, view)` splits a save. Groups and single items go first.
  Lessons that share an id, a move target, or a group and day (before or after)
  travel together. A unit larger than one request is sent alone; the server then
  answers `413`.
- `afterSave` takes each saved version into the view. `resolve` answers conflicts
  with one choice for all of them; an answer with no conflicts and an `error` is
  a reload, not a dialog (`needsDialog`).
- `hasUnsaved(items, view)` is worked out from the state, not set in an effect:
  the fix of DEF-043, used once 8.6 switches the module on.

**Keep mine or use the saved one (5 reasons × 2 choices).**

| Reason            | Keep mine                                                                                                           | Use the saved one                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `newer`           | The view takes the stored version; my value is sent again on it                                                     | The screen takes the stored value                                                                                       |
| `deleted`         | The item leaves the view, so it is created again (a group: with its lessons; settings or template: with no base)    | The item leaves the screen too (a group: with its lessons; settings or template: the default)                           |
| `day-taken`       | The stored lesson takes my values and keeps its id; a move points to it; my lesson's old row goes when it was saved | My lesson goes back to its saved day, or goes when it was never saved; a move to it goes back, or becomes planned again |
| `group-deleted`   | The group and its lessons leave the view, so all are created again                                                  | The group and its lessons leave the screen                                                                              |
| `lessons-changed` | The view takes the stored group and lessons; the deletion is sent again                                             | The group and all its stored lessons come back to the screen                                                            |

### The revision rule — a state machine

The tab keeps `base` (the revision of the last complete load plus its own saves
that wrote; `PUT` sends it) and `seen` (the newest revision any answer showed).
The states are **current**, **behind** (load as soon as possible) and **behind
with edits** (load once the edits are sent). The answer's `written` says whether
the request wrote. An answer **fits** when the tab is current and the revision is
`base + 1` for a request that wrote, or `base` for one that wrote nothing; any
other answer **jumps**. `mustLoad` is true exactly in **behind**.

| Event                                                  | From current      | From behind       | From behind with edits |
| ------------------------------------------------------ | ----------------- | ----------------- | ---------------------- |
| loaded                                                 | current           | current           | current                |
| an answer that fits (+1, written), nothing unsent      | current           | behind            | behind                 |
| an answer that fits (0, nothing written), edits unsent | current           | behind with edits | behind with edits      |
| +1 but nothing written, nothing unsent                 | behind            | behind            | behind                 |
| an answer that jumps, nothing unsent                   | behind            | behind            | behind                 |
| an answer that jumps, edits unsent                     | behind with edits | behind with edits | behind with edits      |
| a conflict                                             | behind with edits | behind with edits | behind with edits      |
| visible after more than 60 s, nothing unsent           | behind            | behind            | behind                 |
| visible after more than 60 s, edits unsent             | behind with edits | behind with edits | behind with edits      |
| visible after exactly 60 s, nothing unsent             | current           | behind            | behind                 |
| an edit                                                | current           | behind with edits | behind with edits      |
| all sent                                               | current           | behind            | behind                 |

One load too many, on purpose: a retry after a lost answer writes nothing, but
its answer is `base + 1`, so the tab loads once. A load is safe; staying old is
not (R13). The first version accepted `base + 1` for any answer; the final
review (finding 4) showed the limit was wider than recorded, and `written` closes it.

### `app/src/planner-backup.ts` and the app

- **Backup version 2** holds `timeZone`, `groups`, `lessons`, `settings` and
  `template` in the version 1 envelope, checked with `parseReplace`. **Version 1**
  is read by the unchanged `parseBackup` and converted as the move does (DEF-003,
  `refusalsOf`, `fromDocument`); its result must also pass `parseReplace` (finding 9).
  A file of version 3 or higher is refused as newer. `backup.ts` is not changed.
- **Not switched on.** No file of the app imports the three modules (C13). The
  wiring of DEF-043's fix and the unused state of `store.ts` (`pending`,
  `writeError`, two save actions) move to batch 8.6, which rebuilds the save loop.
  `state-management.md` gets trigger 4 and the answer for trigger 2.

## Product risks

| Risk                                                                                  | Likelihood | Impact | Risk level                  | Effect on testing                                                       |
| ------------------------------------------------------------------------------------- | ---------- | ------ | --------------------------- | ----------------------------------------------------------------------- |
| R13 (design): two devices — a change is lost, or a screen stays old                   | TBD        | 3      | proposed high in the design | Decision tables C2 and C7; state transitions C6; through the server C11 |
| New, this page: a group deleted from an older screen deletes lessons she has not seen | 2          | 3      | high                        | C2 (the fifth case), C7 (both choices), C11 (end to end); fault seeding |
| New, this page: a split save sends half of a move, so the server refuses the request  | 2          | 2      | medium                      | C4 scenarios; C11 a save of more than 500 items through the server      |
| R10 (design): a backup of version 1 loses data on the way to version 2                | 2          | 3      | high                        | C10 round trip and conversion; the conversion's own tests (8.3)         |
| The new modules reach the teacher's app before 8.6                                    | 1          | 3      | low likelihood, high impact | C13 static check; the same built file names                             |

## Entry criteria

- [x] Batch 8.4 is merged (#154, `8a5da41`).
- [x] The test basis above is written down, with the owner's decision of
      2026-12-19 on issue #123.
- [x] This batch can pass its own exit criteria with only what it ships: no
      migration, no production route, no screen.

## Test conditions

Levels: CT is component testing (a pure module, or the HTTP client with a
stubbed `fetch`), CIT is component integration testing (the Hono app with
PGlite, or the browser modules against it). All tests are functional and
black-box unless the row says otherwise.

| ID  | Test condition                                                   | Test level | Test type  | Technique                              | Coverage items                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | File                                   |
| --- | ---------------------------------------------------------------- | ---------- | ---------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| C1  | The `lessons` of a group deletion has a good form                | CT         | functional | equivalence partitioning               | 15: 3 valid lists (empty, one, three); 12 invalid forms (missing, not a list, not an object, a bad id, an id in capitals, a null base, a base not in the server's form, no base, a field more, an id twice, on a lesson deletion, on a group value)                                                                                                                                                                                                                                                            | `api/planner-changes.test.ts`          |
| C2  | The fifth case: a group deletion meets lessons it did not know   | CIT        | functional | decision table testing                 | 9 rules (10 tests): every lesson known → written; a lesson added → `409` with the group and every lesson, nothing written, the revision unchanged; keep mine → all deleted; use saved → all stay; a lesson changed (completed) → conflict; a known lesson gone → written; renamed and added → one `lessons-changed`; renamed only → `newer`; the group already gone → saved                                                                                                                                    | `api/planner-save.test.ts`             |
| C3  | Which items changed                                              | CT         | functional | equivalence partitioning               | 16: nothing changed; key order; a group new, changed, removed with its known lessons, removed with none; a lesson new, changed, removed; the single items changed; no settings or template on the server (default, new value); groups and single items first; `hasUnsaved`; `viewOf` and `itemsOf`; `replaceRequestOf`                                                                                                                                                                                         | `app/src/planner-sync.test.ts`         |
| C4  | A save is split, and what depends on each other travels together | CT         | functional | 2-value BVA and scenario-based testing | 15: no change; 500 and 501 changes; the byte limit exactly and one byte below; UTF-8 bytes; every request within both limits; groups first; a move; the undo of a move; a day freed by a cancel and by a deletion; two lessons that trade days; the same day in two groups; the order kept; a unit larger than one request                                                                                                                                                                                     | `app/src/planner-sync.test.ts`         |
| C5  | The view takes each saved version                                | CT         | functional | equivalence partitioning               | 5: a changed item; a new item; a deleted lesson; a deleted group with its lessons; the single items                                                                                                                                                                                                                                                                                                                                                                                                            | `app/src/planner-sync.test.ts`         |
| C6  | The revision rule                                                | CT         | functional | state transition testing               | 48: the 36 cells of the table (12 events × 3 states, all transitions); 10 checks of `base`, `seen` and `mustLoad` (the start, a fitting answer, a split save of three, a retry after a lost answer loads once, nothing written at the base, a jump keeps the base, a revision below the base, a load, a conflict with no revision); 2 for an answer with no `written` field                                                                                                                                    | `app/src/planner-sync.test.ts`         |
| C7  | Keep mine or use the saved one, for each reason                  | CT         | functional | decision table testing                 | 18: the 10 rules (5 reasons × 2 choices); a group deleted here that is newer elsewhere, use saved; one choice for every conflict; `needsDialog` (conflicts, an error alone); after the final review: day-taken with a saved lesson (both choices), a move never saved (use saved), a deleted settings and template (both choices)                                                                                                                                                                              | `app/src/planner-sync.test.ts`         |
| C8  | Each status of each route means one thing                        | CT         | functional | equivalence partitioning               | 20: open 200, with `confirmFrom`, 401, 422, 503, no answer; changes 200, 409, 400, 413, 401, 500, 503, not JSON; replace 200, 409, 400; delete 200, without the counts, 500                                                                                                                                                                                                                                                                                                                                    | `app/src/planner-api.test.ts`          |
| C9  | The canonical time zone (DEF-048, the browser's half)            | CT         | functional | equivalence partitioning               | 9: four names (one in lower case, one with Intl's own canonical name); three that are not zones (unknown, empty, an offset); the browser's zone; an unknown browser zone becomes `UTC`                                                                                                                                                                                                                                                                                                                         | `app/src/planner-api.test.ts`          |
| C10 | Backup files of version 2 and version 1                          | CT         | functional | equivalence partitioning               | 16: version 2 round trip with its counts; a null template; version 1 converted (DEF-003, planned lessons with no time); version 1 round trip through `toDocument`; version 1 refused with the group and the value; version 1 that the server would refuse after the conversion (an empty default currency, a lone surrogate in the template); version 3; four files that are not a backup; version 2 with a lesson out of limits; with a lesson in no group; a fingerprint that does not match; no fingerprint | `app/src/planner-backup.test.ts`       |
| C11 | The browser modules against the real server                      | CIT        | functional | scenario-based testing                 | 7: a save of 620 changes split in two, then a move at the edge of a split; another device noticed (a jump, a load, `PUT` refused then accepted); the fifth case with its `409`, keep mine and use saved; a retry after a lost answer loads once; a deletion that writes nothing leaves the tab behind and its `PUT` refused. Two more tests pin DEF-050 and DEF-051 (skipped, not counted)                                                                                                                     | `api/planner-sync.test.ts`             |
| C15 | The answer says whether the request wrote                        | CIT        | functional | equivalence partitioning               | 3: a write (and the revision rises by one); the same request again; a deletion of an item already gone                                                                                                                                                                                                                                                                                                                                                                                                         | `api/planner-save.test.ts`             |
| C12 | Every query stays scoped, and no new one is needed               | static     | white-box  | checklist-based testing                | 48 (unchanged)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `api/documents-scope.test.ts`          |
| C13 | No file of the app imports the new modules                       | static     | white-box  | checklist-based testing                | 5: the files are found; an import is found; one per module (3). Fault F24 found a gap (a bare `import`), fixed in `8b1c677`                                                                                                                                                                                                                                                                                                                                                                                    | `app/src/planner-switched-off.test.ts` |
| C14 | The saving routes and the app answer as before                   | CIT        | functional | regression testing                     | existing files                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | existing files                         |

## Tasks

- [x] Commit this page, the plan's names and the design's fifth row first (`b11d586`).
- [x] Red, then Green: the fifth case on the server, C1 and C2 (`78090f3`, `b95e29a`).
- [x] `Test:` C13, then Red and Green: the three browser modules, C3 to C11 (`bccabdd`, `8e2ca1e`, `89d354e`).
- [x] The records, the DEF registry and the hub (`6131a97`); close batch 8.4 (`cc409b5`).
- [x] The full local checks, the end-to-end suite, the built app, and fault seeding (`8b1c677` widens C13).
- [x] The final review on the strongest model; findings 1, 2b, 3, 4 and 9 fixed in a second TDD cycle (`19d3fea`, `141a906`); 2a and 5 pinned as DEF-050 and DEF-051 for 8.8; 6, 7 and 8 recorded.
- [x] Open the pull request with `Closes #123` (#155; issue #123 closed with the merge).

## TDD log

C13 is a characterization test (testing.md §1.5): it passes before the code
and after, so it is in the `Test:` commit `bccabdd` and has no Red row. Its
seeded fault is F24 below.

| Step  | Commit    | Command                                         | Result                                                          |
| ----- | --------- | ----------------------------------------------- | --------------------------------------------------------------- |
| Red   | `78090f3` | `npx vitest run api/planner-changes.test.ts`    | fails with: `expected { Object (error) } to deeply equal`       |
| Red   | `78090f3` | `npx vitest run api/planner-save.test.ts`       | fails with: `lessons is not a field the planner holds`          |
| Red   | `78090f3` | `npx vitest run api/planner-history.test.ts`    | fails with: `lessons is not a field the planner holds`          |
| Green | `b95e29a` | `npm run test:unit`                             | passes: 42 files and 1 skipped, 1395 tests and 1 skipped        |
| Red   | `8e2ca1e` | `npx vitest run app/src/planner-sync.test.ts`   | fails with: `Error: not implemented`                            |
| Red   | `8e2ca1e` | `npx vitest run app/src/planner-api.test.ts`    | fails with: `Error: not implemented`                            |
| Red   | `8e2ca1e` | `npx vitest run app/src/planner-backup.test.ts` | fails with: `Error: not implemented`                            |
| Red   | `8e2ca1e` | `npx vitest run api/planner-sync.test.ts`       | fails with: `Error: not implemented`                            |
| Green | `89d354e` | `npm run test:unit`                             | passes: 47 files and 1 skipped, 1540 tests and 1 skipped        |
| Red   | `19d3fea` | `npx vitest run app/src/planner-sync.test.ts`   | fails with: `expected 'current' to be 'behind'`                 |
| Red   | `19d3fea` | `npx vitest run app/src/planner-backup.test.ts` | fails with: `expected [Function] to throw an error`             |
| Red   | `19d3fea` | `npx vitest run api/planner-sync.test.ts`       | fails with: `expected false to be true`                         |
| Red   | `19d3fea` | `npx vitest run api/planner-save.test.ts`       | fails with: `expected [ false, 1 ] to deeply equal [ true, 1 ]` |
| Green | `141a906` | `npm run test:unit`                             | passes: 47 files and 1 skipped, 1555 tests and 3 skipped        |

- The Red commit `78090f3` changes the shared types only (`KnownLesson`, the
  `lessons-changed` conflict) and narrows one return type in
  `server/planner/save.ts`, so that it typechecks; no behaviour changes.
- **Two test changes in a Green commit, recorded.** In `b95e29a` one 8.4 test
  ("a lesson of a deleted group with an old base…") deleted a group that held
  a lesson and listed nothing; under the new rule that is a conflict, so the
  test now lists the lesson. In `89d354e` one expectation of C9 was wrong:
  `Intl`'s canonical name for `America/Argentina/Buenos_Aires` is
  `America/Buenos_Aires`. The same run showed that `Intl` accepts the offset
  `+01:00`, which the server refuses; the test that expects `null` for it was
  there from Red, and the code now checks the name with `isTimeZone`.
- The `Test:` commit `8b1c677` widens C13 after fault seeding (F24).
- **The second cycle** answers the final review. Its Red commit `19d3fea`
  changes the type of `ChangesAnswer` and gives the server a placeholder
  `written: false`, so that the types hold; Green fills it in. So only one of
  the three C15 cases could fail at Red (see "Independent review"). The "keep
  mine" case of finding 1 also passed at Red: it pins behaviour that was
  already there. In Green
  `141a906` one 8.4 oracle changed: C9 of 8.4 compared the repeated answer
  with the first in full; the repeat now says `written: false`.

## Acceptance criteria

- [ ] **Given** the teacher's planner on production, **when** this batch is
      deployed, **then** she opens, edits and saves it exactly as before.
- [x] **Given** a group that her phone added a lesson to (in the tests),
      **when** the laptop deletes the group from an older screen, **then** the
      delete is a conflict, and nothing is deleted until she chooses.
- [x] **Given** a save of more than 500 items (in the tests), **when** it is
      sent, **then** every request is accepted and the two halves of a move
      arrive together.
- [x] **Given** a backup file of version 1, **when** it is read, **then** it
      gives the same groups, prices and dates as planned lessons.

## Exit criteria

- [x] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 locally (at `141a906`). CI on
      `14fff42` is green (After the merge).
- [x] Coverage: 234 / 234 (C1 15, C2 9, C3 16, C4 15, C5 5, C6 48, C7 18,
      C8 20, C9 9, C10 16, C11 7, C12 48, C13 5, C15 3); C14 is the
      regression suites. DEF-050 to DEF-055 are pinned, not counted.
- [x] The TDD log is complete, with the fault seeding table.
- [x] Every new anomaly has a DEF row or an explanation on this page:
      DEF-050 to DEF-055; findings 6 to 8 of the final review are explained
      there.
- [x] Counts: `test:unit` 1557 passed and 10 skipped (at `da67458`);
      `test:e2e` 291 passed and 5 skipped (at `141a906`; only tests changed
      after it).

## Confirmation and regression testing

- **Impact analysis.** The server's `parseChanges` and `decide` change; every
  group deletion in the 8.4 tests now sends its lessons, and the answer has
  `written`. No source file of the built app changes; `app/tsconfig.json`
  changes, which affects the typecheck only (the built app is the same, byte
  for byte).
- **Regression suites:** `api/planner-save.test.ts`,
  `api/planner-history.test.ts`, `api/planner-changes.test.ts`,
  `api/deployed-entry.test.ts` (C16 of 8.4: the routes stay `404` in
  production), the whole unit suite and the end-to-end suite.

## Fault seeding

Each defect was put into the code by a script, the named test files ran, and
the code was restored. First runs on 2026-12-19 at `6131a97` (F1 to F24) and
`141a906` (F26 to F31); **all were run again at the final code, `19bc0c9`**.
30 faults are counted: at the final code 29 are caught and 1 (F14) belongs
to code that the second cycle replaced; its successor F27 is caught. F5
needed a second seed and F24 a wider test, recorded in their rows.

| #   | Defect put in on purpose                                                | Result                                                                                                                                                                                     |
| --- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| F1  | No `lessons-changed` rule on the server                                 | caught: 9 fail in `planner-save` and `api/planner-sync` (C2, C11)                                                                                                                          |
| F2  | Only an added lesson counts, not a changed one                          | caught: 1 fails (C2 R5)                                                                                                                                                                    |
| F3  | The rule after the version check (`newer` first)                        | caught: 1 fails (C2 R7)                                                                                                                                                                    |
| F4  | The conflict carries only the unseen lessons                            | caught: 4 fail (C2 R2, R3; C11 keep mine)                                                                                                                                                  |
| F5  | `lessons` optional on a group deletion, read as an empty list           | caught: 1 fails (C1). **The first seed changed one of the two places that refuse it and was not caught**: the code refuses a missing list twice. The fault was seeded again in both places |
| F6  | The same lesson may be listed twice                                     | caught: 1 fails (C1)                                                                                                                                                                       |
| F7  | A removed group's lessons are sent as deletions too                     | caught: 2 fail (C3, C11)                                                                                                                                                                   |
| F8  | A removed group lists no lessons                                        | caught: 3 fail (C3, C11)                                                                                                                                                                   |
| F9  | Items compared as text, not with `sameValue`                            | caught: 1 fails (C3, the order of keys)                                                                                                                                                    |
| F10 | The split ignores the group and day                                     | caught: 4 fail (C4, C11)                                                                                                                                                                   |
| F11 | The split ignores moves                                                 | caught: 3 fail (C4, C11)                                                                                                                                                                   |
| F12 | Groups are not put first                                                | caught: 1 fails (C4)                                                                                                                                                                       |
| F13 | The byte limit is off by one (`<` for `<=`)                             | caught: 1 fails (C4)                                                                                                                                                                       |
| F14 | Any later revision fits                                                 | caught at `6131a97`: 4 fail (C6, C11). The line was replaced in `141a906` by the rule with `written`; F27 seeds the new rule                                                               |
| F15 | A jump moves `base`, so `PUT` sends the newest revision                 | caught: 2 fail (C6, C11: the old replacement is no longer refused)                                                                                                                         |
| F16 | Visible after exactly one minute loads again (`>=` for `>`)             | caught: 1 fails (C6)                                                                                                                                                                       |
| F17 | Keep mine on `lessons-changed` keeps the old lesson versions            | caught: 4 fail (C7, C11)                                                                                                                                                                   |
| F18 | Use saved on a group deleted here and newer elsewhere brings no lessons | caught: 1 fails (C7)                                                                                                                                                                       |
| F19 | Keep mine on `day-taken` does not point the move to the saved lesson    | caught: 1 fails (C7)                                                                                                                                                                       |
| F20 | A deleted group stays in the view with its lessons                      | caught: 3 fail (C5, C7)                                                                                                                                                                    |
| F21 | An offset time zone accepted                                            | caught: 1 fails (C9)                                                                                                                                                                       |
| F22 | Version 1 without the file's default currency (DEF-003)                 | caught: 1 fails (C10)                                                                                                                                                                      |
| F23 | Version 2 not checked with the server's checks                          | caught: 2 fail (C10)                                                                                                                                                                       |
| F24 | The app imports `planner-sync` (a bare `import "./planner-sync"`)       | caught: 1 fails (C13). **Not caught at first:** C13 as committed in `bccabdd` read only imports with `from`. `8b1c677` widened it, and the fault then fails it                             |
| F25 | The deployed entry built with `planner: true` (C16 of 8.4)              | not seeded again: `server/app.ts` and `api/deployed-entry.test.ts` do not change in this batch; 8.4's row 18 covers it. Not counted                                                        |
| F26 | The server says `written` on every answer                               | caught: 9 fail (C15, C11, and 8.4's C9)                                                                                                                                                    |
| F27 | The revision rule ignores `written` (`base` or `base + 1` fits)         | caught: 4 fail (C6, C11)                                                                                                                                                                   |
| F28 | Use saved on day-taken does not put a saved lesson back                 | caught: 1 fails (C7)                                                                                                                                                                       |
| F29 | A move never saved keeps pointing to the dropped lesson                 | caught: 1 fails (C7)                                                                                                                                                                       |
| F30 | A deleted settings row stays in the view                                | caught: 1 fails (C7)                                                                                                                                                                       |
| F31 | Version 1 not run through the server's checks                           | caught: 2 fail (C10)                                                                                                                                                                       |

## Results

- **Local, at `141a906`:** `test:unit` 47 files passed and 1 skipped; 1555
  tests passed and 3 skipped (the pins of DEF-049, DEF-050 and DEF-051).
  `test:e2e` 291 passed and 5 skipped, the same counts as 8.4 in CI; no
  pixel baseline changed. The three typechecks, `lint`, `format:check` and
  `check:pii` exit 0. `api/[...all].js` matches `server/index.ts`. (Before
  the final review, at `6131a97`: 1540 passed and 1 skipped; e2e the same.)
- **Not switched on, proven twice.** C13 passes. And the app built with
  `vite build --config app/vite.config.ts` at `origin/main` (`8a5da41`) and
  at `141a906` is the same, byte for byte: the SHA-256 of all three files in
  `app/dist` match (`index.html`, one script, one style sheet), and the
  script holds no `/api/planner`, `lessons-changed` or `requestsOf` text.
- **`scripts/check-tdd-evidence.mjs`, run locally** at `9426dba` (base: the
  merge base with `main`): the seven Red rows of the first cycles fail at
  their commits with the stated messages and pass at the head; the 8.4 rows
  are skipped as merged. The second cycle's rows are checked by CI.
- **No new query.** The pinned count of `api/documents-scope.test.ts` stays 48. **No migration.** No Neon or Vercel write.
- **The test changes in Green commits** are recorded in the TDD log.

## Final review

A review of the whole branch at `9426dba` on the strongest model available to
this session (Opus 5.5, 2026-12-19). It ran probes against the real
`createApp({ planner: true })` on PGlite. It found sound: the server rule and
its place in the decision table, all or nothing, the scope of every query,
`requestsOf` (no split that the server must see together, the byte count, the
500 items), `afterSave`, the revision rule apart from finding 4, backup
version 2, the counts on this page, and that the built app holds none of the
new code. Its fixes are the second TDD cycle (`19d3fea`, `141a906`).

| #   | Finding                                                                                                                                   | Level  | What was done                                                                                                         |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------- |
| 1   | Use the saved one on `day-taken` deleted her saved lesson: it left the screen but stayed in the view, so a deletion was sent              | high   | Fixed: the saved lesson goes back to its day (C7: one test of the fix, one characterization test of keep mine; F28)   |
| 2a  | Keep mine on `day-taken` after two devices moved two lessons into one day: the server refuses two moves to one lesson (`400`)             | medium | **DEF-051**, pinned with a skipped test; for 8.8, which first writes moves                                            |
| 2b  | Use the saved one on `day-taken`: a move that was never saved still pointed to the dropped lesson (`400`)                                 | medium | Fixed: it becomes planned again (C7, a new case; F29)                                                                 |
| 3   | A `deleted` conflict on the settings or the template repeated without end                                                                 | medium | Fixed: keep mine sends it with no base; use the saved one shows the default (C7, two new cases; F30)                  |
| 4   | The revision rule's limit was wider than recorded: a deletion that wrote nothing left the tab current, and its `PUT` undid another device | medium | Fixed: the answer says `written` (C15, C6, C11; F26, F27). The plan's `ChangesAnswer` changed                         |
| 5   | A stale edit of a moved lesson is a `400`, not a `409` (8.4 server behaviour)                                                             | medium | **DEF-050**, pinned with a skipped test; for 8.8                                                                      |
| 6   | A lost answer, then a group deletion: the server answers `lessons-changed` about her own edit                                             | low    | Kept and recorded here. The design says a lost answer makes no conflict; this one does, once, and both choices end it |
| 7   | `canonicalTimeZone` gives older names on V8 (`Europe/Kyiv` becomes `Europe/Kiev`) than in Firefox and Safari                              | low    | Recorded on DEF-048. Nothing compares zone names yet                                                                  |
| 8   | A unit that cannot be split answers `413`, which cannot be retried (about 3,400 lessons in one deleted group)                             | low    | Recorded. `isRetryable` already refuses a `413`; 8.6 must show it, not loop                                           |
| 9   | A version 1 backup did not pass the server's checks after the conversion                                                                  | low    | Fixed: it passes `parseReplace` too (C10, two new cases; F31)                                                         |

## After the merge

- **Merged** on 2026-12-19 at 09:34 UTC as squash commit `40adafb`, pull
  request [#155](https://github.com/denysLystopadskyy/lesson-planner/pull/155)
  (final head `14fff42`). Issue #123 closed with the merge.
- **CI on `14fff42`** (run `50470957645`): `checks` and `tdd-evidence` were
  green. The `checks` job took 4 min 2 s (5 min 12 s on the earlier head
  `ac3f666`). From its logs: unit tests 1557 passed and 10 skipped (48 test
  files: 47 passed, 1 skipped); browser tests 296, of which 291 passed and 5
  skipped, with 2 workers.
- **CI on `main` for `40adafb`** (run `50471439140`): passed.
- **Pull request text.** Before the merge, the planning session corrected three
  lines: the test counts, the defect numbers and the review status.
- **Review of the second cycle.** An independent reviewer, started by the
  planning session, read `19d3fea` and `141a906` on 2026-12-19. All five fixes
  hold. It found DEF-052 to DEF-055 (moved lessons: "use the saved one" puts a
  lesson back without its move target; a put-back lesson can share a day; a reset
  also runs when the target stays; a `deleted` lesson leaves a move pointing at
  it). The batch session reproduced each one and pinned it with a skipped test
  (`da67458`). Batches 8.6 and 8.7 must confirm that no action of theirs writes
  `movedTo` or changes the day of a lesson that keeps its id. Three notes on the
  evidence: the "keep mine" test of finding 1 passes on the old code too; Red put
  a constant `written: false` in `save.ts`, so two of the three C15 cases could not
  fail at Red; two C6 tests now cover an answer with no `written` field.
- **Production**, asked just before and just after the merge: fifteen requests
  gave the same answers, and every planner route answers `404`. The page loads
  the same script file (`assets/index-BcfaacXf.js`) as before, so the app bundle
  did not change (Vite names the file after its content). `/api/health` reported `40adafb`.
- **Neon:** the preview branches of #154 (`br-mute-scene-b1k94duf`) and #155
  (`br-royal-mouse-b1jhm9z7`) were deleted on 2026-12-19 with the owner's yes.
  Neon then held `production` only.

## Still open

- **Not verified:** a signed-in load and save of the planner on production after
  #155. Acceptance criterion 1 is therefore not verified.
- **Not verified:** the state machine of the new modules in a real browser (batch 8.6).
- **For 8.6:** DEF-043 (wire `hasUnsaved` into the indicator), DEF-047 (`open` reads
  without a lock), DEF-048 (`open` sends the canonical zone) and DEF-049 (the old
  routes: retired, or a fix in `server/documents/validate.ts`). Show a `413` and a
  `400` of a save; never retry them. All stay open.
- **For 8.8:** DEF-050 to DEF-055 (conflicts around moved lessons), pinned by
  skipped tests. All stay open.
- **Final review, finding 6:** a lost answer, then a group deletion, gives a
  `lessons-changed` conflict about her own edit. Kept and recorded above.

## Merge order and dependencies

Depends on 8.4, merged. Deployable: yes. The deployed entry still mounts no
planner route, and no file of the built app changes, so the live site serves
exactly as before. No migration. The pull request description ends with `Closes #123`.
