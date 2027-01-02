# Data modelling rules

How this project organises stored data. Referenced from
[CLAUDE.md](../../CLAUDE.md). Background and sources:
[RP-12](../../docs/research/rp12-data-modeling/rp12-data-modeling.md)
(2026-12-17). Related: [storage-data-contract.md](storage-data-contract.md)
(what is stored today) and [backend.md](backend.md) (database access and
migrations).

**Status.** The owner asked for these rules on 2026-12-17. They apply to every
**new** table and document from that date. What is stored today changes only when
a batch builds the decision below.

**Two kinds of rules.** Most rules are true for any database. These are written
for Postgres tables: DM-8, DM-9, DM-11, DM-12, DM-16, DM-17, DM-24, DM-25 and DM-30, the
`integer` column in DM-13 and the row-level security in DM-23.

Each rule ends with its source in RP-12, such as [P1], or with **(ours)** when
no source states it and the reason is our own.

## Decided on 2026-12-17 — Postgres, with tables for groups and lessons

Owner decision, in chat, 2026-12-17, after reading RP-12.

- **The data stays on Neon Postgres.** No NoSQL database is added.
- **Groups and lessons move from the `data` document into tables.** The settings
  and the message template stay documents.
- **Not built yet.** Until the batch that builds it merges,
  [storage-data-contract.md](storage-data-contract.md) describes what runs. That
  batch replaces two decisions of 2026-11-15 there: "no group ids" and "one row
  per key, not a normalised schema".

## Decided on 2027-01-01 — the cancel rule, owed lessons and the free lesson

