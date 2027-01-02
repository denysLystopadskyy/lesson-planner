# UI design — how UI work starts

Decisions about the look and the flow of the app. Referenced from
[CLAUDE.md](../../CLAUDE.md). UI means user interface, and UX means user
experience.

## Research and a demo before code (decided 2026-12-31)

The owner's words, word for word:

> "Do update of rules, that UI elements upgrade or adding should start from
> reseraching best practices of UI/UX in general and in similar projects and demo
> with claude design"

**Why.** In batch 8.7 the screens were built from the design, and the owner found
them too complex. They were built twice
([lesson 42](../../docs/plan/lessons-learned.md)).

**What a batch does before it adds or changes a UI element:**

1. **Research** UI/UX practice in general **and** how similar products solve the
   same thing. Give the sources. Record it in
   [docs/research/](../../docs/research/README.md) or on the batch page.
2. **Show a demo** in Claude design
   ([agentic-setup.md](agentic-setup.md#claude-design-decided-2026-12-31)), with
   invented data only.
3. **Get the owner's approval** of the demo before any screen code is written.
   The batch page records the approval word for word.

**Outside this rule:** a defect fix that changes no look and no flow. The batch
page says so by name.

## The redesign of the whole app (decided 2026-12-31)

The owner's direction, word for word:

> "Main page have only calendar and money for period active on calendar - day,
> week, mont, etc."

> "Set up of all defaults should go under user aacount - default price, text,
> lesson duration, etc."

**The design note is [The planner around a calendar](../../docs/superpowers/specs/2026-12-31-app-redesign-design.md).**
The owner approved it on 2026-12-31, on a question card, word for word: "Approve
as written". Two additions were made after that: one line in Part 5, about the
owner's trial, and a dated line in the status, about the approved batch plan.
The research is [RP-15](../../docs/research/rp15-app-redesign/rp15-app-redesign.md).
What was chosen:

- **Three places:** Calendar (the main page), Groups, and Account. All defaults
  are under Account.
- **The main page** is a calendar of our own, with day, week and month, and two
  amounts for the period on screen: given, and if every lesson is given.
- **She edits only in the planner.** The lessons stay in the app's database.
- **Google Calendar is for the students:** the app can make one public Google
  calendar for each group. Nothing is read back from Google.

**What this means for a batch.** A new screen is built for the pages of the note,
not for the main page as it was before. The note has boxes and flow only, so
**the three steps above still apply**: each batch that builds a screen of the note
does its research, shows its demo and gets the owner's approval first. Rules and
data work with no screen do not wait for that (owner, 2026-12-31: "Rules now,
screens later (Recommended)", on batch 8.8).

## Apple's guidelines are the reference (decided 2026-12-31)

The owner's words, word for word:

> "Analyze Apple UI UX rules / advice / instruction s and us enin project"

**What it means here.** Apple's Human Interface Guidelines are the reference for
**flow, words and sizes**: for example Undo instead of a question, buttons that
say what they do, and controls of 44 pixels on touch screens. They are **not** the
reference for the look, the icons or the fonts: the planner is a web page, not an
Apple app. [Apple's guidelines, applied](../../docs/research/rp15-app-redesign/apple-guidelines.md)
has the rules with their sources, and the rules that we do not follow.

## A close icon in every dialog (decided 2027-01-02)

The owner could not see how to close the payment message on a phone
([DEF-102](../../docs/plan/def-102-copy-and-close.md)). The owner's answers on cards:

- **Where the close icon should be: "Every dialog"**, and "Top right everywhere
  (Recommended)". The first answer was the top left; the owner corrected it after a try
  on an iPhone. Apple puts **Cancel** at the left, so the right is the owner's own
  choice. Done for the payment message only. The others are a change of their own,
  with their own pictures and approval. The card said that "Changed on another
  device" cannot have one, because she must choose there.
- **For the payment message only:** the buttons stay in view while the message
  scrolls ("Approve as shown"), and "Copied!" stays for half a second.

**Proposed, and not decided,** for the change of the other dialogs: the buttons stay
in view in every dialog that can scroll; a message that appears near them scrolls into
view; the icon does what **Cancel** does, also the question before typed text is lost;
and "Delete my account" shows no icon while it works.

## The design system (decided 2026-12-31)

The owner chose "Old money notebook", then "D1. Bottle green (Recommended)", and
approved the full system on a question card: "Approve it as shown".

- **The tokens, the rules, the parts and the sources:**
  [the design system](../../docs/superpowers/specs/2026-12-31-design-system.md).
  Every part in every state: [in Claude design](https://claude.ai/artifact/DzEVewJjMuavPAPH9Qfw8Q)
  (private to the owner).
- **In the app since batch [10.1](../../docs/plan/p10-01-new-look.md):** the tokens in
  `app/src/styles.css`, the two fonts, and the shared controls: buttons, fields,
  checkbox, radio, dialogs, cards, messages and the saved line. The parts that need a
  new screen come with that screen.
- **What a new screen uses:** a token, never a colour of its own (a test checks it);
  `button` with `primary`, `quiet`, `danger` or `danger-solid`; `.field` with
  `.field-error`; `.choice` for a checkbox or a radio; `.storage-notice`,
  `.storage-error` and `.info-notice` for messages.
- **Three things that the system does not say, decided with the pictures of 10.1**
  (owner, 2027-01-01, "Approve as shown"): a main button on the green header has a light
  edge; a problem in the saved line stands on the ground of a warning message there;
  the title of the page is 28 pixels on a phone and 34 from 640 pixels on. Since fix
  round 1 of batch 10.3 the title in the header is 22 pixels from 640, 28 from 720 and 34
  from 800, so that it stays on one line.
- **Parts that batch [10.2](../../docs/plan/p10-02-account.md) added,** from its approved
  demo: a question of the app (`QuestionDialog`: its buttons say what they do, and the
  safe one has the focus; on a phone each has a line of its own, the main one on top);
  the reason of a refused value in the place of the help line (`.field-help`,
  `.field-error`); "saved" beside the button that saved (`.saved-line`); and a button
  that looks like a link inside a sentence (`button.link`, 44 pixels high to the touch).
- **Parts that batch [10.3](../../docs/plan/p10-03-three-places.md) added,** from its approved
  demo: the bar of the three places (58 pixels high at the foot of a phone, paper, with a
  green line over the current place; in the header from 640 pixels on); a row with one main
  action at its end (`GroupRows.module.css`); a page with a title, its actions beside it and a
  quiet way back; "Nothing here yet" with the first step as its button (`NoGroups`).
- **The bar is for places and holds no action.** A new page gives it room
  (`--places-height`), and no control may end under it.
- **The hover look of the bar is only for a mouse** (`@media (hover: hover)`). A phone keeps
  `:hover` on what was tapped last, so the place she had left looked chosen (batch 10.3). The other
  buttons still have the general `button:hover`, so one that stays on the screen, the arrows of a
  month for example, keeps its darker ground until the next tap. That says nothing wrong.
- **Look at 768 pixels too,** not only at a phone and a laptop (batch 10.3, fix round 1). Between
  640 and 864 a row has one column of buttons. A name breaks only between words.
- **New UI uses it.** A demo in Claude design starts from these tokens and parts.
- **On a phone of 375 × 667 or larger the first group is in view without a scroll** (owner, 2027-01-01, "Fix the phone first",
  then "3. The fix (Recommended)"). Since batch 10.3 the groups are on the page Groups, and its
  **Copy message** is in view too. `look-of-controls.spec.ts` holds the first row at 206 pixels,
  and at 280 with the start card, and **Copy message** above the bar after an import and after a
  refused save (owner, 2027-01-01, "Approve as shown"; before, on the main page: 311 and 382).
  Under 640 pixels every control is 44 pixels high. Do not raise a limit without the owner.
- **An approval card names everything that moves, in words,** and the pictures of a phone are
  at full size. In batch 10.1 a small picture hid a move of 190 pixels from the owner.
- **Four rules to know before you draw:**
  1. Colour says which group. Shape and words say which state.
  2. An outline fills in when the lesson is given. A dashed edge means cancelled.
  3. The double line under an amount means a final total. Only
     "Earned" has it. The redesign calls that amount "Given", and the line goes under
     "Given".
  4. Bottle green and dark red belong to buttons, today and errors. They are never
     a group colour or a state.
- **Light theme only.** A dark theme is not decided; the tokens by meaning allow it.
- **Where it meets the redesign** (the names of the amounts, "To confirm"): a table in
  the design system says which one decides. It was added after the approval of the
  system. The owner approved it on 2026-12-31 with the
  [batch plan of the redesign](../../docs/superpowers/plans/2026-12-17-lesson-tracking.md#approved-by-the-owner-on-2026-12-31),
  as its proposal F: the redesign's two money figures replace the three in the
  samples, the double line goes under "Given", and "To confirm" is a label in ink (a
  dashed edge means cancelled, so the redesign's mock-ups change there). In the design
  system session, the same day, the owner answered "Go" to the question "Do you approve
  the table that joins the design system with the redesign?"

## Not decided yet

- **The look of three parts that the redesign needs:** the bar with Undo, the panel
  of a lesson, and a lesson while she drags it. `TBD`. The batch that builds them
  shows a demo first. Owner: owner. Raised 2026-12-31. No due date recorded.
