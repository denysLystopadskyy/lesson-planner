# Batch 2b.7 — Styles extraction

Phase 2b · [Plan home](README.md) · Prev: [2b.6](p2b-06-svg-icons.md) · Next: [2b.8](p2b-08-visual-regression.md)

**Merged** on 2026-09-07 in #37 (`82654f3`) and #38 (`b677444`). Shortened on
2026-12-09; the full page is `39106ad:docs/plan/p2b-07-styles-extraction.md`.

## Goal

The stylesheet has colour tokens, passes the contrast checks it failed, and is
split into CSS (Cascading Style Sheets) Modules as ADR (architecture decision
record) 1 decided.

## What landed

- #37: nine WCAG (Web Content Accessibility Guidelines) 2.2 AA 1.4.3 failures
  fixed, not the three the research listed; the ratios agree with research
  report RP-08 on fifteen pairs. For example, the primary button
  label and a selected day went from 2.78:1 to **5.13:1**, and 11px labels on
  the sunken surface from 2.45:1 to **7.24:1**. Six token values changed.
  `--accent-hover` replaces `filter: brightness(0.95)`.
- #37: thirteen dead rule groups deleted — nine listed in research report RP-01
  §306, plus `.hidden`, `[hidden]` and the `.modal-overlay` rules that have done
  nothing since 2b.3.
- The inline styles that [2a.3e](p2a-03e-port-styles.md) carried over were
  replaced by rules, and the header got its own rule.
- #38: CSS Modules for six components — `CalendarEditor`, `GroupModal`,
  `MonthlyOverrides`, `GroupCard`, `GroupList`, `Dialog`. Thirty-two selectors
  stayed global, including eight id rules. No baseline moved in this split.
- Three class locators became semantic queries: `.day.selected` →
  `[data-date][aria-selected='true']`, `.spacer` →
  `[role="gridcell"][aria-hidden="true"]`, `.group-card` → `[data-group-name]`.
- `app/src/styles.css` left `.prettierignore`. All fourteen baselines
  regenerated and reviewed.

## Decisions

- Five components keep the global sheet, as a decision and not a shortfall, and
  `.modal` stays a global name. See [ADR 1](p2b-01-logic-modules-adrs.md) and
  [react-migration.md](../../.claude/context/react-migration.md).

## Defects and lessons

- DEF-024 fixed: `--accent` is `#2e7d32`, 5.13:1. The registry status was not
  updated at the time; [def-registry.md](def-registry.md) records the late
  close.
- DEF-025 found: `#ccc` control borders are 1.61:1 on a panel and 1.53:1 on the
  page, against 3:1. Deferred to [3.6](p3-06-a11y-verification.md), because the
  fix repaints every button.
- Named in lesson 19 of [lessons-learned.md](lessons-learned.md).

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
