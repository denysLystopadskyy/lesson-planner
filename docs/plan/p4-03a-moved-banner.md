# Batch 4.3a — The banner that says where the app went

Phase 4 · [Plan home](README.md) · Prev: [4.2c](p4-02c-one-function.md) · Next: [4.3b](p4-03b-deployment-probe.md)

**Merged** on 2026-09-15 in #61 (`b604c79`). Shortened on 2026-12-09; the full
page is `39106ad:docs/plan/p4-03a-moved-banner.md`.

The banner was never switched on; batch 4.4 removes it.

## Goal

The old site could tell the teacher the app has moved and ask her to export her
data. Built then, to be switched on later.

## What landed

- `app/src/MovedBanner.tsx`: the notice, and `movedTo()`, which reads
  `VITE_MOVED_TO` at build time. A blank or whitespace-only value counts as not
  moved.
- It renders above the storage notices in `App.tsx`, with the export button
  inside the banner.
- `deploy.yml` passes `VITE_MOVED_TO: ${{ vars.MOVED_TO }}`. The Vercel build
  never sets it.
- End-to-end specs for both states. `npm run serve` also builds
  `app/dist/moved/` with the variable set; the spec opens it through the
  `basePath` fixture option. That directory never deploys.

## Decisions

- The banner is gated on a repository variable, like `PAGES_ACTIONS`, so it
  cannot appear before the cutover
  ([deployment.md](../../.claude/context/deployment.md), "Transition window").

## Defects and lessons

None.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
