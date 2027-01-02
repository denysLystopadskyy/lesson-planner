# State management

Decisions about application state in the React app. Referenced from
[CLAUDE.md](../../CLAUDE.md).

## Decided

- **Built-in React state: one store module on `useReducer` + Context**
  (user decision, 2026-09-01). The commissioning spec named Redux as an
  example only; after comparing built-ins, Zustand, Jotai, and Redux Toolkit,
  the minimal option won. This also matches the research (RP-02, RP-08),
  which judged the state small enough for React's own tools.
- **Shape:** one store module with typed actions and per-domain reducers for
  `groups`, `settings`, and `template` — mirroring the three storage keys one
  to one (see [storage-data-contract.md](storage-data-contract.md)). One
  provider at the app root.
- **Persistence:** a store subscriber writes the three `localStorage` keys
  through the storage adapter. The written bytes must stay compatible with
  the legacy shapes. The storage contract specs prove this on every batch.
  This layer is the same for any store library — it is the real contract.
- **Draft state stays local.** The calendar edit draft (selected dates,
  temporary overrides) lives in component state, not in the store. Only
  committed data enters the store and storage.
- The store arrives late on purpose: plan batch
  [2b.10](../../docs/plan/p2b-10-state-store.md), after components exist.
- **No state library is added to `package.json`.** This is checkable and is
  the point of the decision.

## Migration triggers to Redux Toolkit

"Migrate when needed" is only useful if "needed" is checkable. Move to Redux
Toolkit when any of these happens:

1. **Plumbing spreads.** A third unrelated part of the app coordinates the
   same state, or context providers start to nest painfully.
2. **Phase 6 sync needs middleware.** The remote persistence of plan batch
   [6.2](../../docs/plan/p6-02-remote-store.md) needs to intercept
   actions (queueing, retries, conflict marks) beyond what a plain subscriber
   can do. Batch 6.2 checks this honestly and records the answer here.
   **Answered on 2026-11-16: it did not fire** (see "Built in batch 6.2").
3. **Debugging misses an action log.** Time-travel or an action history is
   missed in real debugging sessions, more than once.
4. **An edit changes three or more kinds of data at once** (changed on
   2026-12-19, batch 8.5; the owner approved the change with the design of
   2026-12-17). An edit by the user must change three or more kinds of data
   in one step. Loading, restoring a backup and Clear All do not count. The
   old trigger, "the model outgrows three domains", would have fired with
   lessons; the design chose to change the rule, not the library, because
   saving is already outside React and a new library in the step that moves
   her data adds risk.

When a trigger fires, migrate to **Redux Toolkit specifically**, not another
library — the earlier comparison stays valid, and a `useReducer` reducer has
the same `(state, action) => state` shape as an RTK slice reducer, so the
reducers written now port into `createSlice` almost verbatim. The migration
is mechanical, not a rewrite. Record the trigger and the date here when it
happens.

## Built in batch 10.4 (2027-01-02) — the calendar, the signs and Undo

Batch [10.4](../../docs/plan/p10-04-calendar.md).

- **Every edit gives the groups their missing signs, in the reducer** (`items/edit` and
  `items/replace` in `store.ts`). So no page can forget it. The signs are worked out from the
  groups **before** the edit, which are the ones on her screen.
- **The state of the calendar is in `App`, not in the page:** the view and the date (from the
  address), the hidden groups, the open panel and the step that Undo can take back. The page
  itself has no state, because Calendar leaves the screen when she goes to another place.
- **The day that she chose in the month on a phone is in `App` too.** The list under the
  month, **Add lesson** and Undo all read it, so a new lesson is always in the list.
- **An entry of the history knows the address before it** (`from` in `history.state`,
  `useHashRoute.ts`). `swap` goes back when the next address is that one. Two entries with
  one address would make a press of Back do nothing (DEF-038).
- **The focus after a step is asked for once.** The library draws a new lesson some frames
  later, so the page tries until the lesson has the focus, and then scrolls it into view.
- **An open panel counts as editing,** so no load replaces the planner under it, and
  `dropOldCopies` closes it.
- **The offer of Undo ends** with any other edit, with a replacement, and with a load that
  brings a change from elsewhere (the lesson of DEF-062). It waits while she is on another place.
