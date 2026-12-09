# Batch 1.6 — ESLint

Phase 1 · [Plan home](README.md) · Prev: [1.5](p1-05-feature-specs-2.md) · Next: [1.7](p1-07-ci-advisory.md)

**Merged** on 2026-09-05 in #9 (`0e20949`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p1-06-eslint.md`.

## Goal

ESLint ran with official presets, and the whole TypeScript corpus passed with
no rule switched off.

## What landed

- A flat config: typescript-eslint `strictTypeChecked`,
  `eslint-plugin-playwright` recommended (scoped to `e2e/`), and
  `eslint-config-prettier` last. Script `lint`.
- Versions: `eslint` 10.10.0, `typescript-eslint` 8.69.0,
  `eslint-plugin-playwright` 2.11.0, `eslint-config-prettier` 10.1.8. They
  installed with no `ERESOLVE`, thanks to the TypeScript 6.0.3 pin.
- 98 findings to 0. 63 were `playwright/no-standalone-expect`; registering the
  spec-local test objects in `globalAliases` left 35, and giving
  `expect-expect` the Screenplay assertion names left 34. The rest were fixed
  in code, for example `Question<T>` now returns `T | Promise<T>`.
- `npx eslint . --max-warnings 0`, `npm run typecheck` and
  `npx prettier --check .` exit 0. `--repeat-each=3`: 90 passed, 3 skipped.

## Decisions

- No hand-written rules. Two plugin options are configured and no rule is
  switched off. Reasons are in
  [linting-formatting.md](../../.claude/context/linting-formatting.md).
- `noUncheckedIndexedAccess` is on, so the `?? "UAH"` fallback in
  `planner-state.ts` stays.
- ESLint comes after the specs, because type-checked linting needs the spec
  corpus.

## Defects and lessons

- Lessons 3, 12 and 13 in [lessons learned](lessons-learned.md). No DEF.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
