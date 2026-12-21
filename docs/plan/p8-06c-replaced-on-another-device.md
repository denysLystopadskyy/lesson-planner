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
- **DEF-064** (found in the review round, below): an editor that is open under
  the conflict dialog can no longer write its old values over the other
  device's change.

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

`planners` gets `replaced_revision integer not null default 0`: the number of
the last replacement. Every replacement adds one, and a new planner starts at
a random number (see "A new start after a deletion"). `open` and `PUT` return
it; the device sends the number it knows in every request. If
the value differs from the stored one, the server refuses the whole request
before any item check: `409`, no conflicts and `replaced: true`. (The
proposal also answered the stored value. No device needs it: it loads the
planner, and the value comes with it.) The device then says that the planner was
replaced on another device and that "your unsaved changes on this device" are
lost, and offers only Reload. An ordinary delete keeps the value, so rows 2
and 4 of "Two devices" stay as they are.

**An old tab** (a tab of the version before this change, which sends no
value): its changes are saved only while the planner holds the 0 of the
migration. That is a planner of today that was not replaced since. The old app
turns a `409` with no conflicts into a refusal with the server's reason, keeps
the edit and does not repeat it. Three cases then read a wrong reason: the old
tab loaded after the replacement, it made the replacement itself, or it opened
a planner that started new. A reload ends all three.

**A new start after a deletion** (review, finding 1). "Delete my account and
data" removes the planner row, and the sign-in can stay
(`erase-account.ts`), so the same user can start again. At first a new planner
held 0, and so did a tab with a deleted planner that was never replaced: its
changes were accepted, and "Keep this screen" could write the deleted groups
back. The database cannot remember the old number, because the deletion leaves
nothing behind. So a new planner starts at a random number from 1 to 2^30.

- **How likely is a repeat?** A tab must hold the one number that the new
  planner has at that moment: 1 in about 1.07 billion for each deletion with
  such a tab open. Then its changes are compared item by item, as before this
  batch.
- **The range:** an `integer` ends at 2^31 - 1. The highest start is 2^30, and
  the first move adds one, so at least 2^30 - 2 replacements (about 1.07
  billion) are left.
- **`PUT` had the same gap.** Its guard is the revision, which starts at 0
  again too, so an import or an Undo from the old tab could fit by chance. It
  sends the number now, and a different one is refused like an old revision.
- Left: the time in seconds, which RFC 9051 advises. It fits an `integer`
  until 2038, and two starts in one second would be equal.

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
2. **"Different", not "older".** After "Delete my account and data" a new
   planner starts at a random number, above or below what an old tab knows.
