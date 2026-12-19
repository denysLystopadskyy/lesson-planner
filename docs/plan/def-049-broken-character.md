# Batch DEF-049 — A broken character is refused, not saved forever

Phase 8 · [Plan home](README.md) · Defect: [DEF-049](def-registry.md) ·
Prev: [8.5](p8-05-browser-side-of-saving.md) · Next: none · Issue: none

This batch has no GitHub issue. The planning session started it from the
defect row. The page holds the design and the test evidence.

## Goal

`PUT /api/documents/:key` answers `400` for a body that holds a lone
surrogate, and writes nothing. A lone surrogate is half of a two-part
character, for example half of an emoji. The app then stops repeating the
save.

## Test basis

- **DEF-049** ([def-registry.md](def-registry.md)): the route answered `500`,
  and the app repeats a `500` without end.
- The storage contract, "what the server accepts as a body"
  ([storage-data-contract.md](../../.claude/context/storage-data-contract.md)).
- The PostgreSQL rule for `jsonb`: a surrogate pair must be correct
  ([JSON types](https://www.postgresql.org/docs/18/datatype-json.html)).
- The code: `server/documents/validate.ts`, `server/documents/routes.ts`,
  `app/src/StoreProvider.tsx`.

## Existing solutions

Looked at on 2026-12-19, before the repair:

- [`String.prototype.isWellFormed()`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/String/isWellFormed)
  answers exactly this question. It is part of ES2024. The function runs on
  Node 24: `package.json` says `"node": "24.x"`, and Vercel
  [lets that field override](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)
  the project setting. **Not chosen.** The TypeScript projects use
  `lib: ["ES2022"]`, so `typecheck:api` fails on it (`TS2550`). The shared
  check also runs in the browser from batch 8.5.
- [`encodeURIComponent()`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/encodeURIComponent)
  throws a `URIError` for a lone surrogate. **Used in the test only**, as a
  test oracle that does not share code with the check.
- **Chosen:** `isStorableText` in `shared/planner/changes.ts`. The planner
  routes have used it since batch 8.4 for U+0000 and lone surrogates, and its
  fault seeding is on the [8.4 page](p8-04-saving-routes.md). This batch only
  exports it. The planner routes answer as before.
- Not used from the planner code: its depth limit of 8. It would refuse some
  bodies that the documents routes accept now. So a very deep body still
  answers `500`, as before this batch: [DEF-056](def-registry.md).

## Product risks

| Risk                                                   | Likelihood | Impact                       | Risk level | Effect on testing                                         |
| ------------------------------------------------------ | ---------- | ---------------------------- | ---------- | --------------------------------------------------------- |
| A well-formed text is refused, so she cannot save it   | low        | high: her edit is not saved  | medium     | Boundary values and every short sequence, against oracles |
| A lone surrogate still passes and the save never stops | low        | low: stored data is the same | low        | Each place a text can be                                  |

## Entry criteria

- [x] Batch 8.5 is merged (`40adafb`).
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships.

## Test conditions

`CT` is component testing. `CIT` is component integration testing: the Hono
app with a PGlite database.

| ID  | Test condition                                                      | Test level | Test type  | Technique                | Coverage items                                                                                                                                                                                                                 | File                                    |
| --- | ------------------------------------------------------------------- | ---------- | ---------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------- |
| C1  | The pinned request answers `400`                                    | CIT        | functional | error guessing           | 1: a lone high surrogate in the template                                                                                                                                                                                       | `api/documents-unstorable-text.test.ts` |
| C2  | The check refuses a text exactly when it holds a lone surrogate     | CT         | functional | boundary value analysis  | 399: every sequence of length 1 to 3 over U+D7FF, U+D800, U+DBFF, U+DC00, U+DFFF, U+E000 and `a`                                                                                                                               | `api/documents-unstorable-text.test.ts` |
| C3  | A lone surrogate anywhere in a document is a `400`, nothing written | CIT        | functional | equivalence partitioning | 8 places and forms: template with a lone low one, and with a pair in the wrong order; a group name; an extra property name; a value and a property name deep inside `monthlyOverrides`; an extra setting; after a correct pair | `api/documents-unstorable-text.test.ts` |
| C4  | A refused save leaves the stored document as it was                 | CIT        | functional | error guessing           | 1: the body, the version stamp and the number of kept versions                                                                                                                                                                 | `api/documents-unstorable-text.test.ts` |
| C5  | A well-formed text is saved and read back unchanged                 | CIT        | functional | boundary value analysis  | 8: U+D7FF, U+E000, U+10000, U+10FFFF, an emoji in the template; an emoji in a group name and in a property name; an emoji in an extra setting                                                                                  | `api/documents-unstorable-text.test.ts` |
| C6  | The app keeps a text with a lone surrogate, the server refuses it   | CT         | functional | checklist-based testing  | 1: a known difference, a group name (both sides) and the template (server side)                                                                                                                                                | `api/validation-parity.test.ts`         |
| C7  | A `400` is not retried on a timer                                   | CIT        | functional | state transition testing | 1: covered by the existing test "a 400 is not retried on a timer, and the next edit sends it again"; no new test                                                                                                               | `app/src/remote-save-loop.test.ts`      |

## Tasks

- [x] Remove `it.skip` from the pinned test, and add C2 to C6. See them fail.
- [x] Export `isStorableText`, and use it in `server/documents/validate.ts`.
- [x] Run `npm run build:api` and commit `api/[...all].js`.
- [x] Update the storage contract, `backend.md`, the DEF row and the hub.

## TDD log

| Step  | Commit    | Command                                                | Result                                  |
| ----- | --------- | ------------------------------------------------------ | --------------------------------------- |
| Red   | `f435acb` | `npx vitest run api/documents-unstorable-text.test.ts` | fails with: `expected 500 to be 400`    |
| Red   | `f435acb` | `npx vitest run api/validation-parity.test.ts`         | fails with: `expected true to be false` |
| Green | `1acfe24` | `npm run test:unit`                                    | passes                                  |

At the red commit, 12 tests failed and 40 passed. The C5 cases passed there
too: well-formed text was never refused. Fault seeding shows that they can
fail.

**The `Test:` commit `be1319d`** adds the skipped pin of DEF-056, a defect
that this batch does not fix. It is not a characterization test. Its skip was
removed once, and it failed with `expected 500 to be 400`.

## Acceptance criteria

- [x] **Given** her planner holds a broken character, **when** the app saves,
      **then** it shows that the server refused the change, and does not repeat
      the save on a timer. (C1, C3 and C7. Not observed in a browser.)
- [x] **Given** a name or a message with emoji, **when** the app saves, **then**
      it is saved unchanged. (C5.)

## Exit criteria

- [x] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit` exit 0 locally.
- [ ] CI is green, `test:e2e` included. It was not run locally: another session
      holds port 4173.
- [x] Coverage: C1 1/1, C2 399/399, C3 8/8, C4 1/1, C5 8/8, C6 1/1, C7 1/1.
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row or an explanation on this page.
- [x] Counts: `test:unit` 1,577 passed, 10 skipped. `test:e2e` see CI.

## Confirmation and regression testing

- **Confirmation testing:** the pinned test of DEF-049 loses its `it.skip`.
- **Impact analysis:** `validateDocument` has two callers. The `PUT` route
  uses it for a new body. `open` (`server/planner/open.ts`) uses it on the
  stored `data` document. A stored document cannot hold a lone surrogate
  (see Results), so `open` answers as before. The planner routes use the same
  function as before, now exported. `api/planner-changes.test.ts`,
  `api/planner-save.test.ts`, `api/documents.test.ts` and
  `api/validation-parity.test.ts` cover these.

## Fault seeding

Each fault was put in, `api/documents-unstorable-text.test.ts` (19 tests then) was
run, and the file was restored.

| Defect put in on purpose              | Result       |
| ------------------------------------- | ------------ |
| Any surrogate refused, pairs included | 7 tests fail |
| Only a lone high surrogate refused    | 4 tests fail |
| Only a lone low surrogate refused     | 7 tests fail |
| The low range ends one short          | 3 tests fail |
| Property names not checked            | 2 tests fail |
| Strings inside arrays not checked     | 4 tests fail |

## Results

On 2026-12-19, at `1acfe24`:

- **The route** answers `400 {"error":"the body is not a valid <key>
document"}` and writes nothing. That is the same answer as for U+0000. The
  message names the document and not the character.
- **The app stops repeating.** `documents-api.ts` makes a `400` an `ApiError`
  that is not retryable. `StoreProvider.tsx` records it as `refused` and sets no
  retry timer. `SyncNotice` shows "the server refused it" with the message.
- **What still happens after a refusal** (the same as for every `400`): the
  next edit sends the same document again, and an `online` event sends it once.
  The loop stops at the refused document, so documents after it in the order
  `data`, `settings`, `template` are not sent until she corrects it.
- **No stored value can block a later save.** Every write into `documents` and
  `document_versions` goes through a `jsonb` column, and `jsonb` refuses a lone
  surrogate. So the "compare with what is stored" rule of batch 8.2 is not
  needed here.
- **Two answers changed with the fix**, both for a body with a lone surrogate.
  With a stale `baseUpdatedAt` it is now a `400`, not a `409`. If it also
  breaks a limit, the message is the general one, not the limit message.
- **Review** (a second model, no blocker). It compared the check with what
  PGlite's `jsonb` accepts in 7,240 cases and found no difference. It found
  [DEF-056](def-registry.md), an older `500` for a very deep body.
- **Not verified:** the answer on a preview or on production, and the message
  on screen in a browser. Why PGlite answered `409` for some very deep bodies
  (DEF-056).

**Where a lone surrogate can come from** (by reading the code, not run): a
backup JSON file can hold a `\udXXX` escape. `parseBackup` reads it with
`JSON.parse` and does not mend names or the message. A CSV file has no
escapes, and reading it as text turns bad bytes into U+FFFD. A browser text
field rarely holds one.

## Merge order and dependencies

Depends on 8.5. Deployable: yes. The app sends the same requests. One class of
request gets `400` where it got `500`.

The pull request has no issue to close.
