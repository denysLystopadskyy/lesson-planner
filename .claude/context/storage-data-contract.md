# Storage data contract

The most important invariant in the project. Referenced from
[CLAUDE.md](../../CLAUDE.md). Background:
[RP-05 storage](../../docs/research/rp05-durable-storage/rp05-durable-storage.md),
[RP-07 backup and recovery](../../docs/research/rp07-data-migration-recovery/rp07-data-migration-recovery.md),
and for the database decision of 2026-09-09 the
[RP-10 database page](../../docs/research/rp10-service-evaluation/database.md).

> **A change is decided, not built (owner, 2026-12-17):** groups and lessons will
> move from the `data` document into tables, and groups will get ids. See
> [data-modeling.md](data-modeling.md).

## Built in batch 10.4 (2027-01-02) — the view used last

- **`lessonCalendarView` in `localStorage`** holds one of three words: `day`,
  `week` or `month`. It is the view of the calendar that was used last in this
  browser. Any other value, or a browser that blocks its storage, means the week.
- **It holds nothing of the planner,** so it is no planner key. Its name starts
  like none of the keys below, and the checks of batch 7.5 stay true.
- **It is the only key that the app itself writes,** and only when she changes the
  view (batch [10.4](../../docs/plan/p10-04-calendar.md),
  `app/src/calendar-view.ts`). Signed out, the app writes no key. Which groups are
  hidden on the calendar is not stored: a reload shows all.

## Built in batch 7.5 (2026-12-18) — the app reads and writes no planner key

