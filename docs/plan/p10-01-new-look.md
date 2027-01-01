# Batch 10.1 — The new look in the code

Phase 10 · [Plan home](README.md) · Prev: [8.8a](p8-08a-lesson-rules.md) · Next: 10.2
([#177](https://github.com/denysLystopadskyy/lesson-planner/issues/177), no page yet) · Issue:
[#176](https://github.com/denysLystopadskyy/lesson-planner/issues/176)

## Goal

The app has the look of the approved design system: its colours, fonts, sizes and shared
controls. Every screen has the same parts, in the same order, with the same words as before.

## Test basis

- The [design system](../superpowers/specs/2026-12-31-design-system.md), approved by the owner on
  2026-12-31. It is binding for every value.
- [Issue #176](https://github.com/denysLystopadskyy/lesson-planner/issues/176) and the plan,
  [section 10.1](../superpowers/plans/2026-12-17-lesson-tracking.md).
- The app of `efc6240`: `app/src/styles.css`, 14 CSS modules, and the account page, which uses four
  names that do not exist (`--border`, `--radius`, `--surface`, `--muted`).
- `vercel.json`: there is no `font-src`, so a font falls under `default-src 'self'`.
- DEF-076 in the [registry](def-registry.md): the calendar scrolls sideways on a phone.

## Existing solutions

Looked at on 2026-12-31. The font files and the way to serve them are the only new mechanism.

| Option                                                                                     | Decision                                                                                                          |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Link to Google Fonts                                                                       | No. The app asks no other company for anything, and the security policy blocks it                                 |
| [Fontsource](https://fontsource.org/docs/getting-started/install) packages as dependencies | No. The package holds every weight and subset, and its variable family has another name, "Source Sans 3 Variable" |
| **Six files copied from the Fontsource packages**                                          | **Yes.** No new dependency. The files are the ones that Google Fonts serves, not cut again                        |
| Cut our own subsets from the original fonts                                                | No. It needs a new tool, and Adobe reserves the name "Source" for unchanged fonts                                 |

The decision, with versions and checksums, is in
[react-migration.md](../../.claude/context/react-migration.md).

## UI research, demo and approval

- **Research:** the sources in the design system, section
  [Existing solutions and sources](../superpowers/specs/2026-12-31-design-system.md#existing-solutions-and-sources).
- **Demo:** the [canvas of the design system](https://claude.ai/artifact/DzEVewJjMuavPAPH9Qfw8Q)
  in Claude design (private to the owner).
- **Approval of the system,** by the owner on 2026-12-31, word for word: "Approve it as shown".
- **What the canvas does not show:** today's screens in the new look. This batch makes those
  pictures, before and after, at 1280 and at 375 pixels. **The owner looks at them before the
  merge.**
- **The owner's words on the pictures,** on 2027-01-01, word for word: **"Approve as shown"**. The
  question: "Batch 10.1, the new look: do you approve the look of today's screens in the pictures
  "all-screens-before-and-after.html"? The green header, the fonts, the 44 px buttons and the paper
  colours are in; no words and no parts moved. Two things to look at: "+ Add Group" is green on the
  green header with only a light edge, and in the calendar on a phone she must scroll to reach
  "Done" (before, she did not)."

### The phone fix (2027-01-01)

The review found that on a phone the first group had moved down by 190 pixels. The approval card had
not said so. The orchestrating session asked the owner: "Pull request 185 (batch 10.1, the new look)
is reviewed with no blocker and CI is green. One finding was not named on your approval card: on a
phone 375 pixels wide, with the start card showing, the first group starts 190 pixels lower than
today, so on a small phone she may have to scroll once before "Copy Payment Message" (still 3 taps).
Do I merge it?" The owner's answer, word for word: **"Fix the phone first"**.

**Research.** The [Apple rules for this project](../research/rp15-app-redesign/apple-guidelines.md)
say: important things first, at the top, and controls of 44 pixels with space between them. The design
system has no rule for a header with many actions on a phone; its sample shows the title and the save
line only. Batch 10.2 shortens the toolbar and 10.3 takes it away. So the smallest change was taken:
space and wrapping, and no new part such as a menu.

**Demo.** Four pictures at full phone size: live today, the approved look, the fix, and the address on
a line of its own; at 375 × 667 and 375 × 812, with and without the start card. They were made with
the styles themselves, which were set aside again before the Red commit.

**The question,** word for word: "Batch 10.1, the phone fix: which phone header do you approve? On a
phone 375 px wide with the start card, the first group now starts at 430 px (live today 434; in the
look you approved 624), so no scroll is needed. What changes, on a phone only: (1) all header controls
start at the left, in two lines instead of four, in the same order; (2) your e-mail address stands
beside "Clear All Data", and a longer one breaks into two lines; (3) the words on the header buttons
and on the three week buttons are 14 px, before 16; all buttons stay 44 px high; (4) the three week
buttons stand on one line; (5) the week title is smaller, 22 px, before 28; (6) less empty space in the
header, the start card and the week; (7) the Backup menu opens to the right of its button, before to
the left. Limits: after a failed save the header has one line more, and the first group starts at 482
px. On phones 393 and 412 px wide it stands 14 px lower than today, and on one of 320 px it stands 23
px lower. The laptop does not change."

**The owner's answer,** on 2027-01-01, word for word: **"3. The fix (Recommended)"**.

**Three details the card had not named.** The review of the phone fix found them, and the orchestrating
session asked the owner on 2027-01-01 at about 01:58 UTC: "The review of the phone fix in pull request
185 found no blocker. Three visible details on a phone were not named on your card: (a) the four
entries inside the Backup menu are 14 px now, before 16, and still 44 px high; (b) your e-mail address
is centred in its button; (c) on the narrowest phones, up to 347 px wide, the header takes three lines
and the week buttons two, and nothing is cut. Do I merge pull request 185 with these details?" The
owner's answer, word for word: **"Merge with them (Recommended)"**. So nothing changed for them.

### The eight calls approved with the system

| Call                                        | Lands in                                              | Why                                                                                                                                                                                       |
| ------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Eight group colours                      | **Here:** the eight tokens. 10.4: a colour on a group | No screen of today shows a colour for a group                                                                                                                                             |
| 2. Two letters on every group               | 10.4                                                  | A badge is a new element                                                                                                                                                                  |
| 3. The word "Given"                         | 8.8b                                                  | No lesson can be given before that batch                                                                                                                                                  |
| 4. Buttons and fields of 44 pixels          | **Here**                                              | 32 pixels in the three toolbars of a laptop (header, week, calendar), which the system allows                                                                                             |
| 5. Two fonts that the app serves            | **Here**                                              |                                                                                                                                                                                           |
| 6. An error replaces the help line          | 10.2 and later: the batch that builds each form       | Today the line "Times are in …" stays under the error. Taking it away changes what the screen says. Issue #176 asks for no change except pictures                                         |
| 7. A dashed edge means cancelled            | 8.8b                                                  | No screen shows a cancelled lesson. A disabled control has a dashed edge too, as the system says                                                                                          |
| 8. Amounts start with the three-letter code | 10.3 and later: the batch that builds each screen     | UAH and PLN, the two currencies she can choose, already start with the code. An older or imported currency would change its text. `showCurrency` and the payment message stay as they are |

## Product risks

| Risk                                                     | Likelihood | Impact | Risk level | Effect on testing                                                                      |
| -------------------------------------------------------- | ---------- | ------ | ---------- | -------------------------------------------------------------------------------------- |
| R7: a layout change hides or moves a control             | 3          | 2      | 6, high    | Every screen at 1280 and 375 pixels: control height, sideways scrolling, a picture     |
| New: text or an edge is too weak to see                  | 2          | 2      | 4, medium  | Every measured pair from the values in `styles.css`; the axe scans                     |
| New: a font does not load, or comes from another company | 2          | 2      | 4, medium  | A test on the built CSS, and one in the browser under the real security policy         |
| R1: the payment message changes                          | 1          | 3      | 3, medium  | No file that builds it changes; the golden message and all payment specs run unchanged |

Likelihood and impact are the builder's estimate. The owner rated none of them.

## Entry criteria

- [x] 8.8a is merged (`efc6240`), and the batch plan of the redesign is on `main`.
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships.

## Test conditions

| ID  | Test condition                                                                                                                                                                                             | Test level | Test type                      | Technique                | Coverage items                                                                                                               | File                        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------------------ | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| C1  | Every colour pair that the system measures has the measured contrast and meets WCAG 2.2 AA                                                                                                                 | component  | non-functional (accessibility) | checklist-based testing  | 28 pairs of the table "Contrast"                                                                                             | `contrast.test.ts`          |
| C2  | Every group colour: the text on it, on a panel, on the page                                                                                                                                                | component  | non-functional (accessibility) | checklist-based testing  | 8 colours × 3 = 24                                                                                                           | `contrast.test.ts`          |
| C3  | Pairs that today's screens show and the system does not measure                                                                                                                                            | component  | non-functional (accessibility) | checklist-based testing  | 10 pairs; no colour token without a pair or a reason                                                                         | `contrast.test.ts`          |
| C4  | Sizes, spaces, corners and times have the values of the system                                                                                                                                             | component  | functional                     | checklist-based testing  | 20 sizes and 9 type steps                                                                                                    | `design-tokens.test.ts`     |
| C5  | A stylesheet uses only names that exist, and no colour of its own                                                                                                                                          | component  | functional                     | equivalence partitioning | 3: each `var()` name is declared; no colour value outside the tokens; no token is a named colour                             | `design-tokens.test.ts`     |
| C6  | In the built CSS, every font file is one of the app's own files                                                                                                                                            | component  | non-functional (security)      | equivalence partitioning | 4 kinds of address: own file (valid); another origin, `data:`, a missing file (invalid)                                      | `fonts.test.ts`             |
| C7  | The fonts have the letters that she uses, and their licences are there                                                                                                                                     | component  | functional                     | equivalence partitioning | 5 kinds of letter × 2 fonts; 2 licences                                                                                      | `fonts.test.ts`             |
| C8  | In the browser, both fonts load under the security policy, also for a Cyrillic message                                                                                                                     | system     | functional                     | equivalence partitioning | 2 fonts, each with Latin, Ukrainian and Polish letters                                                                       | `look-of-controls.spec.ts`  |
| C9  | On a phone, every button and field is 44 pixels high, no text is under 13 pixels, nothing goes sideways. **Not measured: the days and the weekday headings of the calendar,** which are no buttons (below) | system     | non-functional (accessibility) | checklist-based testing  | 11 screens                                                                                                                   | `look-of-controls.spec.ts`  |
| C10 | On a laptop, nothing goes sideways, and only the three toolbars are 32 pixels                                                                                                                              | system     | non-functional (layout)        | checklist-based testing  | the same 11 screens                                                                                                          | `look-of-controls.spec.ts`  |
| C11 | Each state of a control looks as the system says                                                                                                                                                           | system     | functional                     | state transition testing | 10: button at rest, hovered, pressed, quiet, disabled; field at rest, refused; focus on the header, on the page; less motion | `look-of-controls.spec.ts`  |
| C12 | The focus ring of a calendar day has the new colour                                                                                                                                                        | system     | non-functional (accessibility) | checklist-based testing  | 1                                                                                                                            | `calendar-keyboard.spec.ts` |
| C13 | Every screen looks as in its approved picture                                                                                                                                                              | system     | non-functional (layout)        | state transition testing | 12 pictures × 2 platforms                                                                                                    | `visual-layout.spec.ts`     |
| C14 | On a phone of 375 × 667 the first group is not lower than before batch 10.1, and all of it is in view. Other widths are not held (see "After the phone fix")                                               | system     | non-functional (layout)        | boundary value analysis  | 2: with the start card (434), without it (363)                                                                               | `look-of-controls.spec.ts`  |
| C15 | On a phone the whole Backup menu is on the screen                                                                                                                                                          | system     | functional                     | equivalence partitioning | 5 widths: 320, 360, 375, 430, 540                                                                                            | `look-of-controls.spec.ts`  |
| C16 | On a phone Backup and Clear All Data keep their place while a change is saved                                                                                                                              | system     | functional                     | state transition testing | 2 transitions at 393 pixels: saved to saving, saving to saved                                                                | `look-of-controls.spec.ts`  |

### Decisions of this batch

1. **The 12-pixel letters of a badge are not decided here.** This batch builds no badge, because a
   badge is a new element. **Batch 10.4 decides,** with its demo: it builds the first badge. The
   research report says "no text below 13 pixels", and the design system says 12. So the criterion
   of issue #176 ("the batch page records the decision") is met only with this reason.
2. **The four names of the account page** (`--border`, `--radius`, `--surface`, `--muted`) are not
   added. The page uses the names of the system for the same four things: `--border-subtle`,
   `--radius-md`, `--surface-panel`, `--text-muted`. A second name for one value would be a token
   that the owner did not approve. A test now fails on every name that does not exist.
3. **A selected day in the calendar stays filled, and today stays outlined.** The system fills today
   and outlines what is selected. That would turn round what a filled day means to her, so it
   belongs to the batch that builds the screen "Lesson dates", with its demo.
4. **On a phone the buttons of a dialog keep their place.** The system wants them full width with the
   main one first. That is layout, so each dialog gets it in the batch that builds it.
5. **No busy button.** The system's look has a turning sign, which is a new element. No button of
   today has that state.
6. **The signs in messages are drawn by the stylesheet.** The approved look has them, and this way no
   element is new. The accessibility snapshots did not change.
7. **Checkbox, radio and the information message have their look, and no screen shows them yet.** The
   owner saw them on the picture "Every shared control".
8. **The week list keeps its low rows** (a time button of 32 pixels), because 10.4 takes it away.

9. **The licence texts are in the repository, not on the live site.** The licence asks for the text or
   "machine-readable metadata" with each copy, and each font file that the site serves holds its own
   copyright line and the address of the licence.

## Tasks

- [x] Before pictures; a throwaway probe of the header row and the 44 pixels.
- [x] Red, then Green: tokens (C1 to C5).
- [x] Red, then Green: fonts (C6 to C8).
- [x] Red, then Green: the shared controls (C9 to C11).
- [x] After pictures; the owner's words.
- [x] Baselines on both platforms; records; pull request.

## TDD log

| Step  | Commit    | Command                                                                 | Result                                                                                                                                                    |
| ----- | --------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red   | `88480b4` | `npx vitest run app/src/contrast.test.ts app/src/design-tokens.test.ts` | fails with: `No --surface-cover token in styles.css` (79 failed, each on a missing token, an old value, a name that does not exist or a colour in a rule) |
| Green | `d344592` | the same                                                                | passes                                                                                                                                                    |
| Red   | `fe6e644` | `npx vitest run app/src/fonts.test.ts app/src/design-tokens.test.ts`    | fails with: `eb-garamond-OFL.txt is missing` (23 failed)                                                                                                  |
| Red   | `fe6e644` | `npx playwright test e2e/features/look-of-controls.spec.ts`             | fails with: `Expected: "dashed"` (18 failed: 29-pixel controls, 11-pixel text, sideways scrolling, no states, a font of the computer)                     |
| Red   | `fe6e644` | `npx playwright test e2e/features/group-setup.spec.ts --grep sideways`  | fails with: `expect(wider).toEqual([])` (DEF-076, which lost its `test.fixme`: it measured 4)                                                             |
| Green | `30f058d` | the three above                                                         | passes                                                                                                                                                    |
| Green | `8bb3b2a` | the same                                                                | passes; the columns of the group dialog are as before                                                                                                     |
| Red   | `aa3b157` | `npx playwright test e2e/features/look-of-controls.spec.ts --grep card` | fails with: `Expected: <= 434` (2 failed: 624 with the start card, 538 without)                                                                           |
| Green | `bfbc7c8` | the same                                                                | passes: 430 and 360                                                                                                                                       |
| Red   | `144d961` | `npx playwright test e2e/features/look-of-controls.spec.ts --grep keep` | fails with: `NumberCloseTo 102.296875` (1 failed: Backup jumps from (16, 102) to (241, 50), and Clear All Data to (16, 102))                              |
| Green | `e0b73a9` | the same                                                                | passes                                                                                                                                                    |

**Three changes of the tests in the Green commit `30f058d`.** The reader of `unicode-range` learned the
short form that the minifier writes (`U+??`), and the font check counts a font once when Chromium
reports it once for each file. Both tests had failed
before for the stated reason. The third one relaxes a rule: on a laptop the line above the days of the
calendar may be 32 pixels high too. The system allows 32 for "a laptop toolbar", and this line is one;
with 44 pixels **Done** was below the edge on a laptop. On a phone it stays 44.

**One characterization test** (the commit `Test: no control cuts its own text`): the check `cut` in
`look-of-controls.spec.ts` was added after the code and passed at once. The seeded fault for it is the
last row of the table below.

**Two more characterization tests, from the review** (`e89a94f`). The guard of the colour tokens
compared values. So a new token with the value of an old one looked checked: the reader's
`--text-hint: var(--paper-300)`, used as text, passed all 108 tests. It compares names now. The check
"No rule has a colour of its own" knew only `white` and `black`; it now knows every named colour of
CSS, and values on more than one line. "No token is a named colour" is new. All pass at once on the
code of this batch; the seeded faults are in the second table below.

**C15 is a characterization test too** (`5beb251`): the menu was on the screen before the phone fix,
and a first try of the fix pushed it off at 320 and 430 pixels. Its two faults are in the second table.

**C12 has no Red row.** The colour of the ring changed with the tokens in `d344592`, and the spec was
changed after it, in `fe6e644`.

## Specs that changed, and why

Issue #176 asks for "no change except pictures". Three other changes were needed:

| File                                        | Change                                                          | Why                                                                                |
| ------------------------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `calendar-keyboard.spec.ts`                 | One expected colour: `rgb(15, 23, 42)` became `rgb(33, 31, 26)` | The spec had the old focus colour written in it. The approved system gives another |
| `group-setup.spec.ts`                       | `test.fixme` of DEF-076 is gone                                 | Confirmation testing: the new width of a dialog fixes the defect                   |
| `fixtures/test.ts`, `visual-layout.spec.ts` | They wait for the fonts                                         | Allowed by the task of this batch                                                  |

New: `look-of-controls.spec.ts`. No other spec changed.

## Acceptance criteria

- [x] **Given** her planner **When** she opens any screen of today **Then** it has the same parts and
      words in the same order, in the new look.
- [x] **Given** a phone **When** she touches a button or a field **Then** it is 44 pixels high, except
      the time in the week list (32). **The days of the calendar are no buttons and are lower:** at 375
      pixels a day is 41 × 34 and a weekday heading 44 × 32. Before, they were 42 × 28 and 45 × 26.
      The lower limit is 24. (Measured by the reader of the review.)
- [x] **Given** a payment message with Ukrainian letters **When** she reads it in the review step
      **Then** the app's own font draws every letter, and no other company is asked for anything.
- [x] **Given** a month with lessons **When** she copies its payment message **Then** it takes 3 taps
      (the group, **Copy Payment Message**, **Copy & Close**), and the text is as before.

## Exit criteria

- [x] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`, `check:pii`,
      `test:unit`, `test:e2e` exit 0 in CI. Green on `e0fb285` and on `2e5d28a`. Read again on the last head
      before the merge.
- [x] Coverage: 154 / 154. C1 28, C2 24, C3 10, C4 29, C5 3, C6 4, C7 12 (10 kinds of letter and 2
      licences), C8 2, C9 11, C10 11, C11 10, C12 1, C14 2, C15 5, C16 2. C13 is the 24 pictures, apart from this count.
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row or an explanation on this page.
- [x] Counts: `test:unit` 2,484 passed and 12 skipped (2,603 passed with the tests of
      batch 8.9a taken in); `test:e2e` 425 passed and 11 skipped
      (on macOS, with the phone fix, 2027-01-01).

## Confirmation and regression testing

- **Confirmation testing:** DEF-076, above.
- **Impact analysis:** the change touches every screen and no rule. No file under `server/`, `api/`,
  `db/` or `shared/` changed, and neither did `message.ts` or `format.ts`. In the components only
  class names changed, and the save line picks its sign from the text that it already had.
- The whole browser suite passed with the new look before the pictures were renewed (417 passed, 11
  skipped). The golden payment message and every payment spec ran unchanged.

## Fault seeding

| Defect put in on purpose                       | Result                                                                                                                                                                                                          |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vite writes the fonts as `data:` addresses     | "Every font is a file of the app itself" fails                                                                                                                                                                  |
| One font comes from `fonts.gstatic.com`        | the same test fails                                                                                                                                                                                             |
| The Cyrillic range is cut to two letters       | 2 tests of C7 fail                                                                                                                                                                                              |
| The accent is one step lighter                 | 7 tests of C1 and C3 fail                                                                                                                                                                                       |
| A name that does not exist in the account page | "Every name that a stylesheet uses exists" fails                                                                                                                                                                |
| A colour written in a rule of the week list    | "No rule has a colour of its own" fails                                                                                                                                                                         |
| The header keeps the ink ring                  | the focus test fails                                                                                                                                                                                            |
| A refused field has an edge of 1 pixel         | its test fails                                                                                                                                                                                                  |
| A quiet button keeps its edge                  | its test fails                                                                                                                                                                                                  |
| The Polish letters are cut from the range      | the test of the letters in the browser fails                                                                                                                                                                    |
| The controls of the calendar do not wrap       | At first **no test failed**: nothing goes sideways, but the year field shrinks to 26 pixels and "2026" cannot be read. So C9 and C10 now also check that no control cuts its own text, and "The calendar" fails |

**Faults for the tests of `e89a94f`,** put in one at a time on 2027-01-01:

| Defect put in on purpose                                                          | Result                                                                                                             |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| The reader's fault: `--text-hint: var(--paper-300)`, used as the colour of a text | "Every colour token is in a pair or has a written exemption" fails. With the old guard nothing failed (108 passed) |
| A new base value that no token names                                              | the same test fails                                                                                                |
| A new token written as `rgb(1, 2, 3)`                                             | the same test fails                                                                                                |
| A new token written as `navy`                                                     | "No token is a named colour" fails                                                                                 |
| `background: navy` in a rule of the week list                                     | "No rule has a colour of its own" fails                                                                            |
| `tan` on the second line of a gradient                                            | the same test fails                                                                                                |
| A private name in a module with the value `teal`                                  | the same test fails                                                                                                |
| The Backup menu opens from the right side of its button (for C15)                 | C15 fails at 360 and 375 pixels                                                                                    |
| The controls of the header are spread over the row (for C15)                      | C15 fails at 320 and 430 pixels                                                                                    |

## Results

### Each screen that got taller or broke

Measured with the same script before and after, at 1280 × 720 and 375 × 812. Nothing scrolls
sideways, and no word of a button is cut, on any of the 18 screens measured.

| Screen                                       | What changed                                                                                        | What was done                                                                                                |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Calendar, laptop                             | Fitted before (616 pixels). Now 54 pixels are below the edge: **Delete Group**. **Done** is in view | Three columns of details as before, and a 32-pixel toolbar                                                   |
| Calendar, phone                              | 74 pixels were below the edge, now 208: **the price field, Cancel and Done need a scroll**          | Kept. The details above the calendar take the room. 10.3 makes a group a page                                |
| Group edit form, phone                       | Fitted before. Now 9 pixels are below the edge, and 85 with a refused price. **Save** is in view    | The two columns of fields as before                                                                          |
| Group edit form with a refused price, laptop | Fitted before. Now 17 pixels are below the edge                                                     | Kept                                                                                                         |
| Account page, phone                          | 121 pixels longer than a screen of 812, and 9 since the phone fix. Before, it fitted                | Kept. Its card has an edge and a padding now                                                                 |
| Main screen, phone                           | The first group was 190 pixels lower                                                                | **Repaired** in `bfbc7c8`: it starts at 430 pixels, before batch 10.1 at 434. The next table has the numbers |
| Other dialogs                                | 4 to 161 pixels taller; all fit                                                                     |                                                                                                              |

Three breaks were found and repaired on the way: the edit form was 40 pixels too wide, the calendar on
a phone 60, and the details of a group lost a column.

**What the review of #185 measured beside this** (its reader, on `e0fb285` against `c79dd9f`; the
numbers are the reader's where nothing else is said):

- **Done in the calendar, laptop.** "In view" above holds for a window of 720 pixels in height. At
  1366 × 650 **Done** is at 617 to 661 and the panel ends near 634, so a part of it is hidden. Before,
  it was at 525 to 554. It scrolls into reach.
- **Main screen, phone: the first group stood lower** (repaired, see below). At 375 pixels wide, with the start card and
  one lesson in the week, it starts 214 pixels lower (451 before, 665 now). On a phone with a window
  of 667 pixels it is at the bottom edge. **Copy message** still takes 3 taps and may need a scroll
  first. The builder measured the same on the state of the owner's picture: 434 before, 624 now, so 190
  lower. Of that, 101 pixels are the header, whose buttons are 44 pixels high and take one more line.
  Without the start card it is 363 before and 538 now.
- **Copy & Close, phone.** With a normal message it is fully in view at 375 × 553, 375 × 667 and
  320 × 568. Only with the warning "still contains `<account>`" it needs a scroll at 375 × 553 (542 to
  586; before, 479 to 508).

**After the phone fix** (`bfbc7c8`). Top and bottom of the first group at 375 pixels wide. The height of
the window does not change them:

| State                              | Before batch 10.1 | Approved look (`2e5d28a`) | Now            |
| ---------------------------------- | ----------------- | ------------------------- | -------------- |
| With the start card                | 434 to 514        | 624 to 714                | **430 to 520** |
| Without the start card             | 363 to 443        | 538 to 628                | **360 to 450** |
| A failed save, with the start card | 434               | not measured              | 482            |

At 375 × 667 both groups are fully in view now. In the group dialog **Copy Payment Message** is fully in
view at both heights, as before (547 to 637 of 667). Other widths, with the start card, before batch
10.1 and now: 320 pixels 567 and 590; 360 pixels 496 and 454; 393 and 412 pixels 416 and 430; 430
pixels 416 and 410. Nothing goes sideways from 320 to 639 pixels, also with an address of 52 letters,
which wraps into more lines.

**Which pictures changed with the phone fix.** None of the 24 reference pictures: they are all of a
laptop, and the suite compared them. So the workflow for the Linux pictures did not run again. Of the
pictures taken for the owner, every laptop one is the same. Every phone picture with the header in it
changed, because of the header. The two without a header, "Sign in" and "Sign-in cannot be reached",
are the same. The heights of all dialogs are as before.

**What the owner's card said, and where it is not exact** (found by the reader of the differential
review, who measured every width from 320 to 639 pixels):

- Item 1, "in two lines": up to 347 pixels the header controls take three lines.
- Item 4, "the three week buttons stand on one line": from 320 to 345 pixels they take two, as before
  batch 10.1. Nothing is cut.
- Not on the card: from 331 to 345 pixels the first group is 59 pixels lower than before batch 10.1.
  Few phones have such a width.
- Not on the card: the four buttons in the open Backup menu have 14-pixel words and a narrower padding
  too (they stay 44 pixels high), and the address stands in the middle of its button. None of the
  card's four pictures shows the open menu.

**Clear All Data could take the place of Backup** while "Saving…" showed, because that word is shorter
than "Saved 12:00". At 393 pixels Backup jumped from (16, 102) to (241, 50), and Clear All Data to
(16, 102). Found by the reader; it was there before the phone fix too, at other widths, and before
batch 10.1. Repaired in `e0b73a9`: on a phone the line is never narrower than the saved one.

- The saved line is 89.86 pixels wide for each of the 1,440 possible times. The minimum is 89.84, so it
  cannot move the saved look. The reader proposed 90; the smaller value leaves the saved line alone.
- Saved and saving were compared at all 320 widths from 320 to 639 pixels: no button and no group moves.
- All eight phone pictures of the saved main screen and the group dialog are byte for byte the same as
  before the rule. The other pictures too, except three that differ by 6 to 27 pixels and at most 3 of
  255 steps: two of a laptop, where the rule does not apply, and the one of a failed save. The same
  code draws that one in both forms, and the older code drew one of the laptop ones in the new form.
- A failed save is wider than the saved line and still moves the buttons. The page says so above.

**Known limit: the fonts arrive late, and then controls move.** The text shows at once in a font of
the computer and changes when the font of the app is there. At 375 pixels the content then moves up by
32 pixels. At 1280 pixels the buttons of the header move left by 47 to 74 pixels, and **Clear All
Data** lies partly where **Backup** was. A question protects **Clear All Data**. No test can see
this, because every test waits for the fonts. 10.2 moves **Clear All Data** to Account, and 10.3 takes
the toolbar away. (Found and measured by the reader,
before the phone fix.) After the phone fix the reader measured one more thing: when the fonts of the app
do not load at all, the first group starts at 538 pixels at 375 pixels wide. So it can jump while they
load.

**Known limit: from 640 pixels wide the header is as in the approved look of `2e5d28a`.** At 640 pixels
the first group starts at 507; before batch 10.1 at 367. A phone held sideways gets no fix.

**The limits of C14** are rounded down: 434 from 434.44, and 363 from 363.44.

### The size of the app

|                                   | Before                     | After                      |
| --------------------------------- | -------------------------- | -------------------------- |
| Script                            | 449,964 B (137,991 B gzip) | 450,105 B (137,986 B gzip) |
| Styles                            | 11,998 B (3,268 B gzip)    | 25.6 kB (5.7 kB gzip)      |
| Fonts, a page with Latin letters  | 0                          | 54,136 B in 2 files        |
| Fonts, with Ukrainian letters too | 0                          | 87,040 B in 4 files        |
| Fonts, all files                  | 0                          | 211,204 B in 6 files       |

SHA-256 of the font files, first 16 characters: `310b7d8488e5bda7` (Garamond, Cyrillic),
`7b252686ba2797f0` (Garamond, Latin), `6ba629125d8ae9a4` (Garamond, extended Latin),
`b6b721e08d0324b9` (Sans, Cyrillic), `a85a7459bdb3cdc1` (Sans, extended Latin), `19143dca075972bc`
(Sans, Latin).

### The Linux pictures

The owner's yes on 2027-01-01, word for word: "Yes, start it". The workflow ran on `8bb3b2a`
([run 53060742126](https://github.com/denysLystopadskyy/lesson-planner/actions/runs/53060742126)):
it drew 12 pictures and compared them in a second pass. The builder looked at them: the same screens
as on macOS, with the same two fonts.

### Not verified

- Safari, Firefox, a real phone, a tablet, and a screen reader. A browser that does not know `mask`
  without a prefix would draw a square in place of each sign in a message.
- The preview of Vercel and production. The header `Content-Security-Policy` was tested locally, from
  the same `vercel.json`.
- The pressed state of a danger button, a disabled field, a checkbox, a radio and the information
  message: no test, only the picture that the owner saw.
- The text size of the browser at 200 percent.

## Release steps for the owner

Do these after the merge, on the live site, with your own account. Each step stands on its own.

| ID  | Steps                                                                                                                                           | Expected result                                                                                                                                                                                                                                                                                         |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | On a laptop, open `https://lesson-planner-lac.vercel.app` and sign in                                                                           | A dark green header with a thin gold line, cream paper, and titles in a book font. Your groups and the week are there                                                                                                                                                                                   |
| R2  | Open a group with lessons this month. Click **Copy Payment Message**. Read the text in the box. Click **Copy & Close**. Paste it into a note    | 3 clicks. The text is the one that you had before the release: the same words, dates and total. Every letter has the same font                                                                                                                                                                          |
| R3  | In the same group click **Edit**. Type `-1` as the price and click **Save**. Then click **Cancel**                                              | The price field gets a thick red edge, and a red line with a sign says why. Nothing is saved                                                                                                                                                                                                            |
| R4  | Open your calendar of a group with **Edit Schedule**. Press Tab a few times. Click **Cancel**; if the app asks, answer OK                       | A black ring with a light gap moves from control to control. Nothing is saved                                                                                                                                                                                                                           |
| R5  | Open the site on your phone. Open a group, then **Edit Schedule**. Scroll down. Press **Cancel**                                                | Nothing goes sideways. **Done** and **Cancel** are below the calendar                                                                                                                                                                                                                                   |
| R6  | On the phone, open your e-mail address at the top, then go back to the planner                                                                  | The account page is a card with an edge. Nothing on it is changed                                                                                                                                                                                                                                       |
| R7  | On your phone, open the site and do not scroll. Look for your first group. Open it, and look for **Copy Payment Message**. Do not copy anything | Where the browser leaves 375 × 667 pixels or more for the page, both are in view **without a scroll**. The bars of the browser take a part of the screen, so a small phone has less: there one scroll to the button is expected. Write down the name of the phone, and which of the two needed a scroll |
| R8  | On the phone, close the group and press **Backup** at the top. Then press **Backup** again                                                      | The whole menu is on the screen, and it closes again                                                                                                                                                                                                                                                    |

**If R2 fails,** stop and do not send the message. Tell the session: the release is taken back with a
revert, and no data is touched by it.

## Merge order and dependencies

Depends on 8.8a (merged, `efc6240`). Deployable: yes. Only styles, fonts and class names change, and a
revert brings the old look back. **No merge on green alone:** an independent reader reviews the change
first. The pull request ends with `Closes #176`.
