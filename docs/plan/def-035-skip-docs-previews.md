# Batch DEF-035a — No preview build for a change that cannot change the deployment

DEF follow-up · [Plan home](README.md) · Defect: [DEF-035](def-registry.md) ·
Next: the post-migration records batch

## Goal

A pull request that changes only docs, tests or CI builds no Vercel preview, so
it creates no Neon branch with a copy of production. Production and every
pull request that changes the app or the API still build. This is a partial
mitigation of DEF-035, not its fix.

## Test basis

- **DEF-035** ([def-registry.md](def-registry.md),
  [security-auth.md](../../.claude/context/security-auth.md)). Every preview
  deployment gets a Neon branch, and a Neon branch copies production's rows.
  The finding was rated low only while production held 0 documents.
- **Production now holds her data.** Read on 2026-12-09 through the Neon MCP
  server: 3 documents, 2 distinct users, last write 2026-12-09. The teacher
  moved on 2026-12-09 (owner, in chat).
- **The owner's decision of 2026-12-09:** skip previews for docs-only pull
  requests now; the full DEF-035 fix stays open and is rated high.
- Vercel's Ignored Build Step: exit 0 cancels the build, exit 1 lets it run.

## Product risks

| Risk                                     | Likelihood | Impact | Risk level | Effect on testing                                         |
| ---------------------------------------- | ---------- | ------ | ---------- | --------------------------------------------------------- |
| R6 — another account reads her data      | medium     | high   | high       | The guard must never skip production; decision table, D1. |
| New: a needed preview is skipped         | low        | medium | medium     | Fail safe: unknown or empty change set builds (D2, D3).   |
| New: a docs pull request still copies it | medium     | high   | high       | Checked on the next docs-only pull request (Results).     |

## Entry criteria