- **Undo is one more edit, of that one lesson,** not the planner of before (`undoneStep` in
  `lesson-steps.ts`). So the signs that the first edit gave stay.

## Built in batch 8.12 (2027-01-02) — a schedule change and the answers to a conflict

Batch [8.12](../../docs/plan/p8-12-later-lessons.md). A schedule change is the first
action that gives a **saved** lesson another day (DM-51). No screen makes one yet.

- **"Keep this screen" on a taken day deletes no saved lesson of hers.** Her lesson goes back
  to its saved version, and the other device's lesson keeps the day (approved by the owner).
  The rest of her change stays. This changes the rule of batches 8.5 and 8.8a, "Keep this
  screen answers item by item", in this one case.
- **A lesson of hers that was never saved has no old day.** It still gives its values to the
  lesson on the day, as before. One exception: that lesson is on her screen on **another**
  day, or called off there, because the other device moved it. Then her screen stays as it
  is. The owner answered on 2027-01-02, for this case only: "Her screen stays
  (Recommended)" (question 7 on the page). Only that one lesson goes back: the rest of the
  other device's change stays, also its usual day.
- **The new lesson of a move is never saved, so it still merges,** and a paid lesson is lost
  (DEF-099, open). The same with the day of a free lesson, and when the **other** device
  moved a lesson and she added one. The owner, 2027-01-02: "Repair it in 8.8b
  (Recommended)", before the first button that moves a lesson.
- **A live screen reaches this code.** A date that is unticked and ticked again while its save
  is out puts both lessons on one day of her screen after the first answer. The next answer
  must merge them, as before 8.12. The first version kept her screen there and asked for
  ever. So **a rule for a conflict must be tried with two answers in a row,** and compared
  with the code of `main` on the edits of today.
- **"Use the saved version" takes back the whole schedule change:** the other lessons of it
  and the usual times of its weekdays, also when the conflict names one lesson only.
  `scheduleChangeOf` in `app/src/use-saved.ts` finds the parts from the state. Two parts
  leave no trace (DEF-100).
  Other unsaved changes of the same group can go with it: a second schedule change, or a new
  usual time of the same weekdays.
- **Known limits.** A save of more than 500 items is split, and what was saved before the
  conflict stays. When the group is in conflict and the lessons moved on a weekday that is no
  usual day, they stay moved: her change did not touch the group.
- **A new action that gives a saved lesson another day is part of this rule.** If it is not
  a schedule change, `scheduleChangeOf` must learn to tell the two apart.
- **Trigger 4 did not fire.** A schedule change is groups and lessons, in one edit.

## Built in batch 10.3 (2027-01-01) — three places, and pages in place of a dialog

Batch [10.3](../../docs/plan/p10-03-three-places.md).

- **What an address means is a pure module**, `app/src/places.ts`: the place it
  belongs to, the page above it, what it shows when its group is gone, and which
  page stays while something typed would go. `App.tsx` keeps the state only.
- **The group dialog is gone.** A group, its form, its lesson dates, Add Group and
  the round are pages. Each has an address (`#/group/<id>/edit`, `/details`,
  `/dates/<month>`), because Back must lead to the page that she saw before.
- **A page that edits tells `App` what it holds** through a handle
  (`app/src/editor-handle.ts`): `hasTyped()` and `letGo()`. `App` asks it at the
  moment she leaves, so a value typed only in part counts too. A button of the app
  asks first and goes after the answer. The browser's Back changes the address
  first, so `useHashRoute` calls `App` before it changes the route, and the page is
  **held** until she answers. This replaces the rule of batch 10.2 that
  `useHashRoute` does not change; `close()` still calls the browser's Back once for
  each press (DEF-068 stays open).
- **After Save or Cancel a page takes no press** (`letGo`). The browser's Back comes
  a moment later, and a second press until then would go back twice. A new page that
  edits must do the same.
- **What counts as "editing"** (`isPageThatEdits`): the five pages that change a group.
  The page of a group holds no copy, so a load is drawn there. **A payment message
  under review counts too** (DEF-067): no load changes the prices under it.
  Its **Cancel**, Escape and a tap beside it ask like a form, when the text is changed and
  not copied (owner, 2027-01-01, "Fix both"). Each message has a `key` of its group and
  month, and only one question is open at a time: after the browser's Back it is the one
  of the page.
