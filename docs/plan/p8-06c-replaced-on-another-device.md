# Batch 8.6c — After a replacement on another device: reload, and no old Undo

Phase 8 · [Plan home](README.md) · Prev: [8.6b](p8-06b-the-switch.md) · Next:
8.7 · Issue: [#160](https://github.com/denysLystopadskyy/lesson-planner/issues/160)

## Goal

Two defects found in the last round of batch 8.6b are fixed:

- **DEF-059:** after another device replaced the whole planner, a device that
  still holds the old planner says so and offers only a reload. No group is
  saved twice. **This part waits for the owner: a migration** (see "The
  mechanism for DEF-059").
- **DEF-062:** once the tab has loaded changes from another device, the Undo
  of an import is no longer offered.

**Whose call.** The planning session asked the owner on 2026-12-19 what is
wanted after a replacement on another device, and recommended "reload only".
The owner answered "Continue" and chose neither option. So the planning
session proceeds on reload only, and on the end of the Undo offer for
DEF-062: **the planning session's call, changeable by the owner.** It is not
a decision of the owner.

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
  whose sixth row ("It replaced the whole planner") is TBD.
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

**For DEF-062** no library is needed: the planner's `revision` already tells
whether a load brought another device's save (below).

## The mechanism for DEF-059 — waits for the owner: a migration

**Proposed:** `planners` gets `replaced_revision integer not null default 0`.
A `PUT` sets it to the revision the `PUT` makes. `open` and `PUT` return it;
the device sends the value it knows in every `POST /api/planner/changes`. If
the value differs from the stored one, the server refuses the whole request
before any item check: `409`, no conflicts, a flag that the planner was
replaced, and the stored value. The device then says that the planner was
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

**The planning session's answers** (2026-12-19; they apply if the owner says
yes to the column): every `PUT` counts as a replacement, also Clear All and a
version 2 file that keeps its ids; any unsent change after a replacement is
refused, also a template edit; the sentence says "your unsaved changes on this
device"; a device with nothing unsent sees no dialog and loads as today; the
old-tab rule as above. To check when it is built: the two way-back runbooks
and `restore-planner.sql` with the new column, and what the rehearsal script
compares.

**If the owner says no to a migration:** the fallback is the device guess in
its narrow form, "none of the group ids I knew exists on the server, and the
server holds at least one group". Not built now.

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

| Risk                                                                                                              | Likelihood | Impact | Risk level | Effect on testing                                                           |
| ----------------------------------------------------------------------------------------------------------------- | ---------- | ------ | ---------- | --------------------------------------------------------------------------- |
| R13 Two devices: a change is lost, or a screen stays old (DEF-062: an Undo replaces another device's later edits) | Low        | High   | Medium     | State transition testing at component level; one system test in the browser |

## Entry criteria

- [x] The batches this depends on: 8.6b (#159) is complete and green, not
      merged. This branch starts from its head; the pull request waits for
      its merge.
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships
      (DEF-062). The DEF-059 part waits for the owner.

## Test conditions

| ID  | Test condition                                                                   | Test level | Test type  | Technique                | Coverage items                                                                                                                                                                                            | File                                 |
| --- | -------------------------------------------------------------------------------- | ---------- | ---------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| C1  | The store counts the loads from another device that it takes (DEF-062)           | CT         | functional | state transition testing | 3: a load from elsewhere raises the count; a load that brings nothing new does not; a load that an edit overtook does not                                                                                 | `app/src/store.test.ts`              |
| C2  | The save loop marks a load from another device by its revision (DEF-062)         | CT         | functional | equivalence partitioning | 2: a load after another device's save (the answer jumped) is from elsewhere; a load after a minute hidden, with nothing new, is not                                                                       | `app/src/planner-save-loop.test.ts`  |
| C3  | The Undo of an import ends when the tab loads another device's changes (DEF-062) | ST         | functional | state transition testing | 3: an import, another device saves, her next save loads it: no Undo; an import, then an edit of hers alone: the Undo stays; a load from elsewhere before the import, then an edit of hers: the Undo stays | `e2e/features/remote-import.spec.ts` |

## Tasks

- [x] Step 1: the mechanism for DEF-059 (above); the migration goes to the
      owner.
- [x] DEF-062: Red (C1, C2, C3), then Green.
- [x] Fault seeding of DEF-062's code.
- [ ] DEF-059: waits for the owner's answer about the migration.

## TDD log

| Step  | Commit    | Command                                                  | Result                                                     |
| ----- | --------- | -------------------------------------------------------- | ---------------------------------------------------------- |
| Red   | `89a3ff4` | `npx vitest run app/src/store.test.ts`                   | fails with: `expected undefined to be 1`                   |
| Red   | `89a3ff4` | `npx vitest run app/src/planner-save-loop.test.ts`       | fails with: `expected undefined to be 1`                   |
| Green | `8b75980` | `npm run test:unit`                                      | passes                                                     |
| Test  | `e331f2c` | `npx playwright test e2e/features/remote-import.spec.ts` | passes (a load from elsewhere before the import, after G5) |

Notes on the evidence:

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

- [ ] **Given** she imported a file on this device, **when** another device
      saves and this tab loads that save, **then** Undo is no longer offered.
- [ ] **Given** she imported a file and only she edits, **when** her edits
      are saved, **then** Undo is still offered.
- [ ] DEF-059's criteria: wait for the owner.

## Exit criteria

- [x] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 locally (DEF-062). CI has
      no run: no pull request yet.
- [x] Coverage (DEF-062): 8 / 8 coverage items have a passing test.
- [x] The TDD log is complete for DEF-062. DEF-059 waits for the owner.
- [x] Every new anomaly has a DEF row or an explanation on this page (the
      one failed unit run is in the TDD log notes).
- [x] Counts (DEF-062 done): `test:unit` 1721 passed, 12 skipped (57 files);
      `test:e2e` 304 passed, 4 skipped.

## Confirmation and regression testing

DEF-062 has no pinned test in 8.6b (its row says why: the wanted result was
not decided). C1 to C3 are its confirmation tests. Regression: the store and
the save loop suites, and the browser specs of import and two devices.

## Fault seeding

| Defect put in on purpose                                                 | Result                                                                                                                           |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| G1: the loop marks no load as from elsewhere                             | caught: 1 fails (C2)                                                                                                             |
| G2: `>=` for `>`: a load with the same revision counts as from elsewhere | caught: 1 fails (C2)                                                                                                             |
| G3: the store does not count                                             | caught: 1 fails (C1)                                                                                                             |
| G4: App offers Undo whatever the count                                   | caught: 1 fails (C3)                                                                                                             |
| G5: App offers Undo only while the count is 0                            | **not caught at first**: no case had a load from elsewhere before the import. Case added (`e331f2c`); run again: caught, 1 fails |

## Results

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
