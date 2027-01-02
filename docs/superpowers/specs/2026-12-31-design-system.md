# Design system

**Status:** approved by the owner on 2026-12-31. Batch
[10.1](../../plan/p10-01-new-look.md) put the colours, sizes, fonts and shared controls in
the app. The parts that need a new screen come with that screen. Light theme only.
**Added after the approval of the system, and not seen by the owner with it:** the
section [Together with the redesign](#together-with-the-redesign), and the three parts
with no look in [Not decided here](#not-decided-here). A few phrases were made clearer;
no value, token or rule changed.
**Later on 2026-12-31** the owner approved the three points of proposal F, with the
batch plan of the redesign, and answered "Go" to the question about the table. That
section has both questions. The three parts with no look are still not decided.
**Where to look:** the
[design system in Claude design](https://claude.ai/artifact/DzEVewJjMuavPAPH9Qfw8Q)
shows every part in every state. The
[canvas with the directions](https://claude.ai/artifact/3GisTJmtVM16i2r3GiCA3Y)
shows what was not chosen. Both are private to the owner.
**Words:** "she" is the teacher who uses the app. "The page" is the background of the app.
WCAG means Web Content Accessibility Guidelines. A line that ends with
**(my call)** was proposed by the design session and approved with the system.

This file holds colours, type, sizes and parts. It does not hold layout or flow:
the redesign of the whole app decides those. All names and amounts in the
examples are invented.

## What the owner decided

All on 2026-12-31, word for word.

- The request: "Create design system(colours, buttons, etc) in separate session, show wit claude design for approve"
- On the card with three directions (A "Today, made consistent", B "Quiet ink", C "Notebook"): "Old money notebook"
- On the card with that idea drawn in two colours: "D1. Bottle green (Recommended)"
- On the card for the full system, which named the eight calls below: **"Approve it as shown"**

## The calls approved with it

1. **Eight muted group colours.** Group 9 uses colour 1 again, with other letters. Nine colours are possible only with brighter tones.
2. **Two letters on every group**, made from its name. She can change them.
3. The word is **"Given"**, where the design of 2026-12-17 says "Completed".
4. Buttons and fields are **44 px high**, today about 29. Easier for a thumb, and fewer things fit on a screen.
5. **Two fonts** that the app serves itself: EB Garamond and Source Sans 3.
6. An **error replaces the help line** under a field.
7. A dashed edge means **cancelled**. The redesign's mock-ups use it for "To confirm" and would change. (Note of 2026-12-31: see [Together with the redesign](#together-with-the-redesign).)
8. Amounts on the screen always start with the **three-letter code**. The payment message does not change.

## Five rules

1. **Colour says which group. Shape and words say which state.** Nothing else in the app has a bright colour.
2. **An outline fills in when the lesson is given.**
3. **The double line means a final total.** Only "Earned" has it. The redesign calls this amount "Given". (Note of 2026-12-31: see [Together with the redesign](#together-with-the-redesign).)
4. **Bottle green is for the header, the main button, links, today and what is checked. Dark red is for deleting and for errors.** Neither is a group colour or a state.
5. **Every sign works without colour:** letters on a group, words on a state, an icon and an edge on an error.

## Together with the redesign

[The planner around a calendar](2026-12-31-app-redesign-design.md) was approved on
the same day, in another session. It decides pages, flow and words. This file
decides the look. The table was a proposal of the design session. **The owner
approved its three points on 2026-12-31,** as proposal F of the redesign batch plan:

1. The question, asked by the orchestrating session on 2026-12-31 with the draft
   attached: "Do you approve the redesign batch plan as drafted?"
2. The owner's answer, word for word: "Approve"
3. The draft's section 4 holds six proposals, A to F, each with a pick. The
   orchestrating session's reading: the approval covers the draft as written, so it
   covers these picks.

The owner also answered in the design system session, on 2026-12-31. The question
there: "Do you approve the table that joins the design system with the redesign?" The
owner's answer, word for word: "Go".

Proposal F says: (1) The redesign's two money figures replace the three in the design
system's samples. (2) The double line, which means a final total, goes under "Given".
(3) "To confirm" is a label in ink; a dashed edge means cancelled, so the redesign's
mock-ups change there.

The three parts with no look yet, the last row of the table, are still not decided.
Where the two meet:

| Subject                               | The redesign                                                    | This system                                                                                                                                                                                                               |
| ------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Amounts of a period                   | Two: "Given", and "If every lesson is given"                    | The samples show three older ones: "Earned", "To confirm", "Still planned". **The redesign's two replace them.** The double line goes under "Given", and "If every lesson is given" has none, because it can still change |
| The word for a lesson that took place | "Given"                                                         | The same                                                                                                                                                                                                                  |
| "To confirm"                          | Its mock-ups draw a dashed edge                                 | An ink label. A dashed edge means cancelled                                                                                                                                                                               |
| Parts with no look yet                | The bar with **Undo**, the panel of a lesson, dragging a lesson | Not drawn. The batch that builds them shows a demo first                                                                                                                                                                  |

## Colour

Two layers. **Base values** are the colours. **Tokens by meaning** are what the
code uses. A dark theme gives the tokens by meaning other base values, and no
component changes. There are no component tokens: the app is small, and a rule
in the component is enough.

### Tokens by meaning

| Token                  | Base value  | Value       | Use                                                                               |
| ---------------------- | ----------- | ----------- | --------------------------------------------------------------------------------- |
| `surface-page`         | `paper-100` | `#f5efe0`   | Page background.                                                                  |
| `surface-panel`        | `paper-50`  | `#fffdf7`   | Cards, dialogs, fields, the calendar.                                             |
| `surface-sunken`       | `paper-200` | `#ece4d0`   | A quiet area inside a panel, and a disabled control.                              |
| `surface-sunken-hover` | `paper-300` | `#ddd2b6`   | Hover on a quiet area.                                                            |
| `surface-weekend`      | `paper-100` | `#f5efe0`   | Saturday and Sunday columns, with their headings.                                 |
| `surface-cover`        | `green-700` | `#1f4032`   | App header only.                                                                  |
| `cover-line`           | `brass-400` | `#c9a55a`   | The thin line at the foot of the header. Decoration.                              |
| `text-strong`          | `ink-900`   | `#211f1a`   | All main text.                                                                    |
| `text-muted`           | `stone-700` | `#5f5846`   | Labels, help and secondary text. Replaces text-muted and text-secondary of today. |
| `text-on-cover`        | `paper-100` | `#f5efe0`   | Text on the header.                                                               |
| `text-on-accent`       | `paper-50`  | `#fffdf7`   | Text on accent and on danger fills.                                               |
| `border-subtle`        | `paper-300` | `#ddd2b6`   | Divides content. Never the only sign of a control.                                |
| `border-control`       | `stone-500` | `#857a5c`   | Edge of a button, field, checkbox, radio.                                         |
| `accent`               | `green-700` | `#1f4032`   | Main button, today, a checked control, links. Never a lesson.                     |
| `accent-hover`         | `green-600` | `#2d5744`   | Main button under the pointer.                                                    |
| `accent-pressed`       | `green-900` | `#142c22`   | Main button while pressed.                                                        |
| `accent-surface`       | `green-100` | `#e3e6d2`   | Selected day, hover of a quiet button.                                            |
| `danger`               | `red-700`   | `#8f1f1b`   | Delete, and errors. Never a lesson state.                                         |
| `danger-pressed`       | `red-900`   | `#6b1411`   | Danger while pressed.                                                             |
| `danger-surface`       | `red-100`   | `#f7e0d8`   | Error message, hover of a danger button.                                          |
| `warn`                 | `amber-800` | `#74460a`   | Warning text and icon.                                                            |
| `warn-surface`         | `amber-100` | `#f6e5bd`   | Warning message.                                                                  |
| `info`                 | `slate-700` | `#2f4a5c`   | Information text and icon.                                                        |
| `info-surface`         | `slate-100` | `#e2e8e6`   | Information message.                                                              |
| `focus`                | `ink-900`   | `#211f1a`   | Outer ring of the focus mark, 2 px. It always lies on paper, never on a lesson.   |
| `focus-gap`            | `paper-50`  | `#fffdf7`   | Inner ring, 2 px. Parts the ink from the control.                                 |
| `focus-on-cover`       | `paper-50`  | `#fffdf7`   | The ring on the green header, where ink would not show.                           |
| `scrim`                | none        | `#211f1a80` | Behind a dialog.                                                                  |

### Base values

| Token       | Value     | Use                                                       |
| ----------- | --------- | --------------------------------------------------------- |
| `paper-50`  | `#fffdf7` | Lightest paper.                                           |
| `paper-100` | `#f5efe0` | Ivory paper.                                              |
| `paper-200` | `#ece4d0` | Shaded paper.                                             |
| `paper-300` | `#ddd2b6` | Ruling line.                                              |
| `stone-500` | `#857a5c` | Pencil line.                                              |
| `stone-700` | `#5f5846` | Faded ink.                                                |
| `ink-900`   | `#211f1a` | Ink.                                                      |
| `green-900` | `#142c22` | Cover, pressed.                                           |
| `green-700` | `#1f4032` | Cover cloth, bottle green.                                |
| `green-600` | `#2d5744` | Cover, under the pointer.                                 |
| `green-100` | `#e3e6d2` | Green wash.                                               |
| `brass-400` | `#c9a55a` | Brass line. Decoration only: too light for text on paper. |
| `red-900`   | `#6b1411` | Danger, pressed.                                          |
| `red-700`   | `#8f1f1b` | Danger.                                                   |
| `red-100`   | `#f7e0d8` | Danger wash.                                              |
| `amber-800` | `#74460a` | Warning.                                                  |
| `amber-100` | `#f6e5bd` | Warning wash.                                             |
| `slate-700` | `#2f4a5c` | Information.                                              |
| `slate-100` | `#e2e8e6` | Information wash.                                         |

### Contrast

Computed with the WCAG formula. "Needs" is the limit of 1.4.3 (text) or 1.4.11
(edges and states). The batch that applies the system adds these rows to
`contrast.test.ts`.

| Pair                              | Tokens                               | Ratio | Needs |
| --------------------------------- | ------------------------------------ | ----- | ----- |
| Text on the page                  | `text-strong` on `surface-page`      | 14.35 | 4.5   |
| Text on a panel                   | `text-strong` on `surface-panel`     | 16.18 | 4.5   |
| Text on shaded paper              | `text-strong` on `surface-sunken`    | 12.99 | 4.5   |
| Muted text on the page            | `text-muted` on `surface-page`       | 6.16  | 4.5   |
| Muted text on a panel             | `text-muted` on `surface-panel`      | 6.95  | 4.5   |
| Muted text on shaded paper        | `text-muted` on `surface-sunken`     | 5.58  | 4.5   |
| Muted text on the weekend         | `text-muted` on `surface-weekend`    | 6.16  | 4.5   |
| Header text                       | `text-on-cover` on `surface-cover`   | 9.96  | 4.5   |
| Main button                       | `text-on-accent` on `accent`         | 11.23 | 4.5   |
| Main button, hover                | `text-on-accent` on `accent-hover`   | 8.07  | 4.5   |
| Main button, pressed              | `text-on-accent` on `accent-pressed` | 14.61 | 4.5   |
| Quiet button on the page          | `accent` on `surface-page`           | 9.96  | 4.5   |
| Quiet button, hover               | `accent` on `accent-surface`         | 8.99  | 4.5   |
| Danger button                     | `danger` on `surface-panel`          | 8.68  | 4.5   |
| Danger button, hover              | `danger` on `danger-surface`         | 6.98  | 4.5   |
| Danger, solid                     | `text-on-accent` on `danger`         | 8.68  | 4.5   |
| Error text on the page            | `danger` on `surface-page`           | 7.69  | 4.5   |
| Warning message                   | `warn` on `warn-surface`             | 6.43  | 4.5   |
| Information message               | `info` on `info-surface`             | 7.50  | 4.5   |
| Control edge on a panel           | `border-control` on `surface-panel`  | 4.18  | 3     |
| Control edge on the page          | `border-control` on `surface-page`   | 3.71  | 3     |
| Accent edge on the weekend        | `accent` on `surface-weekend`        | 9.96  | 3     |
| Focus ring on the page            | `focus` on `surface-page`            | 14.35 | 3     |
| Focus ring on a panel             | `focus` on `surface-panel`           | 16.18 | 3     |
| Focus ring on shaded paper        | `focus` on `surface-sunken`          | 12.99 | 3     |
| Focus ring gap on the main button | `focus-gap` on `accent`              | 11.23 | 3     |
| Focus ring on the header          | `focus-on-cover` on `surface-cover`  | 11.23 | 3     |
| Chosen part of a switch           | `surface-panel` on `text-strong`     | 16.18 | 4.5   |

## Group colours

New groups get them in this order.

| No. | Token             | Value     | Text on it | Text ratio | On a panel | On the page and the weekend |
| --- | ----------------- | --------- | ---------- | ---------- | ---------- | --------------------------- |
| 1   | `group-sea`       | `#175fa4` | `paper-50` | 6.43       | 6.43       | 5.70                        |
| 2   | `group-copper`    | `#c87436` | `ink-900`  | 4.71       | 3.44       | 3.05                        |
| 3   | `group-aubergine` | `#5b0745` | `paper-50` | 13.22      | 13.22      | 11.73                       |
| 4   | `group-olive`     | `#566602` | `paper-50` | 6.26       | 6.26       | 5.55                        |
| 5   | `group-lavender`  | `#897ed6` | `ink-900`  | 4.72       | 3.43       | 3.04                        |
| 6   | `group-teal`      | `#1c989c` | `ink-900`  | 4.72       | 3.43       | 3.04                        |
| 7   | `group-navy`      | `#1b2874` | `paper-50` | 12.88      | 12.88      | 11.42                       |
| 8   | `group-rosewood`  | `#876371` | `paper-50` | 5.09       | 5.09       | 4.52                        |

**How they were chosen.** Any two lessons can stand side by side, so every pair
was measured, not only neighbours in the list. The measure is the distance in the
OKLab colour space, times 100. The colour blindness is simulated (Machado and
others, 2009, full strength).

| Vision         | Smallest distance between two groups | Limit used | Smallest distance to the main button | Smallest distance to the delete button |
| -------------- | ------------------------------------ | ---------- | ------------------------------------ | -------------------------------------- |
| Usual vision   | 15.1 (rosewood / copper)             | 15         | 15.1                                 | 15.2                                   |
| No red cones   | 9.1 (navy / aubergine)               | 8          | 11.8                                 | 14.0                                   |
| No green cones | 8.1 (rosewood / teal)                | 8          | 4.3                                  | 4.6                                    |
| No blue cones  | 8.5 (olive / sea)                    | 8          | 3.5                                  | 13.7                                   |

- The limits come from a method for chart colours, not from WCAG. That method also
  asks for a middle lightness and a stronger colour. Those two checks were **not**
  used: dark and muted tones are the look the owner chose.
- **With colour blindness, some groups are close to the main button and to the delete
  button.** There the shape helps: a lesson always has a badge and a time, and a
  button never has.
- Ten colours fell under the limit of 15. Nine pass only with brighter tones.
- Given to new groups in this order. **The first ones are not better, only more different from each other.**
- A group keeps its colour for life. Deleting another group never repaints it.
- **Eight is the limit for muted tones.** Nine pass the measure only when they are brighter, and that is no longer the old-money look. Group 9 uses colour 1 again, and its letters tell it apart. _(my call)_

## Type

| Style           | Font          | Size              | Line             | Weight | Use                                                                                                 |
| --------------- | ------------- | ----------------- | ---------------- | ------ | --------------------------------------------------------------------------------------------------- |
| `title-page`    | EB Garamond   | 2.125rem (34 px)  | 2.5rem (40 px)   | 500    | Title in the header.                                                                                |
| `title-section` | EB Garamond   | 1.75rem (28 px)   | 2.125rem (34 px) | 500    | Week title, dialog title.                                                                           |
| `title-card`    | EB Garamond   | 1.375rem (22 px)  | 1.75rem (28 px)  | 500    | Card title, group name.                                                                             |
| `money-total`   | EB Garamond   | 2.5rem (40 px)    | 2.875rem (46 px) | 500    | The one total of a view.                                                                            |
| `money-figure`  | EB Garamond   | 1.75rem (28 px)   | 2.125rem (34 px) | 500    | Other totals.                                                                                       |
| `body`          | Source Sans 3 | 1rem (16 px)      | 1.5rem (24 px)   | 400    | All reading text, and what she types.                                                               |
| `body-strong`   | Source Sans 3 | 1rem (16 px)      | 1.5rem (24 px)   | 600    | Buttons, labels.                                                                                    |
| `caption`       | Source Sans 3 | 0.875rem (14 px)  | 1.25rem (20 px)  | 400    | Help, errors, a lesson.                                                                             |
| `small`         | Source Sans 3 | 0.8125rem (13 px) | 1rem (16 px)     | 600    | State words, badges and hours in the calendar. The smallest text; the letters on a badge are 12 px. |

- **EB Garamond**, weight 500: titles and money, from 22 px up. Never smaller: its small letters are thin.
- **Source Sans 3**, weights 400, 600 and 700: everything else.
- Both have Latin and Cyrillic letters, and digits of one width. Both are open fonts from Google Fonts. **The app must serve the font files itself:** it makes no request to another company today. The licence files go in with them.
- Sizes are in rem, so the text follows the browser's text size. Text she reads is 16 px. The smallest text is 13 px, only in the calendar. The two letters on a badge are 12 px and bold.

Font stacks: serif `"EB Garamond", Georgia, "Times New Roman", serif`, sans `"Source Sans 3", system-ui, -apple-system, "Segoe UI", sans-serif`.

## Space, corners, depth, size, time

| Token     | Value  | Use                               |
| --------- | ------ | --------------------------------- |
| `space-1` | `2px`  | Hairline gaps: icon to edge.      |
| `space-2` | `4px`  | Icon to its word, label to field. |
| `space-3` | `8px`  | Between buttons, inside a lesson. |
| `space-4` | `12px` | Inside a field, a message.        |
| `space-5` | `16px` | Inside a card, between fields.    |
| `space-6` | `24px` | Inside a dialog, between blocks.  |
| `space-7` | `32px` | Between sections.                 |
| `space-8` | `48px` | Around an empty state.            |

| Token          | Value   | Use                                             |
| -------------- | ------- | ----------------------------------------------- |
| `radius-sm`    | `2px`   | Lessons and badges.                             |
| `radius-md`    | `3px`   | Buttons, fields, cards, dialogs.                |
| `radius-round` | `999px` | Radio, switch, the dot of "now", the busy mark. |

| Token           | Value                             | Use                    |
| --------------- | --------------------------------- | ---------------------- |
| `shadow-menu`   | `0 4px 12px rgba(33,31,26,0.16)`  | A menu above the page. |
| `shadow-dialog` | `0 12px 40px rgba(33,31,26,0.28)` | A dialog.              |

| Token                    | Value   | Use                                                          |
| ------------------------ | ------- | ------------------------------------------------------------ |
| `control-height`         | `44px`  | Buttons and fields. Also the touch target on a phone.        |
| `control-height-compact` | `32px`  | Buttons in a calendar toolbar on a laptop. Never on a phone. |
| `target-min`             | `24px`  | No target is smaller (WCAG 2.5.8).                           |
| `badge-height`           | `18px`  | Group badge.                                                 |
| `dialog-width`           | `600px` | Widest dialog.                                               |

| Token             | Value   | Use                                |
| ----------------- | ------- | ---------------------------------- |
| `duration-fast`   | `100ms` | Hover, press, a switch.            |
| `duration-normal` | `200ms` | A dialog opens, a message appears. |

- Eight steps between things: 2, 4, 8, 12, 16, 24, 32, 48. Inside a lesson, a badge, a chip and a checkbox a few values are smaller or between the steps, because the edge takes part of the space.
- Corners: 2 px for lessons and badges, 3 px for the rest. Round only for a radio, a switch, the dot of "now" and the busy mark.
- Depth is a line, not a shadow. Only a menu and a dialog have a shadow.

### Size of controls

- Buttons and fields are 44 px high. A laptop toolbar may use 32 px. Nothing is under 24 px.

### Focus

- **Focus** is two rings: 2 px of paper, then 2 px of ink. Both lie outside the control, so the ink is always on paper. On the green header ink does not show (1.44), so the outer ring is paper there (11.23).

### Motion

100 ms for hover and press, 200 ms when a dialog opens or a message appears. Nothing moves by itself except the busy mark. With reduced motion there is none.

## Parts

### Button

Starts an action. One main button for each dialog or area; everything else is normal or quiet.

- **Main:** the one action that finishes the task. **Normal:** other actions. **Quiet:** Cancel, Skip, Back. **Danger:** deletes something.
- The word says what happens: "Save group", not "OK". The message after it uses the same verb.
- **Busy** keeps its focus: use `aria-disabled="true"` and ignore a second click. Do not use `disabled`, because the focus would jump away. Say "Saving" in a polite live region.
- **Disabled** is a last choice. Better: leave the button on and say what is missing after a click. When it is needed, the edge is dashed, so colour is not the only sign.
- Danger is outlined on a page. It is solid only in the question that asks before deleting.
- 44 px high. Compact (32 px) only in a laptop toolbar.

### Header links, view switch, text link

Moves between pages and views.

- **Header links:** the page she is on is underlined and has `aria-current="page"`. On the green header the focus ring is paper, because ink does not show there.
- **View switch:** two to four views of the same thing, exactly one chosen. It is a radio group, so the arrow keys work. The chosen part is ink, not green, so it does not compete with the main button.
- **Text link:** green and underlined, inside a sentence. A link goes somewhere; a button does something.

### Field

A label, one control, and one line under it.

- The label is always above, always visible. No placeholder in place of a label.
- The help line is short. **An error replaces the help line**, so it must repeat the rule: "Enter a time from 00:00 to 23:59".
- An error has three signs: a thicker red edge, an icon and words. Set `aria-invalid` and `aria-describedby`.
- Text in a control is 16 px. Smaller text makes an iPhone zoom in on focus (seen by many developers; Apple does not document it).
- Whole numbers: a text input with `inputmode="numeric"`. Prices: `inputmode="decimal"`. Times: the browser's own time input; test it on a phone. **Changed on 2027-01-02:** a field that is `type="number"` already may stay one, with its `inputmode`. A number field is meant to read a comma in the way of her phone, and a text field refuses it. Not yet tried on a phone: batch 10.5 does it.

### Checkbox, radio, switch

Picks from a few options. The whole row is the target, 44 px high.

- **Checkbox:** none, one or more; it takes effect on Save. **Radio:** exactly one of 2 to 5. More than 5: a select. **Switch:** on or off, takes effect at once, never needs Save.
- The state shows as a shape (a tick, a dot, the knob's side), not only as colour.
- Every set has a `fieldset` and a `legend`.

### Group badge and chip

Names a group: a badge with two letters, and the full name.

- The badge is the group's sign everywhere: calendar, lists, dialogs. **The letters always travel with the colour.**
- The app takes the letters from the name: the first letters of two words, or the first two letters of one word. If two groups get the same letters, the later one gets a letter and a number (B2). She can change them. _(my call)_
- As a filter it is a button with `aria-pressed`.

### Lesson

One lesson in the calendar. **Colour says which group. Shape and words say which state.**

| State                   | Edge                 | Fill             | Sign and words                                |
| ----------------------- | -------------------- | ---------------- | --------------------------------------------- |
| Planned                 | 2 px, group colour   | paper            | none                                          |
| To confirm              | 2 px, group colour   | paper            | ink label "To confirm"                        |
| Given                   | none visible         | **group colour** | tick, "Given"                                 |
| Planned, on its new day | 2 px, group colour   | paper            | arrow back, "Moved from Tue 16"               |
| Cancelled, not paid     | dashed, pencil       | paper            | struck through, cross, "Cancelled"            |
| Cancelled, still paid   | dashed, pencil       | shaded paper     | struck through, coin, "Cancelled, still paid" |
| Postponed               | dotted, group colour | paper            | pause, "Needs a new date"                     |
| Moved away              | 1 px, ruling         | paper            | arrow, "Moved to Sat 20"                      |

- An outline fills in when the lesson is given. A look at the week shows what is done.
- No state uses red or green, and no state is only paler.
- The accessible name holds all of it: "Teens Club, 17:00, given".
- "To confirm" is not a stored state. It is a planned lesson whose end has passed.
- A lesson with no time stands above the hours, in the small form, with "No time" in place of the hour.
- The words are "Given" and "To confirm". The approved design of 2026-12-17 says "Completed"; the redesign's mock-ups say "Given" too. _(my call)_
- **A dashed edge always means cancelled.** The redesign's mock-ups draw "To confirm" dashed; there it changes to this look.
- A group with no number of people shows no amount. That is a message by the totals, not a look of the lesson.

### Calendar

The grounds and marks of the calendar.

- **Today** is a filled label on the date. **Now** is an ink line with a dot. The line goes behind the lessons, so it never crosses a word; the dot stays in front. Neither uses a group colour.
- **Weekend** is one step darker paper. It covers the heading too.
- **Selected** has three signs: edge, wash, bold.
- **Overlap:** lessons stand side by side with 2 px of paper between them; they never cover each other. From four at once, the redesign session decides.
- When a lesson is narrow, the name is left out first, and then the words of the state. The badge, the time and the icon always stay.

### Month and lessons with no time

The small form of a lesson, in a month and in the row for lessons with no time.

- The state shows as an icon and an edge. The accessible name says it in words.
- A cell never cuts a lesson. When they do not fit, the last line is a button: "2 more".
- On a phone a cell is too narrow for the time. The redesign decides what a month shows there.

### Money

An amount of money for the period on screen.

- **The double line** is the account-book sign for "this is the total, it is final". Only **Earned** has it. "To confirm" and "Still planned" can still change, so they have none. (Note of 2026-12-31: see [Together with the redesign](#together-with-the-redesign).)
- **Always the three-letter code first:** UAH 4,800.00, PLN 360.00. Never a symbol for one and a code for another. Today the app would write € for euro. **This is for amounts on the screen only** (`showCurrency`). The payment message uses `formatCurrency` and must stay the same, byte for byte.
- Two decimals, as the app writes today. The redesign may drop ".00" in the calendar.
- **One line for each currency.** Never add two currencies.
- Digits have one width and full height (`tabular-nums lining-nums`). In a table, amounts stand on the right.
- The label names the period. An amount is never only a colour, never red or green.
- An unknown amount is words ("2 groups have no number of people"), never 0.

### Messages and the saved line

Tells her what happened.

- **Saved** is quiet: a tick and the time, muted. A problem turns to the warning colour, bold, with an icon.
- A message has a full edge, an icon and a first sentence in bold. The second sentence says what to do.
- Information and warning: `role="status"`. Error: `role="alert"`.
- No message disappears by itself when it holds a problem or an action.

### Dialog

One task above the page.

- Title in the serif, a cover-green edge on top. The main button is last on the right, with 8 px between buttons.
- On a phone: 16 px from the sides, buttons full width, main button first.
- Opens with a 200 ms fade, and with none for reduced motion. Focus goes in, stays in, and returns to the button that opened it. Escape closes.
- A question before deleting names the thing and what else changes. Its safe button says "Keep the group", not "No".

### Card and empty state

Holds one thing. A line around it, no shadow and no movement.

- A card that opens underlines its title on hover. The whole card is the target; the button is the title.
- **Empty state:** a title that says what is missing, one sentence, one main button.

## Words

Plain and short. A button says what happens: "Save group". An error says how to correct it: "Enter a time from 00:00 to 23:59". Sentence case, no capitals for labels. Dates: "Wed 17 June". Times: 24 hours, "17:00".

## Icons

The app's own icons stay: inline SVG, one colour, the size of the text, hidden from screen readers. New shapes needed: tick, cross, pause, two arrows, coin, plus, information, warning, error.

## For the batch that applies it

### From today's tokens

| Today                    | Value                | New token              | Value                            |
| ------------------------ | -------------------- | ---------------------- | -------------------------------- |
| `--surface-page`         | `#f8fafc`            | `surface-page`         | `#f5efe0`                        |
| `--surface-panel`        | `#fff`               | `surface-panel`        | `#fffdf7`                        |
| `--surface-sunken`       | `#f8fafc`            | `surface-sunken`       | `#ece4d0`                        |
| `--surface-sunken-hover` | `#f1f5f9`            | `surface-sunken-hover` | `#ddd2b6`                        |
| `--surface-weekend`      | `#e9edf3`            | `surface-weekend`      | `#f5efe0`                        |
| `--text-strong`          | `#0f172a`            | `text-strong`          | `#211f1a`                        |
| `--text-muted`           | `#64748b`            | `text-muted`           | `#5f5846`                        |
| `--text-secondary`       | `#475569`            | `text-muted`           | `#5f5846`                        |
| `--border-subtle`        | `#e2e8f0`            | `border-subtle`        | `#ddd2b6`                        |
| `--border-control`       | `#868f9e`            | `border-control`       | `#857a5c`                        |
| `--accent`               | `#2e7d32`            | `accent`               | `#1f4032`                        |
| `--accent-hover`         | `#2b762f`            | `accent-hover`         | `#2d5744`                        |
| `--danger`               | `#b91c1c`            | `danger`               | `#8f1f1b`                        |
| `--danger-surface`       | `#fee2e2`            | `danger-surface`       | `#f7e0d8`                        |
| `--warn`                 | `#92400e`            | `warn`                 | `#74460a`                        |
| `--warn-surface`         | `#fef3c7`            | `warn-surface`         | `#f6e5bd`                        |
| `--focus`                | `#0f172a`            | `focus`                | `#211f1a`                        |
| `--scrim`                | `rgba(0, 0, 0, 0.4)` | `scrim`                | `#211f1a80`                      |
| `--shadow-card`          | `rgba(0, 0, 0, 0.1)` | `shadow-menu`          | `0 4px 12px rgba(33,31,26,0.16)` |

New, with no token today: text on the accent, the focus ring on the header, pressed states, information colours, the header, the second focus ring, the group colours, and every size, space, corner and type step.

### What the audit found in the app of 2026-12-31

- The labels and the fields have different sizes: page text is 16 px, buttons and fields are 13.3 px (the browser's own size).
- Six text sizes, three corner sizes and spaces of 3, 6, 9, 10 and 20 px are written by hand in 15 files.
- Fields use the browser's own look, so they differ from the buttons beside them.
- There is no style for a disabled, pressed or busy button.
- The account page uses four tokens that do not exist (`--border`, `--radius`, `--surface`, `--muted`), so its card has no edge and no background.
- "Cancel" and "Done" touch each other in the calendar dialog.

## Not decided here

- A dark theme. The tokens by meaning are ready for it.
- The bar with **Undo**, the panel of a lesson, and how a lesson looks while she drags it.
- Four or more lessons at the same time, and what a month shows on a phone.
- ".00" in calendar amounts: the redesign may drop it.

## Existing solutions and sources

Read on 2026-12-31 through a tool that summarises a page. Check the wording on the
page before you quote it.

**General practice**

- Tokens in layers: [GitHub Primer](https://primer.style/product/getting-started/foundations/color-usage/), [Material](https://raw.githubusercontent.com/material-components/material-web/main/docs/theming/README.md), [IBM Carbon](https://carbondesignsystem.com/elements/color/tokens/). They have three layers; this app needs two.
- Sizes of text and space: Carbon ([type](https://carbondesignsystem.com/elements/typography/type-sets/), [space](https://carbondesignsystem.com/elements/spacing/overview/)), Atlassian ([type](https://atlassian.design/foundations/typography), [space](https://atlassian.design/foundations/spacing)).
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/): [text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), [contrast of edges and states](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html), [use of colour](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html), [how a focus mark looks](https://www.w3.org/WAI/WCAG22/Understanding/focus-appearance.html) (level AAA), target size 24 px (2.5.8).
- Buttons: [Carbon](https://carbondesignsystem.com/components/button/usage/), [GOV.UK](https://design-system.service.gov.uk/components/button/), [Primer on a busy button](https://primer.style/product/components/button/accessibility/), [Nielsen Norman Group](https://www.nngroup.com/articles/button-states-communicate-interaction/). Carbon disables a busy button and Primer does not. This system follows Primer, because the focus stays.
- Fields: [GOV.UK](https://design-system.service.gov.uk/components/error-message/) keeps the help line beside the error, [Carbon](https://carbondesignsystem.com/components/text-input/usage/) replaces it. This system follows Carbon, to save height on a phone.
- iPhone zoom under 16 px: [CSS-Tricks](https://css-tricks.com/16px-or-larger-text-prevents-ios-form-zoom/). Seen by developers; no statement from Apple was found.
- Movement: [Carbon](https://carbondesignsystem.com/elements/motion/overview/), [reduced motion on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion).
- Many colours: [Paul Tol](https://sronpersonalpages.nl/~pault/), [Claus Wilke](https://clauswilke.com/dataviz/color-pitfalls.html) (above about eight, label directly), [Okabe and Ito](https://jfly.uni-koeln.de/color/). No source gave a strict largest number.

**Similar products**

- One colour for each calendar: [Google Calendar](https://workspaceupdates.googleblog.com/2026/06/custom-event-colors-in-google-calendar.html) (24 colours for events), [Outlook](https://learn.microsoft.com/en-us/graph/api/resources/outlookcategory) (25), [Teachworks](https://blog.teachworks.com/2025/02/stay-organized-color-code-your-calendar-with-teachworks/).
- State without colour: [Apple Calendar](https://help.apple.com/calendar/mac/10.11/en.lproj/symbls.html) draws a line through a cancelled event (an old guide), [Outlook](https://www.slipstick.com/outlook/calendar/understanding-outlooks-calendar-patchwork-colors) hatches a tentative one (old desktop versions).
- Cancelled and still paid: [My Music Staff](https://www.mymusicstaff.com/?p=4215) puts a "$" on billed lessons. [TutorCruncher](https://help.tutorcruncher.com/en/articles/14183116-calendar) hides cancelled lessons; this system shows them, because they can still be paid.
- Money: [digits of one width](https://developer.mozilla.org/en-US/docs/Web/CSS/font-variant-numeric), [Shopify on currency codes](https://raw.githubusercontent.com/Shopify/polaris/main/polaris.shopify.com/content/foundations/formatting-localized-currency.mdx).
- Not found: how any product shows a money total on the calendar itself, and official words on how overlaps, today or the weekend are drawn.