- **The month of Groups is `App`'s state.** It stays while she is on a page of Groups, and
  while she edits the text of a message. From another place the page opens on the month
  of the day again. Today changes only when she comes back to the tab, so a month that
  she did not choose never changes while she looks at it.
- **A page says itself where it starts** (`app/src/use-page-start.ts`). A dialog got the
  focus from the browser, and the page behind it did not move. A new page starts at its
  top with the focus on its title or its first field; Groups starts at the row that she
  left it by.
- **"Undo the import" is a load too.** It replaces the whole planner, so it is not offered
  over a page that edits (`isPageThatEdits`), and it is back when she leaves. While a
  form was a dialog nobody could press it. What is drawn on every page and changes the
  planner needs the same rule.
- **A page is held only while the address is another one.** Forward leads to the held page
  again, and then nothing holds it. A question of a button is told when Back has left the
  page since (`left`), so that it does not go back once more.
- **No `window.confirm` is left.** Four `window.alert` stay, because each only tells her
  something and asks nothing: a file is refused, a currency cannot be used in a message,
  there are no groups to export, and signing out failed. Nothing is under them that a load
  could replace: the browser stops the page while one is open.

## Built in batch 10.2 (2027-01-01) — whole edits as pure functions

Batch [10.2](../../docs/plan/p10-02-account.md).

- **Three edits left `App.tsx`:** saving the form of a group, a CSV import and Clear
  All Data. They are pure functions in `app/src/planner-edits.ts`: items in, items out.
  `App.tsx` calls them and dispatches the result. The reason: each of them decides
  what happens to her defaults, and in `App.tsx` only an end-to-end test could reach
  that. **A new edit of the whole planner goes there too.**
- **The drafts stay local**, as decided above. The form of the defaults has its
  own draft (`app/src/defaults-draft.ts`), and the form of a group starts from
  `app/src/group-draft.ts`.
- **Trigger 4 did not fire.** Saving the defaults changes one kind of data, the
  settings. The message text has its own Save.
- **The forms on Account are editors without a dialog.** They are always on the
  page, so an open form does not mean that she edits. The rule
  (`app/src/account-state.ts`): an untouched form is `null` and shows the stored value, so a
  load reaches it; a typed form is a copy, and `App` counts it as "editing". A
  value typed back to the stored one is untouched again. The state is `App`'s
  and not the page's, so `dropOldCopies` clears it in the render that shows the
  loaded planner (DEF-064).
- **A question of the app is an editor too** (`QuestionDialog`). `window.confirm`
  stopped the whole page, so no load could be drawn under it. A dialog of the app
  does not. An open question therefore counts as "editing", and what it does is worked
  out at her yes. Batch 10.3 replaced the last three `confirm` questions in this way.
- **A question takes no press in its first 500 ms** (`ignoresEarlyPress` of `Dialog`,
  `use-early-press-guard.ts`; fix round 1 of batch 10.2). Its answer can open right
  over the button that she pressed, and a double tap then gave the answer before she
  could read the question. A press counts by its **beginning**, so a long one is ignored
  too, and an ignored press does not move the focus from the safe answer. A new dialog
  with an answer that loses something uses it. A
  spec waits for it with `questionTakesAnswers()`, and never with a fixed delay.
- **The address of a group or a lesson that is not there shows the page behind it** (for
  a group that is Groups since batch 10.3). It
  never opens an empty form: that one saved a new "Untitled Group" (batch 10.2).
- **The words "saved" and "deleted" wait for the server's answer.** Until then the app
  says what it is doing, or that it did not work (batch 10.2).
- **Leaving a page with something typed.** A button of the app asks first and
  navigates after the answer. The browser's Back changes the address before the app
  can ask, so `routeToShow` keeps the page on the screen with the question, and "Keep
  editing" goes to the address again. Batch 10.3 has the same rule for every page that
  edits, above.
- **Account does not depend on the session.** The planner stays open when the session
  ends somewhere else, and **Save Backup** is on Account now. So the page and its
  button stay, with the address she opened the planner with.

## Built in batch 8.7 (2026-12-31) — times and the zone, as editors

Batch [8.7](../../docs/plan/p8-07-lesson-times.md).