3. **Two more ways to replace a planner add one**, found by the check of
   the runbooks that step 1 asked for. A move after the way back
   (`return-to-documents.sql`, then `reopen-after-return.sql`) gives every
   item a new id, so every move in `open.ts` adds one. Part B of
   `restore-planner.sql` ("everything at a
   moment") can bring back the ids from before an import, so it adds one too.
   Part A puts back one row and does not. `return-to-documents.sql` and
   `reopen-after-return.sql` need no change.
4. **Reload and "Use the saved version" close an open editor** (DEF-064, see
   "Finding 2"), in the same render as her choice, and an open payment message
   with it. An editor of another
   group closes too, with what she typed there: the choice is one for the
   whole screen, and the app cannot tell which copies are old. **A question
   for the mock-up round of batch 8.8:** the dialog does not tell her that
   what she typed in an open editor is lost. Its words are not changed here,
   because the teacher has not seen them.
5. **The check is `replaced_revision >= 0`, no upper bound.** "Not above the
   revision" was built first and removed (`9405133`): a negative revision then
   broke two rules at once, and an older test names the one it expects.
6. **No fallback for a missing column** (see "Release steps").
7. **A `PUT` that says nothing is checked by the revision alone**, as before.
   Refusing it would end the Undo of an import in a tab of 8.6b.

**What the rehearsal script compares:** groups, dates, month rows, messages
and the old documents. It never reads the revision or the new value, so its
result does not change. It runs `open`, so with this batch's code the Neon
branch must have the column.

**Known limits:**

- A replacement made while an older version of the code runs is not marked:
  between the migration and this deployment, or after a revert of this batch.
  A tab that holds the planner from before it and edits after the new version
  is live gets the old behaviour.
- A planner that starts new while an older version of the code runs (after a
  revert) holds 0, like the planners of today.
- **A tab of the 8.6b build and a deletion.** Such a tab holds the planner at
  revision R. She deletes her account on another device and starts again. When
  the new planner reaches revision R, a replacement from the old tab is
  accepted, because it says no number and the revision fits: an import, Clear
  All, or an Undo, which writes the deleted planner back. Its edits are
  refused. Release step 8 (every tab is reloaded) limits it.

## Finding 2 of the review: an edit made from the old screen

The reader's sequence: a click lands between the `remote/loaded` dispatch and
its render; the reducer takes the load, then the edit, which is a whole
picture of the old items; `changesOf` then writes the old values on the new
versions. The answer has three parts.

**In the reducer alone it reproduces**, on this branch and with the `store.ts`
of #159 (`9437352`), 2026-12-21: after the load and then an edit from the
older items, the next save would delete the new group and create the old one,
or write the old price on the new version. The reducer guards a load against
an earlier edit (`overtaken`), not an edit against an earlier load.

**In the app that order does not happen.** Two guards of 8.6b stop it:

- Every `items/edit` comes from a dialog (a group's form, its calendar, its
  Delete, the template). No load is dispatched while one is open: the save
  loop reads `editing` in the same task as the dispatch, and `App` sets it in
  a layout effect of the render that opens the dialog.
- A load is drawn in the task that dispatches it (`flushSync`), so a dialog
  that opens after it is made from the new items.

**Tried in the browser** with `e2e/features/edit-after-load.spec.ts`, run by
hand: another device changes a price, this tab loads it, and a script in the
page opens the form and saves it, starting 0 to 39 steps after the answer.

| Code                 | Rounds | The form had the new price | She was asked | Lost |
| -------------------- | ------ | -------------------------- | ------------- | ---- |
| as it is             | 120    | 106                        | 14            | 0    |
| without `setEditing` | 60     | 52                         | 6             | 2    |
| without `flushSync`  | 60     | 56                         | 4             | 0    |
| without both         | 60     | 53                         | 4             | 3    |

So the probe can see the defect, and it is evidence for the first guard. It
has not shown that `flushSync` is needed; for that one there is only the
argument above. **No guard was added to the reducer.** It would have to drop
an edit in silence, and today nothing can bring it there. **A later batch that
puts an edit outside a dialog** (a lesson confirmed in the week view, batches
8.7 to 8.9) loses the first guard, and must look at this again.

**But the defect behind it is real, by another way: DEF-064.** An editor can
be open **under** the conflict dialog: she saves, opens the form again, and
the answer is a conflict. "Use the saved version" then changes the items and
versions under the form, and the form keeps the old copy. Its Save wrote 300
over the other device's 450 with no question, on this branch and on #159
(`9437352`). A Reload after her own refused import has the same gap in #159.
Fixed here: both choices close the editor in the same render ("The second
review", point 1). "Keep this screen" leaves it
open, because the old values are what she chose to keep.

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

| ID  | Test condition                                                     | Test level | Test type  | Technique                                        | Coverage items                                                                                                                                                                                                                                   | File                                                                  |
| --- | ------------------------------------------------------------------ | ---------- | ---------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| C4  | The migration adds the column and changes nothing that is there    | CIT        | functional | equivalence partitioning, 2-value BVA            | 5: -1, 0 and 1; a row from before it; the insert and update of the code before it                                                                                                                                                                | `api/planner-schema.test.ts`                                          |
| C5  | The planner keeps the number of its last replacement               | CIT        | functional | state transition testing                         | 6: a new planner's start (its limits, five starts differ); open twice; three replacements in a row (import, Undo, Clear All); the first of a planner from before the column; an ordinary save that deletes the last group; a refused replacement | `api/planner-replaced.test.ts`                                        |
| C6  | What a device knows against what the planner holds                 | CIT        | functional | decision table testing; error guessing           | 7 rules (a counted number or the migration's 0 × the same, lower, higher, nothing said); 3 kinds of change; locked and deleted come first (2)                                                                                                    | `api/planner-replaced.test.ts`                                        |
| C7  | The form of the value in a request                                 | CT         | functional | 2-value BVA, equivalence partitioning            | 10: 0, 1, 2147483647; -1, 2147483648, 1.5, text, empty; in a replacement: a number, -1                                                                                                                                                           | `api/planner-changes.test.ts`                                         |
| C8  | What the device sends                                              | CT         | functional | equivalence partitioning, 2-value BVA            | 3: every request of a split save; the view keeps it after a save; the byte limit counts it                                                                                                                                                       | `app/src/planner-sync.test.ts`                                        |
| C9  | The save loop: which value it says, and what "replaced" does       | CT         | functional | state transition testing                         | 10: first load; drawn load; **overtaken load keeps the old value**; a replacement says it; own replacement; the dialog stops everything; no keep and no saved; Reload; a failed Reload; a replacement under an open conflict                     | `app/src/planner-save-loop.test.ts`                                   |
| C10 | The ways to replace a planner outside `PUT`                        | CIT        | functional | state transition testing                         | 3: the second move; restore part A; restore part B                                                                                                                                                                                               | `api/return-runbook.test.ts`, `api/planner-history.test.ts`           |
| C11 | Two devices against the real server (DEF-059, confirmation)        | CIT        | functional | scenario-based testing                           | 5: a group edit; a new lesson; after an Undo; a new start after a deletion; the devices that hold the new planner save on                                                                                                                        | `api/planner-replace-conflict.test.ts`                                |
| C12 | Two tabs                                                           | ST         | functional | scenario-based testing                           | 3: a rename; an editor opened before the answer; an editor open while her own import is refused                                                                                                                                                  | `e2e/features/two-tabs.spec.ts`, `e2e/features/remote-import.spec.ts` |
| C13 | A new start after everything was deleted (review, finding 1)       | CIT        | functional | state transition testing, decision table testing | 7: changes from a tab whose deleted planner was never replaced, was from before the column, was replaced; as many replacements on both sides; `PUT` with a fitting revision and another number, the same number, no number                       | `api/planner-replaced.test.ts`                                        |
| C14 | A hook that starts a database gets time for it (review, finding 6) | CT         | functional | error guessing                                   | 2: the `api` and the `scripts` project                                                                                                                                                                                                           | `scripts/hook-timeout.test.mjs`                                       |
| C15 | The code is live before its column (review, finding 7)             | CIT        | functional | error guessing                                   | 6: `open`, `changes`, `PUT` and `DELETE` answer 500; health says ok; the column repairs it                                                                                                                                                       | `api/planner-replaced.test.ts`                                        |
| C16 | An edit around a load (review, finding 2)                          | ST         | functional | random testing                                   | by hand: 120 rounds, not in the coverage count                                                                                                                                                                                                   | `e2e/features/edit-after-load.spec.ts`                                |
| C17 | An old copy open under the conflict dialog (DEF-064)               | ST         | functional | scenario-based testing                           | 4, all with "Use the saved version": a group's form; no moment in which the form stands uncovered; the calendar with a day marked; a payment message (Reload with the template editor: C12)                                                      | `e2e/features/two-tabs.spec.ts`                                       |
| C18 | An import while a load is drawn (second review, point 4)           | ST         | functional | scenario-based testing                           | 2: the import keeps the template that was loaded; Undo gives the loaded planner back                                                                                                                                                             | `e2e/features/remote-import.spec.ts`                                  |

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
planner it opened, as a device does. In the review round the API harness does
the same (`send` says the number that `open` or `replace` last answered), and
three API tests that write their request by hand say it too: a new planner has
a number from the start, so a request without one is an old tab. **No test of rows 1 to 5 of "Two devices"
was edited.**

## Tasks

- [x] Step 1: the mechanism for DEF-059 (above); the migration goes to the
      owner.
- [x] DEF-062: Red (C1, C2, C3), then Green.
- [x] Fault seeding of DEF-062's code.
- [x] DEF-059: Red (C4 to C12), the column alone, then Green.
- [x] Fault seeding of DEF-059's code.
- [x] The review round of 2026-12-21: findings 1 to 7 (see "The review round").
- [x] The second review of 2026-12-21: six points (see "The second review").
- [ ] The release steps (below), after 8.6b is on production.

## TDD log

| Step  | Commit    | Command                                                                        | Result                                                                                                   |
| ----- | --------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| Red   | `89a3ff4` | `npx vitest run app/src/store.test.ts`                                         | fails with: `expected undefined to be 1`                                                                 |
| Red   | `89a3ff4` | `npx vitest run app/src/planner-save-loop.test.ts`                             | fails with: `expected undefined to be 1`                                                                 |
| Green | `8b75980` | `npm run test:unit`                                                            | passes                                                                                                   |
| Test  | `e331f2c` | `npx playwright test e2e/features/remote-import.spec.ts`                       | passes (a load from elsewhere before the import, after G5)                                               |
| Red   | `984906f` | `npx vitest run api/planner-replace-conflict.test.ts`                          | fails with: `to deeply equal ObjectContaining`                                                           |
| Red   | `984906f` | `npx vitest run api/planner-replaced.test.ts`                                  | fails with: `expected 400 to be 409`                                                                     |
| Red   | `984906f` | `npx vitest run api/planner-schema.test.ts`                                    | fails with: `to have a length of 3 but got 2`                                                            |
| Red   | `984906f` | `npx vitest run api/planner-changes.test.ts`                                   | fails with: `expected { Object (error) } to deeply equal`                                                |
| Red   | `984906f` | `npx vitest run api/planner-history.test.ts`                                   | fails with: `to have property "replacedRevision"`                                                        |
| Red   | `984906f` | `npx vitest run api/return-runbook.test.ts`                                    | fails with: `to have property "replacedRevision"`                                                        |
| Red   | `984906f` | `npx vitest run app/src/planner-sync.test.ts`                                  | fails with: `to match object { replacedRevision: 12 }`                                                   |
| Red   | `984906f` | `npx vitest run app/src/planner-save-loop.test.ts`                             | fails with: `expected undefined to be 4`                                                                 |
| Green | `ef83134` | `npm run test:unit`                                                            | the column alone: the 42 new-behaviour tests and 1 older one fail (notes)                                |
| Green | `9405133` | `npm run test:unit`                                                            | the column alone: 1721 pass; the 42 new-behaviour tests still fail (notes)                               |
| Green | `5253e01` | `npm run test:unit`                                                            | passes                                                                                                   |
| Test  | `4a09d72` | `npx playwright test e2e/features/remote-import.spec.ts`                       | passes (the older dialog's editor, after the Green; it fails when the code is limited to the new dialog) |
| Red   | `f935c75` | `npx vitest run api/planner-replaced.test.ts`                                  | fails with: `expected 200 to be 409`                                                                     |
| Red   | `f935c75` | `npx vitest run api/planner-replace-conflict.test.ts`                          | fails with: `to deeply equal ObjectContaining`                                                           |
| Red   | `f935c75` | `npx vitest run api/planner-history.test.ts`                                   | fails with: `expected 4 to be 1`                                                                         |
| Red   | `f935c75` | `npx vitest run api/return-runbook.test.ts`                                    | fails with: `expected 2 to be 1`                                                                         |
| Red   | `f935c75` | `npx vitest run scripts/hook-timeout.test.mjs`                                 | fails with: `expected 10000 to be greater than or equal to 60000`                                        |
| Green | `dad5a72` | `npm run test:unit`                                                            | passes                                                                                                   |
| Test  | `e8a14a3` | `npx vitest run api/planner-replaced.test.ts`                                  | passes (C15, the code without its column)                                                                |
| Red   | `5f4536e` | `npx vitest run api/planner-replaced.test.ts`                                  | fails with: `expected 400 to be 409`                                                                     |
| Red   | `5f4536e` | `npx vitest run api/planner-changes.test.ts`                                   | fails with: `expected { Object (error) } to deeply equal`                                                |
| Red   | `5f4536e` | `npx vitest run app/src/planner-save-loop.test.ts`                             | fails with: `expected undefined to be 4`                                                                 |
| Test  | `41756f7` | `EDIT_AFTER_LOAD=120 npx playwright test e2e/features/edit-after-load.spec.ts` | passes by hand; skipped without the variable                                                             |
| Green | `fe5e31a` | `npm run test:unit`                                                            | passes                                                                                                   |
| Red   | `1c08013` | `npx playwright test e2e/features/two-tabs.spec.ts`                            | fails with: `toHaveCount(expected) failed`                                                               |
| Red   | `1c08013` | `npx playwright test e2e/features/remote-import.spec.ts`                       | fails with: `Received: "Account template"`                                                               |
| Green | `383c9a7` | `npm run test:e2e`                                                             | passes                                                                                                   |
| Test  | `253f11c` | `npx playwright test e2e/features/two-tabs.spec.ts`                            | passes (the calendar)                                                                                    |

Notes on the evidence:

- **DEF-059, Red `984906f`:** the two browser cases of C12 fail there on the
  dialog "Replaced on another device" (not found), run by hand. They have
  no row of their own: the same commit has Vitest rows, and a Playwright row
  costs the evidence job a build of the app. Three new tests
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
- **The browser cases of the review round** fail at their Red, run by hand:
  C12 at `f935c75` on the template editor, which is still there while Reload
  waits; C17 at `5f4536e` on the group's dialog, which is still there after
  "Use the saved version".
- **The second review, Red `1c08013`:** browser cases only, because the project
  has no React render tests. The form is found uncovered (`Expected: false`,
  `Received: true`); the payment message is still there (`toHaveCount`,
  `Expected: 0`, `Received: 1`); the import writes the old template
  (`Expected: "From elsewhere"`, `Received: "Account template"`). None of them
  depends on luck: a script takes only steps that come before the next task of
  the page, and the file is read when the test says so.
- One run of `npm run test:unit` at `8b75980` reported 5 files failed and 219
  tests skipped (failures in setup, not assertions); its output kept only the
  summary. The two runs after it were green (57 files, 1721 passed, 12
  skipped). Very probably the hook limit of finding 6 in the review round; the
  output that could prove it was not kept.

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

- [x] **Given** a group's form is open and a conflict dialog opens over it,
      **when** she takes the saved version, **then** the form closes and the
      other device's values stay.

## The review round (2026-12-21)

A fresh reader reviewed `95cf327..22ab75d`: "ready after small changes".

1. **0 matches 0 after a deletion: right, and fixed.** See "A new start after
   a deletion". `PUT` had the same gap, which the review did not name.
2. **An edit from the old screen: right in the reducer, not in the app; and a
   way in that is real, DEF-064, fixed.** See "Finding 2 of the review".
3. The revert and the `tdd-evidence` check: corrected below.
4. DM-32 said "the revision they make": it is a number of its own now.
5. Deleting the old preview branch on Neon is a release step of its own.
6. **The setup failures have a cause: a hook had 10 seconds.** 14 test files
   of `api/` and one of `scripts/` start PGlite in `beforeAll`. `testTimeout`
   was raised to 30 seconds in batch 5.1a, because that start is slow;
   `hookTimeout` stayed at Vitest's default of 10. **Made to happen on
   purpose:** with 96 busy threads and 24 busy processes beside it on 10 cores, the suite failed in
   exactly those 15 files, each with "Hook timed out in 10000ms", and 411
   tests were skipped. The two files that start a database inside a test
   passed in the same run. With `hookTimeout` at 60 seconds the same load
   gives 59 files passed, 0 failed. With the 24 processes alone it did not happen,
   so it needs a very busy machine. The reader's run and this explanation fit
   (whole files, skipped tests, only PGlite files); their output was not here
   to compare. **The same fix goes to `main` first, as DEF-066** (#165;
   decided by the owner on 2026-12-21, in chat: "Fix it first"). Test C14 and
   the two configuration lines stay here as they are: the files are the same.
7. The claim about a missing column is a test now (C15).

### The second review (2026-12-21)

Another fresh reader reviewed `22ab75d..b2cf982`: accepted, with small changes.

1. **DEF-064 was still there for some milliseconds: right, and fixed.** The
   Back that closes an editor changes the route in a later task, and "Use the
   saved version" removed the dialog at once. A script could press Save in
   between. The editor now goes in the same render as the dialog
   (`droppedRoute` in `app/src/App.tsx`). Reload uses the same way.
2. **An open payment message stayed with the old price: right, and fixed.**
   With Reload it is covered by reading: both choices call one function.
3. **The calendar has a case now**, with a day marked in it. The form of a new
   group is the same dialog on another route (`newGroup`): covered by reading,
   not by a test.
4. **An import took the template of the old screen: right, and fixed.** It is
   older than this batch. The sequence: another device saves a template; this
   tab chooses a CSV file; the load is drawn while the file is read; the
   import has the new revision and the old template, and `PUT` writes it. The
   Undo of that import also held the planner from before the load. The
   fix is small: the callback reads what is on screen now. Loading a backup
   file has the same change for its preview and its Undo; that one is covered
   by reading. It is DEF-065 in the registry (on this branch and on the branch of #159), fixed here. **The
   code of 8.6b (#159) has it too.**
5. The gap that a `PUT` with no number leaves is in "Known limits".
6. The range is said exactly now, and the question about the dialog's words is
   with call 4.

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
5. **Delete the old preview branch on Neon** (owner's yes):
   `preview/claude/p8-06c-replaced-on-another-device` of 2026-12-19. It is a
   copy of production from before the column, and a preview on it would answer
   `500`. Not verified: whether the integration would use it again.
6. **Only now push the branch and open the pull request.** Its preview runs
   the new code on a new Neon branch, which has the column. The preview branch
   of any other open pull request made before step 3 lacks it: once that pull
   request takes this code from `main`, its preview answers `500`.
7. **The owner's go, and the merge** on a green `checks` job, before batch 8.7.
8. **After the deployment, every open tab and device is reloaded.** A tab of
   8.6b that stays open says no number, so its edits are refused after any
   import or Undo, also its own, with words that say "Reload the page".
9. **The migration changes no file of the way back**, but from here on
   part B of `restore-planner.sql` needs the column.

**If the code is live without the column:** `open`, `changes`, `PUT` and
`DELETE` all answer `500`. She reads "Your planner could not be loaded.", or
"Not saved — retrying" in an open tab. Nothing is written, and once the column
is there everything works again with no other step (C15, on PGlite; the words
she reads are from the code of the app, not tried). There is no fallback in the code on
purpose: it would be a second path that no test on production could ever show
to be right, and step 4 costs one read.

**How the step is undone:**

- **Before the merge:** do nothing. No code reads the column. Migrations only
  add (DM-22), so it stays.
- **After the merge:** `git revert` of the code, and the column stays. A tab
  of this batch then sends a value the older server does not know, and its
  saves are refused (`400`) with the edit still on screen, until it is
  reloaded. A replacement made meanwhile is not marked (Known limits). The
  revert's pull request merges on a green `checks` job. Its `tdd-evidence` job
  fails and does not block: **Decided by the owner on 2026-12-21, in chat:
  "Checks only"**
  ([#101](https://github.com/denysLystopadskyy/lesson-planner/issues/101#issuecomment-7919318164)).
- **To remove the column itself:** `alter table planners drop column
replaced_revision` also drops its check. Only while no deployed code reads
  it, and with the owner's yes. There is no reason to plan it.

## Exit criteria

- [x] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 locally. CI has no run: no
      pull request yet.
- [x] Coverage: DEF-062 8 / 8, DEF-059 and the two reviews 78 / 78
      coverage items have a passing test (C16 is by hand).
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row or an explanation on this page (the
      one failed unit run is in the TDD log notes).
- [x] Counts: `test:unit` 1776 passed, 12 skipped (59 files); `test:e2e` 312
      passed, 5 skipped (one more skip: C16, by hand).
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

The review round, on 2026-12-21; all 12 were caught at the first run. Eleven
of the faults above that the round's code touches were seeded again (H3 to H5,
H8 to H13, H15, H18): all caught. H1, H2, H6, H7 and H14 have a new form here.

| Defect put in on purpose                           | Result                                                                                              |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| J1: a new planner starts at 0                      | caught: 5 fail (C5, C11, C13)                                                                       |
| J2: a move adds nothing                            | caught: 1 fails (C10)                                                                               |
| J3: restore part B adds nothing                    | caught: 1 fails (C10)                                                                               |
| J4: `PUT` adds nothing                             | caught: 8 fail (C5, C6, C11)                                                                        |
| J5: only a lower number is refused                 | caught: 3 to 5 fail (C6, C13); a new planner's number is random, so two of the tests fail by chance |
| J6: `PUT` does not look at the number              | caught: 1 fails (C13)                                                                               |
| J7: `PUT` refuses a tab that says nothing          | caught: 18 fail                                                                                     |
| J8: the loop does not say the number in a `PUT`    | caught: 1 fails (C9)                                                                                |
| J9: "Use the saved version" leaves the editor open | caught: 1 fails (C17)                                                                               |
| J10: Reload leaves the editor open                 | caught: 3 fail (C12)                                                                                |
| J11: Reload closes the editor only after the load  | caught: 1 fails (C12)                                                                               |
| J12: the `scripts` project has no hook limit       | caught: 1 fails (C14)                                                                               |
| K1: the editor goes only with its route            | caught: 1 fails (C17)                                                                               |
| K2: the payment message stays                      | caught: 1 fails (C17)                                                                               |
| K3: "Use the saved version" closes nothing         | caught: 4 fail (C17)                                                                                |
| K4: the import takes the items of the old render   | caught: 1 fails (C18)                                                                               |
| K5: its Undo holds the items of the old render     | caught: 1 fails (C18)                                                                               |
| K6: `latest` is never brought up to date           | caught: 1 fails (C18)                                                                               |
| K7: Reload closes nothing                          | caught: 2 fail (C12)                                                                                |

## Results

- **The second review, local checks** (code at `383c9a7`, plus one comment in
  `server/planner/open.ts`): `format:check`, `lint`, the three typechecks and
  `check:pii` exit 0; `test:unit` 1776 passed, 12 skipped (59 files);
  `test:e2e` 312 passed, 5 skipped. The probe of C16 again, by hand: 120
  rounds, 107 with the new price, 13 asked, 0 lost. TDD evidence
  (`BASE_SHA=a8c3d69`): exit 0 at `9eff259`, all 20 Red rows, two of them
  browser cases.
- **A load that was not stopped.** The 24 processes of finding 6 ran on by
  mistake from 17:10 to 18:45 UTC on 2026-12-21: the `kill` of that command
  failed without a message. So the later checks of the review round and the
  first checks of the second review ran beside them. Repeated without them:
  `test:unit`, `test:e2e`, the probe, and the faults J1 to J12 and K1 to K7
  (J9 and J10 are now K3 and K7). Every result is the same; only the count of
  J5 changes from run to run. Not repeated: the eleven faults of the H table
  that were seeded again, and the rows of finding 2's table with a guard
  removed.
- **The review round, local checks** (code at `90c5f6d`): `format:check`,
  `lint`, the three typechecks and `check:pii` exit 0; `test:unit` 1776
  passed, 12 skipped (59 files); `test:e2e` 308 passed, 5 skipped. TDD
  evidence (`BASE_SHA=a8c3d69`): exit 0 at `39a730e`, all 18 Red rows.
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
