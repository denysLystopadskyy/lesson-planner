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
  merge.** Their words: _not yet_.

### The eight calls approved with the system

| Call                                        | Lands in                                              | Why                                                                                                                                                                                       |
| ------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Eight group colours                      | **Here:** the eight tokens. 10.4: a colour on a group | No screen of today shows a colour for a group                                                                                                                                             |
| 2. Two letters on every group               | 10.4                                                  | A badge is a new element                                                                                                                                                                  |
| 3. The word "Given"                         | 8.8b                                                  | No lesson can be given before that batch                                                                                                                                                  |
| 4. Buttons and fields of 44 pixels          | **Here**                                              | 32 pixels in the two toolbars of a laptop, which the system allows                                                                                                                        |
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

| ID  | Test condition                                                                                 | Test level | Test type                      | Technique                | Coverage items                                                                            | File                        |
| --- | ---------------------------------------------------------------------------------------------- | ---------- | ------------------------------ | ------------------------ | ----------------------------------------------------------------------------------------- | --------------------------- |
| C1  | Every colour pair that the system measures has the measured contrast and meets WCAG 2.2 AA     | component  | non-functional (accessibility) | checklist-based testing  | 28 pairs of the table "Contrast"                                                          | `contrast.test.ts`          |
| C2  | Every group colour: the text on it, on a panel, on the page                                    | component  | non-functional (accessibility) | checklist-based testing  | 8 colours × 3 = 24                                                                        | `contrast.test.ts`          |
| C3  | Pairs that today's screens show and the system does not measure                                | component  | non-functional (accessibility) | checklist-based testing  | 10 pairs; no colour token without a pair or a reason                                      | `contrast.test.ts`          |
| C4  | Sizes, spaces, corners and times have the values of the system                                 | component  | functional                     | checklist-based testing  | 20 tokens                                                                                 | `design-tokens.test.ts`     |
| C5  | A stylesheet uses only names that exist, and no colour of its own                              | component  | functional                     | equivalence partitioning | 2: each `var()` name is declared; no colour value outside the tokens                      | `design-tokens.test.ts`     |
| C6  | In the built CSS, every font file is one of the app's own files                                | component  | non-functional (security)      | equivalence partitioning | 4 kinds of address: own file (valid); another origin, `data:`, a missing file (invalid)   | `fonts.test.ts`             |
| C7  | The fonts have the letters that she uses, and their licences are there                         | component  | functional                     | equivalence partitioning | 5 kinds of letter × 2 fonts; 2 licences                                                   | `fonts.test.ts`             |
| C8  | In the browser, both fonts load under the security policy, also for a Cyrillic message         | system     | functional                     | equivalence partitioning | 3: serif, sans, sans Cyrillic                                                             | `look-of-controls.spec.ts`  |
| C9  | On a phone, every control is 44 pixels high, no text is under 13 pixels, nothing goes sideways | system     | non-functional (accessibility) | checklist-based testing  | 11 screens                                                                                | `look-of-controls.spec.ts`  |
| C10 | On a laptop, nothing goes sideways, and the two toolbars are 32 pixels                         | system     | non-functional (layout)        | checklist-based testing  | the same 11 screens                                                                       | `look-of-controls.spec.ts`  |
| C11 | Each state of a control looks as the system says                                               | system     | functional                     | state transition testing | button: rest, hover, pressed, focus, disabled; field: rest, focus, refused; header: focus | `look-of-controls.spec.ts`  |
| C12 | The focus ring of a calendar day has the new colour                                            | system     | non-functional (accessibility) | checklist-based testing  | 1                                                                                         | `calendar-keyboard.spec.ts` |
| C13 | Every screen looks as in its approved picture                                                  | system     | non-functional (layout)        | state transition testing | 12 pictures × 2 platforms                                                                 | `visual-layout.spec.ts`     |

## Tasks

- [ ] Before pictures; a throwaway probe of the header row and the 44 pixels.
- [ ] Red, then Green: tokens (C1 to C5).
- [ ] Red, then Green: fonts (C6 to C8).
- [ ] Red, then Green: the shared controls (C9 to C12).
- [ ] After pictures; the owner's words.
- [ ] Baselines on both platforms; records; pull request.