- **Every new edit is an editor.** The setup (`#/setup`), the time zone
  dialog (`#/account/time-zone`) and the time of one lesson (`#/lesson/<id>`)
  are routes, so Back closes them. They count as
  "editing" in `App`, so no load replaces the planner under them, and
  `dropOldCopies` closes them. An edit outside a dialog would lose that guard
  (batch 8.6c); batch 8.8 must look at it for its buttons in the week.
- **In a time field, `Dialog` handles the Escape key itself.** Chromium
  sends `cancel` twice for one Escape in a time field, and "close" is one step
  back in the history, so the app left the planner. A new dialog must use
  `Dialog` and must not listen for Escape itself.
- **One dialog, one editor, three uses** (approved by the owner on 2026-12-31,
  [design](../../docs/superpowers/specs/2026-12-31-group-editor-design.md)).
  `GroupEditor` is the only form that sets participants, usual times and
  length. Since batch 10.3 its four uses are pages (`GroupFormPage`), and the
  step after a page is an address; the table of steps of the group dialog is
  gone with it. The round of the setup lives in the state of `GroupSetup` and not
  in the history, so Back closes it at every group, and the page stays open
  between two groups, so the guard covers the whole round.
- **A form that opens fresh for the next item gets a `key`, not an effect.**
  The key is on the form and not on `Dialog`: a new `Dialog` would close the
  native one and send the focus to the page.
- **Trigger 4 did not fire.** The editor changes groups and lessons; the
  time zone dialog changes the zone and lessons. One form for both would change
  three kinds of data in one Save, so they are two dialogs.
- **Trigger 2 did not fire.** The lessons that follow a usual time are worked
  out before the dispatch (`withGroupTimes`), in the same edit.
- **Known gap, closed in batch 8.8a:** a conflict resolved one item at a time,
  so "Use the saved version" could put a group back and leave the lessons that
  followed it ([DEF-071](../../docs/plan/def-registry.md)).

## Built in batch 8.8a (2026-12-31) — "Use the saved version" drops a whole edit

Batch [8.8a](../../docs/plan/p8-08a-lesson-rules.md).

- **A conflict names one item; the edit behind it can be larger.** A move or its
  undo is two lessons. A new usual time or time zone is one item and the lessons
  that follow it. "Use the saved version" drops the whole edit
  (`app/src/use-saved.ts`), and keeps every unsaved change that is not part of it.
  One small exception: a lesson that was never saved takes the usual time and
  length of the saved group when it still has the old ones (DM-33), also when
  she changed something else on the group.
- **An edit that changes two items together needs a rule there.** Whoever adds
  one says what else goes back, and tests it with two devices
  (`api/planner-life.test.ts`).
- **"Keep this screen" is not changed.** It still answers item by item (one case
  changed in batch 8.12, see above).

## Built in batch 8.6b (2026-12-19) — the switch: the store holds the planner's items

Batch [8.6b](../../docs/plan/p8-06b-the-switch.md).

- **The state is two pictures of the planner** (`app/src/store.ts`):
  `items`, what the screen holds, and `view`, the last version of each item
  that the server gave. The screens keep the old group shape: `groups` is made
  from the items by `screenGroupsOf` (`app/src/planner-screen.ts`) whenever
  the items change, and an edit of the screen goes back through
  `withScreenGroups`, which matches a lesson by its group and day. So the
  screens, `schedule.ts`, `message.ts` and `csv.ts` did not change.
- **Two edit actions, by how they are saved:** `items/edit` is sent as
  changes; `items/replace` (a restore, an import, an undo, Clear All) is sent
  whole with `PUT /api/planner`. `replace.wanted` and `replace.saved` count
  replacements, so one that differs from nothing is still sent.
- **DEF-043 is fixed.** "Unsaved" is worked out during the render
  (`isUnsaved`: `hasUnsaved(items, view)` or a replacement not answered), so
  the render that shows an edit says "Saving…".
- **The unused state is gone:** `pending`, `writeError`, `loadError`,
  `loadRepairs`, and the actions `groups/commit`, `template/save`,
  `backup/restore`, `data/clear`, `storage/flushed` and `storage/failed`.
- **The save loop is `app/src/planner-save-loop.ts`**, outside React, as
  before. It keeps the rules of batch 6.2 (wait a second, an edit during a
  request goes in the same run, a refusal is not repeated on a timer, a
  failure is, a `409` waits for her choice, the unload warning) and adds the
  revision rule of batch 8.5: it loads the planner again when another device
  saved and nothing is unsent, and when the tab becomes visible after more
  than a minute with nothing unsent. A load whose answer comes after a new
  edit is dropped; the edit is sent first.
