# Batch 3.7 — Cleanup (closes DEF-017)

Phase 3 · [Plan home](README.md) · Prev: [3.6](p3-06-a11y-verification.md) · Next: [4.1](p4-01-vercel-project-previews.md)

**Merged** on 2026-09-12 in #51 (`0732ddc`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p3-07-cleanup.md`.

## Goal

Phase 3 closed: dead code removed, the Playwright lint preset in effect, an app
`README.md` written, and every `TBD` in `.claude/context/` closed or assigned.

## What landed

- The ESLint Playwright preset is in effect: 35 rules on, and
  `playwright/no-standalone-expect` off. Before, a `rules:` key replaced the
  preset, so one rule was active where the preset defines thirty-six.
- The rules found two real problems, both fixed: `prefer-web-first-assertions`
  in `payment-message-golden.spec.ts` (now `toHaveValue`), and
  `no-conditional-in-test` in `testid-contract.spec.ts`.
- DEF-017: the hidden inline month price input was deleted, with `isEditing`,
  `onPriceChange` and `.priceEdit`. `month-price-input` left the frozen testid
  contract; the spec asserts it is absent, and
  [testing.md](../../.claude/context/testing.md) changed in the same pull
  request.
- No unused CSS (Cascading Style Sheets) classes or exports were left. The
  LICENSE copyright holder line was filled in, and an app `README.md` written.
- Four `TBD`s in `.claude/context/` resolved; five remained, each assigned to
  Phases 4–6 at its heading.
- **180 e2e (end-to-end) passed, 0 skipped; 331 unit passed.** Phase 3 gate
  met: the registry went from 17 open rows to one (DEF-027,
  deferred with a recorded decision), the corrupt-seed test shows recovery, and
  the suite has no `fixme` pins (it had nine).

## Decisions

- Enable the preset and switch off the one rule that cannot recognise the
  per-spec `configureTest()` aliases as tests. Listing every alias in
  `globalAliases` was rejected: that list was already out of date.
- DEF-017: owner decision, 2026-09-11 — delete the branch.
- No custom ESLint rule is needed. Recorded in
  [linting-formatting.md](../../.claude/context/linting-formatting.md).

## Defects and lessons

- DEF-017 closed in the [registry](def-registry.md).
- Lesson 23 of [lessons-learned.md](lessons-learned.md) cites this batch.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).

## Open after the merge

- **The LICENSE copyright holder.** It was filled in from inference, not from
  an instruction, and the page asked the owner to confirm it. No confirmation
  is recorded. Owed by the owner.
