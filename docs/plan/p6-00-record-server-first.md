# Batch 6.0 — Record server-first and rewrite the Phase 6 pages (docs only)

Phase 6 · [Plan home](README.md) · Prev: [5.10](p5-10-dead-test-door.md) · Next: [6.1](p6-01-documents-api.md) and [6.4](p6-04-backup-menu.md)

**Merged** on 2026-11-16 in #88 (`2fa6b67`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p6-00-record-server-first.md`.

## Goal

The context files and the plan pages say what the owner decided on 2026-11-15
and 2026-11-16: her data lives in Neon, not in the browser, once she signs in.
Phase 6 has seven pages on the template, and no record still promises the old
local-first design without a "Superseded" mark.

## What landed

- Every row of "Decisions this plan records" in the
  [Phase 6 plan](../superpowers/plans/2026-11-15-phase-6-server-first.md) is in
  its context file. Each older rule it replaces says **Superseded on
  2026-11-15** and keeps its text.
- The pages `p6-00` to `p6-06` replace the old `p6-01` to `p6-05`. The plan is
  copied to `docs/superpowers/plans/2026-11-15-phase-6-server-first.md`.
- The hub: the new merge order (Step 0, 6.0, {6.1 and 6.4}, 6.2, 6.3, 6.5, 6.6,
  4.3, 4.4), the Phase 6 gate and the Phase T override.
- [4.3](p4-03-cutover-to-vercel.md): the teacher's steps rewritten for
  server-first; [4.4](p4-04-retire-github-pages.md): the old-site clean-up task.
- [T.10](pt-10-phase-6-pages-and-lessons.md) is absorbed; its nine findings are
  resolved.
- Risk R8 is added to testing.md §1.8, with the owner's "high" rating; the e2e
  session rule is added to §2.9.
- `e2e/features/testid-contract.spec.ts`: "The 8 frozen" became "The 7 frozen".
- Test conditions: C1 decisions recorded, C2 superseded rules marked, C3 no
  broken link (1 186 relative links, 0 broken), C4 format, lint and personal
  data, C5 the T.10 findings (9 of 9), C6 template sections (91 of 91), C7 the
  4.3 steps.

## Decisions

- **Server-first** (owner, 2026-11-15 and 2026-11-16):
  [storage-data-contract.md](../../.claude/context/storage-data-contract.md),
  [state-management.md](../../.claude/context/state-management.md),
  [security-auth.md](../../.claude/context/security-auth.md),
  [backend.md](../../.claude/context/backend.md),
  [deployment.md](../../.claude/context/deployment.md) and
  [testing.md](../../.claude/context/testing.md).
- **Old batch 6.1 is dropped:** no group ids, no schema-version key; the
  version lives on the server row
  ([storage-data-contract.md](../../.claude/context/storage-data-contract.md)).
- Risks R3, R4, R6 and R8 are rated high by the owner
  ([testing.md §1.8](../../.claude/context/testing.md#18-product-risks)).

## Defects and lessons

- DEF-029 and DEF-030 were routed to batch 6.3. No new anomaly.
- No lesson cites this batch.

## TDD log

**Exception: docs only.**

The one code-file change is a comment in a spec file, which is test code.
