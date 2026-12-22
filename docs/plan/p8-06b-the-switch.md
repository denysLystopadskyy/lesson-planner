# Batch 8.6b — The switch: her planner moves into the tables

Phase 8 · [Plan home](README.md) · Prev: [8.6a](p8-06a-server-ready-for-the-move.md) ·
Next: 8.7 (not written yet) · Issue:
[#124](https://github.com/denysLystopadskyy/lesson-planner/issues/124)

## Goal

The app opens and saves her planner through the planner routes, and the
deployed entry mounts them (`planner: true`). At her first start after the
merge, `POST /api/planner/open` moves her old `data` document into the tables;
from then on every edit is saved item by item, two devices that change
different items no longer conflict, and the old documents routes answer `410`
for her account. Every payment message stays the same, byte for byte.

**What changes for the teacher at the first start:** the page loads as before
and shows the same groups, dates, month prices and messages. Behind it, her
planner moves into the tables once. She notices four things later: a group
link in the address bar is `#/group/<id>`; a backup file is version 2; two
devices that change different things both keep their changes (a tab loads the
other device's changes after its own save); and a group that had no currency
of its own now keeps the currency it had at the move (DEF-003, the owner:
"Accepted", 2026-12-19). If the move fails, she sees "Your planner could not
be opened in the new version. Nothing was changed." with **Try again** and
**Download a backup**.

## Test basis

- The [plan](../superpowers/plans/2026-12-17-lesson-tracking.md), section
  8.6, "Global Constraints" and "Names that several batches share"; the
  [design](../superpowers/specs/2026-12-17-lessons-and-week-view-design.md):
  "How it is saved", "Two devices", "Outdated open tabs", "Moving her data",
  "Going back", "Backup, CSV and deleting", "Links", "App state".
- The [8.6a page](p8-06a-server-ready-for-the-move.md): "For batch 8.6b" and
  the release-day list (its final form is below); the
  [8.5 page](p8-05-browser-side-of-saving.md): the decision tables of
  `planner-sync.ts` and the revision rule; the 8.3 and 8.4 pages.
- [Issue #124](https://github.com/denysLystopadskyy/lesson-planner/issues/124)
  and its comments, with the six conditions of the 8.6a check (below, "The
  conditions of the 8.6a check").
- The [DEF registry](def-registry.md): DEF-043, DEF-048, DEF-050 to DEF-058.
- The code that exists: `app/src/planner-api.ts`, `planner-sync.ts`,
  `planner-backup.ts` (8.5), the old save loop (6.2), the screens and their
  edit functions (`schedule.ts`), `scripts/rehearsal-guard.mts` (8.6a).
- **Owner decisions used:** "Split in two" and "Later, on release day" (the
  Neon rehearsal branch), both 2026-12-19; the default-currency notice
  ("Accepted"); a group deleted from an older screen is a conflict
  (`lessons-changed`); backups (7.7) are a post step, not a condition.

## Existing solutions

Looked at on 2026-12-19, before writing our own code.

- **Switching a client between two storage paths.** The expand and contract
  pattern ([Martin Fowler, parallel change](https://martinfowler.com/bliki/ParallelChange.html))
  and feature toggles ([Pete Hodgson, Feature Toggles](https://martinfowler.com/articles/feature-toggles.html))
  keep the old path readable until the new one is proven. A run-time toggle
  (a flag read at start) was rejected: both paths would have to keep working
  in one build, and the old path is closed for a moved account anyway (`410`,
  8.6a). **Chosen: one build-time switch** (`createApp({ planner: true })`)
  and the app rewired in the same release; the way back is the return runbook
  plus `git revert` (8.6a), which is the "contract later" half of the pattern.
- **Keeping the screens while the model changes.** An adapter between a new
  model and an old view ([the Adapter pattern](https://refactoring.guru/design-patterns/adapter))
  lets the screens keep the `Group` shape. **Chosen:** `screenGroupsOf` shows
  the items through `toDocument` (the conversion the move compares with, so
  the messages are the proven ones), and `withScreenGroups` maps an edited
  list back, matching a lesson by group and day. No screen, and none of
  `schedule.ts`, `message.ts` or `csv.ts`, changed: the plan's file list named
  them, and this batch records why they stayed (the adapter carries the ids).
- **A conflict with one choice for all items.** Git's merge conflicts and
  most sync tools (for example [PouchDB conflicts](https://pouchdb.com/guides/conflicts.html))
  list each conflicting item; one "keep mine" or "use theirs" for the whole
  set is the owner's design ("She chooses once for all items of one answer").
  **Chosen: our dialog**, one sentence per conflict from `conflict-lines.ts`,
  two buttons; `resolve` (8.5) applies the choice.
- **Following another device.** Batch 8.5 compared Replicache's global
  version and TanStack Query's focus refetch and chose its own state machine;
  this batch only wires it (`planner-save-loop.ts`). No new dependency.
- **A Back that is still on its way (DEF-068; looked at on 2026-12-22).**
  The [`history` package](https://github.com/remix-run/history/blob/dev/packages/history/index.ts)
  and [React Router's history](https://github.com/remix-run/react-router/blob/main/packages/react-router/lib/router/history.ts)
  keep an index in `history.state` and listen to `popstate`; the index gives
  the size of a pop, and neither guards two `back()` calls in a row.
  [wouter's hash location](https://github.com/molefrog/wouter/blob/v3/packages/wouter/src/use-hash-location.js)
  listens to `hashchange` and does nothing about the delay. The order of the events is in the [HTML standard](https://html.spec.whatwg.org/multipage/browsing-the-web.html#update-document-for-history-step-application), read on 2026-12-22: in a same-document traversal, step 7.4.3 fires `popstate`, and step 7.4.5 queues `hashchange` as a task of its own when the fragments differ; "traverse the history by a delta" step 4.4 aborts when there is no target step. It was also checked in Chromium (only there) by a probe page: a Back gives
  `popstate`, then a microtask, then `hashchange` in a task of its own; to an
  entry with the same address, `popstate` and no `hashchange`; after a reload
  the Back to the entry before stays in the document; Chromium keeps 50 entries (WebKit 26.0 kept 100: the fresh reader's probe), and the oldest kept one can be a marked one, where `navigation.canGoBack` is `false`. The second design was probed on a plain page in Chromium 145, Firefox 146.0.1 and WebKit 26.0 too (2026-12-22, with the Playwright of another project on this machine; nothing downloaded): the stamp that `replaceState` writes is read back at once, the entry a Back lands on has no stamp, Forward returns to the stamped entry, and Firefox cancels a Back when the page pushes in the same task, with no event. In react-dom 19.2.8 `getEventPriority`
  gives `hashchange` and `popstate` the discrete priority, and
  `processRootScheduleInMicrotask` draws it in the microtask after the
  listener. **Chosen: a guard of our own in the hook, read when `close()` is called** (the second design, `e598a2c`; the first, released by events, failed closed, see the DEF-068 section); no index in the pushed state, no dependency. The [Navigation API](https://web-platform-dx.github.io/web-features-explorer/features/navigation) is read for one value only, `canGoBack`. Which versions have it is from documentation, not run (Firefox 147 and Safari 26.2); Firefox 146.0.1 has none, and WebKit 26.0 has it (the probes).

## Product risks

The risk levels are the design's proposals; the owner has not rated them.

| Risk                                        | Likelihood | Impact | Risk level | Effect on testing                                                                                                                                                                      |
| ------------------------------------------- | ---------- | ------ | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R10 The move changes or loses data          | low        | high   | high       | Every seeded browser spec runs the move; every message compared (C24); the rehearsal on a branch (release day)                                                                         |
| R1 A payment message is wrong               | low        | high   | high       | C19 (differential, every edit), C24 (byte for byte through the screen), 8.6a's C4                                                                                                      |
| R4 A refused or broken save is not shown    | low        | high   | high       | C21 (each answer of a save), the browser save specs, DEF-043 confirmed                                                                                                                 |
| R11 An outdated tab writes old data         | medium     | high   | high       | C18 at the base (today's app); the revision rule in C21 and C25 (two tabs)                                                                                                             |
| R13 A tab stays old                         | medium     | medium | medium     | C21 (load after a jump, after more than a minute hidden), C25                                                                                                                          |
| R14 The way back loses a change             | low        | high   | high       | 8.6a's C3 on PGlite; both runbooks on a Neon branch on release day (condition 2); a revert merges on a green `checks` job, and its `tdd-evidence` job fails without blocking (step 11) |
| New: a stored value over a limit blocks her | low        | high   | high       | The move fails and says so (`stored-limit-values.spec.ts`); release-day step 3 counts such values on production (0)                                                                    |

## Entry criteria

- [x] 8.6a is merged (#158, `c2eb144`); 8.5, 8.4, 8.3 and 7.6 are merged.
- [x] The test basis above is written down.
- [x] The batch can pass its own exit criteria with only what it ships. The
      release-day steps are conditions of the merge, not of the exit criteria.
- [x] #101 (the `checks` job is a required check on `main`) is set: **done on
      2026-12-21**, "Checks only" (release-day step 1). On 2026-12-19 the
      branch protection read answered "Branch not protected" and the list of
      rulesets was empty.

## Test conditions

Levels: CT is component testing, CIT component integration testing (the Hono
app on PGlite), ST system testing (Playwright against the built app and the
local API). All tests are functional and black-box unless the row says
otherwise.

| ID  | Test condition                                                                                                     | Test level | Test type  | Technique                                                                                                                                                                   | Coverage items                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | File                                                                                                                                                                 |
| --- | ------------------------------------------------------------------------------------------------------------------ | ---------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C9  | The rehearsal guard (8.6a), with DEF-057, DEF-058 and the `localhost` tunnel closed                                | CT         | functional | equivalence partitioning                                                                                                                                                    | 11 new: a leading space, a trailing space, a new line, a tab; production and the branch with `-pooler`; `localhost` with the branch flag; a branch with the local flag; the server check (Neon or not) × (branch, localhost), 4                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `api/rehearsal-guard.test.ts`                                                                                                                                        |
| C13 | The app saves through the planner routes only (changed on purpose)                                                 | static     | white-box  | checklist-based testing                                                                                                                                                     | 7: files found; the users of `planner-api`, `planner-sync`, `planner-backup`; no import of `putDocument`, of `deleteAllDocuments`; a named import is found                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `app/src/planner-switched-off.test.ts`                                                                                                                               |
| C16 | The deployed entry has the planner routes (changed on purpose)                                                     | CIT        | functional | equivalence partitioning                                                                                                                                                    | 4: `open`, `changes`, `PUT`, `DELETE`, each `401` with no token                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `api/deployed-entry.test.ts`                                                                                                                                         |
| C17 | A test route marks an account as moved (local server only)                                                         | CIT        | functional | equivalence partitioning                                                                                                                                                    | 3: marked; no user id `400`; `DATABASE_URL` set `403`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `scripts/test-seed.test.mjs`                                                                                                                                         |
| C18 | An old tab with today's app after the move (condition 4)                                                           | ST         | functional | state transition testing                                                                                                                                                    | 1: the refusal shown with "Reload the page", the edit kept, no second save in 4 s. Ran at `748b47e` (the app of `main`); removed at the switch (below)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `e2e/features/old-tab-after-move.spec.ts` (at `748b47e`)                                                                                                             |
| C19 | The screen shows the items as today's groups, and every edit of today's app maps back                              | CT         | functional | differential testing, with property tests                                                                                                                                   | 6: the screen is the moved document; an unchanged screen changes nothing; after 1 to 4 edits (rename, price with the cascade, calendar dates with a month price, a weekday, a deletion, an addition) the document and every message; two groups with one position                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `api/planner-screen.test.ts`                                                                                                                                         |
| C20 | No edit writes a move or gives a kept lesson another day (DEF-050 to DEF-055's condition)                          | CT         | functional | checklist-based testing, with property tests                                                                                                                                | 2: every lesson after random edits (no `movedTo`, its group exists, one active lesson per day, a kept lesson equal, a new one planned with no time); a date changed in the calendar is one deletion and one creation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `api/planner-screen.test.ts`                                                                                                                                         |
| C3  | The sync status and the store (rewritten)                                                                          | CT         | functional | state transition testing                                                                                                                                                    | 30 cells of the status table and 7 transitions; the start (4); an edit, a save, a replacement, an older replacement, a load, a resolution, no mutation (7)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `app/src/store.test.ts`                                                                                                                                              |
| C21 | The save loop sends changes, a replacement and loads by the revision rule                                          | CT         | functional | state transition testing, equivalence partitioning, decision table                                                                                                          | 19: the debounce; an edit during a request; an undone edit; `400`, `413`; no answer; a `409` with no conflicts; a `409` with conflicts; keep mine; use the saved one; a jump; a fit; a lost answer; a load answered after an edit; visible after more than and exactly 60 s; a replacement; a replacement's `409` and Reload; the unload warning; a `503` with the lock's words and without them                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `app/src/planner-save-loop.test.ts`                                                                                                                                  |
| C22 | The conflict dialog names each conflict                                                                            | CT         | functional | equivalence partitioning                                                                                                                                                    | 9: `newer` × group, lesson, settings, template; `deleted`; `day-taken`; `group-deleted`; `lessons-changed`; a group gone from the screen                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `app/src/conflict-lines.test.ts`                                                                                                                                     |
| C23 | What the gate shows for each answer of `open`, and the time zone it sends                                          | ST         | functional | equivalence partitioning                                                                                                                                                    | 5: `422` (nothing changed, backup of the old documents, Try again); `503`; another failure (`500`); `Europe/Warsaw` sent and kept (DEF-048); a save that meets a closed planner (`503`, finding 8) shows the notice not to edit                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `e2e/features/remote-load.spec.ts`                                                                                                                                   |
| C24 | Every payment message is the same after the move, byte for byte                                                    | ST         | functional | metamorphic testing, with the old code as the oracle                                                                                                                        | 1 test, 5 messages: every group and month with lessons of `realistic.json` and a group with no currency                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `e2e/features/payment-messages-after-move.spec.ts`                                                                                                                   |
| C25 | Two tabs of one planner                                                                                            | ST         | functional | state transition testing                                                                                                                                                    | 2: a group added in one tab appears in the other after its save; both change one group, the second is asked and keeps its version                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `e2e/features/two-tabs.spec.ts`                                                                                                                                      |
| C26 | The backup of a failed move keeps her documents as stored when the old loader cannot read them cleanly (finding 7) | CT         | functional | equivalence partitioning                                                                                                                                                    | 4: readable (a version 1 backup); mended (a group with no dates); unreadable (not a list); a template that is not text: the stored documents, said so. ST 1: the screen says so (`stored-limit-values.spec.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `app/src/move-failed-backup.test.ts`                                                                                                                                 |
| C27 | A load never replaces what an open editor or an unsent edit holds (findings 1 to 3, 5, 6)                          | CT, ST     | functional | state transition testing                                                                                                                                                    | CT 13: while an editor is open a load waits and runs when it closes; a load already out when an editor opens stays off the screen; Done and the close in one render send the edit before any load; an edit undone while behind lets the tab load; an edit made in such an editor is sent on the old version; an edit dispatched and not drawn stays; a load drawn with a later edit still sends it; a load overtaken by an edit or by a replacement is ignored (store, 2); a forced load replaces; an unchanged screen gives the same items, and a deletion moves no other group (screen, 2); Reload that fails keeps the dialog and answers false. ST 3: a Reload that fails says so (`remote-import.spec.ts`); a group dialog opened before another device's save gets a conflict; a price edit keeps every lesson's id on the server                               | `app/src/store.test.ts`, `app/src/planner-save-loop.test.ts`, `api/planner-screen.test.ts`, `e2e/features/remote-save.spec.ts`, `e2e/features/remote-import.spec.ts` |
| C28 | Known defects of a replacement, pinned (the planning session's round): DEF-059, DEF-060, DEF-061                   | CIT, CT    | functional | scenario-based testing; error guessing                                                                                                                                      | CIT 3, today's result pinned (DEF-059: a group edit answered `deleted`, a new lesson answered `group-deleted`, after an Undo; each: Keep this screen saves the old group beside its copy). CT 2, skipped with the wanted result (DEF-060, DEF-061)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `api/planner-replace-conflict.test.ts`, `app/src/planner-save-loop.test.ts`                                                                                          |
| C29 | An old copy open under the conflict dialog (DEF-064)                                                               | ST         | functional | scenario-based testing (`two-tabs.spec.ts`); state transition testing (`remote-import.spec.ts`: refused, loading, then loaded or failed)                                    | 16 (since `3152e54` the DEF-068 case runs, and an editor over a week she chose is added: each closed while the load is drawn takes one step back). With "Use the saved version", 5: a group's form; no moment in which the form stands uncovered; the calendar with a day marked; a payment message; the load that waited runs, and waits again for a form opened on the same group. With no editor open, 1: she stays on her week (the guard). With "Keep this screen", 1: the form stays. With Reload, 5: an editor opened before the refusal; a payment message and its group; an editor opened with Forward while the load is out, whose Save would write the old copy; no moment in which an editor opened from its address stands without the dialog; a Reload that fails keeps what she typed                                                                  | `e2e/features/two-tabs.spec.ts`, `e2e/features/remote-import.spec.ts`                                                                                                |
| C30 | A close while a Back of `close()` is on its way (DEF-068)                                                          | ST         | functional | state transition testing (`routing.spec.ts`: the states are "no Back out" and "a Back of `close()` out"; the ways out of the second are the endings of the DEF-068 section) | 21, each run twice, with the Navigation API and without it (42 runs, 1 skipped: the first kept entry without the API). Rule 1, 7: a Cancel after the bound while a slow Back is out; a close at the landing after a push in the task of a Cancel; two Cancels and two Escapes with the Back slowed; a Cancel inside `popstate`, before its `hashchange`; two Cancels after a reload; a Cancel 0.4 s into a Back of 0.7 s. The first kept entry, 1: Cancel closes the editor (with the API). Rule 2, 13: at `hashchange` the editor is gone; a close after an earlier one landed, slowed and not; the same address twice; her own Back; Forward to the stamped entry, and at one address; the replace path; R2-A; R2-D; a `go` while a Back is out; a Back that did nothing and a push (Firefox, modelled); a Back that never moves the browser, held at most a second | `e2e/features/routing.spec.ts`, `e2e/ui/support/history-back.ts`                                                                                                     |
| C8  | An unmoved account gets today's answers from the deployed app (8.6a; last case changed)                            | CIT        | functional | equivalence partitioning                                                                                                                                                    | 13; the last now: the first signed-in `open` moves the account, and only then do the old routes answer `410`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `api/documents-unmoved.test.ts`                                                                                                                                      |
| C7  | Everything else answers as before, through the move                                                                | CIT, ST    | functional | regression testing                                                                                                                                                          | the existing suites; every browser spec that seeds runs the move at its first `open`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | existing files                                                                                                                                                       |

**Move, change, go back, compare, move again** (the plan's test focus) is
8.6a's C3 (`api/return-runbook.test.ts`, on PGlite): this batch does not change
the runbooks. Condition 2 runs both files on a Neon branch on release day.

## Tasks

- [x] C17 and C18 first, while the app is still today's (condition 4).
- [x] The rehearsal guard: DEF-057, DEF-058 and the `localhost` tunnel.
- [x] The screen adapter (C19, C20), with today's edit functions as the oracle.
- [x] The store and the save loop (C3, C21); the route by id; C13 and C22;
      the wiring of the gate, App, the dialog, the indicator, backup v2 and
      erasure.
- [x] The switch: C16 and `planner: true`, `api/[...all].js` rebuilt.
- [x] The browser specs: the helpers and every spec that read or wrote
      `/api/documents`; C23, C24, C25.
- [x] The records: the context files, the DEF rows, the hub, the plan; batch
      8.6a closed (a subagent).
- [x] Fault seeding; the final review.
- [x] The final review's findings 1 to 8 and 11, as a second TDD cycle
      (C26, C27, C23's closed notice); the records findings 9 and 10.
- [x] Scoped review 1 of the second cycle; its findings 1 to 6 and 8 as a
      third TDD cycle.
- [x] Scoped review 2 of the third cycle; its findings 1, 2, 4 and 5 as a
      fourth TDD cycle.
- [x] Scoped review 3 of the fourth cycle; its findings 1, 2 and 4 fixed
      in a fifth cycle, as the stop rule asks for code of her saves and her
      first start.
- [x] A last reading of the fifth cycle.

## TDD log

| Step     | Commit    | Command                                                                                              | Result                                                                                                            |
| -------- | --------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Red      | `7ee0744` | `npx vitest run scripts/test-seed.test.mjs`                                                          | fails with: `expected 404 to be 200`                                                                              |
| Green    | `e558997` | `npx vitest run scripts/test-seed.test.mjs`                                                          | passes                                                                                                            |
| Test     | `748b47e` | `npx playwright test e2e/features/old-tab-after-move.spec.ts`                                        | passes (characterization of today's app, C18)                                                                     |
| Red      | `d84f764` | `npx vitest run api/rehearsal-guard.test.ts`                                                         | fails with: `expected null to deeply equal Any<String>`                                                           |
| Green    | `22b6c29` | `npx vitest run api/rehearsal-guard.test.ts`                                                         | passes                                                                                                            |
| Red      | `2bf8029` | `npx vitest run api/planner-screen.test.ts`                                                          | fails with: `Error: not implemented`                                                                              |
| Green    | `2a6b2ba` | `npx vitest run api/planner-screen.test.ts`                                                          | passes                                                                                                            |
| Refactor | `215fe10` | `npm run typecheck:api`                                                                              | passes (types of the test only)                                                                                   |
| Red      | `274056d` | `npx vitest run app/src/store.test.ts`                                                               | fails with: `expected { key: undefined, document: undefined } to deeply equal { kind: 'items', conflicts: [] }`   |
| Red      | `274056d` | `npx vitest run app/src/planner-save-loop.test.ts`                                                   | fails with: `Error: not implemented`                                                                              |
| Red      | `bdf3aff` | `npx vitest run app/src/route.test.ts`                                                               | fails with: `expected { view: 'group', index: +0 } to deeply equal { view: 'main' }`                              |
| Red      | `2a9cf72` | `npx vitest run app/src/planner-switched-off.test.ts`                                                | fails with: `expected [ 'StoreProvider.tsx' ] to deeply equal []`                                                 |
| Green    | `2c3efe3` | `npx vitest run app`                                                                                 | passes                                                                                                            |
| Red      | `f2125e5` | `npx vitest run api/deployed-entry.test.ts`                                                          | fails with: `expected 404 to be 401`                                                                              |
| Green    | `5b9e615` | `npm run test:unit`                                                                                  | passes                                                                                                            |
| Refactor | `096be8e` | `npm run format:check`                                                                               | passes                                                                                                            |
| Red      | `bb50d71` | `npx vitest run app/src/store.test.ts`                                                               | fails with: `expected '2026-06-15T09:00:00.000Z' to be null`                                                      |
| Green    | `1e7f980` | `npx vitest run app/src/store.test.ts`                                                               | passes                                                                                                            |
| Red      | `cc33179` | `npx vitest run api/planner-screen.test.ts`                                                          | fails with: `expected [ 'B', 'A' ] to deeply equal [ 'A', 'B' ]`                                                  |
| Green    | `04b5c50` | `npx vitest run api/planner-screen.test.ts`                                                          | passes                                                                                                            |
| Test     | `d49c4ff` | `npm run test:e2e`                                                                                   | passes (the browser specs moved to the planner routes)                                                            |
| Test     | `fce748d` | `npx playwright test e2e/features/payment-messages-after-move.spec.ts e2e/features/two-tabs.spec.ts` | passes (C24, C25)                                                                                                 |
| Test     | `1f41bbc` | `npx playwright test e2e/features/remote-load.spec.ts`                                               | passes (C23's time zone, DEF-048)                                                                                 |
| Refactor | `803d588` | `npm run check:pii`                                                                                  | passes (test ids without long digit runs)                                                                         |
| Test     | `0d17c5d` | `npx vitest run app/src/planner-save-loop.test.ts`                                                   | passes (the old loop's cases ported; Reload during a load, after F10)                                             |
| Test     | `3cc5414` | `npx playwright test e2e/features/group-regressions.spec.ts`                                         | passes (DEF-026's rule, F29)                                                                                      |
| Red      | `6fdd537` | `npx vitest run app/src/store.test.ts`                                                               | fails with: `expected 'Lessons for {{month}}.' to be 'Mine'`                                                      |
| Red      | `6fdd537` | `npx vitest run app/src/planner-save-loop.test.ts`                                                   | fails with: `expected 14000 to be 12000`                                                                          |
| Red      | `6fdd537` | `npx vitest run api/planner-screen.test.ts`                                                          | fails with: `Property failed after 1 tests`                                                                       |
| Red      | `6fdd537` | `npx vitest run app/src/move-failed-backup.test.ts`                                                  | fails with: `Error: not implemented`                                                                              |
| Green    | `57f8e5f` | `npm run test:unit`                                                                                  | passes                                                                                                            |
| Test     | `988bbf6` | `npx playwright test e2e/features/remote-save.spec.ts`                                               | passes (a price edit keeps every lesson's id, finding 11)                                                         |
| Test     | `d8d8ca4` | `npx playwright test e2e/features/remote-save.spec.ts`                                               | passes (an open editor asks; the closed notice)                                                                   |
| Refactor | `2489d6b` | `npx vitest run app/src/planner-save-loop.test.ts`                                                   | passes (F33, F34: code no test could tell apart, removed)                                                         |
| Red      | `aa23ffe` | `npx vitest run app/src/planner-save-loop.test.ts`                                                   | fails with: `expected undefined to be true`                                                                       |
| Red      | `aa23ffe` | `npx vitest run app/src/move-failed-backup.test.ts`                                                  | fails with: `expected false to be true`                                                                           |
| Green    | `fc3536e` | `npm run test:unit`                                                                                  | passes                                                                                                            |
| Test     | `0b04313` | `npx playwright test e2e/features/stored-limit-values.spec.ts`                                       | passes (the failed-move note, scoped review 1)                                                                    |
| Test     | `8bbf78e` | `npx vitest run app/src/planner-save-loop.test.ts`                                                   | passes (an undone edit in a stale tab, after F46)                                                                 |
| Red      | `9d9e8ce` | `npx vitest run app/src/planner-save-loop.test.ts`                                                   | fails with: `expected true to be null`                                                                            |
| Red      | `9d9e8ce` | `npx vitest run app/src/move-failed-backup.test.ts`                                                  | fails with: `Cannot read properties of undefined`                                                                 |
| Green    | `80061cd` | `npm run test:unit`                                                                                  | passes                                                                                                            |
| Test     | `b0307cd` | `npx vitest run app/src/conflict-lines.test.ts`                                                      | passes (why a Reload failed, one case per kind)                                                                   |
| Red      | `1fe621a` | `npx vitest run app/src/move-failed-backup.test.ts`                                                  | fails with: `Cannot read properties of undefined`                                                                 |
| Green    | `0aefc2d` | `npm run test:unit`                                                                                  | passes                                                                                                            |
| Test     | `a2a928f` | `npx vitest run api/planner-replace-conflict.test.ts`                                                | passes (DEF-059, today's result pinned; F55, F56)                                                                 |
| Test     | `9fcf185` | `npx vitest run app/src/planner-save-loop.test.ts`                                                   | passes, DEF-060 and DEF-061 skipped (without the flag they fail)                                                  |
| Red      | `a77b7e7` | `npx playwright test e2e/features/two-tabs.spec.ts`                                                  | fails with: `toHaveCount(expected) failed`                                                                        |
| Red      | `a77b7e7` | `npx playwright test e2e/features/remote-import.spec.ts`                                             | fails with: `toHaveCount(expected) failed`                                                                        |
| Green    | `6ee1110` | `npx playwright test e2e/features/two-tabs.spec.ts e2e/features/remote-import.spec.ts`               | passes                                                                                                            |
| Red      | `aeb7918` | `npx playwright test e2e/features/remote-import.spec.ts`                                             | fails with: `Received: "From her file"`                                                                           |
| Green    | `a74c7f6` | `npx playwright test e2e/features/remote-import.spec.ts e2e/features/two-tabs.spec.ts`               | passes                                                                                                            |
| Test     | `d95cdf5` | `npx playwright test e2e/features/two-tabs.spec.ts e2e/features/remote-import.spec.ts`               | passes (no editor open, Keep this screen, a payment message on Reload; F66, F67)                                  |
| Test     | `220f62c` | `npx playwright test e2e/features/remote-import.spec.ts`                                             | passes (a Save under the Reload dialog sends nothing; F70)                                                        |
| Test     | `93432c4` | `npx playwright test e2e/features/remote-import.spec.ts`                                             | passes (the address after a Reload drops an editor; the layout effect's `close()` taken out once)                 |
| Test     | `9fe546c` | `npx playwright test e2e/features/remote-import.spec.ts`                                             | passes, the DEF-068 case skipped (`test.fixme`; without the flag it fails with `Received string:  "about:blank"`) |
| Test     | `35f80f3` | `npx playwright test e2e/features/remote-import.spec.ts`                                             | passes (one helper for the waits that show an absence)                                                            |
| Red      | `3152e54` | `npx playwright test e2e/features/routing.spec.ts`                                                   | fails with: `Received: "null"`                                                                                    |
| Red      | `3152e54` | `npx playwright test e2e/features/remote-import.spec.ts`                                             | fails with: `Received string: "about:blank"`                                                                      |
| Green    | `6c32c2f` | `npx playwright test e2e/features/routing.spec.ts e2e/features/remote-import.spec.ts`                | passes                                                                                                            |
| Test     | `4338918` | `npx playwright test e2e/features/routing.spec.ts`                                                   | passes (C30: the guard is released at every landing; F72, F73, F76)                                               |
| Test     | `9f4e7e8` | `npx playwright test e2e/features/routing.spec.ts`                                                   | passes (C30: `pagehide` and `beforeunload`, made by the test, release the guard; F78)                             |
| Red      | `7fd12d4` | `npx playwright test e2e/features/routing.spec.ts`                                                   | fails with: `Received: visible`                                                                                   |
| Green    | `e598a2c` | `npx playwright test e2e/features/routing.spec.ts e2e/features/remote-import.spec.ts`                | passes                                                                                                            |
| Test     | `373dd4e` | `npx playwright test e2e/features/routing.spec.ts`                                                   | passes (C30, both branches: the edges of both rules; F88)                                                         |
| Red      | `35ad645` | `npx playwright test e2e/features/routing.spec.ts`                                                   | fails with: `Received: "null"`                                                                                    |
| Green    | `aa130f3` | `npx playwright test e2e/features/routing.spec.ts e2e/features/remote-import.spec.ts`                | passes                                                                                                            |
| Test     | `ccd81d7` | `npx playwright test e2e/features/routing.spec.ts`                                                   | passes (C30: a close at the landing after a push in the task of a Cancel; F81)                                    |

Notes on the evidence, so that nothing reads stronger than it is:

- **Red by a stub.** At `2bf8029` all 5 tests of C19 and C20, and at
  `274056d` all 19 of C21, fail by the stub's "not implemented", not on an
  assertion. At `d84f764` 2 of the 11 failing tests of C9 fail by the stub of
  `serverRefusal`. **C22 has no Red row:** its test is in the Red commit
  `2a9cf72`, but there it fails because its module is missing, and the TDD
  evidence check does not accept "Cannot find module" as a red failure
  (testing.md §1.5 asks for a stub). Found by running the check locally;
  the row was taken out rather than claimed. F13 shows that C22 fails on its
  assertion when a sentence is wrong.
  Fault seeding (below) shows that each of these tests fails on its
  assertion when the code is wrong.
- **Code drafted before its Red commit.** The screen of a failed move, the
  conflict dialog and the provider were written in the working tree before
  the Red commits `2a9cf72` (C13, C22) and before the browser tests that
  cover them (C23, C25); the Red commits were made against the commit
  before, where they fail. Recorded; no §1.5 exception fits.
- **At `274056d`**, 36 of the 49 store tests pass against the old store: the
  C3 cells of the status table did not change meaning.
- **A test fixed in a Green commit:** `2c3efe3` fixed one case of the route
  test of `bdf3aff` ("a value that is not a lower-case UUID"): its capital
  variant was an id with no letters, so it could not be in capitals.
  Recorded.
- **Tests changed on purpose with the switch:** C13 (`2a9cf72`), C16
  (`f2125e5`), C8's last case (`5b9e615`), and the browser specs (`d49c4ff`,
  each reason in "The comparison of test titles").
- **The second cycle** (the final review's findings): at `6fdd537` the
  store fails 2 tests, the save loop 6 (2 of them by the stub of
  `setEditing`), the screen 2, and C26 all 3 by the stub of
  `failedMoveBackup`. Each row's message is the first failure of its file.
  The closed notice and App's wiring of `setEditing` were written in the
  Green `57f8e5f` before their browser tests (`d8d8ca4`); F40 and F41
  show that those tests fail when the code is wrong.
- **The third cycle** (the first scoped review's findings): at `aa23ffe`
  the save loop fails 6 tests and C26 1, each on an assertion; the browser
  case "A Reload whose load fails says so, …" fails on its text. One test
  was corrected in the Green: "an editor's Done and its close in one render
  send the edit before any load" waited 0 ms, but the edit's normal wait is
  1 s; it now waits 1 s. Run with the corrected test against the code of
  `aa23ffe`, it still fails (`expected '/api/planner/open' to be
'/api/planner/changes'`). The failed-move note's browser case (`0b04313`)
  tests code of the second cycle's Green.
- **The planning session's round** (records and tests only; no change of
  behaviour): `a2a928f` is a `Test:` commit of characterization tests
  (testing.md §1.5). They pin today's result of DEF-059, which already
  exists, so they cannot fail first; F55 and F56 make them fail. Pinning
  today's result goes against the registry's rule that a test never asserts
  a defect as expected. The wanted result is the owner's decision (TBD), so
  there is nothing else to pin yet; the DEF row says so, and the tests change
  to the wanted result once it is decided. `9fcf185` holds two skipped pins
  with their wanted results, as the rule asks (DEF-060, DEF-061).
- **The fourth cycle** (the second scoped review's findings): at `9d9e8ce`
  the save loop fails 4 tests and C26 1. Two cases of that commit pass
  there, because they describe what the third cycle's code already does:
  the load after Done's save, and an undo after a lost answer. One case of
  the Red commit, "a load not drawn yet when an editor opens is dropped, …",
  was removed in the Green: finding 3 of that review is not a defect (see
  Reviews), so the case asserted the wrong thing.
- **The sixth cycle** (DEF-064, C29): at `a77b7e7` six browser tests fail,
  each on an assertion. Five fail with `Expected: 0` and `Received: 1` (the
  form, the calendar, the message or the template editor is still there).
  "There is no moment …" fails with `Expected: false` and `Received: true`:
  its script saved the form. Five of the six tests and the code were written
  first on the branch of batch 8.6c and copied by hand, so the code existed
  before this Red commit. The sixth test, about the load that waited, is new
  here.
- **The seventh cycle** (the fresh review of `397d9a1`, finding 1): at
  `aeb7918` three browser tests fail, each on an assertion. The Save of an
  editor opened with Forward wrote `From her file` over `From elsewhere`
  (`Received: "From her file"`). "There is no moment …" fails with
  `Expected: false`, `Received: true`. The failed Reload fails with
  `Expected: 1`, `Received: 0`: the editor was gone. The Reload case of the
  sixth cycle moved in `d95cdf5`, from the describe of C6 to the one of C29
  (finding 4); the TDD log names files, not tests, so its rows stay true.
- **The `Test:` commit `d95cdf5`** holds tests of behaviour that `a74c7f6`
  and the sixth cycle already built (testing.md §1.5): she stays on her week
  when no editor is open (the guard `if (editing)` in `dropOldCopies`,
  finding 3); "Keep this screen" leaves a form open; a payment message and its
  group close on Reload. They cannot fail first. F66 takes the guard out, and
  the week case fails; F67 drops old copies when any conflict ends, and the
  "Keep this screen" case fails.
- **The `Test:` commits `220f62c`, `93432c4`, `9fe546c` and `35f80f3`** (the
  scoped re-read of `043e259`; no app code changed) hold tests of behaviour
  that exists already (testing.md §1.5), so none can fail first.
  - `220f62c`: a Save pressed in an editor over the Reload dialog sends
    nothing, before her click on Reload and while the load is out. F70 takes
    the two guards on `conflict` out of the save loop: the first case fails
    (`PUT /api/planner` is sent). F71 also takes out `inFlight = true` in
    `reload()`: both fail. The second case alone needs F71, because the
    Reload itself holds the loop while the load is out. The cases wait longer
    than the one-second debounce, because no event marks that nothing
    happened (the helper `quietFor`, `35f80f3`).
  - `93432c4`: two Reload cases check that the address has left `#/template`.
    With the `close()` of the layout effect taken out they fail with
    `Received string: "http://localhost:4173/#/template"`. Before, only one
    case failed (the one of the sixth cycle's "waits again").
  - `9fe546c`: DEF-068, pinned with `test.fixme` as the registry asks. Run
    once with the flag off, it fails with `Received string: "about:blank"`:
    she left the app.
- **The DEF-068 cycle** (owner, 2026-12-22). The Red commit `3152e54` holds
  seven cases that fail before the fix: the pinned case without its `fixme`
  (`Received string: "about:blank"`), the editor over a week she chose
  (`Received: "http://localhost:4173/#/"`), and five of C30 (`Received:
"null"`, the origin of `about:blank`, for the two Cancels, the two Escapes
  and the reload; `Received: "http://localhost:4173/"` for the Cancel inside
  `popstate`; `Received: visible` for the first kept entry). It was amended
  once before the push: the week case first chose its week before the
  import, and the import's own `close()` went back from that week, so the
  case failed for the wrong reason. The week is now chosen after the import.
- **The `Test:` commit `4338918`** holds five cases of C30 that pass before
  the fix and after it (testing.md §1.5): they were run once on the hook of
  `3152e54` (5 passed). They pin what the guard must keep, rule 2. F72 (never
  released) fails 4 of them, F73 (released only at `hashchange`) fails the
  same-address case, F76 (the route drawn after the release) fails the case at `hashchange`.
- **The `Test:` commit `9f4e7e8`** holds two more cases of C30 of the same
  kind (run once on the hook of `3152e54`: 2 passed). The events are made
  by the test, since Chromium keeps the Back in the document and Playwright
  turns the back/forward cache off; the first `history.back()` is made to do
  nothing, as a Back that never lands here. F78 fails both, and F72 fails
  them as well.
- **The second DEF-068 cycle** (after the fresh reader of `0056846`). The
  Red commit `7fd12d4` makes C30 run every case with the Navigation API and
  without it, and adds five cases. Nine runs fail at `0056846`, each with
  `Received: visible` (a close swallowed): R2-A without the API only; R2-D,
  a `go` while a Back is out, a Back that did nothing and a push, and a Back
  that never moves the browser, in both branches. The Green commit
  `e598a2c` removes the two cases of `9f4e7e8`: they fired `pagehide` and
  `beforeunload` by hand to test the releases of the first design, which
  are gone; a Back that never moves the browser is covered by the bound.
- **The `Test:` commit `373dd4e`** holds five cases (ten runs) that pass on
  the hook of `0056846` and on the new one (testing.md §1.5; run on both,
  2026-12-22): the editor is gone at `hashchange` (it used to click a Cancel
  that was not there, the reader's point); a Cancel 0.4 s into a Back of
  0.7 s; Forward to the stamped entry, and at one address; the replace path.
  F88 fails the fourth; F86 (a bound of 200 ms) failed the second at `e598a2c`, and is equivalent since `aa130f3`.
- **Past the bound** (`35ad645`, `aa130f3`). At `e598a2c` a close more than
  a second after the earlier one went back again, also while a slow Back was
  still out: with a Back slowed to 1.5 s and a second Cancel after 1.2 s
  she left the app (`Received: "null"`, both branches). Since `aa130f3` such
  a close replaces the entry, when the browser has still not moved off it.
- **The `Test:` commit `ccd81d7`** holds one case of the same kind as
  `373dd4e` (run on the hooks of `0056846` and `e598a2c`: it passes on
  both): Cancel and a push in one task on a week, and a close inside
  `popstate`; she stays on the week. It catches F81, the reader's S3, which
  no case caught before.
- **The message of `3152e54`** names `about:blank` for the week case. Since
  the amend that case fails with `Received: "http://localhost:4173/#/"`, as
  the note above says; the message was not reworded, which would have moved
  the later SHAs.
- **`Test:` commits** hold tests of behaviour that the commits before them
  built (the browser specs, C24, C25, C23's time zone), and C18, the
  characterization of today's app. Their fault seeding is below.

## The conditions of the 8.6a check

1. **DEF-057, DEF-058 and the open port for `localhost`: fixed** (C9;
   `22b6c29`). A string with a space, a tab or a new line is refused; an id
   with `-pooler` is refused; `localhost` runs only with
   `--on-a-local-container`, never with `--on-a-branch`, and the script asks
   the server `current_setting('neon.timeline_id', true)` before it moves
   anything: a branch must answer as Neon, `localhost` must not (a tunnel to
   production would). Read on production on 2026-12-19 (Neon `run_sql`,
   read only): a Neon compute has the setting. Tried by hand on a local
   `postgres:18` container (the image was already on this machine; no
   download): `--on-a-branch` on `localhost` refused (exit 2); the local
   flag ran the move on a made-up account, all equal (exit 0); with
   `neon.timeline_id` set on the container, refused as a tunnel (exit 2); a
   leading space refused (exit 2).
2. **Both return runbooks on a Neon branch before the switch:** a release-day
   step (step 4 below), with the owner's yes, as the owner answered "Later, on
   release day". Since batch 8.6d the workflow "Rehearse the move" runs both
   files through psql on a Neon branch; whether that also replaces the run in
   the Neon SQL editor: **decided by the owner on 2026-12-21, in chat:
   "Workflow replaces".** The by-hand run stays only as the fallback (step
   4).
3. **A read-only check that no `planners` row has `moved_at`:** release-day
   step 3. Read on production on 2026-12-19, after 8.6a was live: `planners`
   0 rows, 0 moved.
4. **An old tab on release day runs today's app: confirmed** (C18, at
   `748b47e`). A save of a moved account gets `410`; the indicator says "Not
   saved", the alert shows "…Reload the page", the edit stays in the dialog,
   and no timer repeats the save (one `PUT` in 4 s). Two things still send
   it again: her next edit, and the browser's `online` event (each gets `410`
   again). Nothing needs to be live before the switch.
5. **DEF-050 to DEF-055: confirmed that none can happen** for every action
   this batch switches on. Every edit of the screen goes through
   `withScreenGroups`, which writes no `movedTo` and never gives a kept
   lesson another day (C20, with random edits; a date changed in the
   calendar is one lesson deleted and one created). A replacement writes
   lessons from `fromDocument` (no `movedTo`), from the undo memory (her own
   earlier items), or from a version 2 file. **The file is an assumption,
   not a proof:** the app writes no `movedTo` into the files it saves, but
   `parseReplace` accepts a well-formed lesson that has one, so a file made
   or changed by hand could bring one in. She imports only files the app
   saved. `resolve` changes `movedTo` only of a lesson that has one. So, on
   that assumption, the paths of DEF-052 to DEF-055 have nothing to act on
   until batch 8.8 writes moves.
6. **DEF-056 stays open, not closed on purpose.** From this batch on no file
   of the app sends to `PUT /api/documents/:key` (C13); only an old tab of the
   app before the switch can, and for her account that answers `410` after
   the body checks (a deep body still `500`). Both fixes named on the 8.6a
   page would add a statement to the old route; neither is worth it now.

## Acceptance criteria

- [x] **Given** her account with old documents, **when** she opens the app
      after the merge, **then** her groups, dates, month prices and every
      payment message are the same, and from then on her edits are saved
      item by item.
- [x] **Given** a move that fails, **when** she opens the app, **then** she
      reads "Your planner could not be opened in the new version. Nothing was
      changed.", can try again, and can download a backup of her planner.
- [x] **Given** two tabs or devices, **when** they change different items,
      **then** both changes are kept and each tab shows them after its next
      save; **when** they change the same item, **then** the second is asked,
      once for all items, with each conflict named.
- [x] **Given** an old tab of the app before the switch, **when** it saves
      after her account moved, **then** it says the save was refused and to
      reload, and keeps her text.
- [x] **Given** an edit on screen, **when** it is not saved yet, **then** the
      indicator never says "Saved" beside it (DEF-043).

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI. (Local results in
      Results; CI not waited for.)
- [x] Coverage: every coverage item in the table has a passing test; C18 ran
      at `748b47e` (its app is not in this branch's build).
- [x] The TDD log is complete, with its notes.
- [x] Every new anomaly has a DEF row or an explanation on this page.
- [x] Counts (local, after the planning session's round; the last code
      commit was then still `0aefc2d`): `test:unit` 1716 passed and 12 skipped (57
      files); `test:e2e` 301 passed and 4 skipped.

## The comparison of test titles

Lists of every title at `c2eb144` and at the head (`npx playwright test --list`,
`npx vitest list`) were saved in the batch's notes folder outside the
repository and compared by a script. Browser titles: 296 at the base, 305 at
the head (15 gone, 24 new). Unit titles (one per `it`, a table counts once):
979 at the base, 1016 at the head (`vitest list` leaves out skipped tests, such as the two pins of DEF-060 and DEF-061). Every title that is gone, with its
reason; the new titles are the rows of the test conditions above. The second
cycle (after the final review) only added titles: compared with the list made
before it, none is gone. The third cycle renamed one unit title, "an edit made
in an editor opened before the other device's save is sent on the old
version, so the server can refuse it": its last words claimed more than the
test checks (scoped review 1, finding 8).

**Browser specs, gone (15):**

| Title at the base                                                                                                                                                                                                                                                                                                                      | Reason                                                                                                                                                                                                          |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backup-round-trip` "Carries all three stored keys"                                                                                                                                                                                                                                                                                    | Renamed: the file is version 2 ("Carries the whole planner: groups, lessons, settings, template and time zone")                                                                                                 |
| `import-limits` "A file that holds only the stored value is loaded"; "Her own CSV loads when the first group holds a stored bad currency"                                                                                                                                                                                              | Removed: both start from an account that holds a value over a limit. The move refuses such a value, so after the switch no planner holds one; a file with it is refused like any new break                      |
| `remote-import` "An import, a conflict, then 'Use the saved version': …"                                                                                                                                                                                                                                                               | Renamed: a replacement that meets a newer revision offers Reload ("An import, a conflict, then Reload: …"); the assertions about the undo and the newer data stay                                               |
| `remote-load` "Nothing of the planner is shown until the documents arrive"                                                                                                                                                                                                                                                             | Renamed: "… until the planner arrives" (`open`, not `GET /api/documents`)                                                                                                                                       |
| `remote-save` "A 409 opens a dialog naming both sides; Keep this screen saves hers"                                                                                                                                                                                                                                                    | Changed on purpose: two devices that add different groups no longer conflict ("Another device added a group: both are kept, …"); the conflict is now about one group ("Both devices changed the same group: …") |
| `remote-save` "Use the saved version shows the other device's planner and saves nothing over it"                                                                                                                                                                                                                                       | Renamed for the same reason: "… shows the other device's value …"                                                                                                                                               |
| `routing` "Opening a group puts it in the URL"                                                                                                                                                                                                                                                                                         | Renamed: "Opening a group puts its id in the URL"; and a new case, "An old link with a number opens the main page"                                                                                              |
| `stored-limit-values`, all 7 ("Another group can be changed and saved; the value stays", "The group itself can be renamed; …", "Editing the price refuses …", "A new month would copy the bad price: …", "A bad currency still opens, …", "Copying a message with a bad currency says why, …", "A date stored twice does not block …") | Replaced by 3 (one per kind of stored value: a price, a currency, a date twice): the move refuses such a value, so she sees the failed move, and the backup holds her planner. The 8.6a page foresaw it         |

The old-tab spec of C18 (`old-tab-after-move.spec.ts`) was added in this
batch (`748b47e`) and removed at the head (`d49c4ff`): it runs the app before
the switch, which the head no longer builds. It is not in the base list.

**Unit tests, gone:**

| Title at the base                                                                                                                                                                                                                                                                                         | Reason                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `deployed-entry` "answers POST /api/planner/open %s with 404", "answers %s %s %s with 404"                                                                                                                                                                                                                | C16 changed on purpose: "has %s %s, and answers it with no token with 401"                                                                                                                                                                                                                                                                                                                                                                                                              |
| `documents-unmoved` "the deployed application has no route that moves an account: open is 404"                                                                                                                                                                                                            | C8's last case changed on purpose: "the deployed application moves an account at its first open, and only then do the old routes answer 410"                                                                                                                                                                                                                                                                                                                                            |
| `rehearsal-guard` "a local container, named as localhost: allowed (for trying it)"                                                                                                                                                                                                                        | Renamed: "… with its own flag …" (`--on-a-local-container`)                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `planner-switched-off` (C13), 3 titles                                                                                                                                                                                                                                                                    | C13 changed on purpose: the modules are switched on; 7 new titles                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `remote-save-loop.test.ts`, 15 titles                                                                                                                                                                                                                                                                     | The file went with the old loop (`createRemoteSync`). Ported to `planner-save-loop.test.ts`: the render lag (2), an undone edit (4, one of them "an edit undone before the timer fires …"), a `400` not retried, a partial failure (now a save split in two requests). Not ported: the 6 cases of a `409` whose body equals the one sent (`reconcile`): the server now decides "already saved, exactly as sent" (8.4's decision table, row 2), and `api/planner-save.test.ts` covers it |
| `remote-sync.test.ts`: C2 `changedKeys` (6), `documentsOf` (1), `reconcile` (4), `sameBody` (6), `savedAtOf` (2)                                                                                                                                                                                          | The functions went with the old loop; the app no longer calls them. `changesOf` and `sameValue` (8.5, 8.4) do the same work for items, with their own tests                                                                                                                                                                                                                                                                                                                             |
| `route` "A group route carries its index", "A large index parses, …", "An index that is not a whole number is not a group route"                                                                                                                                                                          | Renamed for ids: "… carries its id", "Any well-formed id parses, …", "A value that is not a lower-case UUID is not a group route"; new: "An old link with a number opens the main page"                                                                                                                                                                                                                                                                                                 |
| `store`: 4 of `initialState` on stored values; 9 of `plannerReducer` (a commit, the settings rule, the template, Clear All asking for a clear, a load error, the `pending` table, no mutation); 3 of C3 ("No local action …", "No remote action … or the local directive", "The initial state is off, …") | The store was rebuilt: no `localStorage` directive (`pending`), no load error, no commit actions. New titles cover the start (4), an edit, a save, a replacement, a load, a resolution, no mutation (7) and C3 (3 renamed: "No edit …", "No status action …", "A save that wrote nothing …"). The settings rule of a group edit (DEF-026) lives at App's call site alone now; a new browser case pins it ("Renaming a group in another currency keeps the default currency", F29)       |

## Confirmation and regression testing

- **DEF-043, confirmation:** the browser test "From the moment her edit is on
  screen, the indicator does not say Saved" was a `fixme`; it now runs and
  passes (`remote-save.spec.ts`), and `store.test.ts` covers the rule.
- **DEF-048, confirmation:** C23 sends `Europe/Warsaw` from a browser set to
  Warsaw, and the account keeps it.
- **DEF-064, confirmation:** C29. Its six tests failed at `a77b7e7` and pass
  at `6ee1110`; the three of the leftover path failed at `aeb7918` and pass at
  `a74c7f6`.
- **DEF-057 and DEF-058, confirmation:** their pinned `it.skip` tests run
  and pass (C9).
- **Impact analysis.** The server changed one line (`planner: true`); every
  route it mounts was built and tested in 8.3, 8.4 and 8.6a. The app's store,
  save loop, gate, dialog, routes, backup and erasure changed; the screens did
  not. Every browser spec that seeds an account now runs the move at its first
  `open`, so the whole suite is a regression test of the move as well.

## Fault seeding

Each defect was put into the code by a script (kept outside the repository,
in the batch's notes folder), the named tests ran, and the file was restored.
Run on 2026-12-19 at `803d588` (F1 to F27) and at `0d17c5d` (F4 again with
its pattern after Prettier, F10 again with its new case, F28). Unit faults
ran their test files; browser faults rebuilt the app and ran their specs.
29 faults: all caught in the end, F25 by another test; F10 was caught only
after its case was added. F29 ran by hand at `0d17c5d` with its new case.
The second cycle's code was seeded at `d8d8ca4` (F30 to F42): 11 caught;
F33 and F34 were not, because no test could tell the code apart, and on
reading it nothing could: that code was removed (`2489d6b`). The third cycle's code was seeded at `0b04313` (F43 to F50):
all caught, F46 only after its case was added (`8bbf78e`). The fourth cycle's code was seeded at
`b0307cd` (F51 to F53): all caught. The layout effect of App (scoped review
2, finding 2) has no fault here: no test can hold a window of milliseconds. The
fifth cycle's code was seeded at `0aefc2d` (F54): caught. `flushSync` has no
fault here, for the same reason. The characterization tests of DEF-059
(`a2a928f`) were proven at `9fcf185` by F55 and F56: all three fail. The
sixth cycle's code (DEF-064) was seeded on 2026-12-21 at `6ee1110` (F57 to
F63): all caught. The seventh cycle's code was seeded at `d95cdf5`: F57 to F62
again, in the shape of the new code, and F64 to F69. All caught but F69; the
results below are from `d95cdf5` where both are given. F65 was rebuilt after
the re-read (F65b, F65c), and F70 and F71 were seeded at `35f80f3`.

| #    | Defect put in on purpose                                                                                                                                       | Tests run                               | Result                                                                                                                                                                                                                                                                                           |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| F1   | A price taken back from the screen is one minor unit too high                                                                                                  | C19, C3                                 | caught: 2 fail                                                                                                                                                                                                                                                                                   |
| F2   | A kept day loses its lesson (every day becomes a new lesson)                                                                                                   | C19, C20                                | caught: 2 fail                                                                                                                                                                                                                                                                                   |
| F3   | A new day reuses the id of a removed day (a kept id with a new day: DEF-050's condition)                                                                       | C19, C20                                | caught: 2 fail                                                                                                                                                                                                                                                                                   |
| F4   | Groups with one position are not ordered by id                                                                                                                 | C19                                     | caught: 1 fails (first run: pattern not found after Prettier, run again)                                                                                                                                                                                                                         |
| F5   | A replacement does not count as unsaved                                                                                                                        | C3, C21                                 | caught: 2 fail                                                                                                                                                                                                                                                                                   |
| F6   | An edit also moves the view (DEF-043 back)                                                                                                                     | C3, C21                                 | caught: 16 fail                                                                                                                                                                                                                                                                                  |
| F7   | No load after an answer that jumps                                                                                                                             | C21                                     | caught: 3 fail                                                                                                                                                                                                                                                                                   |
| F8   | A refusal (`400`, `413`) is retried on a timer                                                                                                                 | C21                                     | caught: 2 fail                                                                                                                                                                                                                                                                                   |
| F9   | A replacement sends revision 0, not the base                                                                                                                   | C21                                     | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F10  | Reload does not force the load                                                                                                                                 | C21                                     | **not caught at first**: no case edited during the load. Case added (`0d17c5d`); run again: caught, 1 fails                                                                                                                                                                                      |
| F11  | A load answered after an edit replaces the edit                                                                                                                | C21                                     | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F12  | A `409` with no conflicts is a server error (retried), not a refusal                                                                                           | C21                                     | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F13  | The fifth reason's sentence is wrong                                                                                                                           | C22                                     | caught: 2 fail                                                                                                                                                                                                                                                                                   |
| F14  | A group link accepts any text of digits and dashes                                                                                                             | route tests                             | caught: 2 fail                                                                                                                                                                                                                                                                                   |
| F15  | The guard accepts a space in the string (DEF-057 back)                                                                                                         | C9                                      | caught: 4 fail                                                                                                                                                                                                                                                                                   |
| F16  | The guard accepts production's id with `-pooler` (DEF-058 back)                                                                                                | C9                                      | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F17  | The server check accepts `localhost` that answers as Neon (a tunnel)                                                                                           | C9                                      | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F18  | `localhost` runs with `--on-a-branch`                                                                                                                          | C9                                      | caught: 2 fail                                                                                                                                                                                                                                                                                   |
| F19  | The deployed entry is built with `planner: false`                                                                                                              | C16, C8                                 | caught: 5 fail                                                                                                                                                                                                                                                                                   |
| F20  | App imports `putDocument`                                                                                                                                      | C13                                     | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F21  | The indicator ignores "unsaved" (DEF-043 back)                                                                                                                 | `remote-save.spec.ts`                   | caught: 1 fails (the former `fixme`)                                                                                                                                                                                                                                                             |
| F22  | A failed move (`422`) is shown as any failure                                                                                                                  | C23, `stored-limit-values.spec.ts`      | caught: 4 fail                                                                                                                                                                                                                                                                                   |
| F23  | `open` sends `UTC`, not the browser's zone (DEF-048 back)                                                                                                      | C23                                     | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F24  | A restore, an import, an undo and Clear All are sent as changes, not `PUT`                                                                                     | the import, reset, backup and CSV specs | caught: 1 fails (the replacement's conflict case)                                                                                                                                                                                                                                                |
| F25  | As F1, run against C24                                                                                                                                         | C24                                     | **not caught**: C24 makes no edit, and only an edit runs that code. F1 shows C19 catches it; F28 is a fault on C24's path                                                                                                                                                                        |
| F26  | No load after an answer that jumps, in the browser                                                                                                             | C25, `remote-save.spec.ts`              | caught: 2 fail                                                                                                                                                                                                                                                                                   |
| F27  | Erasure deletes no rows                                                                                                                                        | `account-erasure.spec.ts`               | caught: 4 fail                                                                                                                                                                                                                                                                                   |
| F28  | The screen shows every group in `UAH`                                                                                                                          | C24                                     | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F29  | A group edit always sends the settings (DEF-026 back)                                                                                                          | `group-regressions.spec.ts`             | caught: 1 fails (the case added in this batch)                                                                                                                                                                                                                                                   |
| F30  | The store takes a load that an edit overtook                                                                                                                   | C27 (store, loop)                       | caught: 2 fail                                                                                                                                                                                                                                                                                   |
| F31  | The store takes a load that a replacement overtook                                                                                                             | C27 (store, loop)                       | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F32  | A load runs while an editor is open (finding 1 back)                                                                                                           | C27 (loop)                              | caught: 2 fail                                                                                                                                                                                                                                                                                   |
| F33  | A drawn load is not remembered as the loop's own items                                                                                                         | C27 (loop)                              | **not caught**: the reference only spared one "nothing unsent" report. Removed in `2489d6b`                                                                                                                                                                                                      |
| F34  | An ignored load does not schedule its edit                                                                                                                     | C27 (loop)                              | **not caught**: the branch could not be reached (the edit is always in the same render). Removed in `2489d6b`                                                                                                                                                                                    |
| F35  | Reload clears the dialog before its load succeeds (finding 6 back)                                                                                             | C27 (loop)                              | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F36  | A `503` is a network fault, not "closed" (finding 8 back)                                                                                                      | C21                                     | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F37  | A deletion renumbers every group (finding 4 back)                                                                                                              | C27 (screen)                            | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F38  | An unchanged screen gives new items (finding 5 back)                                                                                                           | C27 (screen)                            | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F39  | The backup ignores what the loader mended (finding 7 back)                                                                                                     | C26                                     | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F40  | The closed notice is not shown                                                                                                                                 | C23 (`remote-save.spec.ts`)             | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F41  | App never tells the loop that an editor is open                                                                                                                | C27 (`remote-save.spec.ts`)             | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F42  | As F2, against the raw ids in the browser                                                                                                                      | C27 (`remote-save.spec.ts`)             | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F43  | A load's answer reaches the screen while an editor is open (scoped review 1, finding 1 back)                                                                   | C27 (loop)                              | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F44  | Every `503` is "closed" (finding 2 back)                                                                                                                       | C21                                     | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F45  | Nothing unsent leaves the tab "behind with edits" (finding 5 back)                                                                                             | C27 (loop)                              | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F46  | Nothing unsent does not start a due load                                                                                                                       | C27 (loop)                              | **not caught at first**: the editor case loads at the close anyway. Case added (`8bbf78e`); run again: caught, 1 fails                                                                                                                                                                           |
| F47  | The load after an editor closes starts before `observe` (finding 6 back)                                                                                       | C27 (loop)                              | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F48  | A failed Reload answers "loaded" (finding 4 back)                                                                                                              | C27 (loop)                              | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F49  | The backup ignores a template that is not text (finding 3 back)                                                                                                | C26                                     | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F50  | The dialog does not say that Reload failed                                                                                                                     | C27 (`remote-import.spec.ts`)           | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F51  | The backup reads the template without `?.` (scoped review 2, finding 1 back)                                                                                   | C26                                     | caught: 4 fail                                                                                                                                                                                                                                                                                   |
| F52  | A failed Reload is always a network fault (finding 4 back)                                                                                                     | C27 (loop)                              | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F53  | The sign-in sentence sends her to the connection                                                                                                               | C22                                     | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F54  | The loader reads a missing `settings` key as present (scoped review 3, finding 1 back)                                                                         | C26                                     | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F55  | "Keep this screen" on a `deleted` conflict leaves the item in the view (no create is sent)                                                                     | C28 (DEF-059)                           | caught: 2 fail (the group edit and the Undo case)                                                                                                                                                                                                                                                |
| F56  | "Keep this screen" on a `group-deleted` conflict leaves the group in the view                                                                                  | C28 (DEF-059)                           | caught: 1 fails (the new lesson case)                                                                                                                                                                                                                                                            |
| F57  | "Use the saved version" closes nothing (DEF-064 back)                                                                                                          | C29                                     | caught: 5 fail (at `d95cdf5`: 5)                                                                                                                                                                                                                                                                 |
| F58  | Reload closes nothing (DEF-064 back)                                                                                                                           | C29                                     | caught: 1 fails (at `d95cdf5`, as "the drawn load drops nothing": 5)                                                                                                                                                                                                                             |
| F59  | The editor goes only with its route, a moment after her choice                                                                                                 | C29                                     | caught: 1 fails (no moment; at `d95cdf5`: 1)                                                                                                                                                                                                                                                     |
| F60  | The payment message stays open                                                                                                                                 | C29                                     | caught: 1 fails (at `d95cdf5`: 2)                                                                                                                                                                                                                                                                |
| F61  | A dropped route is known by its view, not as an object: a form opened next does not show                                                                       | C29                                     | caught: 2 fail (at `d95cdf5`: 2)                                                                                                                                                                                                                                                                 |
| F62  | The editor goes, and its address stays                                                                                                                         | C29                                     | caught: 1 fails (the form comes back after the next one closes; at `d95cdf5`: 1)                                                                                                                                                                                                                 |
| F63  | As F43, in the browser: a load's answer is drawn while a form is open                                                                                          | C29                                     | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F64  | Reload drops old copies at her click, as at `397d9a1` (finding 1 back)                                                                                         | C29                                     | caught: 1 fails (the failed Reload)                                                                                                                                                                                                                                                              |
| F65  | `.then()` after `remote.reload()` drops old copies **as well as** the render does (built as an addition, not instead of it; it also runs when the load failed) | C29                                     | caught: 1 fails (the failed Reload, because the extra drop runs after a failed load too). It did not test the same-render property, as `397d9a1`'s row suggested                                                                                                                                 |
| F65b | The render's drop removed; a `.then()` after `remote.reload()` drops, on success only (the design that the reader's re-read asked to be refused)               | C29                                     | caught: 2 fail (the Forward case and "no moment")                                                                                                                                                                                                                                                |
| F65c | The drop one render after the load, through a flag set during render and an effect                                                                             | C29                                     | caught: 1 fails ("no moment" only). **The Forward case passes**: the late drop ran before its `evaluate` click, so it passes for the wrong reason. A known weakness of that case, recorded                                                                                                       |
| F66  | `dropOldCopies` without the guard `if (editing)`                                                                                                               | C29                                     | caught: 1 fails (she leaves her week)                                                                                                                                                                                                                                                            |
| F67  | Old copies dropped when any conflict ends, so also on "Keep this screen"                                                                                       | C29                                     | caught: 1 fails                                                                                                                                                                                                                                                                                  |
| F68  | The drawn load drops old copies in a later task                                                                                                                | C29                                     | caught: 1 fails (no moment)                                                                                                                                                                                                                                                                      |
| F69  | `editing` read from the route again, not from `editorRoute` (the reader's seed S4)                                                                             | C29                                     | **not caught**: it differs only until the browser's Back is done, some milliseconds. Covered by reading only                                                                                                                                                                                     |
| F70  | The two guards on `conflict` removed from `flush` and `schedule` (a Save under the dialog is sent on the old versions)                                         | C29                                     | caught: 1 fails (the case before her click; `PUT /api/planner` is sent)                                                                                                                                                                                                                          |
| F71  | As F70, and `reload()` no longer holds the loop (`inFlight`)                                                                                                   | C29                                     | caught: 2 fail                                                                                                                                                                                                                                                                                   |
| F72  | (first design, `6c32c2f`) DEF-068's guard is never released (no release at `hashchange`, `popstate`, `beforeunload` or `pagehide`)                             | C30                                     | caught: 4 fail (both "after an earlier close has landed", the same address, her own Back); 6 since `9f4e7e8` (the two made-up unloads too)                                                                                                                                                       |
| F73  | (first design, `6c32c2f`) The guard is released only at `hashchange`                                                                                           | C30                                     | caught: 1 fails (the same address: no `hashchange` comes)                                                                                                                                                                                                                                        |
| F74  | (first design, `6c32c2f`) No guard (the code before `6c32c2f`, with the `canGoBack` check kept)                                                                | C29, C30                                | caught: 6 fail (the pinned case, the week she chose, two Cancels, two Escapes, the Cancel inside `popstate`, the reload)                                                                                                                                                                         |
| F75  | (first design, `6c32c2f`) The guard is released at every `popstate`, whatever the address                                                                      | C30                                     | caught: 1 fails (the Cancel inside `popstate` goes back from the week)                                                                                                                                                                                                                           |
| F76  | (first design, `6c32c2f`) The route is set in `startTransition` at `hashchange`, so it is drawn after the release                                              | C30                                     | caught: 1 fails (the Cancel at `hashchange` finds the editor and goes back from the week)                                                                                                                                                                                                        |
| F77  | (first design, `6c32c2f`) No `canGoBack` check: `close()` calls `history.back()` on an entry with nothing before it                                            | C30                                     | caught: 1 fails (the first kept entry: the editor stays)                                                                                                                                                                                                                                         |
| F78  | (first design, `6c32c2f`) No release at `beforeunload` or `pagehide`                                                                                           | C30                                     | caught since `9f4e7e8`: 2 fail (those two cases were removed at `e598a2c` with the releases they tested) (the made-up `pagehide` and `beforeunload`). No test has a real unload: in Chromium the Back from a marked entry stays in the document, and Playwright turns the back/forward cache off |
| F79  | No guard: a close never waits and never replaces (second design)                                                                                               | C29, C30                                | caught: 16 fail (both DEF-068 cases of C29; in both branches: two Cancels, two Escapes, the Cancel inside `popstate`, the Cancel at 0.4 s, the close at the landing after a push, the Cancel after the bound, the reload)                                                                        |
| F80  | The guard never opens: a close waits once any Back was started                                                                                                 | C30                                     | caught: 21 fail (every rule 2 case that closes twice, in both branches)                                                                                                                                                                                                                          |
| F81  | The reader's S3: `go` ends the guard                                                                                                                           | C30                                     | caught since `ccd81d7`: 2 fail ("a close at the landing after a push in the task of a Cancel", both branches)                                                                                                                                                                                    |
| F82  | The reader's S5: without the API `canGoBack` is `false`                                                                                                        | C30                                     | caught: 15 fail, all without the API (every close replaces instead of going back)                                                                                                                                                                                                                |
| F83  | The reader's S18: the drawn address is recorded one task late                                                                                                  | C30                                     | caught: 3 fail ("a close after an earlier close has landed", unslowed, both branches; the close at the landing after a push, with the API)                                                                                                                                                       |
| F84  | The reader's S7: the replace path of `close` starts a guard                                                                                                    | C30                                     | **equivalent**: its stamp is on no entry, and the address is drawn after the commit; a close is held only in the same task                                                                                                                                                                       |
| F85  | No bound                                                                                                                                                       | C30                                     | caught: 2 fail ("a Back that never moves the browser", both branches)                                                                                                                                                                                                                            |
| F86  | A bound of 200 ms                                                                                                                                              | C30                                     | **equivalent since `aa130f3`**: past the bound a close on the stamped entry replaces it, and the slow Back still takes one step, so the 0.4 s case ends the same. The bound matters only for the gap until a route is drawn: F95                                                                 |
| F87  | No stamp: "still on the entry it left" is only "nothing was seen since"                                                                                        | C30                                     | not caught alone: a route set by `go` leaves the entry too. Seeded with F89 as F93                                                                                                                                                                                                               |
| F88  | The `popstate` of a landing does not leave the entry                                                                                                           | C30                                     | caught: 2 fail ("Forward to a stamped entry at the same address", both branches)                                                                                                                                                                                                                 |
| F89  | Setting a route does not leave the entry                                                                                                                       | C30                                     | not caught alone: the pushed entry has no stamp. Seeded with F87 as F93                                                                                                                                                                                                                          |
| F90  | No check of the drawn address                                                                                                                                  | C30                                     | caught: 4 fail (the Cancel inside `popstate`, the close at the landing after a push, both branches)                                                                                                                                                                                              |
| F91  | The address recorded at `hashchange`, not after the commit                                                                                                     | C30                                     | **not caught**: it differs only when React puts a commit off (pending effects, the reader's caveat), which no test here can make. Shown by reading                                                                                                                                               |
| F92  | `replace` copies the stamp                                                                                                                                     | C30                                     | **equivalent**: the route that `replace` sets leaves the entry                                                                                                                                                                                                                                   |
| F94  | Past the bound, a close on the stamped entry goes back again (the code of `e598a2c`)                                                                           | C30                                     | caught: 2 fail ("a Cancel after the bound", both branches)                                                                                                                                                                                                                                       |
| F95  | A bound of 0 ms                                                                                                                                                | C30                                     | caught: 4 fail (the Cancel inside `popstate`, the close at the landing after a push, both branches)                                                                                                                                                                                              |
| F93  | F87 and F89 together                                                                                                                                           | C30                                     | caught: 5 fail (the `go` while a Back is out and the Firefox model, both branches; R2-A without the API)                                                                                                                                                                                         |

**A limit of C24, recorded.** Its oracle is the app's own `message.ts`, which
the old and the new version share. A fault inside `message.ts` changes both
sides alike, so C24 cannot see it; `app/src/message.test.ts` covers that
module. C24 sees everything between the stored document and the message:
the move, the store, the screen adapter and the dialog.

## Results

- **Local checks at `99a786f`** (code as at `0aefc2d`): `format:check`,
  `lint`, `typecheck`, `typecheck:app`, `typecheck:api` and `check:pii` exit
  0; `test:unit` 56 files, 1713 passed and 10 skipped (after the planning
  session's round: 57 files, 1716 passed and 12 skipped, the two new skips
  being DEF-060 and DEF-061); `test:e2e` 301 passed
  and 4 skipped, run at `0aefc2d` (at `c2eb144`: 291 passed and 5 skipped).
- **Local checks at `973cde4`** (DEF-068's second design, 2026-12-22):
  `format:check`, `lint`, the three typechecks and `check:pii` exit 0;
  `test:unit` 60 files, 1952 passed and 12 skipped; `test:e2e` 358 passed
  and 5 skipped (the new skip: the first kept entry without the API); C30
  alone: with the Navigation API 21 passed, without it 20 passed and 1
  skipped; the TDD evidence check (`BASE_SHA=f56d0b1`) exit 0, all 26 Red
  rows.
- **Local checks at `f2501bc`** (DEF-068 fixed, 2026-12-22): `format:check`,
  `lint`, the three typechecks and `check:pii` exit 0; `test:unit` 60 files,
  1952 passed and 12 skipped; `test:e2e` 329 passed and 4 skipped (the
  DEF-068 case runs again, and C29 and C30 add 13); the TDD evidence check
  (`BASE_SHA=f56d0b1`) exit 0, all 24 Red rows.
- **Local checks at `35f80f3`** (the code is still `a74c7f6`; 2026-12-21):
  `test:unit` 60 files, 1952 passed and 12 skipped; `test:e2e` 315 passed and
  5 skipped (the new skip is the pinned DEF-068 case).
- **Local checks at `d95cdf5`** (the leftover path of DEF-064 fixed,
  2026-12-21): `test:unit` 60 files, 1952 passed and 12 skipped; `test:e2e` 313 passed and 4 skipped.
- **Local checks at `6ee1110`** (DEF-064 fixed, 2026-12-21): `test:unit` 60
  files, 1952 passed and 12 skipped; `test:e2e` 307 passed and 4 skipped (the
  six new ones are C29).
- **The TDD evidence check** (`scripts/check-tdd-evidence.mjs`, run locally
  with `BASE_SHA=c2eb144` at `99a786f`): exit 0, every Red row fails at its
  commit with its message and passes at the head.
- **`api/[...all].js`** was rebuilt at `fc3536e` (the lock's words moved to
  `shared/`); `build:app` would fail on a stale bundle.
- **Pictures:** no screenshot baseline changed; the visual specs pass with
  the baselines of `main`. The new screens (a failed move, a closed planner,
  the conflict dialog's new text) have no screenshot test, so there is no new
  picture for the owner to approve.
- **The built app** calls `/api/planner/open`, `/api/planner/changes` and
  `PUT`/`DELETE /api/planner`; no file of it saves to `/api/documents` (C13).
- **Found and fixed in this batch:** two devices that add a group at the
  same time give both the same position, and the order of the two then
  followed the server's answer. The screen now orders by position, then by id
  (`cc33179`, `04b5c50`). Not a DEF row: found and fixed before any release.

## Reviews

**The final review** (one reader, the strongest model, of the whole branch at
`bbe7d34`). Every finding, what it could cause, and what was done:

| #   | Severity   | Finding                                                                                                | Done                                                                                                                       |
| --- | ---------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| 1   | high       | A group dialog opened before a load writes its old picture over the loaded data, with no conflict      | Fixed: no load while an editor is open (`setEditing`); C27, F32, F41                                                       |
| 2   | medium     | A load answered before React drew an edit or an import replaces it                                     | Fixed: the reducer ignores a load that an edit or a replacement overtook; the loop takes a load only when it is drawn; C27 |
| 3   | low        | A render that holds both the loop's load and an edit does not send the edit                            | Fixed: any new items count as an edit; C27                                                                                 |
| 4   | medium     | A deletion renumbers the positions of other groups, which gives other devices needless conflicts       | Fixed: a group keeps its position while the order allows it; C27, F37                                                      |
| 5   | low        | An unchanged screen gives new items, so the loop drops a load                                          | Fixed: the same items come back; C27, F38                                                                                  |
| 6   | low        | Reload clears the conflict before its load succeeds; a failed load leaves her with no way to try again | Fixed: the dialog stays until the load succeeds; C27, F35                                                                  |
| 7   | low–medium | The backup of a failed move can be empty or mended without a word                                      | Fixed: the documents as stored, and the screen says so; C26, F39                                                           |
| 8   | low        | A `503` (a locked planner) looks like a network fault; step 11 does not say to stop editing            | Fixed: a "closed" notice that says not to edit; step 11 says it; C23, F36, F40                                             |
| 9   | records    | Step 9's count cannot tell whose account moved                                                         | Fixed: `select user_id …`, compared in the chat only                                                                       |
| 10  | records    | Counts at an older commit; this placeholder; condition 5 claims a proof for version 2 files            | Fixed: counts at the head; this section; condition 5 states its assumption                                                 |
| 11  | low        | The browser oracle reads the server through the screen adapter; `markMoved` has no caller              | Partly: a case reads the raw lesson ids (C27, F42); `markMoved` removed. The other specs still read through the adapter    |

The fixes are a second TDD cycle: Red `6fdd537`, Green `57f8e5f`, the
browser cases `988bbf6` and `d8d8ca4`, Refactor `2489d6b`.

**What stays, from finding 11:** the browser specs compare the server with
the screen through `screenGroupsOf`, so a fault in the adapter that changes
both sides alike is not seen by them. C19 and C20 test the adapter against
today's edit functions, and C24 compares the payment messages with the old
code; the raw-id case covers the lesson ids. Recorded, not a defect.

**Scoped review 1** (a reader on a mid model that had not seen the round;
the diff `bbe7d34..2489d6b` of `app/` and `e2e/`). No high finding.

| #   | Severity | Finding                                                                                               | Done                                                                                                              |
| --- | -------- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 1   | medium   | A load already out when an editor opens still reaches the screen under the editor                     | Fixed: the answer is dropped while an editor is open; the load runs when it closes                                |
| 2   | medium   | Every `503` is shown as "closed, do not edit", though the platform answers `503` for ordinary outages | Fixed: only the lock's own words (`shared/planner/messages.ts`) mean "closed"; any other `503` is a network fault |
| 3   | medium   | The failed-move backup drops a stored template that is not text, without a word                       | Fixed: such a template makes the file the documents as stored                                                     |
| 4   | low      | A Reload whose load fails shows nothing                                                               | Fixed: `reload()` answers whether it loaded; the dialog says the planner could not be loaded                      |
| 5   | low      | An edit undone while the tab is behind leaves it "behind with edits", so it does not load             | Fixed: when nothing is unsent, the tab counts as sent and loads if it is due                                      |
| 6   | low      | Closing an editor runs a load before `observe` sees Done; the load is thrown away                     | Fixed: the load after an editor closes is started a moment later, after `observe`                                 |
| 7   | low      | Positions only grow; two groups added at once share one, and the second is renumbered at a later edit | Recorded, no change: nothing breaks; the renumbered group may meet a needless conflict once                       |
| 8   | low      | A unit title claims more than it checks; the failed-move note has no test                             | Fixed: the title renamed ("… is sent on the old version"); a browser case for the note                            |

The fixes are a third TDD cycle: Red `aa23ffe`, Green `fc3536e`, the browser
case `0b04313`; fault seeding added `8bbf78e`.

**Scoped review 2** (a new reader on a mid model; the diff `2489d6b..bc5598e`
of `app/`, `e2e/`, `server/` and `shared/`). No high or medium finding. All
lie in the save path or the first start, so all were acted on:

| #   | Severity | Finding                                                                                                               | Done                                                                                                                                                                         |
| --- | -------- | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | low      | The failed-move backup throws when an answer leaves the template key out, and that screen must not fail               | Fixed: read with `?.`; C26                                                                                                                                                   |
| 2   | low      | App tells the loop about an open editor in a passive effect: a load could land in the few milliseconds before it runs | Fixed: a layout effect, which runs before any network answer. No test can hold a window of milliseconds; recorded here                                                       |
| 3   | low      | A load that reached the reducer just before an editor opened is still shown                                           | **Not a defect:** React draws the load and the editor in one render, and the editor makes its copy when it mounts, so its copy is the loaded group. Its Red case was removed |
| 4   | low      | A Reload that fails for the session says "check the connection"                                                       | Fixed: `reload()` answers the problem; the dialog has a sentence for each kind                                                                                               |
| 5   | low      | An undo after a lost answer now loads, and shows the edit she undid, because the server holds it                      | Kept, and pinned by a case: the screen shows what the server holds, rather than differing from it without a word                                                             |
| —   | test     | "Done and close in one render" checked nothing after the save                                                         | The case now checks that the load follows her save                                                                                                                           |

The fixes are a fourth TDD cycle: Red `9d9e8ce`, Green `80061cd`, and the
sentences' test `b0307cd`.

**Scoped review 3** (a new reader on a mid model; the diff `bc5598e..4acec6c`
of `app/`). This is the third scoped review, so the stop rule applies: a
finding outside the code of her saves and her first start would only be
recorded. All four are in that code.

| #   | Severity      | Finding                                                                                                                                                                        | Done                                                                                                                                              |
| --- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | medium        | The failed-move screen still throws when an answer leaves out `data` or `settings`, and the error escapes its handler: the download button does nothing, without a word        | Fixed: the loader reads a missing key as a key with no row; one `catch` covers the request and the file; C26                                      |
| 2   | low to medium | Review 2's finding 3 is a defect after all: a click is drawn at once, and a load dispatched from async code is not, so an editor opened between the two copies the old planner | Fixed: a load is dispatched with `flushSync`, so it is drawn in the task it arrives in. The answer "not a defect" above was wrong; corrected here |
| 3   | low           | The layout effect has no test                                                                                                                                                  | Recorded: this project has no React render tests, and neither the layout effect nor `flushSync` can be tested without one. Not verified by a test |
| 4   | low           | The comment on `setEditing` assumes the provider's effect always runs before the microtask; after the Back button it may not                                                   | Fixed: the comment says what happens then: one load is started and thrown away, and Done is sent. One request wasted, nothing lost                |

The fixes are a fifth cycle: Red `1fe621a`, Green `0aefc2d`.

**The last reading** (a new reader on a mid model; the diff
`4acec6c..0aefc2d` of `app/`). No defect. It traced every path to a load's
dispatch: each passes an `await` first, so `flushSync` never runs inside a
render or an effect. One design note, recorded and not changed: an answer
of `GET /api/documents` with no `data` key now gives a backup of an empty
planner on the failed-move screen, with no warning. The server always
sends the key (`null` when there is no row), so only a broken answer could
do it.

**Not verified by a test** (recorded): App's layout effect and the
`flushSync` of loads close windows of a few milliseconds; this project has
no React render tests that could hold one.

**The fresh reader of the DEF-068 fix at `0056846`** (2026-12-22): "merge
after small changes". Rule 1 held; rule 2 was broken in two reproduced
sequences (R2-A, R2-D), both regressions against the old hook. Acted on in
one more round: a guard read when `close()` is called (`7fd12d4`, `e598a2c`,
`373dd4e`), recorded in "DEF-068, fixed before the switch". A scoped re-read
of that round by a fresh reader comes next; no reader has seen it yet.

## The planning session's round (records and tests only)

An independent reader of the planning session (Opus, read only, head
`4655348`) and the planning session's own check found the items below. This
round changed no non-test file of the app, the server or `shared/`.

- **A. A group saved twice after a replacement on another device:
  reproduced.** DEF-059 (medium; priority high, proposed). Two devices on
  PGlite (C28): after an import with new ids, or an Undo, "Keep this screen"
  on the other device saves the old group again beside its copy, each with
  its own dates; in the `group-deleted` case the old group also carries the
  new date. The wanted result is TBD, the owner's decision; the design's
  "Two devices" table now names the case as open.
- **B. The first dates in a new month also change the group: recorded, not
  fixed.** `commitSelection` in `app/src/schedule.ts` writes a month row for
  every month with dates, so the group's `months` gets a new key and a group
  change goes with the lesson creates. Dates added on one device and a name
  or price change of the same group on another then meet a `newer` group
  conflict, and "Keep mine" sends her whole group back (the other device's
  price is reverted). Not a DEF row: the design says so. "A month price
  belongs to its group and shares the version of the group. Two devices that
  price two months of one group at the same time get a conflict"; a month row
  is how a month's price is held (the move keeps it, `refusalsOf` asks for
  it), and row 1 of "Two devices" says "Keep mine" replaces the whole item.
  She sees the dialog, which names the group. Measured on PGlite: a date in a
  month that has dates sends one `lesson` change; a date in a new month sends
  a `group` change too.
- **C1. An Undo made while the import is out goes as item changes:** DEF-060
  (low), `flush` in `app/src/planner-save-loop.ts`; pinned, skipped.
- **C2. Every `409` of `PUT` reads as "another device saved":** DEF-061 (low),
  `sendReplacement` in `app/src/planner-save-loop.ts`; pinned, skipped.
- **C3. The Undo offer lasts for the life of the page:** DEF-062 (medium),
  `undoMemory` and `undoImport` in `app/src/App.tsx`. No record of it
  existed; it is older than 8.6b. No test: the wanted result is not decided.
- **C4. The confirm of a version 1 backup file does not say that fields the
  old file cannot hold are reset; the CSV confirm does: recorded, not
  fixed.** `importBackup` in `app/src/App.tsx`, with `importPreview`. Not a
  defect today: no screen writes a lesson time, a status or participants
  yet. It matters once a later batch writes those fields; that batch adds the
  sentence.
- **D.** DEF-052 to DEF-055 said "only tests use these modules (C13)", which
  the switch made false. Each now says what it rests on: no action writes
  `movedTo` or gives a lesson that keeps its id another day (C20).
- **E.** The release-day list below: walked once for each account, the
  checks at the first `open`, and no import or Undo with another device open.
- **F.** Findings that become real only when a later batch writes a status, a
  time or `earned`: the planning session posts them on the issues of those
  batches. Not in this pull request.
- **G. Found after this round, on 2026-12-21: an editor under the conflict
  dialog kept old values. Fixed here, in two cycles.** DEF-064 (medium, proposed):
  `onUseSaved` and `onReload` in `app/src/App.tsx`. She saved a group, opened
  its form again before the answer, and the answer was a conflict. She took
  the saved version, the form still showed her old values, and its Save wrote
  them over the other device's change without a question. Reproduced in the
  browser on this branch at `9437352`. Fixed first in batch 8.6c; moved here
  on the owner's decision (Red `a77b7e7`, Green `6ee1110`). The fresh reader
  of `397d9a1` reproduced a path the fix left: an editor opened while a
  Reload's load was out kept its old copy (Red `aeb7918`, Green `a74c7f6`).
  See "DEF-064, fixed after the reviews".
- **H. Found on 2026-12-21, in the second review of 8.6c: an import is built
  from the render before its file was read.** DEF-065 (medium, proposed):
  `importCsv` and `importBackup` in `app/src/App.tsx`. If a load is drawn
  while the file is read, the CSV import writes the old template over the
  other device's, and the Undo of either import holds the planner from before
  the load. Older than 8.6b, so it is here too. Not fixed here: **fixed in
  batch 8.6c**, on its branch, where the test is too. Until 8.6c is live: do
  not import a file while another device is open.

## DEF-064, fixed after the reviews

**Decided by the owner on 2026-12-21, in chat: "Fix 064 first".** The fix
moved from the branch of batch 8.6c into this pull request (recorded on
[#124](https://github.com/denysLystopadskyy/lesson-planner/issues/124#issuecomment-7926645745)).

**The code of this pull request changed after its reviews.** The reviews and
the planning session's round above end at `a8c3d69`. The Green commits
`6ee1110` and `a74c7f6` are later. On the branch of 8.6c, two review rounds
led to the first form of this code; its last form there came after the
second of them.

**The fresh review of `c729258..397d9a1`** (a new reader, 2026-12-21).
Verdict: "merge after small changes".

| #   | Finding                                                                                                                                                                                                                                     | Done                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| 1   | A leftover path, reproduced: after Reload she goes Forward to `#/template` while the load is out; the editor opens again with the refused import's text, stays when the load is drawn, and its Save writes over the other device's template | Fixed, the seventh cycle: Red `aeb7918`, Green `a74c7f6`; F64, F65, F68 |
| 2   | A Reload that fails closes the editor and loses what she typed, though nothing was replaced                                                                                                                                                 | Fixed by the same change: a failed load closes nothing (C29)            |
| 3   | Nothing covers the guard `if (editing)` in `dropOldCopies`                                                                                                                                                                                  | A case in `d95cdf5`; F66                                                |
| 4   | The Reload case was in the describe of C6, so `-g "C29"` did not select it                                                                                                                                                                  | Moved under a describe of C29 with its own technique (`d95cdf5`)        |
| 5   | Two titles claimed a Save that their tests never press                                                                                                                                                                                      | Renamed by what they check (`d95cdf5`)                                  |

The reader also corrected two sentences of this section; they are rewritten
below.

- [x] The fresh review of `c729258..397d9a1` is done.
- [x] The scoped re-read of `397d9a1..043e259` is done.

**The scoped re-read of `397d9a1..043e259`** (a new reader, 2026-12-21).
Verdict: "merge after small changes". The hole is closed as a class, nothing
writes an old copy to the server, and no app code needs to change.

| #   | Finding                                                                                                                                                                                                                                                                                                                                                                            | Done                                                                                                                                                                                                                                 |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Two Backs: an editor on an entry the app pushed, a Reload whose load is out, and she cancels. `close()` calls `history.back()`; until `hashchange` the route is still the editor, so `editing` is true; the load is drawn in that gap, the drop calls `close()` again, and a second Back follows. Reproduced only with `history.back` slowed to 300 ms: she ended on `about:blank` | DEF-068 (low). Pinned with `test.fixme` (`9fe546c`); fixed in this batch by the owner's decision of 2026-12-22 (first at `6c32c2f`; after the fresh reader of `0056846`, again at `e598a2c`; see "DEF-068, fixed before the switch") |
| 2   | Sentences of the records that the tests do not support                                                                                                                                                                                                                                                                                                                             | Rewritten: the DEF-064 row, "Covered by reading only", the known limits, the row of F65, `state-management.md`, the DEF-067 row                                                                                                      |
| 3   | No Reload case checks the address after the drop; with the `close()` of the layout effect removed, only one case failed                                                                                                                                                                                                                                                            | Two Reload cases check it (`93432c4`); proven once by taking that `close()` out                                                                                                                                                      |

**What she can do while the Reload dialog is up** (the reader's question,
which no one had run). An editor opened over the dialog, from its address,
sits on top of it and works. The reader typed and pressed Save in the template
editor and a group's form, each before her click on Reload and while the load
was out (four cases): the change is dropped. No request except
`POST /api/planner/open` went out, the server kept the other device's values,
and an open group form was dropped at the load. This holds from the refusal
on. C29 has two of the four (the template editor, before and while the load
is out; `220f62c`). What it costs her: a Save pressed there vanishes without a
word. The indicator reads "Changed on another device", and the dialog does not
say that her text is lost.

**Eight seeds of the reader:** all caught, with two notes. The two `.then()`
seeds were never caught by the failed-Reload test, because such a drop runs
only on success: one was caught by the Forward case and "no moment", the other
(a drop one render after the load, through a flag) by "no moment" only, and
there the Forward case passed for the wrong reason. My F65 was built as an
addition to the render's drop, which is why its row had said something else;
F65b and F65c are the two seeds rebuilt as the reader built them.

**This last round changed no code under `app/`, `server/`, `shared/`, `api/`
or `db/`.** The orchestrating session reads it instead of a third reader.

**What changed.** One non-test file, `app/src/App.tsx`. Both choices that
replace the screen drop every old copy: an open payment message and an open
editor (a group's form, the calendar, a new group, the template). What she
typed there and did not save is lost; the dialog does not say so. **Keep
this screen** drops nothing: her screen stays.

- **Use the saved version** replaces the screen at her click, so
  `dropOldCopies` runs there, in the same render as the new values.
- **Reload** replaces the screen when its load is drawn. So it is not her
  click that drops the old copies: `App` keeps the last conflict it drew, and
  the first render without the refused replacement's conflict calls
  `dropOldCopies`. Only a drawn load (`remote/loaded`) ends that conflict;
  "Keep this screen" and "Use the saved version" do nothing to it. The state
  is set during render, as `rememberedMonday` is, so React draws the loaded
  planner and the closed editor in one commit. An editor opened while the
  load was out, in any way (Forward, Back, a typed address), is dropped there
  too.
- **A Reload whose load fails** draws nothing, so it drops nothing: the editor
  under the dialog keeps what she typed, and the dialog stays.

**Why not only `close()`.** `close` is the browser's Back, and the route
changes in a later task. For some milliseconds the old form would stand with
no dialog over it, and its Save would work. So `dropOldCopies` marks the
route as dropped, and the editor goes in that render. A layout effect then
closes the dropped route, because a render must not change the browser's
history.

**The callers of the forced load.** `load(true)` has one caller, `reload()`
in `app/src/planner-save-loop.ts`, and `reload()` has one, `onReload` in
`App`. Both other loads are `load(false)`: they wait while `editing` is true,
and the reducer drops one that an edit overtook.

**A route is compared as an object.** Checked on this branch: every editor
route is a new object. `go` gets a new literal for each editor (`newGroup`,
`template`, `group`), `replace` gets one for a saved new group, and
`parseRoute` makes a new one for each editor. `go(MAIN)` (the week view's
"This week") passes the shared constant `MAIN`, and `parseRoute` returns it
for any address it does not know; `MAIN` is not an editor. So the same group
opened again is another route, and its form shows (C29, F61).

**The load that waits for an editor.** While an editor is open, no load
reaches the screen (C27).

- **What the tests show:** no load before her choice, one after it; the
  answer is not drawn while a form she opened next is open, and it is drawn
  when she closes that form (C29).
- **What only reading shows:** `editing` ends in the same render as the
  editor, because it is read from `editorRoute`. Read from `route` again
  (F69), it would end when the Back is done, some milliseconds later, and
  every test still passes. `App` tells the save loop in a layout effect after
  that render, and only then can the load that waited start.

**Reload can be reached here** with an editor open: after her own import
was refused (C29). The other way to a Reload, "Replaced on another device",
exists only in batch 8.6c, which owes this cycle's change when it is brought
onto this branch.

**Covered by reading only, not by a test:** Reload with the calendar open, and
the form of a new group. Reload with a group's form open is tested: the
payment-message case of Reload checks that `#groupModal` is gone, because the
message was opened from the group's card. All of them use the same function
and the same condition as the tested cases.

**Known limits, recorded:**

- An editor opened over the conflict dialog (from its address, while the
  load is out or before her click on Reload) is drawn over the dialog,
  because it calls `showModal()` later, and she can use it. If she presses its
  Save, the change is dropped: the save loop sends nothing while the conflict
  is open, and nothing after the load on the new versions. This was run by the
  reader and is tested (`220f62c`); it holds from the refusal on. What it
  costs her: her text vanishes without a word.
- DEF-068 (low): fixed in this batch, see the next section.
- DEF-067 (medium, proposed; the wanted result is the owner's decision): a
  payment message whose group's form was closed with the browser's Back stays
  open while an ordinary load is drawn, with the old prices. Not caused by this change; it is older. Seen in the browser on
  2026-12-21 at `d95cdf5` (a scratch test, not kept).

## DEF-068, fixed before the switch

**The decision.** The owner decided on 2026-12-22 that DEF-068 is fixed in
this pull request, before the switch (issue #124, comment 7940407801).

**Two rules.** 1. A `close()` made while a Back that `close()` started has
not landed starts no other Back. "Landed" means: the route of the entry the
Back arrived on is set. 2. No `close()` is swallowed when no Back is out.
Rule 2 matters more: a guard that is not released kills every Cancel, Save
and Escape.

**Where the fix goes: the hook (`useHashRoute.ts`), not the drop path of
`App.tsx`.** The gap is older than DEF-064: two fast Cancels or Escapes reach
it with no drop (C30 shows both). A fix in the drop path would leave them.
What changes for the callers of `close` (`App.tsx` lines 209, 416, 481, 512,
575, 638, 695, 717, 719): a second call while its Back is out does nothing,
and on an entry with nothing before it `close()` now replaces the entry with the main page, as it does for a dialog that was the entry point, where the browser has the Navigation API. Nothing else: `go`, `replace` and the route are as before; the route is still set only by `go`, `replace`, `close` and `hashchange`, so one entry still gives one route object, which the drop
of `App.tsx` needs.

**The first design, and its review.** At `6c32c2f` a ref was set by
`close()` and cleared by events (`hashchange`; `popstate` at the address it
left; `beforeunload`; `pagehide`), with a table of nine endings. **The fresh
reader of `0056846`** (2026-12-22): "merge after small changes". Rule 1 held
in every sequence the reader tried; rule 2 was broken in two reproduced
sequences, both regressions against the old hook:

- **R2-A.** Without the Navigation API (Firefox 146.0.1 has none), the
  oldest kept entry is a marked `#/account`. "Back to the planner" does
  nothing, as before; then Edit Template, and its Cancel is swallowed until
  her next Back or Forward. This page said "each `close()` it swallows would
  also have done nothing": that was false.
- **R2-D.** In one task, Cancel and the account button: the Back lands on
  the first `#/account` with `popstate` only, at another address than the one
  it left, and nothing cleared the ref. Both later "Back to the planner" were
  swallowed.
- Also found: Firefox 146 cancels a Back when `pushState` runs in the same
  task, and no event comes (so ending g was incomplete); WebKit 26.0 kept 100
  entries, not 50; the case "a Cancel at the `hashchange`" clicked nothing;
  the replace path was caught by one C29 case only; React draws a discrete
  update in a microtask, except while commit effects are pending.

The root: **the guard failed closed.** Once set, it stayed on until one of a
list of events came, and the list was wrong twice (the registry's sketch,
then the table of nine endings).

**The design now (`e598a2c`): read when `close()` is called.** `close()`
stamps the entry it leaves (`replaceState` with the mark and a fresh
`crypto.randomUUID()`) just before `history.back()`, and keeps the stamp and
the time. A later `close()` does nothing only while all of this holds:

1. that Back is younger than `BACK_BOUND_MS`, 1 s;
2. and either the browser is still on the entry it left (the current state
   carries that stamp, and no landing (`popstate`) and no route set since has
   moved away from it), or the address is not the one whose route was last
   drawn (recorded in a layout effect after each commit).

The events only open the guard sooner; none has to come for a close to work. **After the bound** (`aa130f3`), a close on the entry that the earlier Back has still not moved off replaces the entry instead of going back: a Back that slow may still land, and a second Back would be a second step.

**Why the guard cannot stay on with no Back out.** It rests on the bound. Each condition is read from the page at the moment of the call, and each can only let a close through; the first one, the time, ends one second after the close that started the Back, whatever the page shows. The rest is a second defense, not the proof: F87 shows that no test needs the stamp alone. The stamp is written only on the entry a close leaves, it is unique
across reloads, and a push writes none, so the current entry carries it only
when the browser has not moved off that entry, or has come back to it, which
`popstate` and every route set mark as left. The drawn address differs from
the address only until the route of that address is drawn. And whatever the
page shows, the first condition ends one second after the close that started
the Back. So the guard holds a close for at most one second, and only after a
close of its own; no event that fails to come can keep it on.

**The answers to the five questions of the planning session.**

1. **A guard tied to the entry being left** meets rule 2 with no list of
   releases: once the browser is off the stamped entry, a close works. It
   still needs two things. The gap between `popstate` and `hashchange`, where
   the browser is on the new entry and the route is still the old one: the
   drawn address covers it (C30 "a Cancel inside `popstate`", F90). And a Back
   that never moves the browser, or Forward back to the stamped entry: the
   bound covers the first, `popstate` and the route set the second.
2. **No release by event is needed.** `popstate` and a route set only open
   the guard sooner. When no event comes at all (Firefox's cancelled Back,
   probe f), the stamp is not on the pushed entry, so a close works at once
   (C30 "after a Back that did nothing and a push", modelled; the probe in
   Firefox 146.0.1).
3. **The bound is 1 s, and it no longer decides rule 1.** A Back in the same document lands in about 1 ms
   (Chromium, the probe); the tests slow it to 300 ms and 700 ms, and a close
   0.4 s into the 0.7 s Back is still held (C30; at `e598a2c` F86, a bound of 200 ms, failed it). The
   bound is the longest she waits after a close whose Back did nothing. At `e598a2c` a close past it started a Back again: with a Back slowed to 1.5 s and a second Cancel after 1.2 s she left the app (`about:blank`), with and without the API. That run became the Red case `35ad645`; since `aa130f3` such a close replaces the entry, so the bound now decides only how long a Back that did nothing holds a click.
4. **Entries of the live version** keep `{ pushedByApp: true }`, and a push
   still writes that shape, so `close()` goes back from them as before. It
   stamps such an entry only when it leaves it. Two old marked entries on top
   of each other: the close on the upper one stamps it and goes back; the
   lower one has no stamp, so a close there works at once (C30 "the same
   address twice" shows it for two new entries, which have the same shape).
5. **`App.tsx` keeps one route object per entry.** The route is set only by
   `go`, `replace`, `close` and `hashchange`, as before; the stamp is a
   `replaceState` without a route, and `popstate` sets no route. `App.tsx` is
   not changed.

**Every ending of a started Back, and why a close works or waits:**

| Ending of a started Back                                                                                         | What a later `close()` reads                                                                                                                                              | Shown by                                                                                                                           |
| ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| a. It lands and the address changes                                                                              | the entry has no stamp; the route of the address is drawn after its commit: it works                                                                                      | C30, both branches: "after an earlier close has landed" (F80, F83)                                                                 |
| b. It lands on an entry with the same address (no `hashchange`; the account button pushes `#/account` twice)     | no stamp, and the address equals the drawn one: it works                                                                                                                  | C30 "the same address twice", "Forward to a stamped entry at the same address" (F88)                                               |
| c. Her own Back or Forward while it is out, or Forward back to the stamped entry                                 | as a or b; back on the stamped entry, `popstate` marked it as left                                                                                                        | C30 "her own Back", "Forward to the stamped entry" (F80)                                                                           |
| d. The hook unmounts                                                                                             | the refs go with the component; `App` unmounts only with the page (`RemoteGate`'s `open` is never left)                                                                   | reading                                                                                                                            |
| e1. No entry before (the browser drops old entries; Chromium keeps 50, WebKit 26.0 kept 100)                     | with the API: no Back starts, the entry is replaced; without it: `history.back()` does nothing, a close is held at most 1 s, then it replaces the entry (since `aa130f3`) | C30 "the first kept entry" (with the API), R2-A (without; F93), "a Back that never moves the browser" (F85)                        |
| e2. A Back to another document: the page unloads, or she cancels the warning                                     | unloaded: the refs are gone; cancelled: held at most 1 s, then the entry is replaced                                                                                      | C30 "a Back that never moves the browser" (F85); a real unload by reading                                                          |
| e3. The page goes into the back/forward cache and comes back                                                     | held at most 1 s after the close, then the entry is replaced; she comes back later than that, as a rule                                                                   | reading; Playwright turns that cache off                                                                                           |
| f. The gap between `popstate` and `hashchange`, and until the route is drawn                                     | the address differs from the drawn one: held                                                                                                                              | C30 "a Cancel inside `popstate`" (F90); at `hashchange` the editor is already gone (C30); a commit put off by React: reading (F91) |
| g. `go` or `replace` while it is out (R2-D; Firefox cancels the Back for a push in the same task, with no event) | the pushed entry has no stamp, and the route set leaves the entry; after its commit the address is drawn: it works                                                        | C30 R2-D, "a `go` while a Back is out", "a Back that did nothing and a push" (F93); the plain-page probe in three engines          |

**Known limits, recorded:**

- **Rule 2 is broken by design for up to a second.** After a close whose
  Back did nothing (no entry before it without the API, a cancelled Back to
  another document), a close on the same entry is held for up to 1 s, with
  no Back out. After that second it replaces the entry.
- **A `go` while a Back is out, and then a close, starts a second Back.**
  Chosen: at the call, a Back that Firefox cancelled for the push cannot be
  told apart from one that is still out, and holding the close would be the
  R2-D break of rule 2. The real order, on a plain page (2026-12-22):
  `close()`, `go`, `close()` in one task ends on the entry of the first
  dialog in Chromium 145, Firefox 146.0.1 and WebKit 26.0, so the editor she
  cancelled comes back, and she is still in the app. The C30 case with the
  slowed Back ends on her first entry, because there the Backs start late.
- **The order in ending c.** If her own Back lands first and the Back of the
  close is still queued, a close in that moment is not held and starts
  another Back. The slowed Back of the tests delays the call, not the
  traversal, so the tests cannot show the real order.
- **What was run where.** The hook and every test ran in Chromium only. The
  mechanism (the stamp, the drawn address, the bound) ran on a plain page,
  without React, in Chromium 145, Firefox 146.0.1 and WebKit 26.0: two closes
  start one Back, a close in the `popstate` gap is held, and after R2-D and at
  one address the next close works. In Firefox that next close went back to
  the template entry, because Firefox had dropped the Cancel's Back. Which
  browser versions have the Navigation API is from documentation, not run.
- **Found on the way, not changed:** an import's own `close()` (`App.tsx`
  lines 416 and 481) goes back from a week the app pushed. And the account
  button pushes `#/account` again in the account view, so leaving it takes
  two clicks. Both are older than this batch; they are follow-ups for the
  owner.

## Release-day list

In this order, on the day 8.6b merges. Every Neon write needs the owner's yes
in the chat, asked for that write. The exception is step 4 by the workflow:
the owner's approval of the run in GitHub is the yes for the branch it makes
and deletes (and for the snapshot of step 5, when the run says `yes`).

1. **#101 is set: done on 2026-12-21.** The history, all on 2026-12-21:
   - At 16:12 UTC the planning session set classic branch protection on
     `main` through GitHub's API, on the owner's word "bind everyone", with
     two required checks, `checks` and `tdd-evidence`. Evidence on issue
     [#101](https://github.com/denysLystopadskyy/lesson-planner/issues/101#issuecomment-7918563205).
   - **Decided by the owner on 2026-12-21, in chat: "Checks only".** At 16:37
     UTC the planning session changed the rule and read it back with
     `gh api repos/denysLystopadskyy/lesson-planner/branches/main/protection`.
     **One** required check, `checks`, accepted only from GitHub Actions;
     administrators stay bound; no review is required; a pull request need
     not be up to date with `main`. `tdd-evidence` is **not** required (it
     was from 16:12 to 16:37 UTC); the planning session reads it before every
     merge. Evidence on issue
     [#101](https://github.com/denysLystopadskyy/lesson-planner/issues/101#issuecomment-7919318164).
   - So a revert pull request merges when its `checks` job is green, which
     takes one CI run (step 11).
   - **Not shown:** no revert pull request and no pull request with a red job
     was tried. Seen right after the first change: pull request #164, with a
     running `checks` job, became "blocked", and this pull request stayed
     "clean".
   - It was not set when read on 2026-12-19.
2. **8.6a works on production with a signed-in save: done on 2026-12-21.**
   With 8.6a live, this is the only evidence that the changed old routes
   save; the planning session's other reads stop at the token check. The
   evidence is on issue
   [#124](https://github.com/denysLystopadskyy/lesson-planner/issues/124).
   - **How:** the planning session did it in the built-in browser pane of the
     Claude desktop app, where the owner had signed in with Google by hand,
     and on the owner's word for this step. Production was on `c2eb144`;
     `POST /api/planner/open` answered `404`.
   - **An edit:** one free day ticked in a later month and saved.
     `PUT /api/documents/data` answered `200`, the indicator showed "Saved",
     and the card showed one more planned lesson, also after a reload.
   - **The edit taken back:** the same day unticked and saved: `200`, and the
     first number was back after a reload.
   - **Neon, before and after:** the owner's `data` document changed at
     13:12:37 UTC and has 2 more versions (8, was 6); its hash after equals
     its hash before. The other account's documents kept their hashes and
     their times of 2026-12-09. `planners` holds 0 rows.
   - The same read showed that the owner's `data` document had already
     changed on 2026-12-19 at 20:39 UTC, after 8.6a went live at 15:52 UTC.
     So the step had passed once before, by the owner's own hand.
   - **Not covered:** the teacher's account, and anything after the switch.
   - **How signed-in checks are done:** on 2026-12-21 the owner tried to sign
     in by hand in a browser started by Playwright, and Google refused it. So
     a session does the signed-in checks of the owner's account on production
     in that built-in pane, each write on the owner's word.
3. **Two read-only checks on production** (Neon `run_sql`). Read early by the
   planning session on 2026-12-19 at 17:58 UTC: all six rows of
   `count-limit-breaks.sql` are 0, and no account counts as moved. **Read
   again on the day.**
   - the limit count, `db/runbooks/count-limit-breaks.sql`: all six rows
     must be 0 (a value over a limit makes her move fail);
   - **no account counts as moved:**
     `select count(*) from planners where moved_at is not null` must be 0. A
     `moved_at` set before the switch would shut her out of the live app.
4. **The rehearsal, by the workflow "Rehearse the move"** (batch 8.6d; the
   owner starts and approves the run). The owner does all three: starts it,
   approves it, and re-runs it if it must run again.
   **A session never starts, approves or re-runs this workflow**
   (`.claude/context/security-auth.md`); it prepares the owner's steps and
   reads the result afterwards.
   - **Entry conditions.** Both must hold before the owner starts the run. The
     second is met; the first is read again on the day.
     1. **The environment, read by the planning session on the day** (GitHub's
        settings of the repository, a read): `neon-rehearsal` lists a **branch
        policy for `main` only**, **one required reviewer**, and **no
        administrators' bypass**. If one of the three is missing, the run does
        not start until the owner has set it. **Dated facts:**
        - The branch policy was still missing when read on 2026-12-21 at 16:10
          UTC (after the first trial run; `deployment_branch_policy` was `null`).
        - **It is set.** On 2026-12-21 at 16:31 UTC the planning session set it
          through GitHub's API, on the owner's word "Set the rule", and read it
          back: custom branch policies on; exactly one policy, `main` (a
          branch); one required reviewer, the owner; no administrators'
          bypass; one secret, `NEON_REHEARSAL_PROJECT_ID`. Evidence on issue
          [#124](https://github.com/denysLystopadskyy/lesson-planner/issues/124#issuecomment-7919146527).
          **Not shown:** that GitHub refuses a run from another branch.
     2. **A second trial run by the owner has passed: met on 2026-12-21.** Run
        50854536989 (below), with the stricter first check of batch 8.6e
        ([page](p8-06e-environment-branch-rule.md), merged on 2026-12-21 at
        16:45 UTC as #164). That check refuses a run when administrators can
        bypass the environment's rules, or when the environment is not limited
        to the branch `main`; before 8.6e it looked only at the reviewer. It
        passed on the real setup, so the job's own token gets
        `can_admins_bypass`, a field that GitHub's documentation does not
        list, and can read the list of branch policies. **Not shown:** that
        the check refuses a wrong setup on GitHub (the unit tests cover the
        refusals).
   - **Run it:** Actions → Rehearse the move → Run workflow, from `main`,
     with **ref** = the branch of this pull request, **sha** = its head
     commit (all 40 digits, read from the pull request page on the day; this
     page holds no sha) and **snapshot** = `yes` or `no`, as step 5 says; read
     step 5 before you start the run. Approve the run
     when GitHub asks. The run checks that the branch is at that commit,
     makes a Neon branch of production with a password of its own, runs
     `scripts/rehearse-move.mts --on-a-branch` on it in a container (the
     endpoint ids of production and of the branch read from the Neon API),
     then runs `return-to-documents.sql` and `reopen-after-return.sql`
     through psql on one account the rehearsal moved and reads back
     `moved_at` and `locked` after each, and deletes the branch, also when a
     step failed. The owner's approval of the run is the yes for the Neon
     branch it makes and deletes.
   - **It passes only when** the log says "Rehearsal: N of N accounts
     equal." (N = the accounts of step 6), the first runbook line says
     "moved_at is empty: yes; locked: yes", the second "moved_at is empty:
     yes; locked: no", and "The Neon branch of this run was deleted."
     Afterwards the Neon branch list holds no `rehearsal/…` branch, and the
     live app's `/api/health` still says `db: ok` (the password reset
     touched the branch only).
   - **The key:** before the run, make a new Neon API key, the narrowest the
     console offers, and save it as the environment secret
     `NEON_REHEARSAL_API_KEY` (8.6d page, "The owner's setup", step 4). After
     the last run of the day, look at the Neon branch list, then revoke the
     key in Neon and delete the environment secret (same page, step 5). The
     environment should hold no key between runs. **Dated fact:** when read on
     2026-12-21 at 17:12 UTC, after the second trial run, it still held
     `NEON_REHEARSAL_API_KEY` (set at 17:09:38 UTC). Revoking that key and
     deleting the secret were the owner's open steps; **not verified** as done
     ([#124](https://github.com/denysLystopadskyy/lesson-planner/issues/124#issuecomment-7920311524)).
   - **Decided by the owner on 2026-12-21, in chat: "Workflow replaces".**
     The run of the workflow replaces the by-hand run of the two return
     runbooks in the Neon SQL editor. The by-hand way stays only as the
     fallback for a day when the workflow cannot run (below). **The known
     rest of the risk:** the two files have run whole, as text, through psql
     on a Neon copy of production (both trial runs); they have never run in the
     Neon SQL editor, where the way back of step 11 would run them. Source:
     [issue #124](https://github.com/denysLystopadskyy/lesson-planner/issues/124#issuecomment-7918564181).
   - **The first trial run (done on 2026-12-21).** Run 50836724478, from `main`
     at `583852f` (batch 8.6d), snapshot `no`, started and approved by the
     owner, green; the planning session read the result afterwards (reads
     only). The full result is on issue
     [#124](https://github.com/denysLystopadskyy/lesson-planner/issues/124#issuecomment-7917921049).
     - **It showed:** the first check passed; both images were pulled and the
       install and the rehearsal ran in their containers; Neon accepted
       `expires_at`; the log said "Rehearsal: 2 of 2 accounts equal.", both
       runbook lines (locked: yes, then locked: no) and "The Neon branch of
       this run was deleted."; the branch list held no `rehearsal/…` branch
       afterwards; production's only role kept its `updated_at` of
       2026-09-17, and `/api/health` answered `db: ok` after production's
       compute started again. So the password reset left production alone.
     - **It did not show:** the snapshot step (skipped; the second trial run
       has it); that Neon **honours** the expiry (the branch lived 34
       seconds); a cancel, a time-out or a kill with no signal; whether
       GitHub's approval dialog shows the run's inputs; the other lines of
       "Not verified by anyone" on the 8.6d page that a green run cannot show.
       The trial also did not show that the branch policy works, because the
       policy was missing then. It ran with the first check of 8.6d.
     - **After this trial (2026-12-21):** the owner says its key is
       revoked in the Neon console; a session cannot see that, so it is not
       verified by a read. The environment secret `NEON_REHEARSAL_API_KEY` is
       deleted: the environment listed one secret,
       `NEON_REHEARSAL_PROJECT_ID`, when read at 16:10 UTC (the second trial
       run set a new one). The branch policy
       for `main` was still missing at that time; it was set at 16:31 UTC (entry
       condition 1).
   - **The second trial run (done on 2026-12-21).** Run 50854536989, from
     `main` at `3a4518b` (batch 8.6e), snapshot `yes`, started and approved by
     the owner, green, from 17:10:04 to 17:11:04 UTC; the planning session read
     the result afterwards (reads only). The full result is on issue
     [#124](https://github.com/denysLystopadskyy/lesson-planner/issues/124#issuecomment-7920311524).
     - **It showed:** the stricter first check passes on the real setup (entry
       condition 2); the rehearsal as in the first trial ("Rehearsal: 2 of 2
       accounts equal.", both runbook lines, the branch deleted, no
       `rehearsal/…` branch left); **the snapshot step works** (step 5);
       production's only role kept its `updated_at` of 2026-09-17, and
       `/api/health` answered `db: ok`.
     - **It did not show:** that GitHub refuses a run of an edited workflow
       file from another branch; that the first check refuses a wrong setup
       on GitHub; a cancel, a time-out or a kill with no signal; that Neon
       honours the expiry (this branch lived 30 seconds).
   - **If the workflow cannot run: the by-hand way (the fallback only).**
     Use it only on a day when the workflow cannot run. It is the way of
     this page before batch 8.6d; since the owner's decision it does not run
     in addition to the workflow.
     - **A Neon branch of production** (owner's yes), then on it, in this
       order:
       - **the rehearsal.** Read production's endpoint id first (Neon
         `list_branch_computes`, a read). The owner runs, in a terminal where
         `env | grep ^PG` shows nothing: `read -rs REHEARSAL_DATABASE_URL`
         (paste the branch's connection string alone, then Enter),
         `export REHEARSAL_DATABASE_URL`, then
         `REHEARSAL_PRODUCTION_ENDPOINT=ep-… REHEARSAL_BRANCH_ENDPOINT=ep-… npx tsx scripts/rehearse-move.mts --on-a-branch`,
         with the endpoint ids of production and of the branch, written
         without `-pooler`. The guard refuses a space, `-pooler`, and a
         server that does not answer as Neon. Run it once per branch. Every
         line must say "equal". The rehearsal itself runs
         `return-to-documents.sql` and `reopen-after-return.sql` on each
         account (8.6a), compared by hash.
       - **both return runbooks once more, by hand, in the Neon SQL editor
         of the branch** (condition 2): `db/runbooks/return-to-documents.sql`
         for one account that the rehearsal moved again, then
         `reopen-after-return.sql`; read back `moved_at` and `locked` after
         each. This shows that the files run in the editor the way-back step
         11 uses.
       - Then delete the branch (owner's yes).
5. **One Neon snapshot of production.** The snapshot is part of the run of
   step 4. **One exists already:** `before-the-switch-2026-12-21`, of the
   production branch, taken by the second trial run at 17:10:15 UTC on
   2026-12-21 ([#124](https://github.com/denysLystopadskyy/lesson-planner/issues/124#issuecomment-7920311524)).
   It is the only manual one, and the Free plan allows one. The planning
   session advises to keep it until release day.
   - **On release day, before step 4 starts,** the planning session reads
     whether production changed since 17:10:15 UTC on 2026-12-21 (read only).
     - **Not changed:** this snapshot is the one before the switch. The run of
       step 4 uses **snapshot** = `no`.
     - **Changed:** the owner has this snapshot deleted first (a Neon write,
       the owner's yes in the chat), and the run of step 4 uses **snapshot** =
       `yes`: one approval covers both. The workflow takes a snapshot only
       when the project holds no manual one, and only after a passing
       rehearsal. So from the deletion until the run has passed there is no
       manual snapshot. The log then says "A snapshot of production was
       taken: before-the-switch-<date>."
   - **The fallback:** if the snapshot step fails or is skipped when it was
     needed, take the snapshot by hand in the Neon console (owner's yes), as
     this step said before batch 8.6d. Take it before step 7, the merge.
6. **Each account's backup file and a private note, before the merge.** The
   owner cannot sign in as the teacher, so she saves her backup file from the
   Backup menu and gives it to the owner; the owner saves one of the owner's
   own account. Production holds documents of 2 accounts (read 2026-12-19
   17:57 UTC): the owner's and hers. A backup file never enters the
   repository; it is the way to get the data back, not what step 10 compares
   with (it is JSON, and a person cannot count in it). **Each person also
   writes a private note** of their own planner, from the screen: the number
   of group cards, the "N planned lessons" of each card, and the two payment
   messages of step 10 (each from "Copy Payment Message", which opens "Review
   Payment Message"). The note is never written into the repository, an
   issue, a pull request or the chat. Ask her not to open the app from step 7
   until the owner says so (step 9).
7. **The owner's go, and the merge** of 8.6b, on green CI. Nobody merges
   without the owner's explicit go.
8. **The deployment:** `/api/health` reports the merge commit.
9. **The first `open`, once for each account: the owner's first, then
   hers.** Steps 9 and 10 run for one account, then for the other. The
   teacher does not open the app until the owner says so. If she opens it
   earlier, her account moves at that first open: then steps 9 and 10 run for
   her account at once, and the owner's follows.
   - **Warning: do not reload the tab of the built-in browser pane between
     the merge (step 7) and the owner's first `open`.** The owner is signed in
     there (step 2), so a load of the new version moves the owner's account
     at that moment, before anyone watches the checks below.
   - **At the first `open`, before any edit:** the browser's network panel
     shows `POST /api/planner/open` and no `POST /api/planner/changes` and no
     `PUT /api/planner`; a Neon read shows the planner's `revision` still 0.
   - Neon read: `select user_id from planners where moved_at is not null`.
     After the first account it gives one row; after the second, two. The
     owner compares the ids with the accounts' ids **in the chat only** (a
     count cannot tell whose account moved; no id is written anywhere).
   - If the app shows "could not be opened in the new version", go to step 11.
10. **A person compares, for each account,** the screen on production with
    that person's note of step 6: the number of group cards, the "N planned
    lessons" of each card, and two payment messages: a month with its own
    price, and a month at the group's price. The card counts the group's
    dates; after the switch they are its planned lessons, and the move
    succeeds only when they equal the old dates, so the number must be the
    same. A third kind, a group with no currency of its own, is **not in the
    real data today** (read 2026-12-19 20:10 UTC: neither account has a group
    without a `currency` key; both have a month with its own price); C24
    covers it in the tests. Read both facts again on the day. Then one
    calendar edit in a month that has dates and one in a new month, with Neon
    reads: the first adds one
    `lessons` row and no `row_history` row; the second also adds one
    `group_months` row, and `row_history` gains one `groups` row (the group's
    version before). Nothing else changes in `row_history`. Measured on
    PGlite in the planning session's round. Nothing of the planner is written
    into the repository, an issue or a pull request.
11. **If anything is wrong: the way back.** `db/runbooks/return-to-documents.sql`
    for each moved account (`select user_id from planners where moved_at is not null`;
    a Neon write, owner's yes), then `git revert` of 8.6b, merged and
    deployed (not Vercel's Instant Rollback). **Since #101 is set, a direct push to `main` is refused.** **Decided by
    the owner on 2026-12-21, in chat: "Checks only"** (step 1): only `checks`
    is required, so the revert pull request merges when its `checks` job is
    green, which takes one CI run. Its `tdd-evidence` job **fails** and does not
    block. **Read from the code on 2026-12-21, not run** (no revert pull
    request was opened): the revert changes production code (`app/`, `api/`,
    `server/`, `db/`) and deletes this batch's page, which is not on `main`
    today. The check script leaves out a page the branch deleted, so no batch
    page is left, and its rule R2 (production code changed, no batch page
    changed) gives **fail**; if the revert also touches an older batch page,
    rule R9 (only Red rows already on the base) also fails.
    `.claude/context/testing.md` §1.5 names four exceptions, and none is a
    revert. If CI itself is broken, the owner can switch the rule off in
    Settings → Branches. **The order does not change:**
    `return-to-documents.sql` first (it sets `locked`, so during the wait the
    new version answers "closed for a few minutes"), then the revert. The wait
    is the time of one CI run. The old version works on the old document at
    once. **Once the revert is live, read the list again:**
    it must be empty; an account that opened the app in between has moved
    since, so run the return for it too. **Then she reloads every open tab,
    and makes no change until she has:** a tab of the new version says "Your
    planner is closed for a few minutes" and retries its saves against the
    locked planner (`503`) until it is reloaded, and an edit made there is
    lost at the reload. Later, after a repaired release is
    deployed, `db/runbooks/reopen-after-return.sql` opens each planner again.
12. **After the deployment, she reloads every open tab and device.** Until
    the owner decides DEF-059: no import and no Undo of an import while
    another tab or device of hers is open.
13. **Batch 8.7 merges only after step 10 passed for both accounts.** After 8.7 there is no way
    back: the return runbook refuses lessons with a time and groups with
    participants.
14. **After the merge:** delete the Neon preview branch of this pull request
    (owner's yes), and close the records of this batch.

## Merge order and dependencies

Depends on 8.6a (merged), 8.5 and 7.6 (merged), and #101 (set on 2026-12-21:
`checks` is required, "Checks only").
Deployable: **only on release day, after steps 1 to 6.** This merge switches
her data: the first signed-in `open` moves it. No migration: the tables are on
production since batch 8.3. No Vercel write. This pull request builds a
preview, so Vercel's Neon integration makes one branch with a copy of
production (DEF-035); **opening that preview signed in moves the copy's
account on the branch, not on production.**

The pull request description ends with `Closes #124`.
