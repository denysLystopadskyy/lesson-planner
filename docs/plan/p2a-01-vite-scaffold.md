# Batch 2a.1 — Vite scaffold in app/

Phase 2a · [Plan home](README.md) · Prev: [1.13](p1-13-storage-contract.md) · Next: [2a.2](p2a-02-deploy-workflow-runbook.md)

**Merged** on 2026-09-06 in #17 (`454bba0`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p2a-01-vite-scaffold.md`.

## Goal

The React build tooling (Vite, React, TypeScript) was in `app/`, and the
served page did not change.

## What landed

- A Vite project in `app/` (`root` set in `app/vite.config.ts`). A placeholder
  `<App>` renders a title only.
- Versions read from `package-lock.json` on 2026-09-06: `vite` 8.2.2,
  `@vitejs/plugin-react` 6.1.1, `react` 19.2.8, `react-dom` 19.2.8,
  `@types/react` 19.2.18, `@types/react-dom` 19.2.7. `react` and `react-dom`
  are dependencies, not dev dependencies.
- Root scripts `dev:app`, `build:app`, `preview:app` and `typecheck:app`.
  `app/` has its own `tsconfig.json`, with `noUncheckedIndexedAccess` on.
- `base` is not in the config; it comes from the command line
  (`--base=/lesson-planner/next/` was checked). `VITE_STORAGE_PREFIX=next:`
  reaches the bundle, checked with `src/storage-keys.ts` imported for the test.
- ESLint and Prettier cover `app/`, checked by probe.
- `index.html` is unchanged; its SHA-256 matched the live page
  (`0612db527a8b38395ecbffa126f71fdf2faf3c7e1d859c3329c2af7264822eb8`). The raw
  `app/` sources were served at `/lesson-planner/app/` until the switch in
  batch [2a.2](p2a-02-deploy-workflow-runbook.md).

## Decisions

- One `package.json` and one `node_modules` for the whole repository. Vite is
  explained in [react-migration.md](../../.claude/context/react-migration.md).

## Defects and lessons

None.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
