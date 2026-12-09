# Batch 2a.3a — Port slice 1: shell and storage adapter

Phase 2a · [Plan home](README.md) · Prev: [2a.2](p2a-02-deploy-workflow-runbook.md) · Next: [2a.3b](p2a-03b-port-groups.md)

**Merged** on 2026-09-06 in #19 (`30020d4`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p2a-03a-port-shell-storage.md`.

## Goal

The React shell read and wrote the three keys through a storage adapter,
proven by the batch-1.13 fixtures.

## What landed

- `app/src/storage.ts` reads and writes the three keys, with the
  `VITE_STORAGE_PREFIX` prefix. `app/src/types.ts` holds the stored shapes;
  `currency` and `monthlyOverrides` are optional because older data lacks them.
- `<App>` renders the title, the toolbar and the group list. The toolbar
  buttons are `disabled` until their handlers arrive in 2a.3b–2a.3d.
- Two Playwright projects, `legacy` and `ported`, split by the tag `@ported`.
- `npx playwright test --project=ported`: 5 passed. Full suite: 83 legacy plus
  5 ported, 88 passed and 14 skipped, with no environment variables.
- `serve:next` builds with `VITE_STORAGE_PREFIX`, so the local preview matches
  what the deploy workflow publishes.

## Decisions

- Amendment: the base path and storage prefix are Playwright **project
  options**, not the `BASE_PATH` and `STORAGE_PREFIX` environment variables
  the ticket asked for. Environment variables are global to a run, and they
  pointed the legacy project at `/next/`.
- The suite is split by tag, not by directory.

## Defects and lessons

- The port does not have **DEF-001** (the adapter returns a `LoadResult` and
  shows an alert for unreadable data) or **DEF-003** (`currencyOf` falls back
  to the default). `@ported` specs assert both. The pins against the legacy
  app stayed until the cutover in [2a.4](p2a-04-cutover.md).
- No lesson cites this batch.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
