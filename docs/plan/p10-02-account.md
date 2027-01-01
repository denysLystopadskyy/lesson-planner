# Batch 10.2 — Account and the defaults

Phase 10 · [Plan home](README.md) · Prev: [10.1](p10-01-new-look.md) · Next: 10.3
([#178](https://github.com/denysLystopadskyy/lesson-planner/issues/178)) · Issue:
[#177](https://github.com/denysLystopadskyy/lesson-planner/issues/177)

**Merged** on 2027-01-01 at 14:59 UTC in
[#189](https://github.com/denysLystopadskyy/lesson-planner/pull/189) as squash commit
`fd944b4`, and live at 15:01 UTC (`/api/health`). **Closed** the same day: CI on `main` was green
on `fd944b4`, and issue #177 is closed. Two release steps are **not verified by hand** (below).
Shortened on 2027-01-01. Full text: `fd944b4:docs/plan/p10-02-account.md`.

## Goal

Every default is under Account: the price for each person, the currency, the lesson length and the text of the
payment message. A new group starts with them. Nothing else changes them by accident.

## What landed

- The page **Account** holds the defaults, the text of the payment message, the time zone, backup
  and files, sign-out and the deletion of the account. The header has **+ Add Group** and
  **Account**. The review step has **Edit the text** and **Back to the message**. The addresses are
  `#/account` and `#/account/text`, and `#/template` opens Account at the text.
- Two new fields in the settings document, `defaultPriceMinor` and `defaultMinutes`. No table
  changes. A document without them means 0 and 90 (`fullSettings` in `app/src/settings.ts`, and
  only there). A new group starts with her defaults; an existing group keeps its values; saving a
  group changes no default; a CSV import keeps her defaults, text and time zone.
- The version of a backup file stays 2. An older file loads with 0 and 90, and she is told.
- A question of the app takes no press in its first 500 ms, on any answer or beside it, and a press
  counts by where it **began** (`use-early-press-guard.ts`, in `Dialog`). Escape works at once. The
  confirmation of "Delete my account and data" has the same guard. It does not cover the dialog
  "Changed on another device".
- `Toolbar.tsx` and `TemplateModal.tsx` are gone.
- Decisions are in [storage-data-contract.md](../../.claude/context/storage-data-contract.md),
  [data-modeling.md](../../.claude/context/data-modeling.md) and
  [state-management.md](../../.claude/context/state-management.md). The research is
  [RP-16](../research/rp16-account-defaults.md).

**Why the two fields are optional, and not filled in when the planner loads:** every stored
document lacked them. A filled copy would differ from the saved one, so every account would show a
change that waits to be saved. And an older backup file carries a checksum of its own content, so
her own file would be refused as damaged.

## Fix round 1 (2027-01-01)

Two independent reviewers read `f992f42` and found one blocker (a double tap on **Clear All Data**
deleted everything) and four smaller defects. All were fixed before the merge.

**The second press (fix round 1).** How others keep a press that was meant for the page away from a question:

| Source                                                                                                                                                | What it does                                                                                                                                       |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Chromium, `input_event_activation_protector.cc`](https://chromium.googlesource.com/chromium/src/+/lkgr/ui/views/input_event_activation_protector.cc) | The browser's own prompts ignore a press for the time of a double click after they appear. Mouse, touch and keys                                   |
| [Firefox, bug 583175](https://bugzilla.mozilla.org/show_bug.cgi?id=583175)                                                                            | Its permission prompts take no press for 500 ms (`security.notification_enable_delay`)                                                             |
| [Apple, Alerts](https://developer.apple.com/design/human-interface-guidelines/alerts)                                                                 | An uncommon action that cannot be undone needs a question "in case they initiated the action accidentally". It names no guard against a second tap |

**Chosen: a guard in time, for 500 ms, in the shared dialog.** A layout alone cannot do it: where the answer meets the button
depends on the window and on how far the page is scrolled. No library: it is one hook of a few lines.

## Fix round 2 (2027-01-01)

A second reader read fix round 1 as a differential and found that a long press still answered a
question. The work on it found that an ignored press also moved the focus. Both are fixed.

## What the owner approved

- **The demo,** [Account and the defaults](https://claude.ai/artifact/5ASMhwn1v2Bf1DjBJmxtKi)
  (private to the owner): "Approve as shown", recorded on
  [issue #177](https://github.com/denysLystopadskyy/lesson-planner/issues/177#issuecomment-8269698717).
- **The real screens** (2027-01-01): "Approve as shown". On the same card, about a default lesson
  length of 60: "Keep showing 90". So a group that was never set up and has 60 is still shown
  with 90. With a default of 60, a new group is made with 60, its last step shows 90, and Save
  there writes 90, unless she changes it.
- **Visible details that no picture or card had named,** on three more cards: "Accept them
  (Recommended)" twice, and then "Merge 189 now (Recommended)". The fifth card is on
  [issue #177](https://github.com/denysLystopadskyy/lesson-planner/issues/177); the third and the
  fourth are word for word in the full text. The fifth card also named the four effects of fix
  round 2 and the two known points below.

**The seven approved calls.** The batch session proposed them, because the design note is silent there.

1. The button in the header says **Account**, not the e-mail address.
2. Two Save buttons, **Save defaults** and **Save text**.
3. **Clear All Data** stands at the end of the page, away from the backup buttons.
4. **Clear All Data** also puts the three defaults back to 0, UAH and 90. The time zone stays.
5. An empty price is saved and shown as 0.
6. **Edit the text** opens Account at the text. **Back to the message** opens the same message again, with the new text.
7. On this page, questions of the app replace the browser's OK and Cancel.

**The builder's calls.** The owner can change each of them.

- The conflict dialog says "The setting for new groups was changed on another device."
- The groups of a CSV file get 90 minutes, not her default, because the file has no lengths.
- A file that the app refuses still gives the browser's own message.
- **Clear All Data** also ends the offer to undo an earlier import.
- A CSV file keeps what she typed on Account. A backup and **Clear All Data** drop it.

## Known, and accepted by the owner as they are

- **DEF-086:** another device deletes the group of the message while she is at the text. **Back to
  the message** stays. It leads to the planner, and the address keeps the id of the old group.
- **DEF-087:** **Enter** held down on **Clear All Data** saves about 20 backup files in 1.5 seconds.
  No data is lost.

Both are rows of the [registry](def-registry.md). A test is owed with each fix.

## Release check, and what is not verified

The page had no release steps, so the session that merged wrote them from the acceptance criteria
and ran them on the live site with the owner's account. The table and the results are on
[issue #177](https://github.com/denysLystopadskyy/lesson-planner/issues/177). 7 of 9 steps pass.
**Not verified by hand,** because the built-in browser of the Claude app refuses clipboard writes
and opens its own save dialog:

- **R6:** the copy of the payment message to the clipboard. Its 3 taps passed.
- **R9:** the backup file, saved and loaded again.

The owner's answer about both, word for word: **"Skip both"**.

Also not verified, or still so:

- The teacher has not seen it. Safari, Firefox, a real phone and a screen reader were not used.
  `button.link` uses the CSS unit `lh`, which Safari has since version 16.4; in an older browser
  only its touch area is smaller.
- Closing the tab, or reloading the page, with something typed on Account loses it with no question.
- An old tab that saves a group in another currency sends only the default currency. The price and
  the length then fall back to 0 and 90.
- **Edit the text** within one second of **Copy & Close** loses **Back to the message**.
- At 320 × 568 **Back to the message** ends 21 px below the edge of the window.
- **A backup of version 2 also brings its own time zone,** and the question does not say so. It was
  so before this batch.
- DEF-075 stays open.

## Test conditions, fault seeding and reviews

C1 to C23: 341 coverage items (114 without a screen, 227 with screens), all covered. The full text
holds the test levels and techniques, the impact analysis and the specs that changed.

| ID  | Test condition                                                                                                                                      | Items         |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| C1  | The length that the server takes                                                                                                                    | 20            |
| C2  | The price that the server takes                                                                                                                     | 18            |
| C3  | What the fields refuse, and the words                                                                                                               | 23            |
| C4  | The fields and the stored settings                                                                                                                  | 10            |
| C5  | A new group takes the defaults, an existing one keeps its values                                                                                    | 9             |
| C6  | Saving a group changes no default                                                                                                                   | 9, and 5 kept |
| C7  | The length that the form of a group shows                                                                                                           | 8             |
| C8  | The defaults in a backup file                                                                                                                       | 6             |
| C9  | A CSV import keeps her defaults                                                                                                                     | 3             |
| C10 | Clear All Data                                                                                                                                      | 1             |
| C11 | Settings from before this batch are no change that waits                                                                                            | 2             |
| C12 | The server saves the fields and gives them back                                                                                                     | 2             |
| C13 | The conflict dialog names the settings                                                                                                              | 1             |
| C14 | `App.tsx` uses the rules: a group in another currency, and a CSV file, keep the default                                                             | 2             |
| C15 | The two forms: what they show, refuse, save, and say after it                                                                                       | 25            |
| C16 | A new group starts with the defaults on the screen; an old one does not change; Cancel shows the planner                                            | 2             |
| C17 | The questions: Clear All Data, both files, sign out, leaving with something typed (4 ways × 2 answers); the session ends elsewhere                  | 42            |
| C18 | **Edit the text**, **Back to the message**, the addresses                                                                                           | 7             |
| C19 | **Copy message** in 3 taps for the first group on a phone, each control in view before the tap                                                      | 1             |
| C20 | No load replaces what she types or what a question is about; an untouched form follows the load                                                     | 13            |
| C21 | The look of Account and of the shorter header, laptop and phone                                                                                     | 33            |
| C22 | A press that was meant for the page does not answer a question: Clear All Data, Sign out, the erasure of the account                                | 74            |
| C23 | Nothing old stays after the planner was replaced: undo, the message, a refusal, the words about Clear All Data, the address of a group that is gone | 30            |

- Faults were put in one at a time: 30 in the rules, 42 in the screens, 32 in fix round 1 and 11 in
  fix round 2. All are caught. Two survived at first, and `3ea7bba` closed the gap.
- `checks` and `tdd-evidence` were green on the merged head `7b531f1`. On the builder's machine
  after fix round 2: `test:unit` 2865 passed, 12 skipped; `test:e2e` 545 passed, 11 skipped.

**Lessons:** [45 and 46](lessons-learned.md).

**The way back:** `git revert` of #189. The older app reads a settings document with the two new
fields and ignores them. When it saves the settings, the two values are lost and mean 0 and 90
again.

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

**C14 was written after Green,** because it needs the app and not a module. Both cases were run
against the red commit in a copy of the repository, and both failed there. They pass on the green
commit. **Two changes of the tests in the Green commit `c1afd55`:** the locator of "Text saved"
found two live regions, and the count of Tab presses in `a11y.spec.ts` was still that of the old
header. **One check was added after the code:** no button of the header or of Account stands on two
lines. Without the fix it failed with `Load Backup` and `Load CSV`.

"Finding 3" in the rows above is in the findings table of the full text, and so are the faults of
"Fix round 2".
