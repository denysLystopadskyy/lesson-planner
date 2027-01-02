# Batch DEF-102 — The payment message closes soon, and its way out is in view

**Merged and live: 2027-01-02, [#209](https://github.com/denysLystopadskyy/lesson-planner/pull/209), `9d2b141`.**
The full page, with the measured dialogs, every move in numbers and the product
risks, is `9d2b141:docs/plan/def-102-copy-and-close.md`. **Follow-up of the same day:** the close icon
goes to the top right (below).

[Plan home](README.md) · Defects: [DEF-102, DEF-092, DEF-103, DEF-089](def-registry.md) ·
Prev: [10.3](p10-03-three-places.md) · Next: [10.4](p10-04-calendar.md)

## Goal

After **Copy & Close** the payment message closes before it looks stuck. On a
phone a way out of it is always in view.

## Cause

The close never failed. After a good copy the message stood still under "Copied!"
for one second, and the owner tapped beside it first: "yeah, it is closing, i did
not wait till the end of the pause". It closed in 20 of 20 tries with real time and a
real clipboard, in Chrome and WebKit. And on a small phone **Cancel** and **Copy &
Close** could be out of view, with no sign that the panel scrolls (DEF-092).

## What landed, in the payment message only

- "Copied!" stays for half a second.
- **Cancel** and **Copy & Close** stay at the foot of the panel while it scrolls. The
  red line of a refused copy scrolls into view above them.
- A close icon of 44 × 44 pixels, which does what **Cancel** does, and the shorter
  title "Payment message".

## The follow-up: the icon at the top right

The first answer of the owner said "close icon at the top left corner". After a try of
the live version on an iPhone: "I misplcaed - right top corner. In general everything
works". Pictures before and after at 320 × 568, 375 × 667, 375 × 812 and 768 × 1024, with
invented data, came before the code. The answers on that card, 2027-01-02: "Approve as
shown", and for the other dialogs "Top right everywhere (Recommended)".

| What moves             | 320 × 568 | 375 × 667, 375 × 812 | 768 × 1024 |
| ---------------------- | --------- | -------------------- | ---------- |
| The icon, to the right | 240       | 295                  | 536        |
| The title, to the left | 30        | 30                   | 30         |
| Anything, up or down   | 0         | 0                    | 0          |

Apple puts **Cancel** at the leading edge, which is the left
([Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets)). The right is
the owner's own choice. A screen reader now reads the title before the icon.

## Test conditions

| ID  | Test condition                                                                                          | Test level     | Test type                 | Technique               | Coverage items                                  | File                              |
| --- | ------------------------------------------------------------------------------------------------------- | -------------- | ------------------------- | ----------------------- | ----------------------------------------------- | --------------------------------- |
| C1  | "Copied!" stays for half a second, and then the message closes                                          | System testing | Functional, black-box     | Boundary value analysis | 2: 499 ms, 500 ms                               | `template-review-dialogs.spec.ts` |
| C2  | The close icon asks when the text was changed, and only then                                            | System testing | Functional, black-box     | Decision table testing  | 2 rules                                         | `template-review-dialogs.spec.ts` |
| C3  | The close icon, Cancel and Copy & Close are in full view, and the last two also at the end of the panel | System testing | Non-functional: usability | Boundary value analysis | 4: 320 × 568, 375 × 667, 375 × 300; the Tab key | `look-of-controls.spec.ts`        |
| C4  | The red line of a refused copy is in full view, above the buttons                                       | System testing | Functional, black-box     | Error guessing          | 2: 320 × 568, 375 × 667                         | `look-of-controls.spec.ts`        |
| C5  | The icon is at the right end of the title row, and the title is in line with the text                   | System testing | Non-functional: usability | Boundary value analysis | 3: the sizes of C3, in the same tests           | `look-of-controls.spec.ts`        |

## TDD log

| Step  | Commit    | Command                                                            | Result                                     |
| ----- | --------- | ------------------------------------------------------------------ | ------------------------------------------ |
| Red   | `ac70e06` | `npx playwright test e2e/features/template-review-dialogs.spec.ts` | fails with: `toHaveCount(expected) failed` |
| Green | `227060d` | `npx playwright test e2e/features/template-review-dialogs.spec.ts` | passes                                     |
| Red   | `e3e247e` | `npx playwright test e2e/features/look-of-controls.spec.ts`        | fails with: `viewport ratio 0`             |
| Green | `1eae90e` | `npx playwright test e2e/features/look-of-controls.spec.ts`        | passes                                     |
| Red   | `d1be583` | `npx playwright test e2e/features/look-of-controls.spec.ts`        | fails with: `Received: 62`                 |
| Green | `767ff43` | `npx playwright test e2e/features/look-of-controls.spec.ts`        | passes                                     |

## Acceptance criteria

- [x] **Given** a payment message on a phone **When** she taps **Copy & Close**
      **Then** the button says "Copied!" and the message is gone before she looks for
      another way out. The owner on an iPhone, 2027-01-02: "It works".
- [x] **Given** a payment message on a phone **When** it opens **Then** she sees
      **Cancel**, **Copy & Close** and the close icon without scrolling. The owner on
      an iPhone, asked what is in view: "In general everything works", with the
      correction above.

The orchestrating session asked for both at once, "Does the payment message now close
and show a way out on your iPhone?" The owner, 2027-01-02: "Yes, both work".

## Exit criteria

- [x] #209 in CI, on its head `5cbc956`: `checks` and `tdd-evidence` green; `test:unit`
      4,173 passed and 19 skipped; `test:e2e` 710 passed, 16 skipped, none failed.
- [x] Confirmation testing: C1 for DEF-102 and C3 for DEF-092 run and pass there.
- [ ] The follow-up: the same checks on its own head.

## Not verified

- Whether the keyboard of an iPhone opens by itself and covers the buttons. The card
  offered that answer, and the owner did not choose it or exclude it.
- An Android phone, and a screen reader.

## Still open

- **A close icon in every dialog, at the top right.** After the screens of 10.4, with
  its own pictures and approval. It is in the hub's Open items, and it takes
  [DEF-103](def-registry.md) with it.
- DEF-089 is a little wider since this batch. Its row has the numbers.
