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

## Not decided yet

- **The design system** (colours, buttons, controls): `TBD`. A session is making
  it on 2026-12-31 for the owner's approval. Owner: owner. Raised 2026-12-31. No
  due date recorded.
- **The redesign of the whole app:** `TBD`. The research report RP-15 is being
  written. The owner's direction, word for word:

  > "Main page have only calendar and money for period active on calendar - day,
  > week, mont, etc."

  > "Set up of all defaults should go under user aacount - default price, text,
  > lesson duration, etc."

  New screens on today's main page wait for this direction. Rules and data work
  with no screen do not wait (owner, 2026-12-31: "Rules now, screens later
  (Recommended)", on batch 8.8).

  This is a direction to investigate, not a chosen design. Owner: owner. Raised
  2026-12-31. No due date recorded.
