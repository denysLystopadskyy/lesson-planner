# Batch 8.5 — The browser side of saving, not switched on

Phase 8 · [Plan home](README.md) · Prev: [8.4](p8-04-saving-routes.md) ·
Next: 8.6 (not written yet)
· Issue: [#123](https://github.com/denysLystopadskyy/lesson-planner/issues/123)

## Goal

The app has the browser half of the new saving, used only by tests: it finds
the items that changed, splits a large save, follows the planner's revision,
answers a conflict with "keep mine" or "use the saved one", and reads and
writes backup files of version 2. The server gets one new conflict, decided by
the owner: a group deleted from an older screen no longer deletes lessons that
another device added or changed. The planner the teacher sees does not change.

## Test basis

- The [plan](../superpowers/plans/2026-12-17-lesson-tracking.md): "Global
  Constraints" (256 KB and 500 items), "Names that several batches share"
  (`Change`, `Conflict`, changed in this batch), and section 8.5.
- The [design](../superpowers/specs/2026-12-17-lessons-and-week-view-design.md):
  "How it is saved", "Two devices" (now five rows), "Backup, CSV and
  deleting", "App state"; risks R13 and R10.
- The [8.4 page](p8-04-saving-routes.md): the routes, the status codes, the
  decision table, and finding 10 of its final review.
- Issue [#123](https://github.com/denysLystopadskyy/lesson-planner/issues/123)
  and its four comments: DEF-043, the unused `store.ts` state, DEF-048, the
  names from 8.4, and the owner's decision of 2026-12-19, **"Make it a
  conflict"**.
- [DEF-043](def-registry.md) and [DEF-048](def-registry.md).
- [state-management.md](../../.claude/context/state-management.md): the
  triggers to Redux Toolkit.

## Existing solutions

Looked at on 2026-12-19, before writing our own code.

- **Finding what changed.** WatermelonDB marks each record `created`,
  `updated` or `deleted` and pushes those lists
  ([Sync, frontend](https://watermelondb.dev/docs/Sync/Frontend),
  [backend](https://watermelondb.dev/docs/Sync/Backend)). Small diff
  libraries such as [microdiff](https://github.com/AsyncBanana/microdiff)
  report changes by path. **Chosen: compare each item with the last version
  the server gave, with `sameValue` from `shared/planner/changes.ts`.** It is
  the server's own "already saved" rule, so the browser and the server cannot
  disagree about "the same". A field-level diff is not needed: an item is the
  unit the server versions. No new dependency.
- **Queueing and splitting a save.** PowerSync keeps a first-in, first-out
  upload queue; its batches do not follow transactions, and one entry that
  the server refuses blocks the queue
  ([Writing client changes](https://docs.powersync.com/handling-writes/writing-client-changes)).
  That is the risk this batch must avoid: our server checks every request
  against its final state (8.4), so two changes that depend on each other
  must travel together. **Chosen: our own grouping.** Changes that share a
  lesson id, a move target, or a group and day (old or new) form one unit
  (union-find); groups and the three single items go first; units are packed
  in order into requests of at most 500 items and 256 KB.
- **Following another device.** Replicache returns a version as a "cookie" on
  every pull and sends it back on the next one
  ([global version](https://doc.replicache.dev/strategies/global-version)).
  TanStack Query loads again when a tab becomes visible and its data is stale
  ([window focus refetching](https://tanstack.com/query/latest/docs/framework/react/guides/window-focus-refetching)).
  The design asks for both: the planner's `revision`, and a load when the tab
  is visible again after one minute. **Chosen: a small state machine of our
  own** (below), because neither library fits a server we already have, and
  either would be a new production dependency.
- **The version of a write.** HTTP's `If-Match` and `409`
  ([RFC 9110](https://www.rfc-editor.org/rfc/rfc9110)), as in 8.4: the browser
  sends each item's `base`.

## Design

### The fifth conflict — the server

**The request.** A group deletion carries `lessons`: every lesson of the group
that the browser knows, with the version it knows.

```json
{
  "kind": "group",
  "id": "…",
  "base": "2026-12-19T10:00:00.000Z",
  "deleted": true,
  "lessons": [{ "id": "…", "base": "2026-12-19T10:00:00.000Z" }]
}
```

- `lessons` is **required** on a group deletion, and refused on any other
  change. Without it a caller could still delete unseen lessons silently.
- Each entry has exactly `id` (a lower-case UUID) and `base` (a version the
  server gave). No id twice.
- It needs **no migration** and **no new query**: `readStored` already reads
  every lesson of a group that the request names. The pinned count of 48 in
  `api/documents-scope.test.ts` stays.

**The rule.** A group deletion is a conflict `lessons-changed` when a stored
lesson of the group is not in `lessons`, or is there with another version.

- **A lesson another device changed counts like an added one (my call).** The
  owner's intent, read by the planning session: the question before a delete
  names the number of completed lessons, and an older screen shows an older
  number. A lesson that the other device confirmed has a newer version, so
  one rule covers both. The owner can narrow it later to status changes only.
- **A known lesson that is gone from the server is not a conflict (my call).**
  The other device deleted it; both want it gone.
- The conflict carries the group as stored (`current`) and **every** stored
  lesson of the group (`lessons`), each with its version. "Keep mine" sends the
  deletion again with those versions; "use the saved one" puts them back on
  the screen.

**The decision table of `changes`, now with seven rows.** Rows 2 and 3 come
before the new row 4, so a repeated delete of a group that is already gone is
still "saved". Row 4 comes before row 5: when the other device renamed the
group **and** added a lesson, one conflict carries both, so she meets one
question, not two in a row.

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
throws `ApiError` (the same class) for anything else.

| Function         | Route                       | Answers                                                                  |
| ---------------- | --------------------------- | ------------------------------------------------------------------------ |
| `openPlanner`    | `POST /api/planner/open`    | `200` the planner; every other status `ApiError`                         |
| `sendChanges`    | `POST /api/planner/changes` | `200` saved; `409` conflict with its `ConflictAnswer`; others `ApiError` |
| `replacePlanner` | `PUT /api/planner`          | `200` the planner; `409` conflict; others `ApiError`                     |
| `deletePlanner`  | `DELETE /api/planner`       | `200` with the seven counts; an answer without them is an `ApiError`     |

**DEF-048, the browser's half.** `browserTimeZone()` sends the canonical
name: `Intl.DateTimeFormat().resolvedOptions().timeZone`, made canonical once
more through `canonicalTimeZone`, so `europe/warsaw` becomes `Europe/Warsaw`.
A name that `Intl` does not know becomes `UTC` (the design: a wrong first
value does no harm before step 5). The row stays open until 8.6 sends it.

### `app/src/planner-sync.ts` — what to send, and what an answer means

Pure functions; no DOM global. The clock and the visibility are inputs.

- **`PlannerItems`** is what the screen holds: the time zone, groups,
  lessons, settings and template. **`SavedView`** is the last version of each
  item that the server gave.
- **`changesOf(items, view)`** lists the changed items. A group or lesson that
  is new has `base: null`; a changed one has its version; a removed one is a
  deletion. **A removed group is one deletion with its known lessons** (the
  fifth case); its lessons are not sent one by one. Settings and template
  compare with the default when the server has none, so a first save sends
  nothing that did not change.
- **`requestsOf(changes, view)`** splits a save. Groups and the three single
  items first, then the lessons. Lessons that share an id, a move target, or a
  group and day where they are active (before or after) are one unit and
  travel together: a move and its new lesson, a day freed and taken, two
  lessons that trade days, the undo of a move with the deletion of its target.
  Units are packed in order into requests of at most 500 changes and 256 KB
  (the bytes of the JSON body). A unit larger than one request is sent alone,
  never broken; the server then answers `413`.
- **`afterSave(view, sent, answer)`** takes each saved version into the view.
- **`resolve(items, view, conflicts, choice)`** answers a conflict, the same
  choice for every conflict of one answer (the design). It is the decision
  table below. An answer with no conflicts and an `error` is a reload, not a
  dialog (`needsDialog`).
- **`hasUnsaved(items, view)`** says whether anything is waiting to be sent.
  It is worked out from the state, not set in an effect: this is the fix of
  DEF-043, used once 8.6 switches the module on.

**Keep mine or use the saved one (5 reasons × 2 choices).**

| Reason            | Keep mine                                                                    | Use the saved one                                                 |
| ----------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `newer`           | The view takes the stored version; my value is sent again on it              | The screen takes the stored value                                 |
| `deleted`         | The item leaves the view, so it is created again (a group: with its lessons) | The item leaves the screen too (a group: with its lessons)        |
| `day-taken`       | The stored lesson takes my values and keeps its id; a move points to it      | My lesson goes; the stored one is shown; a move to mine goes back |
| `group-deleted`   | The group and its lessons leave the view, so all are created again           | The group and its lessons leave the screen                        |
| `lessons-changed` | The view takes the stored group and lessons; the deletion is sent again      | The group and all its stored lessons come back to the screen      |

### The revision rule — a state machine

The tab keeps two numbers (design, "A screen must not stay old"):

- `base`: the revision of the last complete load plus the tab's own saves
  that wrote. `PUT` sends it, so a tab that missed another device's save gets
  `409` and replaces nothing.
- `seen`: the newest revision any answer showed.

Three states: **current**, **behind** (another device saved; load as soon as
possible), **behind with edits** (another device saved, but the tab has
unsent edits; load once they are sent). An answer **fits** when its revision
is `base` (nothing was written, for example a retry after a lost answer) or
`base + 1` (this save wrote). Any other revision **jumps**.

| State \ event     | loaded  | answer fits   | answer jumps            | conflict          | visible after > 60 s    | visible after ≤ 60 s | edit              | all sent |
| ----------------- | ------- | ------------- | ----------------------- | ----------------- | ----------------------- | -------------------- | ----------------- | -------- |
| current           | current | current       | behind / behind w. e.\* | behind with edits | behind / behind w. e.\* | current              | current           | current  |
| behind            | current | behind        | behind                  | behind with edits | behind                  | behind               | behind with edits | behind   |
| behind with edits | current | b. / b.w.e.\* | b. / b.w.e.\*           | behind with edits | behind with edits       | behind with edits    | behind with edits | behind   |

\* "behind" when nothing is unsent after the event, "behind with edits"
otherwise. `mustLoad` is true exactly in **behind**.

**A known limit, recorded.** An answer that fits by `base + 1` can hide one
save of another device in a single case: this tab's request wrote nothing
(every change was already on the server exactly as sent) **and** the other
device saved once. Then the tab stays current until the next load (at the
latest, the next time it is visible after a minute). Telling the two apart
would need a new field in `ChangesAnswer`; the case needs another device to
save exactly the same values first.

### `app/src/planner-backup.ts` — backup version 2

- **Version 2** holds `timeZone`, `groups`, `lessons`, `settings` and
  `template`, in the same envelope as version 1 (`format`, `schemaVersion`,
  `exportedAt`, `source`, `counts`, `fingerprint`, `data`). It is checked with
  the shared checks (`parseReplace`), so a file the server would refuse is
  refused before anything changes.
- **Version 1** is read by `parseBackup` of `backup.ts`, unchanged, then
  converted as the move does: `withCurrencies` with the file's default
  currency (DEF-003), `refusalsOf` (a refusal names the group and the value),
  then `fromDocument` with the account's time zone. Every lesson is planned,
  with no time.
- A file of version 3 or higher is refused as newer. `backup.ts` is not
  changed: the app's live backup stays exactly as it is.

### Not switched on

- **No file of the app imports the three modules**; only tests do
  (C13, a static test).
- **The built app is the same.** `npm run build:app` at `origin/main` and at
  the head of this branch gives the same file names, which hold a hash of
  their content (Results).
- **Moved to batch 8.6, which rebuilds the save loop:** the wiring of
  DEF-043's fix (the row stays open), and the unused state of `store.ts`
  (`pending`, `writeError` and two save actions). Both change code that runs
  today, so they would break the proof above; 8.6 changes `store.ts` and
  `StoreProvider.tsx` anyway.
- **App state.** `state-management.md` gets the new trigger 4 and the answer
  for trigger 2: the sync needs no middleware. It reads the state and answers
  with plain actions.

## Product risks

| Risk                                                                                  | Likelihood | Impact | Risk level                  | Effect on testing                                                       |
| ------------------------------------------------------------------------------------- | ---------- | ------ | --------------------------- | ----------------------------------------------------------------------- |
| R13 (design): two devices — a change is lost, or a screen stays old                   | TBD        | 3      | proposed high in the design | Decision tables C2 and C8; state transitions C6; through the server C11 |
| New, this page: a group deleted from an older screen deletes lessons she has not seen | 2          | 3      | high                        | C2 (the fifth case), C8 (both choices), C11 (end to end); fault seeding |
| New, this page: a split save sends half of a move, so the server refuses the request  | 2          | 2      | medium                      | C5 scenarios; C11 a save of more than 500 items through the server      |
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

| ID  | Test condition                                                   | Test level | Test type  | Technique                              | Coverage items | File                                   |
| --- | ---------------------------------------------------------------- | ---------- | ---------- | -------------------------------------- | -------------- | -------------------------------------- |
| C1  | The `lessons` of a group deletion has a good form                | CT         | functional | equivalence partitioning               | TBD            | `api/planner-changes.test.ts`          |
| C2  | The fifth case: a group deletion meets lessons it did not know   | CIT        | functional | decision table testing                 | TBD            | `api/planner-save.test.ts`             |
| C3  | Which items changed                                              | CT         | functional | equivalence partitioning               | TBD            | `app/src/planner-sync.test.ts`         |
| C4  | A save is split, and what depends on each other travels together | CT         | functional | 2-value BVA and scenario-based testing | TBD            | `app/src/planner-sync.test.ts`         |
| C5  | The view takes each saved version                                | CT         | functional | equivalence partitioning               | TBD            | `app/src/planner-sync.test.ts`         |
| C6  | The revision rule                                                | CT         | functional | state transition testing               | TBD            | `app/src/planner-sync.test.ts`         |
| C7  | Keep mine or use the saved one, for each reason                  | CT         | functional | decision table testing                 | TBD            | `app/src/planner-sync.test.ts`         |
| C8  | Each status of each route means one thing                        | CT         | functional | equivalence partitioning               | TBD            | `app/src/planner-api.test.ts`          |
| C9  | The canonical time zone (DEF-048, the browser's half)            | CT         | functional | equivalence partitioning               | TBD            | `app/src/planner-api.test.ts`          |
| C10 | Backup files of version 2 and version 1                          | CT         | functional | equivalence partitioning               | TBD            | `app/src/planner-backup.test.ts`       |
| C11 | The browser modules against the real server                      | CIT        | functional | scenario-based testing                 | TBD            | `api/planner-sync.test.ts`             |
| C12 | Every query stays scoped, and no new one is needed               | static     | white-box  | checklist-based testing                | 48 (unchanged) | `api/documents-scope.test.ts`          |
| C13 | No file of the app imports the new modules                       | static     | white-box  | checklist-based testing                | TBD            | `app/src/planner-switched-off.test.ts` |
| C14 | The saving routes and the app answer as before                   | CIT        | functional | regression testing                     | existing files | existing files                         |

## Tasks

- [ ] Commit this page, the plan's names and the design's fifth row first.
- [ ] Red, then Green: the fifth case on the server (C1, C2), `npm run build:api`.
- [ ] Red, then Green: the three browser modules (C3 to C11, C13).
- [ ] The records: `state-management.md`, `backend.md`,
      `storage-data-contract.md`, the DEF registry, the hub.
- [ ] Close batch 8.4 in the records (a subagent on a cheap model).
- [ ] The full local checks, the end-to-end suite and the built file names.
- [ ] Fault seeding and the final review on the strongest model.
- [ ] Open the pull request with `Closes #123`.

## TDD log

| Step  | Commit | Command | Result |
| ----- | ------ | ------- | ------ |
| Red   |        |         |        |
| Green |        |         |        |

## Acceptance criteria

- [ ] **Given** the teacher's planner on production, **when** this batch is
      deployed, **then** she opens, edits and saves it exactly as before.
- [ ] **Given** a group that her phone added a lesson to (in the tests),
      **when** the laptop deletes the group from an older screen, **then** the
      delete is a conflict, and nothing is deleted until she chooses.
- [ ] **Given** a save of more than 500 items (in the tests), **when** it is
      sent, **then** every request is accepted and the two halves of a move
      arrive together.
- [ ] **Given** a backup file of version 1, **when** it is read, **then** it
      gives the same groups, prices and dates as planned lessons.

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0.
- [ ] Coverage: covered coverage items ÷ identified coverage items = _N / N_.
- [ ] The TDD log is complete, with the fault seeding table.
- [ ] Every new anomaly has a DEF row or an explanation on this page.
- [ ] Counts: `test:unit` _N_, `test:e2e` _N_.

## Confirmation and regression testing

- **Impact analysis.** The server's `parseChanges` and `decide` change; every
  group deletion in the 8.4 tests now sends its lessons. No file that the
  built app uses changes.
- **Regression suites:** `api/planner-save.test.ts`,
  `api/planner-history.test.ts`, `api/planner-changes.test.ts`,
  `api/deployed-entry.test.ts` (C16 of 8.4: the routes stay `404` in
  production), the whole unit suite and the end-to-end suite.

## Fault seeding

To do after Green.

| #   | Defect put in on purpose | Result |
| --- | ------------------------ | ------ |

## Results

To do.

## Merge order and dependencies

Depends on 8.4, merged. Deployable: yes. The deployed entry still mounts no
planner route, and no file of the built app changes, so the live site serves
exactly as before. No migration.

The pull request description ends with `Closes #123`.