- [x] [6.6](p6-06-security-closeout.md) is merged (#97); DEF-035 is recorded.
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships. The
      one check it cannot run itself — a docs-only pull request is skipped —
      is a Result of the next pull request, recorded here afterwards.

## Test conditions

| ID  | Test condition                                        | Test level | Test type  | Technique                | Coverage items                     | File                                    |
| --- | ----------------------------------------------------- | ---------- | ---------- | ------------------------ | ---------------------------------- | --------------------------------------- |
| C1  | Which changed paths can change the deployment         | component  | functional | equivalence partitioning | 12 valid and 11 invalid partitions | `scripts/should-build-preview.test.mjs` |
| C2  | Build or skip, for each environment and change set    | component  | functional | decision table testing   | 6 rules (D1–D6) + reason present   | `scripts/should-build-preview.test.mjs` |
| C3  | The clone URL comes only from GitHub system variables | component  | functional | equivalence partitioning | 1 valid, 4 invalid partitions      | `scripts/should-build-preview.test.mjs` |
| C4  | Vercel skips a docs-only pull request; no Neon branch | system     | functional | black-box, one scenario  | 1 pull request                     | Results (by hand)                       |

Decision table for C2:

| Rule | Environment | Change set             | Result |
| ---- | ----------- | ---------------------- | ------ |
| D1   | production  | any                    | build  |
| D2   | not prod    | could not be read      | build  |
| D3   | not prod    | empty                  | build  |
| D4   | not prod    | one file can change it | build  |
| D5   | not prod    | no file can change it  | skip   |
| D6   | undefined   | as D5                  | skip   |

Paths that can change the deployment: `app/`, `api/`, `db/`, and the root
files `package.json`, `package-lock.json`, `vercel.json`, `.vercelignore`,
`.npmrc` and `neon.ts`. Everything else — `docs/`, `.claude/`, `e2e/`,
`.github/`, `scripts/`, `CLAUDE.md` — cannot.

## Tasks

- [x] Write the decision-table tests against an interface stub (Red).
- [x] Implement `decide`, `isBuildRelevant` and `repoUrl`, and the git layer
      that diffs this commit's tree against the tip of `main` (Green).
- [x] Add `"ignoreCommand": "node scripts/should-build-preview.mjs"` to
      `vercel.json`.
- [x] Seed faults and record them.
- [x] Records: DEF-035 in def-registry.md and security-auth.md; the rule in
      deployment.md.
- [x] After the merge, on the next docs-only pull request (#99): Vercel shows
      the preview build as ignored. **The Neon branch list still grew** (see
      Results).
- [x] Merged in #98 (`3959e61`) on 2026-12-09; CI green (5 of 5 checks).
- [ ] After the merge: the owner decides whether to delete this pull
      request's preview Neon branch, which holds a copy of production.

## TDD log

| Step  | Commit    | Command                                                      | Result                                                     |
| ----- | --------- | ------------------------------------------------------------ | ---------------------------------------------------------- |
| Red   | `1f4f953` | `npm run test:unit -- scripts/should-build-preview.test.mjs` | fails with: `Error: should-build-preview: not implemented` |
| Green | `949a43d` | `npm run test:unit -- scripts/should-build-preview.test.mjs` | passes, 35 tests                                           |

At the red commit all 35 tests fail on the stub's error. The red commit adds the
stub with the three exported signatures and no behaviour.

## Acceptance criteria

- [x] **Given** a pull request that changes only docs, **When** Vercel starts a
      preview, **Then** the guard exits 0 and the build is cancelled.
      _Shown locally on 2026-12-09; on Vercel, see Results._
- [x] **Given** a pull request that changes `app/`, `api/`, `db/` or a build
      file, **When** Vercel starts a preview, **Then** the preview builds.
- [x] **Given** a push to `main`, **When** Vercel deploys, **Then** it always
      builds.
- [x] **Given** the change set cannot be read, **When** Vercel starts a
      preview, **Then** it builds.

## Exit criteria

- [x] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI (#98, 2026-12-09).
- [x] Coverage: C1 23 / 23, C2 7 / 7, C3 5 / 5. C4 fails in part
      (Results).
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row or an explanation on this page.
- [ ] Counts: `test:unit` and `test:e2e` from the CI run.

## Confirmation and regression testing

No production behaviour of the app or the API changes. `vercel.json` gains one
key; its headers and rewrites are unchanged, and this pull request's own
preview builds (it changes `vercel.json`), so the deployment is checked as
before. `scripts/` is outside ESLint by design (`eslint.config.mjs`) and is
type-checked by `typecheck:api`.

## Fault seeding

| Defect put in on purpose                                     | Result                                                 |
| ------------------------------------------------------------ | ------------------------------------------------------ |
| F1: an unreadable change set no longer builds (`null` check) | 1 of 35 fails: "D2: … unknown builds (fail safe)"      |
| F2: folder match by `includes` instead of `startsWith`       | 1 of 35 fails: "appendix/app/notes.md cannot change"   |
| F3: `vercel.json` removed from the build files               | 1 of 35 fails: "vercel.json can change the deployment" |

## Results

- **Local run, 2026-12-09.** With `VERCEL_ENV=preview` and the GitHub system
  variables set: at the red commit (two `scripts/` files changed) the guard
  printed `skip` and exited 0. At the green commit (`vercel.json` changed) it
  printed `build` and exited 1. With no repository variables it printed
  `build — the change set could not be read`. With `VERCEL_ENV=production` it
  printed `build`.
- **Limit.** A pull request that changes the app still gets a preview, and that
  preview's Neon branch still copies production. Only the full DEF-035 fix
  closes that. It is open and rated high.
- **C4, observed on 2026-12-09 on #99 (docs only): half works.** Vercel
  cancelled the build ("Canceled by Ignored Build Step"), so no preview
  deployment serves her data. But the Neon integration created the branch
  `preview/claude/post-migration-records` from production at 22:56:28 UTC,
  **before** the Ignored Build Step ran. So a docs-only pull request still
  makes a copy of her data in Neon; it is reachable only with the project's
  own credentials, not through a public preview URL. The owner decides the
  next step (raised 2026-12-09).

- **Added on 2027-01-01:** the copy that this guard could not stop is stopped by
  [DEF-035b](def-035-no-automatic-previews.md), which makes no deployment at all
  for a pull request branch. The guard stays for a preview made on request.

## Merge order and dependencies

Depends on 6.6. Merges before the post-migration records batch, which is the
docs-only pull request that checks C4. Deployable: yes — production always
builds, and the app and the API do not change.