Owner decision of 2026-12-17 (issue #104, option B), built in batch
[7.5](../../docs/plan/p7-05-signed-out-planner-goes.md). **This section
supersedes every rule below about local mode, the move and the clean-up.**

- **No code reads or writes a planner key any more**: not the three keys, not
  `groupLessonPlannerLastBackup`, not a `.pre-import.*`, `.pre-v*.*` or
  `.corrupt.backup` copy. The planner is in her account only.
- **An old copy in a browser is not read and not deleted** (the design,
  owner's approval). It stays until the person clears the browser. The way to
  bring old data in is a JSON backup file: Backup → Load backup.
  `sign-in-screen.spec.ts` C5 checks every such key byte by byte after a
  signed-in session that edits, clears all data and signs out.
- **The "last backup" reminder is gone.** It read the fourth key, and only
  local mode showed it.
- **The tables below stay** as the record of what an old browser may still
  hold, and of the shapes the account's documents keep (`api/` checks them).

## Built in batch 10.2 (2027-01-01) — the defaults for new groups in `settings`

Batch [10.2](../../docs/plan/p10-02-account.md). The design is Part 4 of
[The planner around a calendar](../../docs/superpowers/specs/2026-12-31-app-redesign-design.md).

- **The `settings` document has two more fields**, both optional:
  `defaultPriceMinor`, a whole number from 0 to 100,000,000 in the smallest unit
  of the currency, and `defaultMinutes`, a whole number from 5 to 1440. It stays
  a document (DM-2), and no table changes.
- **A document without them means 0 and 90.** One function reads it so:
  `fullSettings` in `app/src/settings.ts`. **The app does not fill them in when it
  loads.** A filled copy would differ from the saved one, so every account would
  show an unsaved change at its first open. They are written when she saves the
  defaults.
- **The planner routes refuse a wrong value of either field**, and accept a
  document without them (`settingsProblem` in `shared/planner/changes.ts`). So a tab
  from before this batch can still save. When it saves the settings, the two
  values are lost and mean 0 and 90 again. The old `/api/documents` routes do not check
  them: they answer `410` for a moved account.
- **A backup file keeps version 2.** A new file always holds all three defaults. An
  older file is checked against its checksum as it is, and then reads as 0 and 90.
- **A CSV import changes no default.** Until this batch the currency of the first
  group in the file became the default.
- **Only the form of the defaults, a backup and Clear All Data change the default
  currency.** Saving a group does not. Until this batch it did, when the currency of
  the group changed (DEF-026 was one case).
- **Clear All Data** writes UAH, 0 and 90, and `null` for the text. The time zone stays
  (the owner approved it with the demo, 2027-01-01).

## Decided on 2026-11-15 — server-first (batch 6.0) — read this first

Owner decisions, confirmed in chat on 2026-11-15 and 2026-11-16. The full plan is
[the Phase 6 server-first plan](../../docs/superpowers/plans/2026-11-15-phase-6-server-first.md).
Where a rule further down says "local-first", this section is right. Those rules
are marked **Superseded on 2026-11-15** and kept for the history.

- **Server-first replaces local-first when the teacher is signed in.** Neon
  Postgres is then the only store of her planner. The app has three start
  modes (**superseded on 2026-12-18 by batch 7.5**: no start mode reads
  `localStorage`):
  - **No auth URL** (a build without `VITE_NEON_AUTH_URL`; the GitHub Pages
    build was one until it retired on 2026-12-10): local mode, exactly as
    before. Nothing about the three keys changes.
  - **Sign-in is available and she is signed out, and this browser holds
    planner data:** local mode, as today, until she signs in and the move runs.
  - **Sign-in is available and she is signed out, and this browser holds no
    planner data:** a sign-in screen only (owner, 2026-11-15).
- **Remote mode writes no planner key to `localStorage`, ever.** An e2e check
  in batch 6.2 proves it.
- **The move is one upload, read back and compared, then a clean-up.** The
  client uploads the data the app loaded, **after its repairs**, reads it back
  and compares it as data (`sameBody`: the keys of every object sorted, the
  order of an array kept), not as the 32-bit `fingerprintOf` of
  `app/src/backup.ts`. Only after they match, it removes **every planner key on
  this origin**:
  - the three data keys;
  - `groupLessonPlannerLastBackup`;
  - every `.pre-import.*`, `.pre-v*.*` and `.corrupt.backup` copy.

  **Confirmed by the owner on 2026-11-30:** this list stands, `.corrupt.backup`
  copies included. (Round 2 of the review of batch 6.3 had kept them; the owner
  reversed that.) **One exception, kept from the review:** a key whose stored
  value could not be read is **not** removed. The stored value may be the only
  copy of what she lost; the move dialog says so (see "Built in batch 6.3").

  Keys that belong to other owners (Neon Auth's) stay. If any step fails, the
  local copy is left untouched and a message is shown (risk R8 in
  [testing.md §1.8](testing.md#18-product-risks)).

- **RP-09 acceptance criterion 23 moves to the server (owner, 2026-11-16).**
  The API refuses a `PUT` whose `schemaVersion` is not 1, so a client with
  another schema version writes nothing. Batch 6.1, test condition C5, meets it.
- **Old batch 6.1 is dropped.** There are no group ids, no
  `groupLessonPlannerSchemaVersion` key and no `groupLessonPlannerSync` key.
  The schema version lives on the server row (`schema_version = 1`). The backup
  envelope stays at version 1. This resolves the five owner questions of batch
  T.10 by removing their premise (see
  [pt-10](../../docs/plan/pt-10-phase-6-pages-and-lessons.md)).
- **The server mirror is one row per key.** Table `documents(user_id, key,
body, schema_version, updated_at)` with `key` in `data | settings | template`,
  plus `document_versions`, which keeps the 50 previous bodies of each key. The
  body is the same bytes the browser used to store. There is no
  `client_updated_at` column: the client no longer has its own clock to compare.
- **Conflicts:** `PUT` carries `baseUpdatedAt`. If it does not match the server
  row, the answer is `409` with the server copy. A person chooses; nothing is
  merged automatically. This replaces last-write-wins on `updated_at`. One
  exception: when the server copy is the body just sent, there is nothing to
  choose between. "The same" means equal after the keys of every object are
  sorted, with array order kept, because `jsonb` does not keep the order of
  keys. The client takes the
  server's `updatedAt` as the new base and shows no dialog.
- **Backups.** The JSON backup (**Save Backup** and **Load Backup**) and the
  CSV download stay, as the teacher's local copies. Both sit under one
  **Backup** menu (batch 6.4). In remote mode, an import replaces the planner in
  the account after a confirmation, and Undo keeps the previous state in memory
  for the session only.
- **The old origin kept its copy as the rollback until batch 4.4.** GitHub
  Pages was disabled on 2026-12-10. The planned "Remove my data from this old
  site" button was dropped (owner, 2026-12-09): it could only run on the old
  site. Her old copy stays in her own browser under the `github.io` origin.

## Built in batch 6.1 (2026-11-16) — what the server accepts as a body

Batch [6.1](../../docs/plan/p6-01-documents-api.md). The entry's
`validateDocument` is in `server/documents/validate.ts` (in the entry until
batch 7.4; lesson 31), and
`api/validation-parity.test.ts` runs the e2e storage fixtures through it and
through the app's loaders.

- **The server refuses; the app mends.** The app's loader repairs a bad value
  and reports the repair (batch 3.1). The server refuses it with `400`,
  because the server copy is what every device loads next, and a repair made
  there would be silent.
- **`data`:** an array of groups. Each group has a non-blank `name`, a finite
  `price`, and `dates` as `YYYY-MM-DD` strings. `currency` is optional and a
  string. `monthlyOverrides` is optional; each key is `YYYY-MM`, each value
  has a finite `price` and `dates` as above. `null` is not a `data` body.
- **`settings`:** an object with a non-empty `defaultCurrency` string. `null`
  is not a `settings` body. Two more fields since batch 10.2, above.
- **`template`:** a string, or `null`, which means "use the default
  template", as an absent key does.
- **Properties the contract does not name are allowed**, so that nothing the
  legacy app wrote is refused for an extra field.
- **No string or property name may hold U+0000 or a lone surrogate** (batch
  6.1 review; the lone surrogate since
  [DEF-049](../../docs/plan/def-049-broken-character.md), 2026-12-19). A lone
  surrogate is half of a two-part character, such as half of an emoji. Postgres
  `jsonb` refuses both, so the API refuses them first, with `400`, instead of
  failing in the database with `500`. The check is `isStorableText` in
  `shared/planner/changes.ts`, the one the planner routes use. A stored
  document holds neither, because the database never took one. So no stored
  value can block a later save.
- **The move uploads what the app loaded, after its repairs (owner decision,
  2026-11-16; built in batch 6.3).** The server refuses shapes the app only
  mends — for example an override with no `dates` (DEF-021) — so the raw
  `localStorage` text is not what is uploaded. The move dialog lists the
  repairs, so she sees what was mended before it goes to the server.
  `localStorage` stays untouched until the read-back matches. "The body is the
  same bytes the browser used to store" holds for every value the app stores
  itself.
- **Two gaps the repaired upload must still close (found in batch 6.1;
  `api/validation-parity.test.ts` pins both).** The app's loader mends
  shapes, not strings, so it keeps values the server refuses:
  - **dates that are not `YYYY-MM-DD`**: the app keeps any string as a date;
    the server needs `YYYY-MM-DD`;
  - **U+0000 or a lone surrogate inside a string** (a group name, the
    template, a currency).

  Batch 6.3's upload must normalise such values or report them in the move
  dialog. It must never send them and fail halfway (review focus item 4).

## Built in batch 8.6b (2026-12-19) — the switch: the planner is stored in the tables

Batch [8.6b](../../docs/plan/p8-06b-the-switch.md). **From the merge of 8.6b
on, this section replaces "one row per key" and "no group ids" above for the
planner.**

- **Her planner is stored in the tables** (`planners`, `groups`,
  `group_months`, `lessons`), item by item, each with its own version. The
  first signed-in `POST /api/planner/open` of an account moves its `data`
  document into them (batch 8.3) and sets `moved_at`; from then on the old
  documents routes answer `410` for that account (batch 8.6a). The `data`,
  `settings` and `template` documents stay in `documents`, unchanged, as the
  design asks; deleting them later needs the owner's yes. Since the switch
  the settings and the template are saved by the planner routes into the
  same `documents` rows (`saveDocumentIn`).
- **Every group has a stable id**, a lower-case UUID, and a group link is
  `#/group/<id>`. An old link with a number opens the main page.
- **A group with no currency of its own** takes the default currency of the
  settings at the move (DEF-003); after that, changing the default no longer
  changes it (the owner: "Accepted", 2026-12-19).
- **A stored value that breaks a limit** (batch 8.2) makes the move fail:
  `open` answers `422`, nothing is changed, and the app shows "Your planner
  could not be opened in the new version. Nothing was changed." with **Try
  again** and **Download a backup** (a version 1 file of the old documents).
- **Backup files are version 2** (the items, with ids, statuses and the time
  zone); the app still reads version 1, converted as the move converts.
- **The browser keeps no planner key**, as since batch 6.2.
- **A lesson can hold three more fields and one more status** (batch
  [8.11](../../docs/plan/p8-11-cancel-rule.md)): `calledOff`, `freeFor`,
  `freeWrittenOff` and `written_off`. Each field is there only when it says
  something, never as `null` or `false`, in an answer, a save and a backup file. So
  version 2 stays, an older file loads, and a planner in which nothing was called
  off has the same text and the same checksum as before. A tab from before that
  batch refuses a file with such a field; a reload helps.

## Built in batch 8.6a (2026-12-19) — the old documents close for a moved account

Batch [8.6a](../../docs/plan/p8-06a-server-ready-for-the-move.md). Production
mounted no planner route until batch 8.6b; since 8.6b the first `open` moves
an account, and this section holds for it.

- **A moved account has no old document to read or write.** Once
  `planners.moved_at` is set, `GET`, `PUT` and `DELETE` on `/api/documents`
  answer `410` and change nothing. The `data` document stays in the table,
  unchanged, as the design asks; deleting it later needs the owner's yes.
- **Going back writes the `data` document from the tables**
  (`db/runbooks/return-to-documents.sql`): the shape of the three keys,
  unchanged, with the groups in their order and the month rows with their
  dates. The document before it is kept in `document_versions`.

## Built in batch 8.5 (2026-12-19) — backup version 2 and the save body, not switched on

Batch [8.5](../../docs/plan/p8-05-browser-side-of-saving.md). Only tests use
these until batch 8.6, so **this section changes nothing above it**: the app
still writes backup files of version 1 (`app/src/backup.ts`, unchanged) and
saves the `data` document.

- **Backup version 2** (`app/src/planner-backup.ts`) keeps the envelope of
  version 1 (`format`, `schemaVersion`, `exportedAt`, `source`, `counts`,
  `fingerprint`, `data`). `data` holds `timeZone`, `groups`, `lessons`,
  `settings` and `template`, in the shapes of `shared/planner/types.ts`.
  `counts` are groups, lessons, month prices and template characters. A file
  is checked with the server's `parseReplace`, so a file the server would
  refuse is refused before anything changes. A file of version 3 or higher is
  refused as newer.
- **Version 1 is still read**, through `parseBackup`, then converted as the
  move does: `withCurrencies` with the file's default currency (DEF-003),
  `refusalsOf`, and `fromDocument` with the account's time zone. Every date
  becomes a planned lesson with no time.
- **A group deletion in a save names its known lessons**
  (`lessons: [{ id, base }]`), see [backend.md](backend.md), "Built in batch
  8.5".

## Built in batch 8.4 (2026-12-18) — routes that save the tables, switched off

`POST /api/planner/changes`, `PUT /api/planner` and `DELETE /api/planner`
write the planner tables ([8.4 page](../../docs/plan/p8-04-saving-routes.md)).
Production does not mount them until batch 8.6, so **this section changes
nothing above it**: the `data` document stays the store of her groups and
dates. The settings and the template stay in `documents`; the routes save
them there, with `document_versions`.

## Built in batch 8.3 (2026-12-18) — tables that nothing uses yet

The tables `planners`, `groups`, `group_months`, `lessons` and `row_history`
exist on production since 2026-12-18 (created before batch 8.3 merged), empty. Nothing in
production reads or writes them until
batch 8.6: the deployed entry has no planner route. **This section changes
nothing above it.** The `data` document stays the store of her groups and
dates, and "no group ids" and "one row per key" stay true until 8.6.

The conversion between the document and the rows is `shared/planner/convert.ts`.
A document the tables cannot hold is refused with a reason, never changed:
the reasons are listed on the
[8.3 page](../../docs/plan/p8-03-tables-and-conversion.md#the-conversion--sharedplannerconvertts).
A group with no `currency` takes the default currency of the settings at the
move (DEF-003); after the move a change of the default no longer changes it.

## Built in batch 8.2 (2026-12-18) — limits on the values of a body

The shapes do not change. A body now also may not **add** a value that breaks
a limit ([data-modeling.md](data-modeling.md), DM-31): a group price or month
price outside 0 to 1,000,000 or with more than two decimals, a currency (of a
group or the default) that is not three capital letters, or a date twice in one
list of dates. A value already stored is kept as sent. A price that is not a
number is a shape error, refused as before. The release-day count of stored
breaks is
[`db/runbooks/count-limit-breaks.sql`](../../db/runbooks/count-limit-breaks.sql).

## Built in batch 6.2 (2026-11-16) — what remote mode does not write

Batch [6.2](../../docs/plan/p6-02-remote-store.md).
`e2e/features/remote-save.spec.ts` (test condition C5) checks this rule:
after an add, an edit, a template save and Clear All, the origin holds no
planner key.

- **Remote mode never calls the storage adapter's writers.** The local
  subscriber is off. **Clear All** in remote mode saves an empty planner to
  the account (`data: []`, the default settings, `template: null`).
- **Save Backup does not write `groupLessonPlannerLastBackup` in remote mode**,
  and the "Last backup" reminder is hidden there. The file still downloads.
- **An import in remote mode takes no `.pre-import.*` snapshot**, so it offers
  no undo in 6.2, and its confirmation says so ("Save a backup first"). Batch
  6.3 adds an undo kept in memory.
- **A body the server sends goes through the same checks as a stored value**
  (`groupsFromValue`, `settingsFromValue` in `storage.ts`). What the server
  last took is tracked as the bodies **on screen**, so a mended value is not
  sent back on load: nothing is written until she edits.
- **A `409` can carry `document: null`** when the row is gone. The conflict
  dialog says so, and **Use the saved version** then shows an empty value for
  that key.

## Built in batch 6.3 (2026-11-29) — the move and the clean-up

Batch [6.3](../../docs/plan/p6-03-move-local-data.md). Code: `app/src/migration.ts`,
`app/src/storage.ts` (`readLocalSnapshot`, `clearLocalPlannerData`),
`app/src/RemoteGate.tsx`.

- **When she signs in, `decideStart` looks at both sides** (a decision table,
  `migration.test.ts` C1). "Empty" means **no groups and no template**; the
  settings alone do not count.

  | This browser                                   | Her account                            | Decision      | What happens                                                                                        |
  | ---------------------------------------------- | -------------------------------------- | ------------- | --------------------------------------------------------------------------------------------------- |
  | no groups, no template, nothing unreadable     | any                                    | `use-server`  | her account opens; this browser is not touched                                                      |
  | nothing readable to move, something unreadable | any                                    | `notify`      | **a notice** with the line about unreadable data and **Continue to my account**; nothing is cleared |
  | holds data                                     | empty                                  | `upload`      | the move dialog                                                                                     |
  | holds data                                     | the same, nothing mended on the way in | `clear-local` | this browser's copy is removed (if it is unchanged since); her account opens                        |
  | holds data                                     | the same, but something was mended     | `choose`      | the move dialog, which names the repair: the stored original is not deleted silently                |
  | holds data                                     | different                              | `choose`      | the move dialog; she chooses                                                                        |

  "The same" is `sameBody` (`remote-sync.ts`): the keys of every object are
  sorted, the order of an array is kept. It is the full text, **not** the
  32-bit `fingerprintOf`, because a false "equal" deletes a copy that differs,
  and a hash collision, however rare, is not zero. `fingerprintOf` stays the
  backup file's checksum.

- **A stored value that could not be read is never uploaded and its live key is
  never cleared** (review of batch 6.3, I2). The bytes in the key may be the
  only copy of what she lost.
  - **Unreadable groups, nothing else readable:** she sees a notice with the
    line below and **Continue to my account**, and nothing is cleared. This
    browser keeps the value and its copy. She is shown the notice at every
    sign-in while the value stays (owner decision (c), round 4: "Show a line"
    whenever this browser holds planner data that cannot be read).
  - **Unreadable groups, a readable template (or readable settings with a
    template):** the readable data is **offered, never skipped silently**: the
    move dialog (`upload` or `choose`) with the line. The groups key is skipped
    (`skipped: ["data"]`): it is not sent, the account's groups are not changed,
    and the key stays. The counts show "0 groups" for this browser; the line
    adds that the account's groups are not changed by the move. If the account
    already holds the same template, it still asks (`choose`) and does not
    clear silently.
  - **Unreadable settings, readable groups:** the move goes ahead **without the
    settings**. They are not uploaded as the default currency in their place,
    the account's settings are not touched, and the settings key stays. If
    everything else is equal to her account, it asks (`choose`) instead of
    clearing silently. **Unreadable settings and nothing else stored:** the
    notice.
  - **The `.corrupt.backup` copy** the app made of an unreadable value is a copy
    of the same bytes. It **is** removed with the rest of this browser's copy
    after the move (owner, 2026-11-30).
  - **The move dialog says so** (owner decision, 2026-11-30): "Data that could
    not be read: settings. It is not moved. The stored value stays in this
    browser as it is. The saved copy the app made of it (settings) is removed
    with this browser's copy after the move. The backup file does not hold it."
    The line is shown only when there is something unreadable. **The backup
    file cannot hold it:** the backup format has three members, and the file
    is made from data the app could read, so the line says so and the spec
    downloads a backup and checks that the unreadable text is not in it.
- **The order of the move is fixed in `moveLocalData`:** prepare the upload;
  `PUT` `data`, `settings` and `template`; `GET` them back; compare all three
  bodies with `sameBody`; **only then** `clearLocalPlannerData()`. A failure at
  any step before the last leaves `localStorage` as it was and shows "The move
  did not finish. Nothing was removed from this browser."
- **A `PUT` names the version the dialog showed.** `uploadAndVerify` takes the
  account snapshot `decideStart` was made on (`base`) and sends its
  `updatedAt` as `baseUpdatedAt` (`null` for a key with no row). Another device
  saving between the dialog and her click is therefore a `409`: the move stops,
  nothing is overwritten and nothing is cleared, and she is told to reload to
  see what her account holds now. (A first version asked the server for fresh
  stamps just before the `PUT`s, which turned that change into a silent
  overwrite; the review of batch 6.3 found it.) A `409` whose row already holds
  **the body just sent** counts as saved (`reconcile`, the rule of the save
  loop), which is what lets a retry after a half-finished move finish.
- **A move that stops halfway can leave documents in her account.** The data
  `PUT` may have gone through when the template `PUT` fails. This browser still
  holds everything, so nothing is lost. Trying again in the same dialog
  completes the move: the documents already there are the ones being sent, so
  their `409` reconciles. If she closes the page instead, the next sign-in finds
  both sides holding data that differs and asks her (`choose`); "Replace with
  this browser's data" finishes the move.
- **The upload is the repaired data** (owner decision, 2026-11-16), and the
  dialog lists every repair: the loader's (`LoadResult.repairs`) and these two,
  which close the gaps found in batch 6.1:
  - a date that is not `YYYY-MM-DD` is **left out**, and named;
  - a month key that is not `YYYY-MM` is left out, and named;
  - U+0000 is **removed** from every string, and named; a group whose name is
    empty after that is dropped, as the loader drops a group with no name.

  A backup file downloaded from the dialog is made from the data **before** the
  move's own repairs, so a value the move would leave out is still in the file.

- **`clearLocalPlannerData(keep)` removes exactly:** the three data keys;
  `groupLessonPlannerLastBackup`; and every `.pre-import.<epoch>` and
  `.pre-v<N>.<epoch>` and `.corrupt.backup` copy of a data key. **Not**
  removed: a document named in `keep` (a value that could not be read) with its
  earlier `.pre-import.*` and `.pre-v*.*` copies, the keys of other owners
  (Neon Auth's session), and keys that only start the same way. It is the only
  clean-up, and DEF-030's leftover copies go with it.
- **It runs only through `clearIfUnchanged`** (review of batch 6.3, M5): the
  browser is read again right before the clean-up, and if it no longer holds
  what the dialog showed (a second tab added a group, say) **nothing is
  cleared**. The page then says why. This covers the move, "Keep my account's
  data" and `clear-local`.
- **"Keep my account's data" is a two-step choice** (owner decision,
  2026-11-29, "Confirm + backup first"). It is not the first button and does not
  take the focus: the first button, and the one with the focus, is **Download a
  backup of this browser's data**, so an Enter pressed as the dialog opens
  deletes nothing. Choosing Keep opens a confirmation that says "This browser's
  copy of your planner will be deleted"; its default action is **Download a
  backup first**, and the copy is deleted only after a second, explicit
  confirm. **Back** returns to the choice.
- **"Replace with this browser's data" has no confirmation** (owner decision,
  2026-11-30). Its safety net is the server's `document_versions` history, which
  keeps the 50 previous bodies of each key, so the account's earlier version can
  be recovered. The copy in this browser is removed only after the read-back
  matched, and the account's counts on screen are read again after a Replace that
  stopped halfway.
- **The Keep confirmation announces its warning** (review, accessibility): the
  dialog's `aria-describedby` names the paragraph "This browser's copy of your
  planner will be deleted", so a screen reader reads it after the dialog's name.
- **Keep waits for the re-read of her account** (round 4). After a Replace that
  stopped halfway, the dialog reads her account again. Until the answer comes the
  account's line says "checking your account…" and **Keep my account's data is
  disabled**. If the read fails, no count is shown: the line says "Your account
  could not be checked just now", and the Keep confirmation says so and shows no
  count for the account. The backup of the account's data is offered only while
  the account's counts are known.
- **Not now** (owner decision, 2026-11-29) is in both cases and is the way out
  of a move that keeps failing (a `413`, a character `jsonb` refuses). Her
  account opens as it is, this browser keeps everything, and the next sign-in
  asks again. The error stays on screen while the move has failed. **Her account
  is read again before it opens** (Not now and Keep alike): a move that stopped
  halfway has already written rows to it, and the snapshot from the start would
  show her an account that is not there and make her next save a `409`.
- **A clean-up that did not run is shown to her.** After a verified upload the
  account holds her planner, so the move counts. The page then says why a copy
  is still here (the browser refused to remove it, or it changed since). The
  next sign-in sees the same data on both sides and removes it (`clear-local`),
  or asks if it differs.
- **An empty browser keeps its empty keys.** With nothing to move, `use-server`
  leaves `[]` and the settings key where they are. They hold no planner data,
  and the settings key may hold a default currency she chose.
- **The sign-in screen** is shown when she is signed out, sign-in is available
  and this browser holds no planner data. Signed out with data: local mode, as
  before. A build with no auth URL never reaches any of this.
- **Remote-mode import and undo:** the confirmation says "This replaces the
  planner in your account". The undo keeps the previous planner **in memory**
  for the page's life, and works on an empty planner (DEF-029). No
  `.pre-import.*` copy is written (DEF-030).

## The three keys (do not rename, do not reshape)

| Key                          | Shape                                                                                                                   |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `groupLessonPlannerData`     | JSON array of groups: `{name, price, currency, dates: ["YYYY-MM-DD"], monthlyOverrides: {"YYYY-MM": {price, dates[]}}}` |
| `groupLessonPlannerSettings` | JSON object: `{defaultCurrency}`                                                                                        |
| `paymentTemplate`            | Raw string (not JSON)                                                                                                   |

## A fourth key, added in batch 3.3

| Key                            | Shape                                                                   |
| ------------------------------ | ----------------------------------------------------------------------- |
| `groupLessonPlannerLastBackup` | Raw ISO 8601 timestamp string, not JSON. Absent means "never backed up" |

The first key added since this contract was written, so the reasoning is
recorded rather than assumed. It holds when the teacher last saved a backup
file, which the toolbar indicator reads to say "Last backup: N days ago".

It does not touch the three keys and it is not planner data: nothing reads it
but the indicator, and losing it costs a reminder, not a lesson. It is a raw
string rather than JSON for the same reason `paymentTemplate` is — a value that
is never parsed can never fail to parse.

It is deliberately **not** written into the backup file. The file records when
it was made, in `exportedAt`; this key records when _this browser_ last saved
one. Restoring an old backup must not convince the app it has a recent one.

## Keys that arrive with Phases 4–6 (decided 2026-09-09; not present yet)

**Superseded on 2026-11-15.** Neither key will be created: server-first removes
the need for both (see the section above). The table is kept for the history.

| Key                               | Arrives in batch  | Shape                                                                                                             |
| --------------------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------- |
| `groupLessonPlannerSchemaVersion` | old 6.1 (dropped) | A bare decimal integer as a string, not JSON (RP-07 §2). Absence means version 0, the data every current user has |
| `groupLessonPlannerSync`          | old 6.3 (dropped) | JSON: `lastSyncedAt` and a per-key `baseUpdatedAt`. Sync metadata never goes inside the three data keys           |

Snapshot keys stay as RP-07 §2 designed them: `<key>.pre-v<N>.<epoch>` before a
migration, `<key>.pre-import.<epoch>` before an import, `<key>.corrupt.backup`
for a value that failed to parse.

## Rules

- **Origin rule (rewritten 2026-09-09; origin updated 2026-12-10).**
  `localStorage` belongs to one origin, today
  `https://lesson-planner-lac.vercel.app` (until 2026-12-09 it was
  `https://denyslystopadskyy.github.io`). The origin may change **only**
  through a rehearsed export/import migration — RP-07 §6 Procedure B with the
  batch 3.3 export — and never as part of a rollback. Plan batch
  [4.3](../../docs/plan/p4-03-cutover-to-vercel.md) was that change, done on
  2026-12-09 into her account. The
  three key names never change with the origin.
- **Byte compatibility.** The React app must read data written by the legacy
  app, and write data the legacy app could read, until the legacy file is
  deleted. The storage-contract specs (plan batch 1.13) prove this with
  realistic fixtures.
- **Staging prefix — retired at the cutover (plan batch 2a.4).** While the React
  build was staging at `/next/` it wrote keys carrying `VITE_STORAGE_PREFIX`, so
  it shared an origin with the live page and could not touch the real data. The
  shipped build sets no prefix and reads the three keys below.
  `storage-contract.spec.ts` asserts that: a `next:` key in the running app
  would mean the staging build shipped. The mechanism stays in the code
  (`app/src/storage-keys.ts`, the `storagePrefix` test fixture) because a
  second target on the same origin would need it again. A Vercel preview
  deployment has its own origin, so it never needs the prefix (decided
  2026-09-09); the e2e fixtures still use the seam.
- **Superseded on 2026-11-15: no group ids and no version key will be added.** The original rule follows. **No schema change before plan batch 6.1.** A version field and migrations
  are designed in RP-07 §2 and arrive there: `m1: v0 → v1` adds `id` to every
  group and nothing else. Migrations are pure functions, run in memory at load,
  and are persisted on the next user write together with a `pre-v1` snapshot —
  so nothing is written on mount, and the corrupt-storage guard keeps working.
  A stored version newer than the client puts the client in read-only mode and
  writes nothing (RP-07 §2 rule 4; RP-09 acceptance criterion 23).
- **D8 decided (2026-09-09): the `dates` denormalisation stays in v1.** Every
  date keeps living in `group.dates` and in `monthlyOverrides[month].dates`.
  Removing it is a larger change than ids need, and the fingerprint's parity
  check depends on both being present.
- **Nullability decided (2026-09-09):** `currency` and `monthlyOverrides` stay
  optional in stored groups, as today. Aligning the e2e `test-data.ts` type
  with the app's type, so there is one definition of `Group`, is open and
  unassigned: no batch lists that file yet.
- **Superseded on 2026-11-15 (the `client_updated_at` column is dropped; see the top section):** the server mirror (Phase 6) is one row per key, not a normalised schema.
  Table `documents(user_id, key, body, schema_version, updated_at,
client_updated_at)` with `key` in `data | settings | template`, plus an
  append-only `document_versions` table capped per key. The body is the same
  bytes the browser stores. This keeps the schema as small as the document
  model and makes the mapping auditable by eye (RP-07 §2's "one transform, two
  sinks").
- **Superseded on 2026-11-15 (server-first while signed in): local-first stays.** The local write is the commit; the server is the
  replica (RP-05 §7, RP-07 §4). Conflicts are last-write-wins on
  `updated_at`, whole document, no field-level merge; when both sides have data
  and differ, a person chooses (RP-07 §3). The indicator states are RP-07 §4's.
- **Backups:** a versioned JSON export/import covering all three keys arrives
  in plan batch 3.3. The CSV export is not a backup (it omits the template and
  can fail on re-import — see the DEF registry). In Phase 6 the export stays
  the user-facing backup; the server adds `document_versions` and Neon's
  6-hour restore window (Free plan, 2026-09-09).

## Open, and assigned

- ~~The shape of `groupLessonPlannerSync` beyond the two fields named above —
  plan batch 6.3.~~ **Superseded on 2026-11-15:** that key will not exist.

Resolved on 2026-09-09: the schema version field name and the migration rules,
both above, from RP-07 §2.
