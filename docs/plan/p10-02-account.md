# Batch 10.2 — Account and the defaults

Phase 10 · [Plan home](README.md) · Prev: [10.1](p10-01-new-look.md) · Next: 10.3
([#178](https://github.com/denysLystopadskyy/lesson-planner/issues/178)) · Issue:
[#177](https://github.com/denysLystopadskyy/lesson-planner/issues/177)

**This page is written in two parts.** Part A is the data and the rules, with no screen. Part B is the
screens, built after batch 10.1 was on `main` (`93d9819`).

## Goal

Every default is under Account: the price for each person, the currency, the lesson length and the text of the
payment message. A new group starts with them. Nothing else changes them by accident.

## Test basis

- Issue #177, "Done when".
- [The planner around a calendar](../superpowers/specs/2026-12-31-app-redesign-design.md), Part 4.
- The [plan](../superpowers/plans/2026-12-17-lesson-tracking.md), section 10.2.
- The approved demo and its seven calls, below.
- [data-modeling.md](../../.claude/context/data-modeling.md): DM-2, DM-13, DM-31. The limits in `shared/limits.ts`.
- The code that exists: `saveDraft`, `importCsv` and `clearAllData` in `App.tsx`.

## Existing solutions

- **Products and design guides:** [RP-16](../research/rp16-account-defaults.md).
- **Reused from this repository:** `isLessonMinutes` and the price limits (`shared/limits.ts`, `changes.ts`), `checkPrice`
  (`app/src/limits.ts`), `withScreenGroups`, `withGroupTimes`, `cascadeDefaultPrice`, `fromDocument`.
- **No library.** The batch adds two values to a document that exists.

**The second press (fix round 1).** How others keep a press that was meant for the page away from a question:

| Source                                                                                                                                                | What it does                                                                                                                                       |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Chromium, `input_event_activation_protector.cc`](https://chromium.googlesource.com/chromium/src/+/lkgr/ui/views/input_event_activation_protector.cc) | The browser's own prompts ignore a press for the time of a double click after they appear. Mouse, touch and keys                                   |
| [Firefox, bug 583175](https://bugzilla.mozilla.org/show_bug.cgi?id=583175)                                                                            | Its permission prompts take no press for 500 ms (`security.notification_enable_delay`)                                                             |
| [Apple, Alerts](https://developer.apple.com/design/human-interface-guidelines/alerts)                                                                 | An uncommon action that cannot be undone needs a question "in case they initiated the action accidentally". It names no guard against a second tap |

**Chosen: a guard in time, for 500 ms, in the shared dialog.** A layout alone cannot do it: where the answer meets the button
depends on the window and on how far the page is scrolled. No library: it is one hook of a few lines.

## UI research, demo and approval

- **Research:** [RP-16](../research/rp16-account-defaults.md), and [RP-15](../research/rp15-app-redesign/rp15-app-redesign.md).
- **Demo:** [Account and the defaults](https://claude.ai/artifact/5ASMhwn1v2Bf1DjBJmxtKi) in Claude design. Private to the
  owner, invented data only.
- **The question, on a question card on 2027-01-01, word for word:** "Do you approve the demo for batch 10.2, Account and
  the defaults (https://claude.ai/artifact/5ASMhwn1v2Bf1DjBJmxtKi), with the seven calls in the yellow note beside the
  Account page?"
- **The options:** "Approve as shown" and "Change something".
- **The owner's answer, word for word:** "Approve as shown"
- Recorded first as a
  [comment on #177](https://github.com/denysLystopadskyy/lesson-planner/issues/177#issuecomment-8269698717).

**The seven approved calls.** The batch session proposed them, because the design note is silent there.

1. The button in the header says **Account**, not the e-mail address.
2. Two Save buttons, **Save defaults** and **Save text**.
3. **Clear All Data** stands at the end of the page, away from the backup buttons.
4. **Clear All Data** also puts the three defaults back to 0, UAH and 90. The time zone stays.
5. An empty price is saved and shown as 0.
6. **Edit the text** opens Account at the text. **Back to the message** opens the same message again, with the new text.
7. On this page, questions of the app replace the browser's OK and Cancel.

### The second card: the real screens (2027-01-01)

The owner got five pictures of the app beside the demo, the phone ones at 375 × 667 in full size, and one card with
three questions.

**Question 1, word for word:** "Batch 10.2 (Account) is built. Do you approve the real screens, which differ from your
approved demo as listed here? PHONE, 375 px wide: (1) the first group starts HIGHER: at 378 px with the start card (live
today 430) and at 308 without it (today 360), because the header lost one line. (2) In the header the words on "+ Add
Group" and "Account" are 14 px, in the demo 16. That is your phone fix of batch 10.1. So both buttons are narrower, and
still 44 px high. (3) In the review step "Copy & Close" ends at 561 px of 667 (live today 541), because of the new line
with "Edit the text". No scroll is needed. PHONE AND LAPTOP: (4) after Save, the page says "Saving…" beside the button
until the server answers, and only then "Defaults saved…" or "Text saved". (5) If she typed something and presses "+ Add
Group", then "Discard it" opens the new group at once; in the demo it showed the planner. (6) A file that cannot be read
still gives the browser's own message with OK; the demo did not show this case. (7) The last step of a new group keeps
today's line "90 minutes" with "Change", with her default in it; the demo had a plain field. Nothing else moved. The
pictures are in the chat above." **Answer:** "Approve as shown"

**Question 2, word for word:** "A default lesson length of 60 minutes. Today a group that was never set up, and has 60 from
the old app, is shown with 90 in its form (your rule of 2026-12-31). What should happen if the teacher sets her default
length to 60?" The options:

- "Show 60 (Recommended)": "New groups show 60, as she chose. Old groups that were never set up then show 60 too, not 90.
  This is how it is built now."
- "Keep showing 90": "Old groups that were never set up show 90, as today. But a new group would also show 90 in its last
  step, although her default is 60."

**Answer:** "Keep showing 90"

**Question 3, word for word:** "May I start the GitHub workflow "baselines.yml" on the branch of batch 10.2? It makes the 13
Linux test pictures that CI compares with: 10 that show the new header, and 3 new ones (the Account page, refused defaults,
the question before Clear All Data). It changes nothing in the repository; I check the pictures and commit them."
**Answer:** "Yes, start it"

**Three details that the card did not name.** They came after it, or were missed. The owner accepted them on the third card
([Fix round 1](#fix-round-1-2027-01-01)):

- **Sign out with something typed** asks two questions: first "Sign out of this planner?", and after her yes "Discard what
  you typed?". The demo did not show this case.
- **The text field of the review step** is 268 pixels high, as in the demo, and 300 today.
- **The Account button stays** in the header when her session ends on another device. Her address went away then.

## Design of Part A

**Two more fields in the settings document:** `defaultPriceMinor` (for each person, in the smallest unit of the
currency, DM-13) and `defaultMinutes`. No table changes.

| Rule                                                                                   | Where                                                                        | Source                    |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------- |
| A document without the two fields means 0 and 90                                       | `fullSettings` in `app/src/settings.ts`, and only there                      | The design, Part 4        |
| A new group starts with the three defaults                                             | `emptyDraft` in `app/src/group-draft.ts`                                     | The design, Part 4        |
| An existing group keeps its values                                                     | `draftFromGroup`, the same file                                              | The design, Part 4        |
| Saving a group changes no default                                                      | `withSavedGroup` in `app/src/planner-edits.ts`                               | The design, Part 4        |
| A CSV import keeps the three defaults, the text and the time zone                      | `itemsOfCsv`, the same file                                                  | The design, Part 4        |
| Clear All Data: 0, UAH, 90 and the first text. The time zone stays                     | `clearedItems`, the same file                                                | Approved call 4           |
| The length is a whole number from 5 to 1440; the price has the limits of a group price | `defaultsRefusal` in `app/src/defaults-draft.ts`; the server in `changes.ts` | The design, Part 4; DM-31 |
| An empty price is 0                                                                    | `settingsOfDraft`, the same file                                             | Approved call 5           |
| A new backup file always holds all three defaults. An older one loads with 0 and 90    | `createPlannerBackup`, `fullSettings`                                        | The design, Part 4        |

**Why the fields are optional, and not filled in when the planner loads.** Every stored document lacks them today.

- A filled copy on the screen would differ from the saved one. Every account would show a change that waits to be
  saved, at its first open.
- An older backup file carries a checksum of its own content. A filled copy would not match it, and her own file would be
  refused as damaged.

The type says that a field can be missing, so the compiler refuses code that forgets it.

### The builder's calls in Part A

The owner can change each of them.

1. **A length of 60: taken back.** Part A let the rule "60 on a group that was never set up is shown as 90" rest when her
   default is 60. The owner decided against it on the second card: "Keep showing 90". So the rule of 2026-12-31 has no
   exception. **What follows:** with a default of 60, a new group is made with 60, its last step shows 90, and Save there
   writes 90, unless she changes it.
2. **The conflict dialog** says "The setting for new groups was changed on another device." It said "The default
   currency", and now it can be any of the three.
3. **The groups of a CSV file get 90 minutes, as today,** not her default. The file has no lengths, and the design does not
   say more.
4. **The version of a backup file stays 2.** An older app reads a new file, because it allows fields that it does not know.

## Design of Part B

| Question                                 | Answer                                                                                                                                       | Where                         |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| What is an untouched form?               | `null`. It shows the stored value, so a load reaches it. Typed back to the stored value, it is untouched again                               | `account-state.ts`            |
| When does a load wait?                   | While something is typed on Account, or a question is open. A dialog of the app does not stop the page, as `window.confirm` did              | `editing` in `App.tsx`        |
| What does a conflict drop?               | What she typed on Account, an open question and the message under review, in the render that shows the loaded planner (DEF-064)              | `dropOldCopies`               |
| How does she leave with something typed? | A button of the app asks first and then goes. After the browser's Back the page stays, with the question                                     | `leaveAccount`, `routeToShow` |
| How does she get back to the message?    | The message is remembered as group and month, so **Back to the message** and the browser's Back both open it, made again with the saved text | `review` in `App.tsx`         |
| When does the page say "saved"?          | Only after the server answered. Until then it says what the header says                                                                      | `savedWords`                  |
| Was a backup older than this batch?      | Asked of the settings in the **file**. The stored settings of every account lack the two values too                                          | `isFromBeforeDefaults`        |
| What if the session ends elsewhere?      | Account stays open, with the address the planner opened with. **Save Backup** was in the header, and it is what saves her work then          | `email` in `App.tsx`          |
| What does `#/template` do?               | It opens Account at the text, as `#/account/text` does                                                                                       | `route.ts`                    |

`Toolbar.tsx` and `TemplateModal.tsx` are gone. `useHashRoute.ts` did not change (DEF-068).

### The builder's calls in Part B

1. **A file that the app refuses** still gives the browser's message. Call 7 is about questions, and this is none. On the
   second card.
2. **Clear All Data also ends the offer to undo an earlier import.** The question says that there is no way back.
3. **A CSV file keeps what she typed** on Account. A backup and Clear All Data replace the text and the defaults, as their
   question says, so they drop it.
4. **DEF-075 stays open.** The approved question before a CSV file names lesson times, states and the number of people, and
   not the usual times and the usual length. Its two `test.fixme` cases read the new question.

## Fix round 1 (2027-01-01)

Two independent reviewers read `f992f42`. They found one blocker and four smaller defects, and checks that could not fail.

| #   | Found                                                                                                                                                   | Now                                                                                                                                               | Where                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| 1   | **Blocker.** A double tap on **Clear All Data** deleted everything: at 375 × 667 "Yes, clear all data" opens over 28 of the 44 px of the pressed button | A question takes no press in its first 500 ms, on any answer or beside it. An ignored press starts the time again. Escape works at once           | `use-early-press-guard.ts`, in `Dialog`        |
| 2   | **Undo the import** after a CSV file put back an old text and old defaults                                                                              | It puts back the groups and the lessons. Her defaults, text and time zone stay                                                                    | `undoneImport`                                 |
| 3   | **Back to the message** outlived its group, and led to an empty form that saved a real "Untitled Group"                                                 | The message ends when the planner is replaced. And the address of a group that is not there shows the planner                                     | `replaceFromAccount`, `openGroup` in `App.tsx` |
| 4   | "4 is not allowed" stayed beside the good value 90                                                                                                      | A reason is shown only while its field holds the refused value                                                                                    | `shownRefusal`                                 |
| 5   | Clear All Data said "deleted" before the server answered, also offline                                                                                  | It says "Deleting all groups and lessons…", then "Not deleted yet." or "Nothing is deleted in your account.", and "deleted" only after the answer | `clearWords`, `withClearAnswered`              |

**What went further than the findings:**

- **The confirmation of "Delete my account and data" had the blocker too.** Its "Yes" opens over 16 px of the pressed button at
  375 × 667 and over 25 px at 320 × 568. It has the same guard.
- **The cause of 3 was older than this batch:** any link to a group that is gone opened the empty form. Ending the message alone
  would have left the browser's Back as a way there.
- **After the undo of a backup** nothing says "saved" beside the two buttons: what she saved since went back too.

**Not covered by the guard:** the dialog "Changed on another device". It is no answer to a press: it opens when the server
answers. It did so before this batch, and it has no guard against a press that lands on it in that moment. The questions that are still
the browser's own (delete a group, leave a form) never had the problem.

### The third card: what no card had named (2027-01-01, about 12:25 UTC)

The orchestrating session asked the owner. **The question, word for word:**

> Batch 10.2 (pull request 189, Account): the two reviews found one blocker, which is being fixed now (on a phone a double tap on "Clear All Data" deleted everything before the question could be read). They also list visible details that no card named in words. (1) "Sign out" stands at the end of the longer Account page, so she scrolls to reach it: on a phone 1851 px down (today 480), on a laptop 1484 (today 367). (2) Sign-out with typed text asks two questions. (3) After loading a backup or clearing the data she stays on Account; today she goes to the planner. (4) The Account button stays when her session ends elsewhere; a save then says "Sign in to save". (5) The conflict dialog says "the setting for new groups", today "the default currency". (6) In the message step the text field is 268 px high (today 300), and "Copy & Close" ends 8 to 20 px lower, still with no scroll. (7) At 540 and 768 px wide the header is lower: 109 and 72 px, today 119 and 152. New with the fixes: (8) a question can no longer be answered by the second tap of a double tap. (9) "Undo the import" after a CSV file brings back the groups and lessons only, and keeps her text and defaults. (10) Clear All Data says "deleted" only when the server has answered. Do you accept these details?

**Answer:** "Accept them (Recommended)"

What was measured, here and by the reviewers. "Before" is batch 10.1. **Four things in this table were not in the question:**
the place of **+ Add Group**, the three new lines of words, the length of the page as a number, and where "It cannot be undone"
stands.

| What                                                               | Before                                                    | After                                                                        |
| ------------------------------------------------------------------ | --------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Sign out with something typed on Account                           | One question                                              | Two: "Sign out of this planner?", then "Discard what you typed?"             |
| The text field of the review step                                  | 300 px high                                               | 268 px high                                                                  |
| The Account button when the session ends on another device         | It goes                                                   | It stays                                                                     |
| The conflict dialog about the settings                             | "The default currency was changed on another device"      | "The setting for new groups was changed on another device"                   |
| The header at 540 px wide                                          | 119 px high                                               | 109 px                                                                       |
| The header at 768 px wide                                          | 152 px high                                               | 72 px                                                                        |
| **+ Add Group** at 1280 × 720, its left edge                       | 484 px                                                    | 492 px                                                                       |
| The length of the page Account, 375 × 667                          | 821 px                                                    | 2343 px                                                                      |
| The length of the page Account, 1280 × 720                         | 720 px                                                    | 1890 px                                                                      |
| **Sign out**, from the top of the page, 375 × 667                  | 480 px                                                    | 1851 px                                                                      |
| **Sign out**, from the top of the page, 1280 × 720                 | 367 px                                                    | 1484 px                                                                      |
| After a file is loaded, or after Clear All Data                    | She is on the planner                                     | She stays on Account, at its top                                             |
| The foot of **Copy & Close**: 375 × 667; 375 × 812; 1280 × 720     | 541; 614; 568 px                                          | 561; 634; 576 px                                                             |
| The foot of **Copy & Close** at 1366 × 650 (the reviewers' number) | Not recorded                                              | 541 px                                                                       |
| The line about `<recipient>` and `<account>` in the review step    | It named **Edit Template**                                | "Put in your payment details once with “Edit the text”."                     |
| The same hint beside the text                                      | In the dialog of the template                             | On Account, under **Payment message**                                        |
| The line after a CSV file                                          | "The backup was loaded and everything here was replaced." | "The CSV file was loaded. Your defaults and your message text are the same." |
| "It cannot be undone" about deleting the account                   | On Account and in the confirmation                        | In the confirmation only                                                     |

### The fourth card: six effects of the fixes (2027-01-01, about 13:55 UTC)

The third card was asked while this round was being built, and it did not name them. The orchestrating session asked again.
**The question, word for word:**

> Batch 10.2 (pull request 189): the fixes are in, and they have six visible effects that my last card did not name. (1) In the first half second of any question, a tap, a click beside it and Enter do nothing. (2) "Delete my account and data" has the same half second. (3) A link to a group that no longer exists shows the planner; before, it opened a form for "Untitled Group". (4) "Back to the message" disappears after she loads a backup, clears the data or undoes an import. (5) In the defaults, the red reason comes back when she types a refused value again. (6) Clear All Data has new words. While it waits: "Deleting all groups and lessons…". Offline: "Not deleted yet. The app cannot save in your account now, and it keeps trying. Keep this page open until the top says 'Saved'." If the server refuses or another device saved first: "Nothing is deleted in your account." Do you accept these six?

**Answer:** "Accept them (Recommended)"

The same six in detail. "Back to the message" goes after a CSV file too:

| What                                                                                         | Before this round (`f992f42`)                               | After                                                                                                                                                                                                                                       |
| -------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A question in its first half second (fix 1)                                                  | A press or Enter is an answer. Enter at once saves a backup | Nothing to see. A press, Enter and a click beside it do nothing. Escape works                                                                                                                                                               |
| "Delete my account and data" (a screen of batch 6.5) in its first half second                | A press or Enter is an answer                               | The same as above                                                                                                                                                                                                                           |
| The address of a group that is gone, by a link or the browser's Back (older than this batch) | The form "Add Group" with "Untitled Group"                  | The planner                                                                                                                                                                                                                                 |
| **Back to the message** after a file is loaded, after Clear All Data or after an undo        | It stays, and leads to a wrong form                         | It goes                                                                                                                                                                                                                                     |
| A refused value, typed again after she changed it                                            | No reason until she saves                                   | The reason comes back at once                                                                                                                                                                                                               |
| The words about Clear All Data (fix 5)                                                       | "All groups and lessons are deleted." at once               | "Deleting all groups and lessons…" first. Offline: "Not deleted yet. The app cannot save in your account now, and it keeps trying. Keep this page open until the top says “Saved”." If it is refused: "Nothing is deleted in your account." |

## Fix round 2 (2027-01-01)

A second reader read fix round 1 as a differential, at `8d60a4d`. No blocker: no press got through earlier than 502 ms after a
question opened. It found one hole, and the work on it found a second.

**A long second press still deleted everything.** An early press starts the time again. Held for longer than that, its release
came after the time and was an answer. Measured here: held 499 ms it was safe, and held 500, 700, 900 or 1200 ms it cleared the data
or signed her out, with the mouse and with a finger.

**Now a press counts by its beginning.** The guard remembers that a press began too early, and ignores its click whenever it comes.
A click of the keyboard has no press before it, so an early press that ends without a click swallows no later Enter and no later
press. Both are tested. **The item "a long press" of C22 covered only 100 ms before this round.**

**An ignored press also moved the focus.** A browser gives the focus to what is under a `mousedown`. So after a double click the focus
stood on "Yes, clear all data", and the next Enter deleted everything. A touch did the same: the browser sends its `mousedown` when
the finger leaves, and after a long touch the half second is over by then. The guard now keeps the focus where it was for every press
that began too early. After the half second a press gives the focus and works at the first time, as before.

**Four effects that neither the third nor the fourth card named.** The second reader found the first three. When this was written,
the owner had not been asked about them:

| What                                                                   | Before                                                                  | After                                                                            |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| She taps a question again and again, each time within half a second    | The second tap is an answer                                             | The question keeps waiting until half a second has gone by without a tap         |
| The words "Defaults saved" and "Text saved" after the undo of a backup | They stay                                                               | They go, because what was saved went back too                                    |
| The undo of a CSV file after she changed the time zone                 | The old time zone comes back                                            | The new one stays, and the planned lessons from today on are in it               |
| An early mouse press or touch on a question                            | It moves the focus to the answer under it, also to the one that deletes | It no longer moves the focus to the destructive answer. This is from fix round 2 |

## Product risks

| Risk                                                                 | Likelihood | Impact | Risk level | Effect on testing                                                               |
| -------------------------------------------------------------------- | ---------- | ------ | ---------- | ------------------------------------------------------------------------------- |
| R1: the payment message changes                                      | 1          | 3      | 3 medium   | The golden messages stay as they are; the price rule of a saved group is pinned |
| An existing group takes a new default                                | 2          | 3      | 6 high     | The full decision table C5, and C6                                              |
| Her own older backup is refused, or loads with a wrong value         | 2          | 3      | 6 high     | C8, with a checksum that the test computes itself                               |
| Every account shows an unsaved change at its first open              | 2          | 2      | 4 medium   | C11, and fault seeding                                                          |
| Clear All Data removes more than its question says (Part B)          | 1          | 3      | 3 medium   | C10; the question in Part B                                                     |
| A load or a conflict writes over what she types (Part B)             | 2          | 3      | 6 high     | C20; C29 and C12 of batch 8.6 moved to the new page; fault seeding              |
| A press that was meant for the page answers a question (fix round 1) | 2          | 3      | 6 high     | C22: exact times, at the place where the answer lies over the button            |
| The first group stands lower on a phone (Part B)                     | 2          | 2      | 4 medium   | C21: measured at 375 × 667, with lower limits than before                       |

The numbers are the builder's; the owner has not rated them.

## Entry criteria

- [x] Part A: batch 8.9a is merged (`ae06422`). The test basis is written down.
- [x] The owner approved the demo before any screen code.
- [x] Part B: batch 10.1 is merged (`93d9819`).
- [x] This batch can pass its own exit criteria with only what it ships.

## Test conditions

| ID  | Test condition                                                                                                                                      | Test level                    | Test type                              | Technique                                                                                      | Coverage items                                                                                                                                                                                                                                                                                                                                                        | File                                                                                                                |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| C1  | The length that the server takes                                                                                                                    | Component testing             | Functional, black-box                  | Boundary value analysis, 3-value; equivalence partitioning                                     | 10: absent; 4, 5, 6, 1439, 1440, 1441; not whole; text; null. Each in a save and in a replacement: 20                                                                                                                                                                                                                                                                 | `api/planner-changes.test.ts`                                                                                       |
| C2  | The price that the server takes                                                                                                                     | Component testing             | Functional, black-box                  | Boundary value analysis, 3-value; equivalence partitioning                                     | 9: −1, 0, 1; 99,999,999, 100,000,000, 100,000,001; not whole; text; null. Each in both: 18                                                                                                                                                                                                                                                                            | `api/planner-changes.test.ts`                                                                                       |
| C3  | What the fields refuse, and the words                                                                                                               | Component testing             | Functional, black-box                  | Boundary value analysis, 3-value; equivalence partitioning                                     | 23: 12 lengths, 10 prices, both wrong at once                                                                                                                                                                                                                                                                                                                         | `app/src/defaults.test.ts`                                                                                          |
| C4  | The fields and the stored settings                                                                                                                  | Component testing             | Functional, black-box                  | Equivalence partitioning                                                                       | 10: shown; absent values; stored 0 and 5; 6 prices to the smallest unit; there and back                                                                                                                                                                                                                                                                               | `app/src/defaults.test.ts`                                                                                          |
| C5  | A new group takes the defaults, an existing one keeps its values                                                                                    | Component testing             | Functional, black-box                  | Decision table testing                                                                         | 9: new or existing × 4 kinds of settings; the other fields of a new group                                                                                                                                                                                                                                                                                             | `app/src/defaults.test.ts`                                                                                          |
| C6  | Saving a group changes no default                                                                                                                   | Component testing             | Functional, black-box                  | Decision table testing                                                                         | 9: new or existing × the same or another currency; and 5 that the move out of `App.tsx` must keep                                                                                                                                                                                                                                                                     | `app/src/defaults.test.ts`                                                                                          |
| C7  | The length that the form of a group shows                                                                                                           | Component testing             | Functional, black-box                  | Decision table testing                                                                         | 8: 5 rules of 60; 3 defaults of a new group                                                                                                                                                                                                                                                                                                                           | `app/src/times-draft.test.ts`                                                                                       |
| C8  | The defaults in a backup file                                                                                                                       | Component testing             | Functional, black-box                  | Decision table testing                                                                         | 6: new file; new file of an account without the fields; older version 2; version 1; a wrong length; a wrong price                                                                                                                                                                                                                                                     | `app/src/planner-backup.test.ts`                                                                                    |
| C9  | A CSV import keeps her defaults                                                                                                                     | Component testing             | Functional, black-box                  | Equivalence partitioning                                                                       | 3: a good file, a refused one, her default is another number                                                                                                                                                                                                                                                                                                          | `app/src/defaults.test.ts`                                                                                          |
| C10 | Clear All Data                                                                                                                                      | Component testing             | Functional, black-box                  | Equivalence partitioning                                                                       | 1                                                                                                                                                                                                                                                                                                                                                                     | `app/src/defaults.test.ts`                                                                                          |
| C11 | Settings from before this batch are no change that waits                                                                                            | Component testing             | Functional, black-box                  | Equivalence partitioning                                                                       | 2: no row; a row without the fields                                                                                                                                                                                                                                                                                                                                   | `app/src/planner-sync.test.ts`                                                                                      |
| C12 | The server saves the fields and gives them back                                                                                                     | Component integration testing | Functional, black-box                  | Equivalence partitioning                                                                       | 2: a save, a replacement                                                                                                                                                                                                                                                                                                                                              | `api/planner-save.test.ts`                                                                                          |
| C13 | The conflict dialog names the settings                                                                                                              | Component testing             | Functional, black-box                  | Equivalence partitioning                                                                       | 1                                                                                                                                                                                                                                                                                                                                                                     | `app/src/conflict-lines.test.ts`                                                                                    |
| C14 | `App.tsx` uses the rules: a group in another currency, and a CSV file, keep the default                                                             | System testing                | Functional, black-box                  | Decision table testing                                                                         | 2                                                                                                                                                                                                                                                                                                                                                                     | `e2e/features/group-regressions.spec.ts`, `csv-import-export.spec.ts`                                               |
| C15 | The two forms: what they show, refuse, save, and say after it                                                                                       | Component and system testing  | Functional, black-box                  | Boundary value analysis (4, 5, 1440, 1441); equivalence partitioning; state transition testing | 25: 10 rules, 15 on the screen                                                                                                                                                                                                                                                                                                                                        | `app/src/account-state.test.ts`, `account-questions.test.ts`, `e2e/features/account-page.spec.ts`                   |
| C16 | A new group starts with the defaults on the screen; an old one does not change; Cancel shows the planner                                            | System testing                | Functional, black-box                  | Scenario-based testing                                                                         | 2                                                                                                                                                                                                                                                                                                                                                                     | `account-page.spec.ts`                                                                                              |
| C17 | The questions: Clear All Data, both files, sign out, leaving with something typed (4 ways × 2 answers); the session ends elsewhere                  | Component and system testing  | Functional, black-box                  | Decision table testing; state transition testing; boundary value analysis                      | 42: 24 rules, 18 on the screen                                                                                                                                                                                                                                                                                                                                        | the three files of C15                                                                                              |
| C18 | **Edit the text**, **Back to the message**, the addresses                                                                                           | System testing                | Functional, black-box                  | State transition testing; equivalence partitioning                                             | 7                                                                                                                                                                                                                                                                                                                                                                     | `account-page.spec.ts`                                                                                              |
| C19 | **Copy message** in 3 taps for the first group on a phone, each control in view before the tap                                                      | System testing                | Functional, black-box                  | Scenario-based testing                                                                         | 1. The golden messages are unchanged                                                                                                                                                                                                                                                                                                                                  | `account-page.spec.ts`                                                                                              |
| C20 | No load replaces what she types or what a question is about; an untouched form follows the load                                                     | Component and system testing  | Functional, black-box                  | State transition testing                                                                       | 13: 9 rules, 4 on the screen                                                                                                                                                                                                                                                                                                                                          | the three files of C15                                                                                              |
| C21 | The look of Account and of the shorter header, laptop and phone                                                                                     | System testing                | Non-functional (layout, accessibility) | Checklist-based testing; boundary value analysis; equivalence partitioning                     | 33: 12 screens, 2 places of the first group, 5 widths of the header, 1 save, 13 pictures                                                                                                                                                                                                                                                                              | `look-of-controls.spec.ts`, `visual-layout.spec.ts`                                                                 |
| C22 | A press that was meant for the page does not answer a question: Clear All Data, Sign out, the erasure of the account                                | System testing                | Functional, black-box                  | Boundary value analysis (499, 500 ms); state transition testing                                | 74: 3 questions at 5 sizes × 80, 150, 250, 350 and 499 ms; 500 ms for each; 2 questions × mouse and finger × held 100, 499, 500, 700, 900 and 1200 ms; a third press, a press beside it, Enter before and after, an early touch with no click then Enter or a press, Escape; 2 questions × 2 sizes × double click, double tap, long touch, and a press after the time | `e2e/features/question-second-press.spec.ts`                                                                        |
| C23 | Nothing old stays after the planner was replaced: undo, the message, a refusal, the words about Clear All Data, the address of a group that is gone | Component and system testing  | Functional, black-box                  | Decision table testing; state transition testing                                               | 30: 22 rules, 8 on the screen                                                                                                                                                                                                                                                                                                                                         | `account-state.test.ts`, `account-questions.test.ts`, `defaults.test.ts`, `account-page.spec.ts`, `routing.spec.ts` |

Part A has 114 coverage items, and Part B 227.

## Tasks

- [x] Research, demo, approval.
- [x] Part A. Red: the stubs and the tests. Green: the rules. `App.tsx` and `GroupModal.tsx` call them.
- [x] Part A. Records: `storage-data-contract.md`, `data-modeling.md`, `state-management.md`.
- [x] Part B, after 10.1: `main` taken in with a merge; Account, the header, the review step, the questions; C15 to C21.
- [x] Part B: the comparison with the demo at three sizes; the second card.
- [x] Part B: the pictures for macOS.
- [x] Part B: the pictures for Linux.
- [x] Part B: the hub, the plan block, the context files.
- [x] Fix round 1: the five defects, the missing checks, this page.
- [x] Fix round 2: the long press, the keyboard, this page.

## TDD log

| Step  | Commit    | Command                                                                                                                                                         | Result                                                                                                                                                                                                          |
| ----- | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red   | `db80902` | `npx vitest run app/src/defaults.test.ts app/src/times-draft.test.ts app/src/planner-backup.test.ts app/src/conflict-lines.test.ts api/planner-changes.test.ts` | fails with: `not implemented` (84 failed; also 90 in place of her default, and values that the server took)                                                                                                     |
| Green | `188327f` | `npx vitest run app/src/defaults.test.ts app/src/times-draft.test.ts app/src/planner-backup.test.ts app/src/conflict-lines.test.ts api/planner-changes.test.ts` | passes                                                                                                                                                                                                          |
| Test  | `d7e0155` | `npx vitest run app/src/planner-sync.test.ts api/planner-save.test.ts`                                                                                          | C11 and C12: characterization, passes at once. The same commit adds the two end-to-end cases of C14                                                                                                             |
| Red   | `934ef16` | `npx vitest run app/src/account-state.test.ts app/src/account-questions.test.ts app/src/route.test.ts`                                                          | fails with: `not implemented` (40 failed)                                                                                                                                                                       |
| Green | `a9bb226` | the same                                                                                                                                                        | passes                                                                                                                                                                                                          |
| Red   | `5ddebe4` | `npx playwright test e2e/features/account-page.spec.ts --grep never`                                                                                            | fails with: `element(s) not found`. The whole file: 41 of 42 failed. The one that passed is the three taps of C19: that must not change, so it is a regression test                                             |
| Green | `c1afd55` | `npx playwright test e2e/features/account-page.spec.ts`                                                                                                         | passes                                                                                                                                                                                                          |
| Test  | `3ea7bba` | `npx vitest run app/src/account-state.test.ts`                                                                                                                  | characterization, found by fault seeding: each field of the defaults alone counts as typed                                                                                                                      |
| Red   | `1c88e7d` | `npx vitest run app/src/times-draft.test.ts`                                                                                                                    | fails with: `expected '60' to be '90'` (1 failed)                                                                                                                                                               |
| Green | `d4b3179` | `npx vitest run app/src/times-draft.test.ts`                                                                                                                    | passes                                                                                                                                                                                                          |
| Red   | `15267aa` | `npx playwright test e2e/features/account-page.spec.ts --grep tick`                                                                                             | fails with: `Expected: "none"` (3 failed with the two sign-out cases: a tick beside "Saving…", and typed text lost before "Stay signed in")                                                                     |
| Green | `2db1fb2` | the same                                                                                                                                                        | passes                                                                                                                                                                                                          |
| Red   | `ee95230` | `npx playwright test e2e/features/question-second-press.spec.ts --grep third`                                                                                   | fails with: `element(s) not found`. The whole file: 28 of 32 failed. The four that passed must pass: a press after 500 ms is an answer, and Escape works                                                        |
| Green | `aa22132` | the same                                                                                                                                                        | passes                                                                                                                                                                                                          |
| Red   | `05d65cf` | `npx vitest run app/src/account-state.test.ts app/src/account-questions.test.ts app/src/defaults.test.ts`                                                       | fails with: `to deeply equal` (15 failed). Six of seven end-to-end cases failed too. The seventh guards **Back to the planner** against the plain fix of finding 3                                              |
| Green | `97387ac` | the same                                                                                                                                                        | passes                                                                                                                                                                                                          |
| Test  | `7e0e118` | `npx playwright test e2e/features/account-page.spec.ts e2e/features/sign-in-screen.spec.ts`                                                                     | characterization: the checks that the reviewers missed. Fault seeding shows that each can fail                                                                                                                  |
| Red   | `97387ac` | `npx playwright test e2e/features/remote-import.spec.ts --grep Forward`                                                                                         | fails with: `not.toHaveURL(expected) failed`. **Not a commit of its own:** a regression that `97387ac` made, and C29, which was there before, found it in the full suite. The address of a dropped group stayed |
| Green | `e9d3c5f` | the same                                                                                                                                                        | passes                                                                                                                                                                                                          |
| Test  | `798f897` | `npx playwright test e2e/features/account-page.spec.ts`                                                                                                         | **Written after its code**, which came with `97387ac`: an undo ends the message of an imported group. The fault "the message outlives an undo" makes it fail                                                    |
| Red   | `db10228` | `npx playwright test e2e/features/question-second-press.spec.ts --grep 700`                                                                                     | fails with: `toBeEnabled() failed`. All holds: 16 of 24 failed, each of 500 ms or longer                                                                                                                        |
| Green | `5b2f15a` | the same                                                                                                                                                        | passes. **Characterization in the Red commit:** the three cases of the keyboard and of the touch without a click passed at once. Their faults are in "Fix round 2" under fault seeding                          |
| Red   | `2c91a6c` | `npx playwright test e2e/features/question-second-press.spec.ts --grep double`                                                                                  | fails with: `toBeFocused() failed`. 12 of 16 failed, after the second press. The four that passed must pass: a press after the half second                                                                      |
| Green | `7075063` | the same                                                                                                                                                        | passes                                                                                                                                                                                                          |

**C14 was written after Green,** because it needs the app and not a module. Both cases were run against the red commit in a
copy of the repository, and both failed there: `defaultCurrency` was `PLN` where `UAH` was expected. They pass on the green commit.

**Two changes of the tests in the Green commit `c1afd55`.** The locator of "Text saved" found two live regions, and the count of Tab
presses in `a11y.spec.ts` was still that of the old header. **One check was added after the code:** no button of the header or
of Account stands on two lines. Without the fix it failed with `Load Backup` and `Load CSV`.

**Do not rebase this branch.** Take `main` in with a merge, or the commit names above change.

## Acceptance criteria

- [x] **Given** defaults of 450, PLN and 120 **When** she adds a group **Then** it starts with them, and her other groups
      keep their values. (C5, C16)
- [x] **Given** a default of UAH **When** she saves a group in PLN **Then** the default is still UAH. (C6, C14)
- [x] **Given** the length field **When** she saves 4 or 1441 **Then** nothing is saved, and the field says what is allowed.
      (C3, C15)
- [x] **Given** a backup from before this batch **When** she loads it **Then** the defaults are 0 and 90, and she is told.
      (C8, C17)
- [x] **Given** a CSV file **When** she loads it **Then** her defaults and her text stay. (C9, C14)
- [x] **Given** the review step **When** she chooses **Edit the text** **Then** she is at the text, and one button brings her
      back to the message. (C18)
- [x] **Given** the main page **When** she copies the first message **Then** it takes 3 taps, and the text is the same as
      before, byte for byte. (C19)

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI.
- [x] Coverage: Part A 114 / 114. Part B 227 / 227.
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row or an explanation on this page.
- [x] Counts: `test:unit` 2865 passed, 12 skipped, `test:e2e` 545 passed, 11 skipped.

## Specs that changed, and why

| Spec                                                                                                                          | What changed                                                                                                                                                                                                                               |
| ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `backup-menu.spec.ts`                                                                                                         | Gone with the Backup menu (batch 6.4)                                                                                                                                                                                                      |
| `template-editing.spec.ts`, and three cases of `template-review-dialogs.spec.ts`                                              | Gone with the dialog of the template. Save and discard of the text are C15 and C17                                                                                                                                                         |
| `look-of-controls.spec.ts`                                                                                                    | The Backup menu cases are replaced by the two lines of the header at 5 widths. "Backup and Clear All Data keep their place" holds **+ Add Group** and **Account** now. The limits of the first group went **down**: 434 to 382, 363 to 311 |
| `remote-import.spec.ts`, `two-tabs.spec.ts`                                                                                   | The cases of DEF-064 used the template dialog. Typed text on Account takes its place; where the editor must open over the conflict dialog, a group and the time zone do. The pin of DEF-068 uses a group                                   |
| `backup-round-trip`, `csv-import-safety`, `csv-import-export`, `csv-round-trip`, `import-limits`, `data-reset`, `remote-save` | They answer the app's question, not the browser's, and go through Account. What they check in her account is the same                                                                                                                      |
| `sign-in`, `sign-in-screen`, `local-sign-in`, `test-start`                                                                    | The header says **Account**, the address is on the page, and sign-out asks in the app. One check turned round: the button **stays** when the session ends elsewhere                                                                        |
| `smoke`, `group-card-keyboard`, `a11y`, `routing`, `response-headers`, `payment-placeholders`, `visual-layout`                | Fewer buttons in the header; the new page, its refused fields and a question are scanned and have pictures; the new words of the placeholder warning                                                                                       |
| `account-erasure`, `account-page`, `sign-in-screen`, `routing` (fix round 1)                                                  | They wait until a question takes an answer. The end of the session is now shown by "Sign in to save". The address of a missing group shows the planner. New file: `question-second-press.spec.ts`                                          |

## Confirmation and regression testing

No defect is fixed here. **DEF-026** (renaming a group changed the default currency) was closed earlier. Its rule is now
stronger: no edit of a group changes a default. Its end-to-end case stays.

**Impact analysis of Part A.** Three handlers moved out of `App.tsx`: saving a group, the CSV import and Clear All Data. The
rules that must not change are pinned in C6: a blank name, an empty price, and a new price that reaches this month and later
ones. The generated `api/[...all].js` changed, because the server checks the settings. The full unit suite and the full
end-to-end suite ran, with the golden payment messages and all pictures.

**Impact analysis of Part B.** Everything that replaces the planner goes through new dialogs, so the import, undo, conflict and
two-tab specs ran on the new path, and the golden payment messages ran unchanged. The change of the message text goes the
same way to the server as before.

**Removed with their tests:** `importedDefaultCurrency` (`limits.ts`) and the `defaultCurrency` that `deserializeCsv` returned.
Both only served the old rule, that a CSV file sets the default currency.

## Fault seeding

### Part A

30 faults in Part A, each put in alone in a copy of the repository. A control with no fault passed (462 tests), and **all 30
were caught**.

| Defects put in on purpose                                                                                                                                                                                                                                               | Result |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| **The stored values, 6:** an absent price is not 0; an absent length is 60; the stored value loses to the first one; the price is not rounded; the price is shown in the smallest unit; only the first wrong field is named                                             | caught |
| **New or existing group, 6:** a new group ignores the price, the currency or the length; an existing group takes the price, the currency or the length                                                                                                                  | caught |
| **Edits, 9:** saving a group changes the default currency; a new price reaches no month; a CSV file sets the currency, resets the defaults or drops the text; Clear All Data keeps the defaults, keeps the text or resets the time zone; defaults are filled in at load | caught |
| **The length of 60, 2:** (the first is the rule now, by the owner) still read as converted when her default is 60; her default proposed for a converted group                                                                                                           | caught |
| **Backup, 2:** a new file without the absent values; the checksum made of the filled settings                                                                                                                                                                           | caught |
| **Limits, 5:** the server checks no length, no price, or asks for a length; the length from 4; the length to 1441                                                                                                                                                       | caught |

### Part B

42 faults, each alone, in a copy of the repository. Two controls with no fault passed. **Two survived at first:** a form where
only the currency, or only the length, was changed did not count as typed, and no test saw it, because every test changed the
price. The commit `3ea7bba` adds the three fields one by one, and both faults are caught since.

| Defects put in on purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Result |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| **The rules, 19:** a form keeps a copy when typed back (defaults, text); currency or length is not compared; typed defaults or typed text do not count; one save drops the other form; the words about a save stay while she types; a message stays; the time zone dialog is not on the page; the address wins over typed text; a question with nothing typed; an empty stored text shows the first text; one missing value makes a file "older"; an older file is not named; a file without a text says that it has one; now and file swapped; the old bookmark opens the planner | caught |
| **Loads and conflicts, 3:** typed text or an open question lets a load in; a conflict keeps typed text                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | caught |
| **After a yes, 6:** Clear All Data keeps the undo, or what she typed; the "older" message reads the stored settings; a CSV file drops what she typed; Undo keeps the "older" message; nothing scrolls to the top                                                                                                                                                                                                                                                                                                                                                                   | caught |
| **The way, 8:** a button leaves without asking; **+ Add Group** from Account returns there; **Back to the planner** lands on the group; the message is forgotten on Account, or never; the text does not take the focus; a changed message is dropped without asking; the page goes with the session                                                                                                                                                                                                                                                                               | caught |
| **The forms and the look, 6:** "saved" before the answer; the help line stays beside a refusal; a refused length is saved; the button that deletes has the focus; 12 pixels more in the header; the row that broke two buttons in two lines                                                                                                                                                                                                                                                                                                                                        | caught |

### Fix round 1

32 faults, each alone, in a copy of the repository. The control with no fault passed, and **all 32 were caught**.

| Defects put in on purpose                                                                                                                                                                                                                                                                                                                                                                                  | Result |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| **The second press, 8:** no guard on the questions, or on the erasure; 499 or 501 ms; an ignored press does not start the time again; a press beside the question gets through; Escape waits too; a click beside a question does nothing                                                                                                                                                                   | caught |
| **After a replacement, 13:** the undo of a CSV file takes the text or everything back, or keeps the old zone of her lessons; the undo of a backup keeps the new text; the message outlives a replacement, or an undo; a missing group opens its form; **Back to the planner** lands on the group; a reason stays (on the screen, the price, the length); the words "saved" stay or go in the wrong case, 2 | caught |
| **The words about Clear All Data, 6:** "deleted" before the answer, 2; never; taken back by a later edit; a refusal called "not yet"; a conflict called "deleting"                                                                                                                                                                                                                                         | caught |
| **The checks that were missing, 5:** a CSV group, or its lessons, take her default length; **Save defaults** also saves the text; the end of the session gives no notice; the load buttons are not in the tab order                                                                                                                                                                                        | caught |

### Fix round 2

11 faults in the guard, each alone, with a control that passed. **All were caught.**

| Defects put in on purpose                                                                                                                                                                                                                                                                                                                                                                                               | Result |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| The beginning of a press is forgotten; the flag also takes the click of the keyboard; the flag is never cleared; the keyboard is not guarded in the first half second; an ignored press does not start the time again; a press beside the question gets through; 499 ms; 501 ms; an early press moves the focus; only the clock counts for the focus, so a long touch moves it; no mouse press gives the focus any more | caught |

## Results

**Part A, 2027-01-01, on this machine.** Nothing is pushed, so CI has not run.

- `lint`, `typecheck`, `typecheck:app`, `typecheck:api` and `check:pii` exit 0. Prettier passes on every file of the change. The
  built API file matches its source.
- `test:unit`: 2612 passed, 12 skipped.
- `test:e2e`: 400 passed, 12 skipped. Two of them are new. No picture changed, and the golden payment messages are the same.

### Where the demo and the data do not fit together

1. **A default of 60 minutes.** Decided on the second card; see the builder's call 1 of Part A.
2. **The last step of a new group** has a text field for the length in the demo. The app keeps "90 minutes" with **Change**, and
   her default in it. On the second card.
3. **The message about an older backup** is asked of the settings in the file, before `fullSettings`.

### Part B, 2027-01-01

Measured with the same planner before (`7787016`, batch 10.1) and after. Top of the first group, in pixels:

| Window            | With the start card: before | after   | Without it: before | after   | Header: before | after |
| ----------------- | --------------------------- | ------- | ------------------ | ------- | -------------- | ----- |
| 320 × 568         | 590                         | 486     | 488                | 384     | 213            | 109   |
| 360 × 667         | 454                         | 402     | 384                | 332     | 161            | 109   |
| **375 × 667**     | **430**                     | **378** | **360**            | **308** | 161            | 109   |
| 393 and 412 × 812 | 430                         | 378     | 360                | 308     | 161            | 109   |
| 540 × 800         | 368                         | 358     | 298                | 288     | 119            | 109   |
| 768 × 900         | 419                         | 339     | 333                | 253     | 152            | 72    |
| 1280 × 720        | 339                         | 339     | 253                | 253     | 72             | 72    |

The foot of **Copy & Close**: 561 at 375 × 667 (541 before), 634 at 375 × 812 (614), 576 at 1280 × 720 (568). The dialog does not
scroll at any of the three.

- **After fix round 2,** on this machine: `lint`, the three typechecks and `check:pii` exit 0; `test:unit` 2865 passed, 12 skipped (90 of them came
  with `main`, batch 8.9b); `test:e2e` 545 passed, 11 skipped. No picture changed.
- **After fix round 1,** on this machine: `lint`, the three typechecks and `check:pii` exit 0; `test:unit` 2775 passed, 12 skipped;
  `test:e2e` 503 passed, 11 skipped. No picture changed.
- Before it: `lint`, the three typechecks and `check:pii` exit 0; `test:unit` 2750 passed, 12 skipped; `test:e2e` 460 passed, 11 skipped.

### Not verified

- **The teacher has not seen it.** Nobody has tested it with her, and not on a real phone: the phone sizes are a window of Chromium.
- **Only Chromium ran.** `button.link` uses the CSS unit `lh`, which Safari has since version 16.4. In an older browser the link keeps
  its look, and only its touch area is smaller.
- **A screen reader** was not used. The roles and names are checked by axe and by the accessibility tree.
- **Closing the tab with something typed** on Account loses it with no question, as in the other forms of the app. The browser warns
  only about an edit that is not saved yet.
- **A reload of the page** also loses typed text, with no question.
- **An old tab that saves a group in another currency** sends only the default currency. The price and the length then fall back to 0
  and 90. The contract says so ([storage-data-contract.md](../../.claude/context/storage-data-contract.md)).
- **"Edit the text" within one second of "Copy & Close"** loses "Back to the message": the review step closes itself in that second.
- **At 320 × 568 "Back to the message"** ends 21 px below the edge of the window (the reviewers' number), so she scrolls to it.
- **Another device deletes the group of the message** while she is at the text: **Back to the message** stays. It leads to the
  planner, and the address keeps the id of the old group.
- **Enter held down on Clear All Data** saves a backup again and again: 20 files in 1.5 seconds (the second reader's number). No
  data is lost.
- **A backup of version 2 also brings its own time zone,** and the question does not say so. It was so before this batch.

## Merge order and dependencies

Depends on 10.1. Deployable: yes. One pull request holds both parts. **The way back:** `git revert`. The older app reads a
settings document with the two new fields and ignores them. When it saves the settings, the two values are lost and mean 0
and 90 again.

The pull request description ends with `Closes #177`.
