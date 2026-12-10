# Batch 5.9 — The review, and the records catch up with Neon Auth

Phase 5 · [Plan home](README.md) · Prev: [5.4](p5-04-security-review.md) · Next: [5.10](p5-10-dead-test-door.md)

**Merged** on 2026-10-17 in #81 (`b5bbaa3`). Shortened on 2026-12-09; the full
page is `39106ad:docs/plan/p5-09-review-and-records.md`.

## Goal

Make the records true again after the switch to Neon Auth (batches 5.5–5.8),
and publish the review that found the gaps:
[RP-11](../research/rp11-docs-process-review/rp11-docs-process-review.md),
dated 2026-10-17, against `main` at `a003ce0`.

## What landed

- RP-11: a hub and four pages (TDD and test style, AI setup, records that do
  not match, language), linked from the [research index](../research/README.md).
- CLAUDE.md, security-auth.md ("Sign-in as it runs now"), backend.md ("The API
  as it runs now"), deployment.md and testing.md corrected.
- The plan hub: the Phase 5 row, the missing row 43m (5.5), rows 43q and 43r.
- Batch pages: p5-08's wrong link, the "Next" links on p5-04, p5-06 and p5-08,
  and p5-07's wrong statement about `serve.mjs`, struck through and corrected.
- `.env.example` no longer says that no code reads the variables.
- Three of the four exit criteria are not ticked on the page; CI was green
  (PR #81).

## Decisions

- Superseded text is struck through and kept, not deleted, with the batch that
  replaced it.

## Defects and lessons

- DEF-028 added to the [DEF registry](def-registry.md), open; fixed in
  [5.10](p5-10-dead-test-door.md).

## TDD log

**Exception: docs only.** No production code changed, so there is no red
commit.
