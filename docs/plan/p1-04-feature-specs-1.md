# Batch 1.4 — Feature specs I

Phase 1 · [Plan home](README.md) · Prev: [1.3](p1-03-scaffold-core.md) · Next: [1.5](p1-05-feature-specs-2.md)

**Merged** on 2026-09-05 in #7 (`9fe58b7`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/p1-04-feature-specs-1.md`.

## Goal

The first three feature specs passed against the committed page, in
behaviour-driven development (BDD) style (Given / When / Then), each with a
named technique.

## What landed

- `group-management.spec.ts` (state transition testing), `data-reset.spec.ts`
  (decision table) and `template-editing.spec.ts` (equivalence partitioning).
  Each is wrapped in a `describe` that names its technique.
- The empty state is located with `page.getByText("No groups yet")` instead of
  the `.empty-state` class. No testid was needed, and `index.html` is
  unchanged, so the batch did not deploy.
- A comment on `fillGroupInfo` explains why it fills price before name
  (DEF-009).
- `npx playwright test`: 15 passed, 1 skipped. `--repeat-each=3`: 45 passed,
  3 skipped, no flaky retries.

## Decisions

- A spec that renders the payment template seeds its own template, so the real
  payment identifiers cannot reach continuous integration (CI) artifacts. The
  rule is in [security-auth.md](../../.claude/context/security-auth.md). This is not
  DEF-015, which is about the values in the source.
- A user-facing locator is preferred to a new testid; the testid is the
  fallback.

## Defects and lessons

- **DEF-013** pinned in `data-reset.spec.ts`, the first `test.fixme` in the
  suite. Removing the flag fails with `expect(received).toBeNull()` against the
  surviving template.
- No lesson cites this batch.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).
