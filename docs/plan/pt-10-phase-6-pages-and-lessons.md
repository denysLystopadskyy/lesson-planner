# Batch T.10 — Phase 6 pages, lessons and registry wording

Phase T · [Plan home](README.md) · Prev: [T.9](pt-09-rewrite-phase-5.md) · Next: [6.0](p6-00-record-server-first.md)

**Absorbed** into batch [6.0](p6-00-record-server-first.md), which merged on
2026-11-16 in #88 (`2fa6b67`). The owner decided this in chat on 2026-11-15,
with server-first. Shortened on 2026-12-09; the full page is
`39106ad:docs/plan/pt-10-phase-6-pages-and-lessons.md`.

## Goal

The Phase 6 pages are full plans on the template (done in 6.0), and the lessons
file reads in B2 English and ISTQB terms (still open).

## What landed

- In 6.0: the old pages `p6-01` to `p6-05` were replaced by `p6-00` to
  `p6-06`, with test conditions, techniques and coverage items.
- **The nine review findings (2026-10-17).** The T.1 acceptance test found
  them in the old p6-01 page and nearby records. Each was resolved in 6.0:
  1. The backup envelope was already at version 1. **Resolved by removal**
     (owner, 2026-11-15): old 6.1 is dropped, the envelope stays at version 1,
     and the version lives on the server row
     ([storage-data-contract.md](../../.claude/context/storage-data-contract.md)).
  2. Ids would change on every reload. **Resolved by removal:** there are no
     ids, so `#/group/<index>` is unchanged
     ([react-migration.md](../../.claude/context/react-migration.md),
     [p2b-09](p2b-09-hash-routing.md)).
  3. The snapshot scope was unclear. **Resolved by removal:** no `pre-v1`
     snapshot; the move removes the `.pre-import.*`, `.pre-v*.*` and
     `.corrupt.backup` copies after a verified upload
     ([6.3](p6-03-move-local-data.md), C2).
  4. Cases with no stated behaviour (version key, rollback). **Resolved by
     removal:** the server refuses any `schemaVersion` other than 1 with a 400
     ([6.1](p6-01-documents-api.md), C5).
  5. Read-only mode and "storage unchanged" conflicted. **Resolved by
     removal:** RP-09 criterion 23 moves to the server (6.1 C5); remote mode
     writes nothing to `localStorage` ([6.2](p6-02-remote-store.md)).
  6. Two places create groups. **Resolved by removal:** with no ids, neither
     changes, and a CSV round trip changes nothing.
  7. The dependencies disagreed. **Resolved** on 2026-11-15 in the hub and on
     each Phase 6 page.
  8. Two "Phase 4" comments in `app/src/route.ts` and `app/src/types.ts`.
     **Resolved** in batch 6.2, with a red commit.
  9. "The 8 frozen" above a list of 7 in
     `e2e/features/testid-contract.spec.ts`. **Resolved in 6.0** ("The 7
     frozen").
- Findings 1 to 5 were owner questions. All five are resolved by removing
  their premise.

## Defects and lessons

- The findings were static testing on records; no DEF row, because no code
  had them.
- No lesson cites this batch.

## TDD log

**Exception: docs only.** The comment in `e2e/features/testid-contract.spec.ts`
(item 9) is test code, not production code. The two comments in `app/src/`
(item 8) move to 6.2.

## Open after the merge

- Rewrite [lessons-learned.md](lessons-learned.md) in B2 English and ISTQB
  terms. **Keep every lesson number**, because other pages cite them. Who: not
  named on the page.
