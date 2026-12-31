# Batch 8.6c — After a replacement on another device: reload, and no old Undo

Phase 8 · [Plan home](README.md) · Prev: [8.6b](p8-06b-the-switch.md) · Next:
8.7 · Issue: [#160](https://github.com/denysLystopadskyy/lesson-planner/issues/160)

## Goal

Two defects found in the last round of batch 8.6b are fixed, and two more
found while this batch was built:

- **DEF-059:** after another device replaced the whole planner, a device that
  still holds the old planner says so and offers only a reload. No group is
  saved twice.
- **DEF-062:** once the tab has loaded changes from another device, the Undo
  of an import is no longer offered.
- **DEF-065:** an import works on the planner that is on screen when the file
  has been read, not on an older one.
- **DEF-064** is fixed on `main` since 8.6b. This batch adds a second dialog
  that offers only Reload, and brings it under the same rule: an old copy goes
  with the load that replaces the planner.

**Whose call.**

- DEF-059: **Decided by the owner on 2026-12-21, in chat: "Add the column".**
  The decision and what it means are on
  [#160](https://github.com/denysLystopadskyy/lesson-planner/issues/160#issuecomment-7918565143).
- DEF-062: the planning session asked the owner on 2026-12-19; the owner
  answered "Continue" and chose no option. So the end of the Undo offer is
  **the planning session's call, changeable by the owner.** It is not a
  decision of the owner.

**Where it stands (2026-12-31).** Batch 8.6b is merged (`f7ce230`, #159), and
production runs it. Both real accounts have moved, the teacher's at 10:39 UTC.
This branch is on top of `main` (see "Onto `main`: a merge, not a rebase").
**The three things that the merge waited for were there:** the migration is on
production since 11:01 UTC, the teacher's rows were compared with her old
document, and the owner answered "Merge on green" (the conditions are in
release step 7). **It merged at 11:33:57 as `d5f2e2d` (#168),
and production runs it.** Release step 8 is done.

## Onto `main`: a merge, not a rebase

**Chosen: a merge of `main` (`f7ce230`) into the branch**, commit `d87fc56`,
on 2026-12-31. The TDD log below named 20 Red rows by their commit then. A rebase
gives every commit a new SHA, and the `tdd-evidence` job accepts a Red row
only when its commit is on the branch. testing.md §1.5 says the same: a merge
keeps the SHAs. A rebase would also have needed a forced push.

**The base of the three-way merge was named by hand.** `main` holds #159 as
one squash commit, so git takes `c2eb144`, from before 8.6b, as the common
commit and reports 17 files in conflict. The true common commit is `a8c3d69`:
this branch was cut from it, it is an ancestor of `5012f99` (the last head of
#159), and the tree of `5012f99` is the tree of `f7ce230`. With
`git merge-tree --merge-base=a8c3d69` four files were in conflict.

| File                                  | The conflict                                         | How it was resolved                                                                                                         |
| ------------------------------------- | ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `docs/plan/def-registry.md`           | both sides changed the table                         | `main`'s table; this batch's rows DEF-059 and DEF-062                                                                       |
| `.claude/context/state-management.md` | both sides added points at one place                 | both kept; what this branch said about closing an editor is left out, `main`'s text says it                                 |
| `e2e/features/two-tabs.spec.ts`       | both sides had the tests of DEF-064                  | `main`'s file (its C29) and this batch's C12; this batch's C17 is left out, C29 holds the same cases                        |
| `e2e/features/remote-import.spec.ts`  | the same                                             | `main`'s file and this batch's C3 and C18; the case of her own refused import is left out, C29 has it                       |
| `app/src/App.tsx`                     | none reported, but **the result was wrong**          | git kept both versions of `dropOldCopies` and this branch's close at her click. This branch's version was taken out by hand |
| `.claude/context/testing.md`          | none reported; the hook limit was then written twice | `main`'s file (DEF-066)                                                                                                     |

After it, `App.tsx` differs from `main` only in the Undo offer (DEF-062) and
in what an import reads (DEF-065), and `app/src/useHashRoute.ts` is the same
as on `main`. **DEF-068 stays open** (owner, 2026-12-22: "Leave it open"). It
can also be reached through this batch's dialog, in the same way (read in the
code, not run).

**What the merge left to do** was one line of code, with a Red commit of its
own (`22e9513`, then `f7707bc`). `main` closes old copies when the load is
drawn, but only after her own refused import. After "Replaced on another
device" an editor stayed open over the new planner, with an old copy that
could be saved. The rule now holds for every dialog that offers only
Reload.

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
3. **Two more ways to replace a planner add one** (the line in part B of the
   runbook: accepted by the owner, see "Release steps"), found by the check of
   the runbooks that step 1 asked for. A move after the way back
   (`return-to-documents.sql`, then `reopen-after-return.sql`) gives every
   item a new id, so every move in `open.ts` adds one. Part B of
   `restore-planner.sql` ("everything at a
   moment") can bring back the ids from before an import, so it adds one too.
   Part A puts back one row and does not. `return-to-documents.sql` and
   `reopen-after-return.sql` need no change.
4. **Reload and "Use the saved version" close an open editor** (DEF-064), and
   an open payment message with it. The mechanism is `main`'s, from batch 8.6b:
   with "Use the saved version" in the render of her click, with Reload in the
   render that draws the loaded planner. A Reload that fails closes nothing.
   An editor of another group closes too, with what she typed there: the choice is one for the
   whole screen, and the app cannot tell which copies are old. **A question
   for the mock-up round of batch 8.8:** the dialog does not tell her that
   what she typed in an open editor is lost. Its words are not changed here,
   because the teacher has not seen them.
5. **The check is `replaced_revision >= 0`, no upper bound** (accepted by the
   owner, see "Release steps"). "Not above the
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
First fixed on this branch; the fix then moved to 8.6b and got better there, and
`main`'s version is the one in the code. "Keep this screen" leaves the editor
open, because the old values are what she chose to keep.

## What this batch changes on the move path

The move is what `POST /api/planner/open` does at the first open of an
account: it copies the old document into the tables (`server/planner/open.ts`).
This part is said exactly, because it was written before the teacher's account
moved. **Both real accounts moved on 2026-12-31 with the code of 8.6b, before
the migration.** So they are the first row of the table below, and both hold 0
(read on production, release step 4). The code of this batch moves only an
account that opens later.

**It changes two statements, both on the row of `planners`:**

1. The `insert` of a new planner also sets `replaced_revision`, to a random
   number from 1 to 2^30. Before, the statement did not know the column.
2. The `update` at the end of the move, which sets `moved_at`, also adds one to
   `replaced_revision`.

Also, `open` reads the column and answers it as `replacedRevision`.

**It does not change:** how the old document is read, checked and converted;
the rows of `groups`, `group_months` and `lessons`; the comparison of the
stored rows with the old document; the locks; what refuses a move; the
documents, which are only read; and `revision`, which starts at 0. The files of
the conversion (`shared/planner/convert.ts`) and of the old documents
(`server/documents/`) are the same as on `main`.

**What each account gets:**

| The account                                                                | `replaced_revision`                     | Its rows                |
| -------------------------------------------------------------------------- | --------------------------------------- | ----------------------- |
| moved before the migration                                                 | 0, from the column's default            | not touched             |
| moved after the migration, by the code of 8.6b (before this batch deploys) | 0, from the column's default            | as 8.6b writes them     |
| moved by the code of this batch                                            | a number of its own, from 2 to 2^30 + 1 | the same as 8.6b writes |

0 is right for the first two: the planner was not replaced since the column
exists, and a tab of 8.6b, which sends no number, can go on saving.

**The evidence:** C19 (four tests, nine seeded faults), and one comparison by
hand on 2026-12-31. A script ran the bundle that production runs
(`api/[...all].js` of `f7ce230`, on migrations 0000 and 0001) and the bundle
of this branch (on 0000 to 0002) on the same 400 made-up planners, with 1268
groups and 8016 lessons. Every row of all seven tables was equal, with ids and
moments left out, except for the new column. The bundle of `f7ce230` was then
run with the column already there (0000 to 0002), as for an account that opens
the app between the migration and this deployment: 400 more planners (1301
groups, 8271 lessons), every row equal, and the number is 0. The script stopped at a
price that is off by one and at a `revision` that starts at 1, so it can see a
difference. It is not in the repository, because a checkout in CI does not
have the old commit; C19 holds rows that the old bundle wrote.

## The mechanism for DEF-062

A load **brings changes from another device** in two cases:

- the planner's `revision` in the answer is above `revision.base`, the revision
  of the tab's last complete load plus its own saves. The revision rises only
  when something is saved;
- its number (`replacedRevision`) differs from the one the tab holds, whatever
  the revisions are. Then it is another planner, or the same one after a
  replacement. After "Delete my account and data" a new planner starts at
  revision 0 again, so its revision says nothing to this tab (the independent
  review, finding 1).

A load after the tab was hidden for more than a minute, when nothing changed,
has the same revision and the same number, and brings nothing new.

**The rule errs on the side of ending the offer.** It can end too early,
although only she saved (below). To miss another planner it needs a new planner
that got the old number by chance: 1 in about 1.07 billion ("A new start after
a deletion").

- The save loop sends `remote/loaded` with `elsewhere: true` for such a load.
- The store counts the loads from elsewhere that it takes (`elsewhere` in
  `PlannerState`). A load that an edit overtook is not taken and counts
  nothing.
- `App` keeps the count with the Undo memory and offers Undo only while the
  count has not changed. "Use the saved version" and Reload still end the
  offer, as before.

**The offer can end although only she saved (DEF-069).** The cause: the tab takes
the revision of its own save only when it is "current" and the answer fits
(`nextRevision` in `app/src/planner-sync.ts`). While the tab is "behind", her own
save does not move `base`, so the next load has a revision above it and looks
like another device's. Nothing is lost, and ending the offer is the safe side.

Examples, not a complete list. In each she has imported a file, and no other
device saves:

- She opens an editor, and the tab is hidden for more than a minute and shown
  again. The load waits for the editor. She presses Done, and her save is
  answered while the tab is behind.
- She edits, and the save never reaches the server, because the network is off.
  The tab is hidden for more than a minute and shown again. The network returns,
  and her save is answered while the tab is behind. No editor is open.
- She comes back after the hidden minute, opens an editor and presses Done while
  the automatic load is still out. That load is dropped, her save is answered
  while the tab is behind, and the next load ends the offer.
- The answer to her save is lost. The repeated request writes nothing, so its
  answer does not fit, and the tab is behind until its next load.

**The planning session's decision of 2026-12-31:** the sync machine is not
changed for an offer that ends too early. The first example is pinned, skipped,
with the wanted result. The scoped review confirmed the second and the third
with temporary tests of the save loop (`expected 1 to be +0`); they have no test
in the repository. Both are the same before the fix round (`168fb96`) and after
it.

## Product risks

| Risk                                                                                                              | Likelihood | Impact | Risk level | Effect on testing                                                                                         |
| ----------------------------------------------------------------------------------------------------------------- | ---------- | ------ | ---------- | --------------------------------------------------------------------------------------------------------- |
| R13 Two devices: a change is lost, or a screen stays old (DEF-062: an Undo replaces another device's later edits) | Low        | High   | Medium     | State transition testing at component level; one system test in the browser                               |
| R16 A group is saved twice and charged twice (DEF-059)                                                            | Low        | High   | Medium     | A decision table of the server's rule; the three ways in against the real server; two tabs in the browser |
| R17 A device is refused that should not be, and she loses an edit                                                 | Low        | Medium | Medium     | The equal and "never replaced" rows of the table; the tests of rows 1 to 5 of "Two devices" run unedited  |
| R19 The move of the last real account writes other rows than the move that was rehearsed                          | Low        | High   | High       | State transition testing of every order of move and column, against rows the deployed code wrote (C19)    |
| R18 The code is live before its column: no planner opens                                                          | Low        | High   | High       | Release steps 2 to 4; the older suite run with the column alone                                           |

## Entry criteria

- [x] The batches this depends on: 8.6b (#159) is merged (2026-12-31).
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships.
- [x] DEF-059: the owner's answer about the migration (2026-12-21).

## Test conditions

| ID  | Test condition                                                                          | Test level | Test type  | Technique                | Coverage items                                                                                                                                                                                                                                                                                                 | File                                 |
| --- | --------------------------------------------------------------------------------------- | ---------- | ---------- | ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| C1  | The store counts the loads from another device that it takes (DEF-062)                  | CT         | functional | state transition testing | 3: a load from elsewhere raises the count; a load that brings nothing new does not; a load that an edit overtook does not                                                                                                                                                                                      | `app/src/store.test.ts`              |
| C2  | The save loop marks a load from another device by its revision and its number (DEF-062) | CT         | functional | decision table testing   | 5 rules: revision higher, the same number (another device saved); the same, the same number (nothing new); lower, the same and higher, each with another number (another planner). "Lower, the same number" cannot happen                                                                                      | `app/src/planner-save-loop.test.ts`  |
| C3  | The Undo of an import ends when the tab loads another device's changes (DEF-062)        | ST         | functional | state transition testing | 4: an import, another device saves, her next save loads it: no Undo; an import, then an edit of hers alone: the Undo stays; a load from elsewhere before the import, then an edit of hers: the Undo stays; an import, then everything deleted and started new on another device, and the tab loads it: no Undo | `e2e/features/remote-import.spec.ts` |

The rows for DEF-059:

| ID  | Test condition                                                     | Test level | Test type  | Technique                                        | Coverage items                                                                                                                                                                                                                                                     | File                                                        |
| --- | ------------------------------------------------------------------ | ---------- | ---------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| C4  | The migration adds the column and changes nothing that is there    | CIT        | functional | equivalence partitioning, 2-value BVA            | 5: -1, 0 and 1; a row from before it; the insert and update of the code before it                                                                                                                                                                                  | `api/planner-schema.test.ts`                                |
| C5  | The planner keeps the number of its last replacement               | CIT        | functional | state transition testing                         | 6: a new planner's start (its limits, five starts differ); open twice; three replacements in a row (import, Undo, Clear All); the first of a planner from before the column; an ordinary save that deletes the last group; a refused replacement                   | `api/planner-replaced.test.ts`                              |
| C6  | What a device knows against what the planner holds                 | CIT        | functional | decision table testing; error guessing           | 7 rules (a counted number or the migration's 0 × the same, lower, higher, nothing said); 3 kinds of change; locked and deleted come first (2)                                                                                                                      | `api/planner-replaced.test.ts`                              |
| C7  | The form of the value in a request                                 | CT         | functional | 2-value BVA, equivalence partitioning            | 10: 0, 1, 2147483647; -1, 2147483648, 1.5, text, empty; in a replacement: a number, -1                                                                                                                                                                             | `api/planner-changes.test.ts`                               |
| C8  | What the device sends                                              | CT         | functional | equivalence partitioning, 2-value BVA            | 3: every request of a split save; the view keeps it after a save; the byte limit counts it                                                                                                                                                                         | `app/src/planner-sync.test.ts`                              |
| C9  | The save loop: which value it says, and what "replaced" does       | CT         | functional | state transition testing                         | 11: first load; drawn load; **overtaken load keeps the old value**; a replacement says it; own replacement; the dialog stops everything; no keep and no saved; Reload; Reload to a planner that started new; a failed Reload; a replacement under an open conflict | `app/src/planner-save-loop.test.ts`                         |
| C10 | The ways to replace a planner outside `PUT`                        | CIT        | functional | state transition testing                         | 3: the second move; restore part A; restore part B                                                                                                                                                                                                                 | `api/return-runbook.test.ts`, `api/planner-history.test.ts` |
| C11 | Two devices against the real server (DEF-059, confirmation)        | CIT        | functional | scenario-based testing                           | 6: a group edit; a new lesson; after an Undo; a new start after a deletion; the device that replaced saves on; a device that loaded it saves on                                                                                                                    | `api/planner-replace-conflict.test.ts`                      |
| C12 | Two tabs, and an old copy under the dialog that offers only Reload | ST         | functional | scenario-based testing, state transition testing | 4: a rename; an editor opened before the answer (it stays while the load is out and goes with it); an editor opened while the load is out; a Reload that fails                                                                                                     | `e2e/features/two-tabs.spec.ts`                             |
| C13 | A new start after everything was deleted (review, finding 1)       | CIT        | functional | state transition testing, decision table testing | 7: changes from a tab whose deleted planner was never replaced, was from before the column, was replaced; as many replacements on both sides; `PUT` with a fitting revision and another number, the same number, no number                                         | `api/planner-replaced.test.ts`                              |
| C15 | The code is live before its column (review, finding 7)             | CIT        | functional | error guessing                                   | 6: `open`, `changes`, `PUT` and `DELETE` answer 500; health says ok; the column repairs it                                                                                                                                                                         | `api/planner-replaced.test.ts`                              |
| C16 | An edit around a load (review, finding 2)                          | ST         | functional | random testing                                   | by hand: 120 rounds, not in the coverage count                                                                                                                                                                                                                     | `e2e/features/edit-after-load.spec.ts`                      |
| C18 | An import while a load is drawn (second review, point 4)           | ST         | functional | scenario-based testing                           | 2: the import keeps the template that was loaded; Undo gives the loaded planner back                                                                                                                                                                               | `e2e/features/remote-import.spec.ts`                        |
| C19 | The move of an account and the new column, in every order (R19)    | CIT        | functional | state transition testing; error guessing         | 4: moved by the code of 8.6b, then the column; the column, then moved by the code of 8.6b; the column, then moved by this code; this code without the column, on an account that has not moved                                                                     | `api/planner-move-column.test.ts`                           |

C14 (the time limit of a hook) and C17 (an old copy under "Use the saved
version") are not in this list any more. They are on `main`: C14 as C1 of
[DEF-066](def-066-hook-time-limit.md), C17 as C29 of
[8.6b](p8-06b-the-switch.md). The TDD log and the fault tables below still name
them, because this branch built them first.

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
a number from the start, so a request without one is an old tab. **No case of rows 1 to 5 of "Two devices"
was edited:** no input and no expected result. They run through the shared
builders above, which add the new field (read again in the diff against
`main`, 2026-12-31).

## Tasks

- [x] Step 1: the mechanism for DEF-059 (above); the migration goes to the
      owner.
- [x] DEF-062: Red (C1, C2, C3), then Green.
- [x] Fault seeding of DEF-062's code.
- [x] DEF-059: Red (C4 to C12), the column alone, then Green.
- [x] Fault seeding of DEF-059's code.
- [x] The review round of 2026-12-21: findings 1 to 7 (see "The review round").
- [x] The second review of 2026-12-21: six points (see "The second review").
- [x] 2026-12-31: `main` merged into the branch; Reload after "Replaced on
      another device" closes old copies with the load (Red, then Green).
- [x] 2026-12-31: the move path, before and after the column (C19), with
      fault seeding.
- [x] 2026-12-31: the independent review's fix round: Red, Green, DEF-069
      pinned, the replacing device saves on.
- [x] 2026-12-31: release steps 1 to 4. The column is on production. Step 5 is
      skipped.
- [x] 2026-12-31: release steps 7 and 8, the merge and then a reload.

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
| Red   | `22e9513` | `npx playwright test e2e/features/two-tabs.spec.ts`                            | fails with: `toHaveCount(expected) failed`                                                               |
| Green | `f7707bc` | `npx playwright test e2e/features/two-tabs.spec.ts`                            | passes                                                                                                   |
| Test  | `a8d0f5b` | `npx vitest run api/planner-move-column.test.ts`                               | passes (C19, behaviour that exists; faults L1 to L8)                                                     |
| Test  | `5013c36` | `npx vitest run api/planner-move-column.test.ts`                               | passes (C19, without the column; fault L9)                                                               |
| Red   | `68ee72c` | `npx vitest run app/src/planner-save-loop.test.ts`                             | fails with: `expected +0 to be 1`                                                                        |
| Green | `caf61bd` | `npx vitest run app/src/planner-save-loop.test.ts`                             | passes                                                                                                   |
| Test  | `9e5d48e` | `npx vitest run api/planner-replace-conflict.test.ts`                          | passes (C11, the replacing device saves on; fault N4)                                                    |

Notes on the evidence:

- **Red `68ee72c`:** three cases of the save loop fail with this message (a
  lower revision, the same revision, and Reload to a planner that started new).
  "Higher, another number" passes there, and must. The browser case
  "Everything was deleted on another device and started new: …" fails there on
  the Undo button (`Expected: 0`, `Received: 1`), run by hand; it has no row,
  because the commit has a Vitest row.
- **Red `22e9513`:** all four cases of C12 fail, three with `Expected: 0`,
  `Received: 1` (the group's dialog or the editor is still there after the
  load) and "never stands without the dialog" with `Expected: false`,
  `Received: true`. The other nine cases of the file pass. At the merge commit
  `d87fc56` the code is the same, so C12 fails there too (read, not run).
- **The Red rows of DEF-064 (`f935c75` to `1c08013`)** show the first form of
  the fix, on this branch. Their tests were replaced by `main`'s C29. The same
  commands pass at the head.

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
  test changed with it. `0002_replaced_revision.sql` was generated again; at
  that time it had run nowhere but in the tests.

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
      are saved, **then** Undo is still offered. **Exception:** her
      save is answered while the tab is "behind", or its answer makes the tab
      "behind" (DEF-069). The offer can then end; nothing is lost.
- [x] **Given** she imported a file, **when** everything is deleted on another
      device, a new planner is started and this tab loads it, **then** Undo is
      no longer offered.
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

### The independent review of the pull request (2026-12-31)

A fresh reader, who had seen no earlier review, read `168fb96` against the live
code (`f7ce230`) and ran temporary checks on PGlite, with the save loop, the
store and the API client of both versions against both servers. **No blocker.**
The full text and the decisions are on
[#160](https://github.com/denysLystopadskyy/lesson-planner/issues/160#issuecomment-8245701590).

**It found sound, in what it read and ran:** the server guard of DEF-059 (the
number is compared and raised under one row lock, and every stale path of a
device is refused as a whole), `main`'s behaviour for DEF-064 in `App.tsx`,
`useHashRoute.ts`, the built entry, the migration on a live table and around an
account's move, and the old code with the column. With the guard switched off,
16 of 35 tests in the three API files fail.

1. **The Undo of an import survived the load of another planner: right, and
   fixed** (Red `68ee72c`, Green `caf61bd`). `main` has the same gap.
2. **Undo disappears although only she saved: right, and not fixed**, by
   decision. DEF-069, low; the text and the criterion are corrected.
3. **After a revert, nothing tells her to reload:** the step is in "How the step
   is undone" now.
4. An old tab can read "replaced" when nothing was replaced. This was on the
   page already ("An old tab"); release step 8 asks for the reload.
5. **A test did less than its title: right, and corrected.** The case "the
   device that replaced, and a device that loaded it, both save on" saves from
   both now. The reader's fault (`PUT` answers the old number) passed all five
   tests of the file before, and fails this case now (N4).

**Not looked at by the reader:** a render in a browser (the dialog and the Undo
button were read only), the whole unit suite, Playwright,
`edit-after-load.spec.ts`, a real Postgres with two connections, and Neon.

**This was the only fix round.** Another fresh reader reads its diff. If the
round lets a stale device write, or an Undo write over another planner, it is
taken out again, and finding 1 becomes a DEF row.

### The scoped review of the fix round (2026-12-31)

A second fresh reader, who had seen no earlier review, read only
`168fb96..7f8f098` and ran temporary checks in the save loop. **No blocker and no
code defect; the round stays.** The full text is on
[#160](https://github.com/denysLystopadskyy/lesson-planner/issues/160#issuecomment-8246335309).

- **The question of the stop rule: no.** The round lets no stale device write and
  lets no Undo write over another planner. The change feeds only a counter that
  rises, so it can end an offer and never bring one back. What is sent to the
  server is the same.
- **The tests are sound:** the three Red cases fail without the Green change for
  the stated reason, the pinned DEF-069 case fails for the right reason, and the
  changed API test fails against its seeded fault. The browser case was read,
  not run.
- **One finding, in the records only: right, and corrected.** This page spoke of
  "two known cases" in which the offer ends too early, and the DEF-069 row named
  one sequence. The cause is wider; both name it now. No code and no test
  changed.

**Not looked at by the reader:** Playwright, the whole unit suite, the totals on
this page and the 20 repeated browser runs, Neon, Vercel, and a real Postgres
with two connections.

## Release steps for the column

**Steps 1 to 4, 7 and 8 are done (2026-12-31), and step 5 is skipped.** The planning session ran the steps and read the results; this page
repeats its record on
[#160](https://github.com/denysLystopadskyy/lesson-planner/issues/160#issuecomment-8252554984).
All times are UTC. **The migration id is
`2d471e7a-58e8-4f81-8a68-e30226eaa89d`.**

**Before the merge:** the teacher's account has moved and its rows were compared
with her old document, and batch 8.7 is not merged. Every Neon write needs the
owner's yes in the chat, asked for that write. **Met:** her account moved at
10:39:01. Her rows were compared with her old `data` document, group by group,
and every check was true
([#124](https://github.com/denysLystopadskyy/lesson-planner/issues/124#issuecomment-8251714764)).
Batch 8.7 is not started.

**The owner's answers, on question cards on 2026-12-31:**

| About                                                                                                                                   | The answer                                                                                  |
| --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Step 2, the migration on a temporary Neon branch                                                                                        | "Run the trial"                                                                             |
| The check `planners_replaced_revision_check` and the extra line in part B of `db/runbooks/restore-planner.sql`: both stay in this batch | "Accept both"                                                                               |
| Step 3, the migration on production                                                                                                     | "Apply to production"                                                                       |
| Step 4, the saved edit                                                                                                                  | "Run it in the pane"; the pane was signed out, so then "I sign in in the pane", "Signed in" |
| Step 7, the merge of #168                                                                                                               | "Merge on green", with the conditions in step 7                                             |

**The order changed on 2026-12-31.** The plan was to push only after the
migration. The planning session asked for the pull request first, so that CI
and a review can read it. So **the preview of this pull request may run on a
copy without the column, and then every planner route there answers `500`.**
That says nothing about the code. Step 5 was to give a preview that can be
used; it is skipped.

1. **Read first** (read only): `planners` on production has no column
   `replaced_revision`; note the number of its rows in the chat only. Count
   the Neon branches: step 2 makes one more, and the Free plan stops at 10.
   **Done, 10:43:** no column of that name, no check
   `planners_replaced_revision_check` and no `drizzle` schema; 2 rows in
   `planners`; 4 Neon branches.
2. **The migration on a Neon branch** (owner's yes):
   `prepare_database_migration` with the text of
   `db/migrations/0002_replaced_revision.sql`, which makes a temporary branch
   of production. Check there with `describe_table_schema`: the column is
   `integer`, not null, default 0, and the check
   `planners_replaced_revision_check` is there. Check with `run_sql` that the
   number of rows is the same and every value is 0.
   **Done, 10:55:** on the temporary branch `br-red-mountain-b1s15v15` both
   statements ran without an error. Read back there: the column is `integer`,
   not null, default 0; the check is `CHECK ((replaced_revision >= 0))`; the
   number of rows is the same and every value is 0; the other columns are
   unchanged.
3. **The migration on production** (owner's yes, asked again):
   `complete_database_migration`. Two short statements: a new column with a
   constant default does not write the table again, and the check reads the
   rows once. Write the migration id on this page. It can run before or after
   the teacher's move: her rows are the same either way (C19).
   **Done, 11:01,** after her move: the result is "applied". Neon deleted the
   temporary branch, and 4 branches are left.
4. **Check production before anything deploys** (read only). This is the
   entry condition of the merge:
   `select count(*) from information_schema.columns where table_name = 'planners' and column_name = 'replaced_revision'`
   must be 1. **`/api/health` cannot tell:** it says `db: ok` without the
   column too. Then the owner opens the planner on the live app and saves one
   edit: the code of 8.6b works with the column.
   **The read is done, 11:02:** the count is 1 and the check is there; 2 rows,
   both 0; `/api/health` says `f7ce230` and `db: ok`; `POST /api/planner/open`
   and `POST /api/planner/changes` without a token answer `401`.
   **The saved edit is done, 11:20:** the planning session made it in the
   built-in browser, where the owner had signed in, on the owner's own planner.
   One planned test lesson was unticked in Edit Schedule, then Done. `open` and
   `changes` both answered `200`. In Neon the planner's revision went from 3 to
   4, `replaced_revision` stayed 0, the lesson's row is gone, and `row_history`
   has one new row (`lessons`, `delete`, 11:20:22). So the code of 8.6b opens
   and saves with the column. A replacement (`PUT`) was not tried on
   production; for that there are the tests of the column alone (TDD log
   notes).
5. **Delete the preview branch of this pull request on Neon** (owner's yes),
   `preview/claude/p8-06c-replaced-on-another-device`. It is a copy of
   production from before the column. Then deploy the preview again, and its new
   Neon branch has the column. Not verified: whether the integration makes a
   new branch then.
   **Skipped.** The preview copy of this pull request is from before the column,
   so its planner routes answer `500`. The copy was not deleted, and nobody deployed the preview again by
   hand. The push of `3395150` did build the preview again, on a Neon copy from
   before the column. So the code of this batch has run on no preview with the
   column.
6. **Open pull requests made before step 3** have a preview branch without the
   column too: once such a pull request takes this code from `main`, its
   preview answers `500`.
7. **The owner's go, and the merge** on a green `checks` job, before batch 8.7.
   The merge deploys, so step 4 is read once more just before it.
   **The owner's answer is "Merge on green"**, with four conditions: the column
   is on production; the save check is done, or skipped by the owner; the code
   is the reviewed code; CI is green on the exact commit. The first two are met.
   The planning session reads the other two on the last commit.
   **Done, 11:33:57** (read by the planning session): #168 merged (squash) as
   `d5f2e2d913a1912421b19aa8742f940fd031d88b`. The merged code equals the
   reviewed code: the fingerprint of `f7ce230..d5f2e2d` is `1557b3a32cf382ca`. The
   `checks` and `tdd-evidence` jobs of #168 had passed before the merge.
   At 11:35:56 `/api/health` reported `d5f2e2d`. Signed out,
   `POST /api/planner/open`, `POST /api/planner/changes`, `PUT /api/planner`
   and `GET /api/documents` answer `401`. Signed in as the owner in the
   built-in browser, a reload made `POST /api/planner/open` answer `200` with
   the new code, and it wrote nothing. **Not verified on production:** a save,
   an import or an Undo with the new code; two real connections; Safari, iOS,
   Firefox.
8. **After the deployment, every open tab and device is reloaded.** A tab of
   8.6b that stays open says no number, so its edits are refused after any
   import or Undo, also its own, with words that say "Reload the page".
   **Done, about 11:44:** the owner reloaded. The teacher is signed out, so she
   has no open tab; the owner confirmed this. Not verified: her first sign-in
   and save with this code.
9. **The migration changes no file of the way back**, but from here on
   part B of `restore-planner.sql` needs the column.

**If the code is live without the column:** `open`, `changes`, `PUT` and
`DELETE` all answer `500`. She reads "Your planner could not be loaded.", or
"Not saved — retrying" in an open tab. Nothing is written, and once the column
is there everything works again with no other step. An account that has not
moved is not moved then, and its old document is not touched (C15 and C19, on PGlite; the words
she reads are from the code of the app, not tried). There is no fallback in the code on
purpose: it would be a second path that no test on production could ever show
to be right, and step 4 costs one read.

**How the step is undone:**

- **Before the merge:** do nothing. No code reads the column. Migrations only
  add (DM-22), so it stays.
- **After the merge:** `git revert` of the code, and the column stays. A tab
  of this batch then sends a value the older server does not know, and its
  saves are refused (`400`, "replacedRevision is not a field the planner
  holds") with the edit still on screen, until it is reloaded. **No words tell
  her to reload, so this is a step of its own: when the revert is live, ask her
  to reload every open tab and device,** and to look at her last edit after it,
  because an edit that was refused is gone with the reload. A replacement made meanwhile is not marked (Known limits). The
  revert's pull request merges on a green `checks` job. Its `tdd-evidence` job
  fails and does not block: **Decided by the owner on 2026-12-21, in chat:
  "Checks only"**
  ([#101](https://github.com/denysLystopadskyy/lesson-planner/issues/101#issuecomment-7919318164)).
- **To remove the column itself:** `alter table planners drop column
replaced_revision` also drops its check. Only while no deployed code reads
  it, and with the owner's yes. There is no reason to plan it.

## Exit criteria

- [x] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 locally. CI: read on the
      pull request.
- [x] Coverage: DEF-062 12 / 12; DEF-059, the reviews and the move path 79 / 79
      coverage items have a passing test (C16 is by hand).
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row or an explanation on this page (the
      one failed unit run is in the TDD log notes).
- [x] Counts: `test:unit` 2018 passed, 13 skipped (62 files); `test:e2e` 324 passed, 6 skipped (one of
      the browser's 6 is C16, by hand; one is DEF-068; DEF-069 is in the unit suite).
- [x] Release steps 1 to 4 are done, and the migration id is on this page. Step 5
      is skipped.
- [x] Release steps 7 and 8 are done (2026-12-31).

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

**After the merge with `main`, 2026-12-31.** L1 to L9 are the faults of the
C19 tests, which could not fail first. M1 to M5 seed the merged `App.tsx`.
In the tables above, the faults about closing an editor or a message (H14, J9
to J11, K1 to K3, K7) are of the form of the fix that this branch had; `main`'s
form has its own table in 8.6b, and M1 to M3 are its part here.

| Defect put in on purpose                                       | Result                       |
| -------------------------------------------------------------- | ---------------------------- |
| L1: the default of the new column is 1                         | caught: 2 fail (C19)         |
| L2: the migration also writes `updated_at`                     | caught: 1 fails (C19)        |
| L3: `open` moves an account that has moved                     | caught: 3 fail (C19)         |
| L4: a new planner starts at 0                                  | caught: 1 fails (C19)        |
| L5: a new planner starts at `revision` 1                       | caught: 1 fails (C19)        |
| L6: `open` gives a number to a planner from before the column  | caught: 2 fail (C19)         |
| L7: a moved price is one unit too high                         | caught: 1 fails (C19)        |
| L8: the move deletes the old documents                         | caught: 1 fails (C19)        |
| L9: a missing column is answered as a refused document (`422`) | caught: 1 fails (C19)        |
| M1: only her own refused import closes old copies              | caught: 4 fail (C12)         |
| M2: only another device's replacement closes them              | caught: 5 fail (C29 of 8.6b) |
| M3: Reload closes old copies at her click, not with the load   | caught: 3 fail (C12, C29)    |
| M4: Undo is offered whatever the count                         | caught: 1 fails (C3)         |
| M5: `latest` is never brought up to date                       | caught: 2 fail (C3, C18)     |

**The fix round of the independent review, 2026-12-31:**

| Defect put in on purpose                                 | Result                                                        |
| -------------------------------------------------------- | ------------------------------------------------------------- |
| N1: only the number tells that a load is from elsewhere  | caught: 1 fails (C2)                                          |
| N2: a higher revision and another number are both needed | caught: 4 fail (C2, C9)                                       |
| N3: only a higher number counts, not a different one     | caught: 2 fail (C2)                                           |
| N4: `PUT` answers the number from before the replacement | caught: 1 fails (C11); with the file of `168fb96`: not caught |

## Results

- **The fix round, local checks, 2026-12-31** (at `9e5d48e`; the commits after
  it change documents only): `format:check`, `lint`, the three typechecks and
  `check:pii` exit 0; `test:unit` 2018 passed, 13 skipped (62 files); `test:e2e` 324 passed, 6 skipped. `npm run build:api` changes nothing. No
  change in `server/`, `shared/`, `db/` or `app/src/useHashRoute.ts`.
  TDD evidence (`BASE_SHA=f7ce230`, at `07701c5`, in three shards): all 22 Red
  rows. The new browser case ran 20 times in a row and passed each time.
- **On top of `main`, local checks, 2026-12-31** (at `5b69272`; the
  commits after it change this page only): `format:check`, `lint`, the three typechecks and `check:pii` exit
  0; `test:unit` 2014 passed, 12 skipped (62 files); `test:e2e` 323 passed, 6
  skipped. `npm run build:api` changes nothing.
- **TDD evidence, 2026-12-31** (`BASE_SHA=f7ce230`, at `3f9b883`): all 21 Red
  rows fail at their commit with their message and pass at the head. The rows
  were run in three shards beside each other, with the functions of
  `scripts/check-tdd-evidence.mjs`; CI runs the script as it is.
- **The browser of the pinned Playwright (Chromium 153.0.8010.12) was not on
  the machine any more** and was installed again for this run.
- **No pixel baseline changed.**
- **The column is on production, 2026-12-31** (release steps 1 to 4; run and
  read by the planning session): the migration ran on a temporary Neon branch
  and then on production, and the code of 8.6b opened and saved a planner with
  the column.
- **Still not verified on 2026-12-31:** the code of this batch on production or
  on a preview that has the column; two real connections (two saves at the same
  moment on a real Postgres); Safari, iOS and Firefox; the words of the new
  dialog with the teacher. The older entries below say what was not verified
  before.
  **Later that day, after the merge:** production runs this code, and one
  signed-in load answered `200` (release step 7). A save, an import and an Undo
  with it on production are still not verified.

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
- **When the branch was brought onto `main`** (2026-12-31), the plan hub's line
  on open items and step 12 of the 8.6b page were changed: both called the
  wanted result of DEF-059 undecided.

- **DEF-062, local checks** (code at `8b75980`, the browser case `e331f2c`):
  `format:check`, `lint`, the three typechecks and `check:pii` exit 0;
  `test:unit` 57 files, 1721 passed, 12 skipped; `test:e2e` 304 passed, 4
  skipped. At `a8c3d69`: unit 1716 passed and 12 skipped, browser 301 passed
  and 4 skipped.
- **The TDD evidence check** (`scripts/check-tdd-evidence.mjs`,
  `BASE_SHA=a8c3d69`, at `0619055`): exit 0, both Red rows fail at `89a3ff4`
  with their messages and pass at the head.
- **Pictures:** no screenshot baseline changed.
- **A preview and a Neon copy were made anyway, by mistake.** Pushing this
  branch (at `4515bd2`, 2026-12-19 20:09 UTC) started a Vercel preview: the
  preview guard (`scripts/should-build-preview.mjs`) builds for a branch push
  that changes `app/`, as this one does, with or without a pull request. So
  Vercel made the Neon branch `preview/claude/p8-06c-replaced-on-another-device`
  (`br-purple-river-b120dyez`), a copy of production. It was gone on
  2026-12-31 (read from Neon's list of branches).
  The branch was not pushed again until the planning session asked for the pull
  request on 2026-12-31.

## Merge order and dependencies

Depends on 8.6b (#159, merged). Merges before batch 8.7, and only after the
release steps 1 to 4 and the teacher's move, which are done (2026-12-31).
Deployable: **only with the column on production**, where it is now; without it
no planner opens.

**Pull request #167** (the closing records of batch 8.6) changes the hub, the
defect registry and the 8.6b page too. It brought `main` in after this merge,
resolved those conflicts and took out the rule "no import and no Undo while
another device is open".

The pull request ends with `Closes #160`.