- **Trigger 2 (middleware) did not fire, answered a third time
  (2026-12-19).** The loop reads the state after the reducer and dispatches
  plain actions; App's handlers make the new items before they dispatch
  (an action creator, not middleware). Nothing changes an action before the
  reducer sees it.
- **Trigger 4 did not fire.** No edit of this batch changes three kinds of
  data at once: deleting a group changes groups and lessons (two kinds).

## Built in batch 8.5 (2026-12-19) — the browser side of saving, not switched on

Batch [8.5](../../docs/plan/p8-05-browser-side-of-saving.md). Only tests used
these modules until batch 8.6b switched them on (section above).

- **Trigger 2 (middleware) did not fire, answered again (2026-12-19).** The
  new save loop splits requests, follows a revision and loads again, as the
  design asked to check. `app/src/planner-sync.ts` does all of it as pure
  functions of the state: `changesOf` compares what the screen holds with
  the last version the server gave, `requestsOf` splits, `nextRevision` is
  the revision rule, and `resolve` turns "keep mine" or "use the saved one"
  into a new screen and view. None of them changes an action before the
  reducer sees it. Batch 8.6 dispatches their results as plain actions.
- **Trigger 4 has its new text** (above): an edit that changes three or more
  kinds of data at once. Groups and lessons are two kinds; deleting a group
  changes both, in one action. It has not fired.
- **"Unsent" is worked out from the state, never kept in a flag.**
  `hasUnsaved(items, view)` is the fix of DEF-043: the indicator can work it
  out during rendering, as React's documentation advises, instead of an
  effect that runs one render late. Batch 8.6 wires it in; DEF-043 stays open until then (it was fixed in 8.6b).
