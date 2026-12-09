# Batch 1.0 — Docs and memory bootstrap

Phase 1 · [Plan home](README.md) · Next: [1.1 Toolchain bootstrap](p1-01-toolchain-bootstrap.md)

**Merged** on 2026-09-02 in #1 (`f6beb38`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p1-00-docs-and-memory-bootstrap.md`.

## Goal

The project had its memory (`CLAUDE.md` and the context files) and this plan
wiki. Every later batch had one place for decisions and one page to link from
its pull request (PR).

## What landed

- `AGENTS.md` renamed to `CLAUDE.md` and rewritten: what the app is, the
  decision rule, and an index of the context files. Only true statements.
- Seven context files under `.claude/context/`, seeded with the known
  decisions. Open points are marked `TBD`.
- `docs/plan/`: the hub, one page per batch, and the
  [DEF registry](def-registry.md).
- A search for the personal payment values over all new files returns nothing.
- Delivered on the research branch, together with the research reports.

## Decisions

- Every later batch is its own PR into `main`.

## Defects and lessons

None.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
