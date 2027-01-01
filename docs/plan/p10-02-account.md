# Batch 10.2 — Account and the defaults

Phase 10 · [Plan home](README.md) · Prev: 10.1
([#176](https://github.com/denysLystopadskyy/lesson-planner/issues/176)) · Next: 10.3
([#178](https://github.com/denysLystopadskyy/lesson-planner/issues/178)) · Issue:
[#177](https://github.com/denysLystopadskyy/lesson-planner/issues/177)

**This page is written in two parts.** Part A is the data and the rules, with no screen. Part B is the
screens. Part B waits until batch 10.1 is on `main`. Everything that waits is marked **Part B**.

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

1. **A length of 60.** Before batch 8.7 a conversion wrote 60 on every group, and nobody chose it. So the form of a group
   that was never set up shows 90 instead (owner, 2026-12-31). If her default is 60, a **new** group would then show 90 in
   its last step, and the demo shows her default there. So this rule now rests when her default is 60.
2. **The conflict dialog** says "The setting for new groups was changed on another device." It said "The default
   currency", and now it can be any of the three.
3. **The groups of a CSV file get 90 minutes, as today,** not her default. The file has no lengths, and the design does not
   say more.
4. **The version of a backup file stays 2.** An older app reads a new file, because it allows fields that it does not know.

## Product risks

| Risk                                                         | Likelihood | Impact | Risk level | Effect on testing                                                               |
| ------------------------------------------------------------ | ---------- | ------ | ---------- | ------------------------------------------------------------------------------- |
| R1: the payment message changes                              | 1          | 3      | 3 medium   | The golden messages stay as they are; the price rule of a saved group is pinned |
| An existing group takes a new default                        | 2          | 3      | 6 high     | The full decision table C5, and C6                                              |
| Her own older backup is refused, or loads with a wrong value | 2          | 3      | 6 high     | C8, with a checksum that the test computes itself                               |
| Every account shows an unsaved change at its first open      | 2          | 2      | 4 medium   | C11, and fault seeding                                                          |
| Clear All Data removes more than its question says (Part B)  | 1          | 3      | 3 medium   | C10; the question in Part B                                                     |

The numbers are the builder's; the owner has not rated them.

## Entry criteria

- [x] Part A: batch 8.9a is merged (`ae06422`). The test basis is written down.
- [x] The owner approved the demo before any screen code.
- [ ] Part B: batch 10.1 is merged.
- [x] This batch can pass its own exit criteria with only what it ships.

## Test conditions

| ID  | Test condition                                                                                | Test level                    | Test type                              | Technique                                                            | Coverage items                                                                                                    | File                                                                  |
| --- | --------------------------------------------------------------------------------------------- | ----------------------------- | -------------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| C1  | The length that the server takes                                                              | Component testing             | Functional, black-box                  | Boundary value analysis, 3-value; equivalence partitioning           | 10: absent; 4, 5, 6, 1439, 1440, 1441; not whole; text; null. Each in a save and in a replacement: 20             | `api/planner-changes.test.ts`                                         |
| C2  | The price that the server takes                                                               | Component testing             | Functional, black-box                  | Boundary value analysis, 3-value; equivalence partitioning           | 9: −1, 0, 1; 99,999,999, 100,000,000, 100,000,001; not whole; text; null. Each in both: 18                        | `api/planner-changes.test.ts`                                         |
| C3  | What the fields refuse, and the words                                                         | Component testing             | Functional, black-box                  | Boundary value analysis, 3-value; equivalence partitioning           | 23: 12 lengths, 10 prices, both wrong at once                                                                     | `app/src/defaults.test.ts`                                            |
| C4  | The fields and the stored settings                                                            | Component testing             | Functional, black-box                  | Equivalence partitioning                                             | 10: shown; absent values; stored 0 and 5; 6 prices to the smallest unit; there and back                           | `app/src/defaults.test.ts`                                            |
| C5  | A new group takes the defaults, an existing one keeps its values                              | Component testing             | Functional, black-box                  | Decision table testing                                               | 9: new or existing × 4 kinds of settings; the other fields of a new group                                         | `app/src/defaults.test.ts`                                            |
| C6  | Saving a group changes no default                                                             | Component testing             | Functional, black-box                  | Decision table testing                                               | 9: new or existing × the same or another currency; and 5 that the move out of `App.tsx` must keep                 | `app/src/defaults.test.ts`                                            |
| C7  | The length that the form of a group shows                                                     | Component testing             | Functional, black-box                  | Decision table testing                                               | 8: 5 rules of 60; 3 defaults of a new group                                                                       | `app/src/times-draft.test.ts`                                         |
| C8  | The defaults in a backup file                                                                 | Component testing             | Functional, black-box                  | Decision table testing                                               | 6: new file; new file of an account without the fields; older version 2; version 1; a wrong length; a wrong price | `app/src/planner-backup.test.ts`                                      |
| C9  | A CSV import keeps her defaults                                                               | Component testing             | Functional, black-box                  | Equivalence partitioning                                             | 2: a good file, a refused one                                                                                     | `app/src/defaults.test.ts`                                            |
| C10 | Clear All Data                                                                                | Component testing             | Functional, black-box                  | Equivalence partitioning                                             | 1                                                                                                                 | `app/src/defaults.test.ts`                                            |
| C11 | Settings from before this batch are no change that waits                                      | Component testing             | Functional, black-box                  | Equivalence partitioning                                             | 2: no row; a row without the fields                                                                               | `app/src/planner-sync.test.ts`                                        |
| C12 | The server saves the fields and gives them back                                               | Component integration testing | Functional, black-box                  | Equivalence partitioning                                             | 2: a save, a replacement                                                                                          | `api/planner-save.test.ts`                                            |
| C13 | The conflict dialog names the settings                                                        | Component testing             | Functional, black-box                  | Equivalence partitioning                                             | 1                                                                                                                 | `app/src/conflict-lines.test.ts`                                      |
| C14 | `App.tsx` uses the rules: a group in another currency, and a CSV file, keep the default       | System testing                | Functional, black-box                  | Decision table testing                                               | 2                                                                                                                 | `e2e/features/group-regressions.spec.ts`, `csv-import-export.spec.ts` |
| C15 | **Part B.** Account shows and saves the three defaults; the note; both errors                 | System testing                | Functional, black-box                  | Boundary value analysis (4, 5, 1440, 1441); equivalence partitioning | _Written with the screens_                                                                                        |                                                                       |
| C16 | **Part B.** A new group starts with the defaults on the screen; an old one does not change    | System testing                | Functional, black-box                  | Scenario-based testing                                               | _Written with the screens_                                                                                        |                                                                       |
| C17 | **Part B.** The questions: Clear All Data, both files, sign out, typed text that is not saved | System testing                | Functional, black-box                  | State transition testing                                             | _Written with the screens_                                                                                        |                                                                       |
| C18 | **Part B.** **Edit the text** and **Back to the message**                                     | System testing                | Functional, black-box                  | State transition testing                                             | _Written with the screens_                                                                                        |                                                                       |
| C19 | **Part B.** **Copy message** in 3 taps for the first group; the golden messages stay          | System testing                | Functional, black-box                  | Scenario-based testing                                               | _Written with the screens_                                                                                        |                                                                       |
| C20 | **Part B.** No load replaces what she types on Account                                        | System testing                | Functional, black-box                  | State transition testing                                             | _Written with the screens_                                                                                        |                                                                       |
| C21 | **Part B.** The look of Account and of the shorter header, laptop and phone                   | System testing                | Non-functional (visual, accessibility) | Checklist-based testing                                              | _Written with the screens_                                                                                        |                                                                       |

Part A has 113 coverage items.

## Tasks

- [x] Research, demo, approval.
- [x] Part A. Red: the stubs and the tests. Green: the rules. `App.tsx` and `GroupModal.tsx` call them.
- [x] Part A. Records: `storage-data-contract.md`, `data-modeling.md`, `state-management.md`.
- [ ] Part B, after 10.1: take `main` in; Account, the header, the review step, the questions; the tests C15 to C21.
- [ ] Part B: the pictures for macOS, and for Linux after the owner's yes.
- [ ] Part B: the hub, the plan block, the pull request.

## TDD log

| Step  | Commit    | Command                                                                                                                                                         | Result                                                                                                      |
| ----- | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Red   | `db80902` | `npx vitest run app/src/defaults.test.ts app/src/times-draft.test.ts app/src/planner-backup.test.ts app/src/conflict-lines.test.ts api/planner-changes.test.ts` | fails with: `not implemented` (84 failed; also 90 in place of her default, and values that the server took) |
| Green | `188327f` | `npx vitest run app/src/defaults.test.ts app/src/times-draft.test.ts app/src/planner-backup.test.ts app/src/conflict-lines.test.ts api/planner-changes.test.ts` | passes                                                                                                      |
| Test  | `d7e0155` | `npx vitest run app/src/planner-sync.test.ts api/planner-save.test.ts`                                                                                          | C11 and C12: characterization, passes at once. The same commit adds the two end-to-end cases of C14         |

**C14 was written after Green,** because it needs the app and not a module. Both cases were run against the red commit in a
copy of the repository, and both failed there: `defaultCurrency` was `PLN` where `UAH` was expected. They pass on the green commit.

**Do not rebase this branch.** Take `main` in with a merge, or the commit names above change.

## Acceptance criteria

- [ ] **Given** defaults of 450, PLN and 120 **When** she adds a group **Then** it starts with them, and her other groups
      keep their values. (C5, C16)
- [ ] **Given** a default of UAH **When** she saves a group in PLN **Then** the default is still UAH. (C6, C14)
- [ ] **Given** the length field **When** she saves 4 or 1441 **Then** nothing is saved, and the field says what is allowed.
      (C3, C15)
- [ ] **Given** a backup from before this batch **When** she loads it **Then** the defaults are 0 and 90, and she is told.
      (C8, C17)
- [ ] **Given** a CSV file **When** she loads it **Then** her defaults and her text stay. (C9, C14)
- [ ] **Given** the review step **When** she chooses **Edit the text** **Then** she is at the text, and one button brings her
      back to the message. (C18)
- [ ] **Given** the main page **When** she copies the first message **Then** it takes 3 taps, and the text is the same as
      before, byte for byte. (C19)

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI.
- [ ] Coverage: Part A 113 / 113. Part B _N / N_.
- [ ] The TDD log is complete.
- [ ] Every new anomaly has a DEF row or an explanation on this page.
- [ ] Counts: `test:unit` _N_, `test:e2e` _N_.

## Confirmation and regression testing

No defect is fixed here. **DEF-026** (renaming a group changed the default currency) was closed earlier. Its rule is now
stronger: no edit of a group changes a default. Its end-to-end case stays.

**Impact analysis of Part A.** Three handlers moved out of `App.tsx`: saving a group, the CSV import and Clear All Data. The
rules that must not change are pinned in C6: a blank name, an empty price, and a new price that reaches this month and later
ones. The generated `api/[...all].js` changed, because the server checks the settings. The full unit suite and the full
end-to-end suite ran, with the golden payment messages and all pictures.

**Removed with their tests:** `importedDefaultCurrency` (`limits.ts`) and the `defaultCurrency` that `deserializeCsv` returned.
Both only served the old rule, that a CSV file sets the default currency.

## Fault seeding

30 faults in Part A, each put in alone in a copy of the repository. A control with no fault passed (462 tests), and **all 30
were caught**.

| Defects put in on purpose                                                                                                                                                                                                                                               | Result |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| **The stored values, 6:** an absent price is not 0; an absent length is 60; the stored value loses to the first one; the price is not rounded; the price is shown in the smallest unit; only the first wrong field is named                                             | caught |
| **New or existing group, 6:** a new group ignores the price, the currency or the length; an existing group takes the price, the currency or the length                                                                                                                  | caught |
| **Edits, 9:** saving a group changes the default currency; a new price reaches no month; a CSV file sets the currency, resets the defaults or drops the text; Clear All Data keeps the defaults, keeps the text or resets the time zone; defaults are filled in at load | caught |
| **The length of 60, 2:** still read as converted when her default is 60; her default proposed for a converted group                                                                                                                                                     | caught |
| **Backup, 2:** a new file without the absent values; the checksum made of the filled settings                                                                                                                                                                           | caught |
| **Limits, 5:** the server checks no length, no price, or asks for a length; the length from 4; the length to 1441                                                                                                                                                       | caught |

## Results

**Part A, 2027-01-01, on this machine.** Nothing is pushed, so CI has not run.

- `lint`, `typecheck`, `typecheck:app`, `typecheck:api` and `check:pii` exit 0. Prettier passes on every file of the change. The
  built API file matches its source.
- `test:unit`: 2612 passed, 12 skipped.
- `test:e2e`: 400 passed, 12 skipped. Two of them are new. No picture changed, and the golden payment messages are the same.

### Where the demo and the data do not fit together

1. **A default of 60 minutes.** See the builder's call 1. One gap stays: she sets 60, adds a group and leaves it unfinished, then
   changes the default to another value. The form of that group then shows 90, not 60. Nothing is saved until she saves.
2. **The last step of a new group** has a text field for the length in the demo. The app shows "90 minutes" with **Change**. Part B
   keeps the control of the app, with her default in it. The demo simplified that step.
3. **The message about an older backup** can be shown only while the loaded settings have no price or no length. So Part B must read
   the settings of the file itself, before `fullSettings`.

### For Part B

- The select of the default currency must also list a stored code that is not one of the two, as the form of a group does.
- The note on `DEF-026` in the registry, the hub and the plan block wait, because batch 10.1 changes the same files.

## Merge order and dependencies

Depends on 10.1. Deployable: yes. One pull request holds both parts. **The way back:** `git revert`. The older app reads a
settings document with the two new fields and ignores them. When it saves the settings, the two values are lost and mean 0
and 90 again.

The pull request description ends with `Closes #177`.
