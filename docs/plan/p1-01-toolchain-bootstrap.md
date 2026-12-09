# Batch 1.1 — Toolchain bootstrap

Phase 1 · [Plan home](README.md) · Prev: [1.0](p1-00-docs-and-memory-bootstrap.md) · Next: [1.2](p1-02-land-test-hooks.md)

**Merged** on 2026-09-05 in #2 (`6774140`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p1-01-toolchain-bootstrap.md`.

## Goal

The repository had a committed Node toolchain (`package.json`, TypeScript,
Prettier) and could run checks. The served page did not change.

## What landed

- `package.json` and its lockfile, `tsconfig.json`, and Prettier with the
  scripts `format` and `format:check`. All files not ignored are formatted.
- `.prettierignore`: `index.html` (until batch 2a.4) and `docs/research/`
  (permanent). Reasons are in
  [linting-formatting.md](../../.claude/context/linting-formatting.md).
- Versions read from `package-lock.json` on 2026-09-05 (Node v24.10.0,
  npm 11.6.0): `@faker-js/faker` 10.6.0, `@playwright/test` 1.63.0,
  `@types/node` 26.4.1, `http-server` 14.1.1, `prettier` 3.9.6, `typescript`
  6.0.3. They are pinned exactly; a project `.npmrc` sets `save-exact=true`.
- `playwright.config.ts` and `@types/node`, both added by the amendments below.
- `npm ci`, `npm run typecheck` and `npx prettier --check .` exit 0, and
  `git diff` shows no change to `index.html`.

## Decisions

The four amendments of this batch, each checked against the real scaffold:

- **TypeScript is 6.0.3, not the latest 7.0.2.** `typescript-eslint@8.69.0`
  declares `typescript: ">=4.8.4 <6.1.0"`, so TypeScript 7 makes batch 1.6 fail
  with `ERESOLVE`. The exception and its expiry condition are in
  [linting-formatting.md](../../.claude/context/linting-formatting.md).
- **`playwright.config.ts` moved here from batch 1.3.** The tsconfig `include`
  names it, and with no inputs `tsc` fails with `TS18003`.
- **`module` and `moduleResolution` are both `"nodenext"`.** The ticket also
  offered `"bundler"`, which is invalid with `module: "commonjs"`. Verified at
  exit 0 over all 38 scaffold files.
- **`@types/node` added.** The scaffold's tsconfig named `node` in `types` but
  did not depend on it, so every `process.env` failed with `TS2591`.

## Defects and lessons

- Lessons 1, 2 and 3 in [lessons learned](lessons-learned.md) come from this
  batch. No DEF.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
