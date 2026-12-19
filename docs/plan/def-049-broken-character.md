# Batch DEF-049 — A broken character is refused, not saved forever

Phase 8 · [Plan home](README.md) · Defect: [DEF-049](def-registry.md) ·
Prev: [8.5](p8-05-browser-side-of-saving.md) · Next: none · Issue: none

**Merged** on 2026-12-19 in [#157](https://github.com/denysLystopadskyy/lesson-planner/pull/157)
at 11:27 UTC as squash commit `d89a6c2`. The merged pull request head is `fec5358`:
the planning session reviewed `fbe7a0d`, then merged `main` into the branch, so CI
tested this batch together with #156. Shortened on 2026-12-19; the full text is
`fec5358:docs/plan/def-049-broken-character.md`. This batch has no GitHub issue.

## Goal

`PUT /api/documents/:key` answers `400` for a body that holds a lone surrogate
(half of a two-part character, for example half of an emoji), and writes nothing.
The app then stops repeating the save.

## What landed

- **Server:** `isStorableText` (in `shared/planner/changes.ts`) is exported and
  used by `server/documents/validate.ts`. In that file, `holdsNul` became
  `holdsUnstorableText`. The planning session read the change against the live
  code, line by line. Every other difference in the built `api/[...all].js` is a
  renamed internal name.
- **Tests:** C1 to C7 (`api/documents-unstorable-text.test.ts` and others). The
  pinned test of DEF-049 lost its `it.skip`. C2 checks all 399 short sequences of
  boundary characters.
- **Refusal message:** the general message, as for U+0000. The planning session
  decided to keep it. The owner can change it.
- **Records:** the storage contract, `backend.md`, the DEF row and the hub.

## Existing solutions

- [`String.prototype.isWellFormed()`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/String/isWellFormed)
  answers this exactly. **Not chosen:** the TypeScript projects use
  `lib: ["ES2022"]`, so `typecheck:api` fails on it (`TS2550`).
- **Chosen:** `isStorableText`, used by the planner routes since batch 8.4 (see the
  [8.4 page](p8-04-saving-routes.md)). This batch only exports it.
- **Not used:** the planner's depth limit of 8. It would refuse some bodies that
  the documents routes accept now, so a very deep body still answers `500`:
  [DEF-056](def-registry.md).

## TDD log

| Step  | Commit    | Command                                                | Result                                  |
| ----- | --------- | ------------------------------------------------------ | --------------------------------------- |
| Red   | `f435acb` | `npx vitest run api/documents-unstorable-text.test.ts` | fails with: `expected 500 to be 400`    |
| Red   | `f435acb` | `npx vitest run api/validation-parity.test.ts`         | fails with: `expected true to be false` |
| Green | `1acfe24` | `npm run test:unit`                                    | passes                                  |

At the red commit, 12 tests failed and 40 passed. The C5 cases passed there too:
well-formed text was never refused.

**The `Test:` commit `be1319d`** adds the skipped pin of DEF-056, a defect that
this batch does not fix. It is not a characterization test.

## Exit criteria

- [x] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit` exit 0 locally.
- [x] CI is green, `test:e2e` included: run `50481353980` on the merged head.
- [x] Coverage: C1 1/1, C2 399/399, C3 8/8, C4 1/1, C5 8/8, C6 1/1, C7 1/1.
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row or an explanation on this page (DEF-056).
- [x] Counts in run `50481353980`: `test:unit` 1577 passed and 10 skipped;
      `test:e2e` 291 passed and 5 skipped.

## Results

- **The route** answers `400` with the general document message, and writes
  nothing. That is the same answer as for U+0000.
- **The app stops repeating.** A `400` is not retried on a timer. The next edit
  sends the same document again, and documents after the refused one are not sent
  until she corrects it.
- **No stored value can block a later save.** `jsonb` refuses a lone surrogate,
  and every write into `documents` and `document_versions` goes through `jsonb`.
- **Two answers changed**, both for a body with a lone surrogate: a stale
  `baseUpdatedAt` gives `400`, not `409`, and a body that also breaks a limit gets
  the general message.

## After the merge

- **CI on `fec5358`** (run `50481353980`): green. The `checks` job took 3 min 3 s.
  From its logs: unit tests 1577 passed and 10 skipped; browser tests 291 passed
  and 5 skipped. The update from `main` brought in exactly the change of #156. The
  code change of #157 stayed as reviewed.
- **CI on `main` for `d89a6c2`** (run `50481692911`): passed.
- **Production**, asked before and after the merge: fifteen requests gave the
  same answers. `/api/health` reported `d89a6c2` five times in a row, with the
  database working.
- **Neon:** the preview branches of #156 (`br-silent-credit-b143w8v4`) and #157 (`br-young-darkness-b1fba9ic`): both still existed on 2026-12-19 (the planning session listed the branches at about 11:40 UTC, and batch 8.6a again at about 13:40 UTC). The owner was asked about deleting them that day and had not answered. They are not deleted.

## Still open

- A signed-in save on production after these merges is not verified.
- Not observed in a browser: the message on screen.
- DEF-056 stays open. A very deep body still answers `500`.