- **Moved to batch 8.6:** the unused state of `store.ts` (`pending`,
  `writeError` and two save actions; issue #123). Both items change code that
  runs today, and 8.6 rebuilds `store.ts` and `StoreProvider.tsx` anyway.

## Settled in batch 2b.10

- **The template lives in the main reducer**, as a third per-domain reducer
  beside `groups` and `settings` (decided 2026-09-07). A second context would
  contradict the "one provider at the app root" decision above, and trigger 1
  below is precisely "context providers start to nest painfully" — adding a
  provider to avoid a reducer case would be walking into the trigger on
  purpose. The three reducers mirror the three keys, which is what makes the
  persistence subscriber a loop over three writes.
- **Persistence is driven by a directive on the state, not by a diff.** The
  reducer sets `pending` to `write`, `clear` or `none`, and the subscriber does
  what it says. A subscriber that compared state with storage would write the
  keys back after "Clear all data", because an empty planner and absent keys
  are a real disagreement. `pending` starts at `none`, which is what stops the
  app writing on mount — a mount-time write over a corrupt stored value
  destroys the data the user opened the app to recover.
- **State and dispatch are two contexts**, so a component that only dispatches
  does not re-render when the data changes. Beyond that the fan-out is plain
  `useContext`: every state consumer re-renders on every change, which is the
  right trade for one screen and a handful of groups. Narrowing it is trigger
  1's business, not a pre-emptive optimisation.

## Decided on 2026-12-17, built in batch 7.5 (2026-12-18) — the signed-out planner goes

Owner decision, in chat, 2026-12-17: option B of issue #104. Built in batch
[7.5](../../docs/plan/p7-05-signed-out-planner-goes.md). **This section
supersedes every rule below that mentions local mode, `localIsEmpty`, the move
or `decideStart`.**

- **The app shows a planner only with a session.** There is one persistence
  mode: her account. `StoreProvider` takes `{ getToken, initial }`; the
  `local` mode and its `localStorage` subscriber are gone.
- **`startMode({ isPending, signedIn, unavailable })`** has three results and a
  wait: `loading`, `planner`, `sign-in` and `cannot-reach-sign-in`. Four rules,
  eight cells in `start-mode.test.ts`:
  - the session request is on its way → `loading`;
  - a session is held → `planner` (also when a later check failed);
  - no session, sign-in unavailable → `cannot-reach-sign-in`: "We can't reach
    sign-in right now. Your planner is safe in your account." and **Try
    again**;
  - no session, sign-in available → `sign-in`, whatever this browser holds.
- **"Unavailable"** is no sign-in URL, or a session request that failed with
  anything but a `401`. A `401` is "nobody is signed in" (`useSession` in
  `auth-client.ts`; ruling 1 of the batch page).
- **Try again** calls the library's `refetch` (`useSession().retry`). With no
  sign-in URL it reloads the page.
- **The browser's own data is no longer an input.** Nothing reads or writes a
  planner key. A planner an old browser holds is not read and not deleted
  (the design; storage-data-contract.md).
- **Once her planner is open it stays open** (the latch of batch 6.2): a later
  session check that fails does not replace it (`sign-in-screen.spec.ts` C6).
- **The gate has three phases after it commits:** `loading`, `failed` (with
  Try again) and `open`. `moving` and `opening` went with the move.
- **What stays in `store.ts` and is not used:** `pending`, the
  `storage/flushed` and `storage/failed` actions and `writeError`. Only the
  local subscriber read or sent them. They are left for batch 8.5, which
  rebuilds the browser side of saving.

## Decided on 2026-11-15 — server-first remote mode (batch 6.0) — read this first

Owner decisions, confirmed in chat on 2026-11-15 and 2026-11-16. Plan:
[Phase 6 server-first](../../docs/superpowers/plans/2026-11-15-phase-6-server-first.md). The rules in the section after this one
describe the older local-first design. Each is marked **Superseded on
2026-11-15** where it no longer holds.

- **Server-first when signed in.** The store has a persistence mode:
  `local` (today's subscriber, unchanged) or `remote`. The start mode is a pure
  decision, `startMode({authAvailable, signedIn, isPending, localIsEmpty})`,
  with the results `local`, `sign-in`, `loading` and `remote`:
  - no auth URL → `local`;
  - the session is still pending → `loading`;
  - signed in → `remote`;
  - signed out and local data present → `local`;
  - signed out and no local data → `sign-in` (a sign-in screen only).
- **Remote mode loads before the first paint.** A gate (`RemoteGate`) shows
  "Loading your planner…" until the server answers, then mounts the store with
  the server data. This supersedes "hydration is an action, not a gate".
- **Remote mode never writes a planner key to `localStorage`.**
- **Saving.** A one-second debounce sends the changed documents. A failed save
  keeps the edit in memory, shows "Not saved — retrying", retries with growing
  delays and on the `online` event, and a `beforeunload` guard warns on close
  (owner, 2026-11-15). A `401` gets one fresh token and one retry, then the
  sign-in prompt. A `409` opens a dialog; a person chooses.
- **The store state gains `sync`:** `status` is `off`, `saving`, `saved`,
  `retrying` or `conflict`, with `savedAt` and the open conflict. New actions:
  `remote/saving`, `remote/saved`, `remote/failed`, `remote/conflict`,
  `remote/resolved` and (added in the batch 6.2 review fixes) `remote/idle`.
  `pendingReducer` stays exhaustive.
- **Trigger 2 (middleware) is watched.** Batch 6.2 records here whether it
  fired. The expected answer is no: a debounce effect and a retry timer are
  enough. **It did not fire** (batch 6.2, 2026-11-16; the reason is in "Built
  in batch 6.2" below).
- **The sign-in state is still not in the store.** The store learns only
  whether to run in remote mode.
- **The signed-out app with local data is unchanged.** (So was the GitHub
  Pages build, until it retired on 2026-12-10.)

## Built in batch 6.2 (2026-11-16) — the remote store as it runs

Batch [6.2](../../docs/plan/p6-02-remote-store.md).

- **Trigger 2 did not fire (answer recorded on 2026-11-16).** No middleware
  was needed. The remote save loop in `StoreProvider.tsx` is a plain object
  that React feeds every new state (`observe`) and starts and stops with the
  provider. Every decision it makes — what changed, when to send, when to
  retry, when to warn on close — reads the state **after** the reducer ran,
  which a subscriber sees. Nothing had to intercept, delay or rewrite an
  action before the reducer. The queue is "the screen differs from what the
  server last took" (`changedKeys`), so it needs no list of actions. Redux
  Toolkit stays unadopted.
- **The gate** is `RemoteGate.tsx`, above the provider. It shows "Loading
  your planner…" while the session is pending (the decided `startMode` rule;
  the function itself arrives in 6.3) and while the documents load. The owner
  accepted the short loading line for a signed-out visitor on the Vercel
  build (2026-11-16). It mounts
  a new provider to change mode, so one provider never changes mode.
- **Once remote, the page stays remote.** A session that ends elsewhere does
  not unmount the store, so unsaved edits stay on screen (review focus 5).
  Her own **Sign out** reloads the page without the hash; that is the one way
  back to local mode.
- **`sync` has a fourth field, `problem`** (`network`, `sign-in` or
  `refused`), kept from a failure until a save succeeds. A retry sets
  `saving` again, and the indicator keeps saying "Not saved — retrying" while
  a problem is open, instead of flickering. `remote/failed` carries the
  problem.
- **The status turns to `saving` as soon as an edit is pending**, at the
  start of the debounce, not when the request leaves. Before this, the
  indicator still said the loaded "Saved" for the second the edit waited.
- **Answers count only from `saving`.** `remote/saved`, `remote/failed` and
  `remote/conflict` in any other state are ignored, and nothing but
  `remote/resolved` leaves `conflict`. All 30 cells are in `store.test.ts`.
- **Review fixes, 2026-11-29 (PR #91).** Four rules, each with a test in
  `remote-save-loop.test.ts`:
  - **The save loop never decides a dispatch from `state.sync`.** Its copy of
    the state lags the reducer by one render, so `flush` and `schedule`
    always send `remote/saving` when they start real work (the reducer ignores
    it when the status is already `saving` or `conflict`). Only the planner data is safe to
    read from that copy. A skipped dispatch made the reducer drop the save's
    `remote/saved`, and the indicator stayed at "Not saved — retrying".
  - **A new action, `remote/idle`.** A flush that finds nothing to send (an
    edit was undone) settles `saving` or `retrying` at `saved`, clears the
    problem and keeps the last stamp. It needs no stamp of its own, which
    `remote/saved` does. Any other status ignores it.
  - **A `409` whose body is the body just sent is a save.** The server already
    holds it, so the server's `updatedAt` becomes the base and no dialog opens.
    The comparison is `sameBody`, the same rule as `changedKeys`: serialized
    text with the keys of every object sorted, array order kept. The keys are
    sorted because the server stores `jsonb`, and Postgres does not keep the
    order of object keys (shorter keys first, then byte order), so an answer is
    the sent data in another order. The body is the one that was sent, not what
    is on screen now. A mismatch is never adopted as saved.
  - **An edit that leaves nothing to send settles the indicator.** `schedule()`
    sends `remote/idle` and clears the timers. A refused save sets no retry
    timer, so after an undo nothing else would run.
- **`pending` is set and not read in remote mode.** The local subscriber is
  off there, so `pending` keeps whatever the reducer last set. Only the local
  subscriber reads it.

## Built in batch 6.3 (2026-11-29) — the start decision and the move

Batch [6.3](../../docs/plan/p6-03-move-local-data.md).

- **`startMode` is built** (`start-mode.ts`, pure; a decision table with 16
  cells in `start-mode.test.ts`). `RemoteGate` asks it on every render until it
  commits to remote. `localIsEmpty` is read **once**, on the first render: a
  planner that is open must not turn into a sign-in screen because she deleted
  her last group.
- **Known defect in rule R1, fixed in batch 7.5**
  ([DEF-042](../../docs/plan/def-registry.md), 2026-12-18). `RemoteGate` also
  passes `authAvailable: false` when the sign-in server could not answer. In a
  browser with no planner data that opens an empty planner she can edit.
  Batch 7.5 plans a third result, "cannot reach sign-in". Details:
  [security-auth.md](security-auth.md), "Built in batch 7.3".
- **The gate has four phases after it commits:** `loading` (the account is
  being read), `moving` (the move dialog is open), `failed` (with Try again)
  and `remote`. `moving` is the only new one. `decideStart` runs when the
  account has been read, with this browser's data read **at that moment**.
- **The sign-in state is still not in the store.** The gate shows
  `SignInScreen` outside the store; there is no provider and no state to leave
  behind.
- **Remote undo is component state in `App`, not store state.** `App` keeps the
  planner as it was before the last import (`BackupData`) and dispatches
  `backup/restore` with it. The reducer, the actions and `pendingReducer` did
  not change. It is not in the store because it is not planner data and must
  not be saved: the save loop would send it to the account.
- **The undo offer ends when the account's version is taken** (review of batch
  6.3, I4). In `App`, **Use the saved version** in the conflict dialog clears
  the in-memory undo before it calls the store. Otherwise Undo would send the
  planner from before the import over the newer version she chose to keep.
  **Keep this screen** leaves the undo alone: the screen is what she kept.
- **The undo offer also ends when the tab loads another device's changes**
  (batch 8.6c, DEF-062). A load brings them when the planner's `revision` in
  its answer is above what the tab knows from its own saves, or when its
  `replacedRevision` is another one: then it is another planner, and its
  revision cannot be compared. The offer can end too early (DEF-069, open,
  low); the store counts
  such loads (`elsewhere`), and `App` offers Undo only while the count is the
  one it had at the import. **The planning session's call, changeable by the
  owner** (asked 2026-12-19; the owner answered "Continue").
- **After another device replaced the planner, the tab can only reload**
  (batch 8.6c, DEF-059). **Decided by the owner on 2026-12-21, in chat: "Add
  the column"**, with only Reload offered. How it is built is the builder's
  call: the value that names the replacement
  (`replacedRevision`) is a field of `SavedView`, not a variable of the save
  loop. So it changes only together with the ids it belongs to: when a load
  is drawn, or after the tab's own replacement. A `409` with `replaced` opens
  the conflict `replaced-elsewhere`, with Reload as its one button. The point
  below holds for it as for her own refused import.
- **A callback that runs later than its render reads `latest`** (`App`,
  batch 8.6c). A file is read in a task of its own, and a load can be drawn
  before it ends; the import then works on the planner on screen now.
- **What was made from the old values goes when the conflict dialog replaces
  them** (batch 8.6b, DEF-064). An open editor holds a copy, and its Done
  would write that copy over the new versions; an open payment message holds
  the old prices. `App` drops both (`dropOldCopies`) in the render that draws
  the new values, so there is no moment in which an old copy stands without
  the dialog over it. With **Use the saved version** that render is the one of
  her click. With **Reload** it is the render of the drawn load, the first one
  without the conflict that offers only Reload (both kinds since batch 8.6c),
  whatever she opened while the load was out; a load that fails drops
  nothing. **Keep this screen** drops nothing. The editor's route is marked
  as dropped (`droppedRoute`) and goes a moment later, from a layout effect:
  with the browser's Back for an entry the app pushed, and by replacing the entry for any other. A Back that has
  not landed when a second `close()` runs can take her out of the app
  (DEF-068, open).
- **Trigger 2 (middleware) still did not fire.** Nothing in this batch needs to
  intercept an action.

## Decided on 2026-09-09 — remote persistence (plan Phase 6)

**Superseded on 2026-11-15 where marked below.** The bullets are kept for the
history.

- **Superseded on 2026-11-15 (the action names changed to `remote/saving`, `remote/saved`, `remote/failed`, `remote/conflict`, `remote/resolved`).** Remote persistence is a second directive on the state, `remote`, with its
  own actions** (`remote/hydrated`, `remote/flushed`, `remote/failed`). It
  cannot reuse `pending`: the existing subscriber writes and dispatches
  `storage/flushed` synchronously in one effect body, so by the time a network
  call resolved, `pending` would already be `none`. The exhaustive `switch` in
  `pendingReducer` (no `default`) is what makes the compiler list the work.
- **Superseded on 2026-11-15: remote mode now loads before the first paint, through a gate.** Hydration from the server is an action, not a gate above the root. The
  first paint still comes from `localStorage` through the synchronous
  initializer; `remote/hydrated` arrives later. This keeps the "no write on
  mount" spec true and keeps the app usable offline and signed out.
- **The sign-in state is not in the store.** The session is a cookie read
  through the auth client's hook (plan batch 5.3); the store only learns
  whether to run the remote subscriber.
- **The signed-out app is unchanged.** Every existing behaviour, spec and
  storage byte stays as it is when nobody is signed in.
- **Trigger 2 is watched, not fired.** Batch 6.2 (was 6.3) tries the built-in store
  first: a second effect with a debounce and a retry. If it needs true
  middleware, trigger 2 fires, the Redux Toolkit migration becomes a batch,
  and the date goes here.