The **rule** is decided by the owner, in chat, 2027-01-01, about 20:04 UTC ("Yes, this is the
rule"). It replaces the rule of the same afternoon. **How it is stored** is decided too: the
owner approved the
[design](../../docs/superpowers/specs/2027-01-01-teacher-cancel-rule-design.md) the same day,
about 22:00 UTC ("Approve the design (Recommended)"). Batch
[8.11](../../docs/plan/p8-11-cancel-rule.md) built the rules and the columns, with no screen: see
"Built in batch 8.11" below.

- **"Cancelled" and "rescheduled" are the same thing.** "Rescheduled" means that the new day is
  chosen at once, "cancelled" means that it is chosen later.
- **No payment ever changes.**
- **The participants, less than 24 hours before:** the lesson counts as completed, stays paid
  and is not given again. She chooses each time: she can also move it anyway, as a favour. Then
  it is held on the new day and paid once.
- **The teacher, less than 24 hours before, cancelled or moved:** the lesson takes place on
  another day, and the group gets 1 free lesson. 10 paid lessons become 11: 10 paid, 1 free.
- **Anyone, 24 hours or more before:** the lesson takes place on another day, in most cases. No
  free lesson. If it never gets a new day, it stays owed until she writes it off.
- **The app remembers who cancelled in time:** two counts.
- **A move always asks who wanted it,** in time and late ("Ask always (Recommended)").
- **A paid lesson that she writes off counts in "Earned"** ("Yes, it counts (Recommended)").
- **How it is stored:** the lesson that leaves its day says who called it off and whether it was
  late (`called_off`); a free lesson points to that lesson (`free_for`); a free lesson that never
  got a day and is no longer owed is a mark on that lesson (`free_written_off`); a new status
  `written_off`.
- **The rules are DM-47 to DM-50,** with the changes of DM-35, DM-38 and DM-40.

## Decided on 2027-01-02 — a schedule change, and no repeating rule

Decided by the owner on question cards, with the approval of the
[design](../../docs/superpowers/specs/2027-01-02-calendar-like-lessons-design.md)
("Approve the design (Recommended)"). Batch [8.12](../../docs/plan/p8-12-later-lessons.md) built
the rules of a schedule change, with no screen; the batches 8.13 to 8.16 build the rest.

- **The app stores no repeating rule.** She plans each month on purpose, for all groups in one step
  ("A month for all groups (Recommended)").
- **"This and all later lessons" is worked out** from the group and the weekday, with no mark on a
  lesson ("A. Group and weekday (Recommended)").
- **A schedule change gives the same lesson a new day.** It keeps its id and its charged month, and
  nothing is owed ("Same lessons, new days (Recommended)"). If the first lesson starts in less than
  24 hours, that one follows the cancel rule ("Cancel rule for that one (Recommended)").
- **Teaching hours and holidays are two optional fields of the settings** (DM-2, DM-42). No table
  changes.
- **No student data is stored** ("1 and 2, students later (Recommended)").
- **DM-51 and DM-52 are rules since batch 8.12** (below). **DM-53 is still a draft in the design.**
  Batch 8.16 makes it a rule here, and checks the number at its merge.

## Choosing the shape

- **DM-1. Start from the questions the app asks.** Write down the screens and
  totals that read the data before you design a table or a document. [D1, M1]
- **DM-2. Use a document only for data that is small, has a natural size limit,
  and is read and saved as one whole.** The settings and the message template
  are examples. [P1, M2]
- **DM-3. Use one row per item when any of these is true:** the list grows
  without a limit; one item changes on its own; a screen reads items across
  several parents; or another record points to the item. Lessons meet all four.
  [M2, M3, F1, P1]
- **DM-4. Store each fact once.** Calculate totals when they are read. Do not
  store a weekly total. Today every lesson date is stored twice
  (`dates` and `monthlyOverrides[].dates`); do not copy that pattern. [M2]
- **DM-5. A value that must not change later is copied at the moment it becomes
  final.** When a lesson is confirmed, its price and number of students are
  saved on the lesson. A later price change must not change past earnings. This
  is not a break of DM-4: the price now and the price then are two facts.
  The app already protects past months in the same way (`cascadeDefaultPrice`).
  **(ours)**

## Keys and links

- **DM-6. Every item has a permanent id that never changes and is never
  reused.** A position in a list or a name is not an id. **(ours)**
- **DM-7. The browser makes the id, as a UUID, before the first save.** A save
  that is sent twice then finds the same id and cannot create a second item. A
  UUID without its dashes is also a valid Google Calendar event id (checked on
  2026-12-17). Postgres has a type for it [P5]. **(ours)**
- **DM-8. The database checks every link.** Use a foreign key, and put `user_id`
  in it: `(user_id, group_id)` points to `(user_id, id)`. The database then also
  refuses a link to another user's group. Checked on PGlite, 2026-12-17. [P2]
- **DM-9. Every foreign key gets an index.** Postgres does not make one. [P2]
- **DM-10. Say what happens to the children when a parent is deleted.** Choose
  `restrict` or `cascade` on purpose, and write the reason on the batch page.
  Never use `cascade` for a record of money. **(ours)**

## Columns

- **DM-11. A column is `not null` unless "unknown" is a real state.** Write what
  the empty value means. [P2]
- **DM-12. Use a `check` constraint for limits and for fixed lists** such as a
  status. Use `text` with a `check`, not an enum type, because an enum value
  cannot be removed later. [P2, P6]
- **DM-13. Store money as a whole number of the smallest unit**, in an `integer`
  column, with the currency code in the next column. UAH 500.00 is `50000` and
  `UAH`. Never use a float or the `money` type. Postgres also recommends
  `numeric`; we choose `integer`, because the `pg` driver returns `numeric` and
  `bigint` as text and Stripe also uses the smallest unit. [P3, S1]
- **DM-14. Never add amounts in different currencies.** Every total is per
  currency. [W2]
- **DM-15. Store a planned lesson as a local date, a local start time, a length
  in minutes and a time zone name** such as `Europe/Warsaw`. Do not store only
  the UTC time. A 17:00 lesson stays at 17:00 when summer time starts, but its
  UTC time changes. The sources say a future event needs its time zone; storing
  the local time is our choice. **(ours**, supported by [W1, R1]**)**
- **DM-16. Store the moment something happened as `timestamptz`**, for example
  when a lesson was confirmed. [P4]
- **DM-17. Read dates, times and sums from the database as text, and convert
  them in one place.** The tests use PGlite and production uses `pg`, and the
  two return different things (checked on 2026-12-17). A `sum` of an `integer`
  column is a `bigint`: PGlite returns a number, `pg` returns text. So a test can
  pass while production joins two texts. `pg` also turned 17 December into 16
  December 23:00 UTC on a machine in Central European Time. **(ours)**
- **DM-30. Multiply money as `bigint`.** `integer * integer` stays an `integer`
  and fails above about 2.1 billion. **(ours**; checked on 2026-12-17**)**
  This is about Postgres. For JavaScript see DM-37.

- **DM-31. A limit refuses only what a save adds** (batch 8.2, 2026-12-18). A
  value that was stored before the limit existed stays, and never blocks a
  save. The refusal comes when she edits that field, and names the group and
  the value. The limits are one definition in `shared/limits.ts`, used by the
  app and the server: a price is 0 to 1,000,000 with at most two decimals, a
  currency is three capital letters `A` to `Z`, and a group holds a date once.
  A new limit goes into that file, so that both sides change together.
  **(ours**, from the design of 2026-12-17**)**

- **Built in batch 8.3 (2026-12-18).** The tables of the design exist; the
  [8.3 page](../../docs/plan/p8-03-tables-and-conversion.md), "Tables", says
  how each rule above is met. Three choices made there:
  - **Every link is `restrict`, none is `cascade`** (DM-10). Batch 8.4 writes
    each deleted row to `row_history` in the same transaction; a `cascade`
    would delete rows the application never saw, and their history would be
    lost. So a group with lessons or month prices is deleted with its
    children in one transaction.
  - **`lessons.moved_to` is a foreign key to `(user_id, id)` of `lessons`, not
    deferrable** (Drizzle cannot write a deferrable key). Batch 8.4 writes the
    new lesson of a move before the old one.
  - **Every `check` has a name**, so a test can tell which rule refused a row.

- **Built in batch 8.4 (2026-12-18).** The saving routes
  ([8.4 page](../../docs/plan/p8-04-saving-routes.md)). Decisions made there:
  - **DEF-046 is enforced by the server, not the database.** `changes` and
    `PUT` are the only writers of `moved_to`; both refuse a move to a lesson
    of another group, and two lessons that move to one lesson. A database rule
    would need a new unique key and a production migration.
  - **A lesson never changes its group.** A save that tries is refused. The
    history of a lesson then always belongs to one group.
  - **A group's history row holds its month prices** under `months`, because
    a month price shares the group's version and has no time stamps.
    `group_months` gets no history row of its own.
  - **The planner row gets a history row only when the time zone changes.**
    The revision is a counter; raising it does not change `updated_at`, which
    is the version of the time zone.
  - **`DELETE /api/planner` deletes the documents too** (DM-21's safety net
    included), so `open` cannot move the old document back.

- **Built in batch 8.6c (2026-12-21).** `planners` has
  `replaced_revision integer not null default 0`: the number of the last
  replacement of the whole planner. **Decided by the owner on
  2026-12-21, in chat: "Add the column"** (DEF-059;
  [8.6c page](../../docs/plan/p8-06c-replaced-on-another-device.md)). The
  rule it brings is DM-32.

- **Built in batch 8.7 (2026-12-31).** Participants, usual times and lesson
  times ([8.7 page](../../docs/plan/p8-07-lesson-times.md)). No table changed.
  - **DM-33. A value that follows a default follows it only while it still has
    the old one.** A planned lesson from today on takes a new usual time or
    length when it has no time, or still has the old usual value; a value she
    set by hand stays. Time and length are decided one by one. Month prices
    work the same way (`cascadeDefaultPrice`). An emptied usual time empties
    the lessons that still have it. **(ours**; the first rule is the design's,
    the last two are the builder's calls, changeable by the owner**)**
  - **DM-34. The length of a lesson belongs to its group; the start time can be
    a lesson's own.** Decided by the owner on 2026-12-31, in chat: "Lesson has
    stable duration in context of 1 group. Default is 90 min. Let's start with
    it with possibility to customize per group", and "Time only" for the dialog
    of one lesson. `DEFAULT_USUAL_MINUTES` in `shared/planner/types.ts` is the
    one place for the 90. `lessons.minutes` stays, because a past lesson keeps
    the length it had and a backup can hold another one: read the length from
    the lesson, never from its group. A group that was never set up and holds
    60 has it from the conversion: the forms propose 90 for it, and her Save
    writes it (the owner, the same day), so a form must show the length of
    every group that it saves.
  - **"Today" is the date in the time zone of the account**, from one function,
    `todayIn` in `shared/planner/clock.ts` (until batch 8.8a in
    `app/src/lesson-times.ts`, which still exports it). Never read a date from the device's
    clock directly. One exception, inside `todayIn`: when the browser does
    not know the zone, it is the date on the device. The account page and the
    group editor say so (`unknownZoneNote`); the time zone dialog, which she
    opens from the account page, does not.
  - **Never compare two time zone names to decide something.** Browsers name
    one zone differently (`Europe/Kiev`, `Europe/Kyiv`).

- **Built in batch 8.8a (2026-12-31).** The rules of a lesson's life
  ([8.8a page](../../docs/plan/p8-08a-lesson-rules.md)). No table changed.
  - **DM-35. A lesson keeps the month it was first planned for**
    (`charged_month`). The new lesson of a move takes it from the old one, so a
    move changes the cost of no month. Never work it out from the day of the
    lesson, and count the lessons of a payment message by it. **(the design of
    2026-12-17)** A free lesson holds the charged month of the lesson it is for,
    and is charged in none (DM-49, batch 8.11).
  - **DM-36. A local time becomes a moment in one function**, `momentIn` in
    `shared/planner/clock.ts`. When the clocks change, a time that is there twice
    is the first one, and a missing one is as much later as the clocks jumped
    (what `Temporal` calls "compatible"). It uses `Intl`: on 2026-12-31 stable
    Safari and Node 24 have no `Temporal`, and a polyfill is about 20 kB for one
    question. Batch 8.8b uses the same function for "has this lesson ended?"
    (the line "1 lesson to confirm"); the amounts of 8.9a do not ask it.
    Replace it by `Temporal` when both have it. **(ours)**
  - **The steps of a lesson are checked in the app only** (the owner):
    [backend.md](backend.md).

- **Built in batch 8.9a (2027-01-01).** The money of a day, a week or a month,
  in `shared/planner/amounts.ts`
  ([8.9a page](../../docs/plan/p8-09a-amounts.md), with the source of each rule).
  No table changed, and nothing of it is stored (DM-4).
  - **DM-37. In JavaScript, money is a whole number of minor units in a plain
    `number`, and a screen divides by 100 at the very end.** A sum is exact up to
    9,007,199,254,740,991, which is about 180,000 of the dearest lessons
    (1,000,000.00 × 500 people). So no `bigint` and no library. Never use a
    32-bit operation such as `| 0` on an amount. **(ours)**
  - **DM-38. A given lesson is worth what was saved on it, a planned one what
    its group says now.** Given is completed, or cancelled late: price, people
    and currency come from `earned`, never from the group. Planned: the price
    of its **charged** month × the people of the group, in the group's currency.
    After a change of currency a period can show both. **(the design of
    2026-12-17)** Since batch 8.11: a lesson that was written off is worth its
    saved amount too, and counts as not held (the owner, 2027-01-01: "Yes, it
    counts"). A free lesson is worth 0 (DM-49).
  - **DM-39. A lesson belongs to a day, a week or a month by its own stored
    date.** Nothing is converted between time zones. The zone of the account
    says only which day is today. So the money of a month is not the sum of its
    payment messages, which count by the charged month (DM-35). **(the design
    of 2026-12-31)**
  - **An unknown number of people is never read as 1.** The planned lessons of
    such a group give no amount, and `groupsWithoutNumber` names the group.

- **Built in batch 8.9b, rules (2027-01-01).** The counts of a month for a
  group ([page](../../docs/plan/p8-09b-counts.md), `shared/planner/counts.ts`).
  No table changed, and nothing of it is stored (DM-4).
  - **DM-40. The counts of a month go by the charged month, and they are two
    groups and one number** (rewritten in batch 8.11). **Where the paid lessons
    are:** planned, given, counted as completed, waiting, written off. Each paid
    lesson is in exactly one, and the sum is the number in the payment message.
    **What happened:** each time that a lesson was called off counts once, by
    who and by late or in time, also when it got a day later, and also for a free
    lesson. "In time" means in time: it says nothing about the payment. **Free:**
    the free lessons that were given or used up. There is no "rescheduled": a
    move is the same thing as a cancel. A lesson from before the rule names
    nobody. After a new day in another month the counts and the money of one
    month can differ (DM-39). **(the design of 2027-01-01)**

- **Built in batch 10.2 (2027-01-01).** Her defaults for new groups
  ([10.2 page](../../docs/plan/p10-02-account.md)).
  - **DM-41. A default is copied when the group is made, and never followed.** A
    group holds its own price, currency and length. So a changed default touches
    no group that exists. (The design of 2026-12-31, Part 4.) A lesson is
    different: it follows the usual time of its group (DM-33).
  - **DM-42. A field that is added to a stored document is optional, and one
    function says what its absence means.** Every stored document and every backup
    file lacks it. Do not fill it in at load: the copy on the screen would differ
    from the saved one, and the checksum of an older file would not fit. The type
    marks the field as optional, so the compiler finds a reader that forgot. **(ours)**

- **Built in batch 8.8b, rules (2027-01-01).** The lists to confirm
  ([page](../../docs/plan/p8-08b-lists.md), `shared/planner/lesson-lists.ts`).
  No table changed, and nothing of it is stored (DM-4).
  - **DM-43. A lesson has ended when its end is before now in its own time
    zone** (`hasEnded`). Its length is time that passes, also when the clocks
    change. With no start time, or in a zone that the browser does not know, it
    ends when its day ends. The zone of the account says only which day is
    today (DM-39). **(the design of 2026-12-17; the clock change and the
    unknown zone are ours)**
  - **DM-44. A lesson that waits is "earlier" when its own date is before
    `confirm_from`.** That date is the Monday of the week of the first start,
    today taken in the zone of the account, and it never changes. While none is
    saved, the rules use this week's Monday. **(the design of 2026-12-17; the
    last sentence is ours)**

- **Built in batch 10.4, rules (2027-01-01).** The value of one lesson, and the
  sign of a group ([page](../../docs/plan/p10-04-calendar.md)). `groups` has two
  new columns, `color` and `letters`. **They are on production since 2027-01-01,
  about 17:49 UTC** (the record is on
  [#179](https://github.com/denysLystopadskyy/lesson-planner/issues/179)). The screens
  of the same batch read and save them since 2027-01-02.
  - **DM-45. The value of one lesson comes from one function**, `lessonValueOf` in
    `shared/planner/amounts.ts`, and the amounts of a period add it. So the panel
    of a lesson and the money cannot differ. A screen never multiplies a price by
    a number of people. The rule itself is DM-38. **(ours)**
  - **DM-46. A group keeps its colour and its letters for life, so they are saved
    on the group.** What is only worked out changes when another group goes. Empty
    means "not given yet". Every edit first gives each group its missing sign
    (`withSigns` in `shared/planner/group-signs.ts`) and saves it with the edit, so
    no migration fills old rows. A new group takes the first colour that the
    fewest groups have; the same letters get a number (TC, T2), and a Latin and a
    Cyrillic pair that look the same count as the same. **(the design system of
    2026-12-31; the owner on 2027-01-01: "Accept all three")**
  - **DM-54. A save that does not name a new field keeps what is stored.** Only a
    value replaces a value. So an open tab of an older version cannot empty a field
    that it does not know. It is so for `color` and `letters`, in a change and in a
    replacement of the whole planner. **(ours)**

- **Built in batch 8.11 (2027-01-01).** The cancel rule
  ([page](../../docs/plan/p8-11-cancel-rule.md),
  [design](../../docs/superpowers/specs/2027-01-01-teacher-cancel-rule-design.md)).
  `lessons` has three new columns, `called_off`, `free_for` and
  `free_written_off`, and the status `written_off` (migration `0004`). No screen
  writes them yet. The fields of the app are optional and there only when they say
  something, as DM-42 asks: never `null`, never `false`.
  - **DM-47. A lesson that leaves its day says who called it off, and whether it
    was late.** A cancel and a move are one thing, so both store it in
    `called_off`. Empty on such a lesson means "not known", never "the teacher".
    **(the owner, 2027-01-01; the one column for both facts is ours)**
  - **DM-48. Only planning changes what a month costs:** days added or removed in
    "Lesson dates", and the price. Calling a lesson off, giving it a day, a
    write-off and their undo never change a payment message. One exception: the
    undo of a "cancelled, not paid" lesson from before this rule puts it back into
    its month. **(the owner, 2027-01-01)** A schedule change does not change it
    either: the lesson keeps its charged month (DM-51). "Remove" is planning.
    **(the owner, 2027-01-02)**
  - **DM-49. A free lesson says so itself.** `free_for` points to the lesson that
    the teacher called off late. It is worth 0 and is in no payment message, in any
    state. A move copies the link. **(the owner, 2027-01-01; the link is ours)**
  - **DM-50. What a group is owed is worked out, never stored** (`owedOf` in
    `shared/planner/lesson-lists.ts`). A free lesson is stored only when it has a
    day. Never store a lesson with an invented day. **(ours)**
  - **The rules between two lessons are the server's**, as for DEF-046:
    `freeLessonsProblem` in `shared/planner/changes.ts`. The database checks each
    row alone.

- **Built in batch 8.12 (2027-01-02).** This lesson, or this and all later ones
  ([page](../../docs/plan/p8-12-later-lessons.md),
  [design](../../docs/superpowers/specs/2027-01-02-calendar-like-lessons-design.md),
  `shared/planner/later-lessons.ts`). No table changed, and no screen uses it yet.
  - **DM-51. A schedule change gives a lesson a new day; calling off gives the
    group a new lesson.** In the first the lesson keeps its id and its charged
    month, nothing is owed, and nobody is asked who. In the second the old lesson
    says who called it off. A late lesson is called off, unless she says that the
    change was agreed in time. Never use one for the other. **(the owner,
    2027-01-02)** So a saved lesson that has another day on the screen is part of
    a schedule change, and the answers to a conflict rest on that
    ([state-management.md](state-management.md)).
  - **DM-52. "Later lessons" are worked out, never stored:** the same group and
    weekday, a later day, planned, and not placed by hand. "Placed by hand" means
    that a called-off lesson points to it (`moved_to`), or that it is a free lesson
    (`free_for`). One function says it, `laterLessonsOf`. **(the owner,
    2027-01-02)**

## Changes and history

- **DM-18. Do not delete a lesson that was cancelled or moved.** Change its
  status and keep the row. Calendar standards also have a cancelled status
  [R2]. Google tells apps to remove their copy of a cancelled event [G1], but
  this is our own record and the teacher needs to see it. No source covers a
  moved lesson. **(ours)**
- **DM-19. A save names the version it changes**, and the server refuses an old
  version with `409`, as `baseUpdatedAt` does today. With one row per item, the
  conflict is about that item only. [G2]
- **DM-32. Whatever changes the ids of a whole planner must say so.** A
  version per item (DM-19) works only while the ids stay. A replacement, a
  move, and "everything at a moment" in `restore-planner.sql` add one to
  `replaced_revision`, in the same transaction. **A planner that starts new
  starts at a random number**, because the one before it may have been
  deleted while a tab still holds it, and a counter that starts at 0 again
  would match. A new way to replace or to start a planner must do the same, or
  a device with the old ids saves every group twice (DEF-059). **(ours**, from
  the pattern of IMAP's `UIDVALIDITY`; sources on the 8.6c page**)**
- **DM-20. A change to more than one row runs in one transaction**, so it
  happens completely or not at all. **(ours)**
- **DM-21. A table that replaces a document keeps a history.**
  `document_versions` is the teacher's safety net today. No batch may remove it
  without an equal replacement. **(ours)**
- **DM-22. A migration only adds.** Copy the old data, compare it, and leave the
  original until the teacher has confirmed the new data. The steps on Neon are
  in [backend.md](backend.md). Batch 6.3 worked the same way. **(ours)**

## Access and speed

- **DM-23. Every query carries `WHERE user_id = …`.** Add each new table to
  `api/documents-scope.test.ts`, or the test does not protect it. Row-level
  security is a useful second check, but the owner of a table bypasses it, so it
  does not replace this rule. [P7]
- **DM-24. Do not use a session `SET` on the pooled connection.** The next
  request may get the same connection and the same setting. Use a setting that
  ends with the transaction. [N1]
- **DM-25. Add an index for a query that exists.** Start with the primary key,
  the foreign keys and `(user_id, local_date)`. Add another only after a slow
  query was measured. **(ours)**

## Data from other systems

These rules wait for the calendar and payment batches.

- **DM-26. Keep our own record and store the other system's id beside it.** For
  Google Calendar, store the calendar id, the event id, the last `etag` and the
  sync token. [G1, G2]
- **DM-27. A payment record is never edited or deleted.** Correct a mistake with
  a new record that points to the wrong one. [W3]
- **DM-28. Store the id of every received payment event under a unique
  constraint.** Stripe can send an event twice, and in any order. [S2]
- **DM-29. Access tokens for other services are secrets.** Store them encrypted,
  in their own table. They never go into a document, a backup file or a log.
  **(ours)**
