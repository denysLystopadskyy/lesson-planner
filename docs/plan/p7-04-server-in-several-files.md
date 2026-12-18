# Batch 7.4 — The server code lives in several files, and one built file deploys

Phase 7 · [Plan home](README.md) · [The whole plan](../superpowers/plans/2026-12-17-lesson-tracking.md)
· Prev: [7.3](p7-03-vite-and-neon-auth.md) · Next: [7.5](p7-05-signed-out-planner-goes.md)
· Issue: [#111](https://github.com/denysLystopadskyy/lesson-planner/issues/111) (closed)

**Merged** on 2026-12-18 in [#149](https://github.com/denysLystopadskyy/lesson-planner/pull/149)
(`d1072f7`, pull request head `1d808ac`). Shortened on 2026-12-18; the full page
is `d1072f7:docs/plan/p7-04-server-in-several-files.md`.

## Goal

The server source is split by subject into `server/`, and code that the app
and the server both use lives in `shared/`. A build step bundles both into one
committed file, `api/[...all].js`, which imports published npm packages only.
That file is the one Vercel deploys, so the deployment keeps the shape that
production has proven since batch 5.1b.

## What landed

- **The split.** The 945-line `api/[...all].ts` became `server/` (one `Hono`
  instance per subject) and `shared/documents.ts`. The move is mechanical:
  every route, status code and message is unchanged.
- **The built entry** is made by `npm run build:api` and committed. A test and
  the Vercel build (`build:app`) refuse a stale one. It imports the same seven
  packages as before and exports the same names. Both preview builds found the
  committed bytes equal to a build on Vercel's Linux machine.
- **The decisions** are in [backend.md](../../.claude/context/backend.md)
  ("the server in several files") and
  [deployment.md](../../.claude/context/deployment.md). `CLAUDE.md` and
  [testing.md](../../.claude/context/testing.md) name the new folders.
- **Lessons:** [36](lessons-learned.md) is new; 26, 27, 30, 31 and 33 were the
  basis. **DEF ids:** no new row.

## Existing solutions

Vercel compiles each traced TypeScript file on its own and rewrites no import
path (lessons 26 and 31). **Chosen:** a committed bundle, made with Vite's
`build()` (already pinned; no new dependency). Rejected:

- relative imports with `.js` names: Node 24 cannot load them from `.ts` files;
- `rewriteRelativeImportExtensions`: not known whether Vercel reads it;
- `functions.includeFiles`: it copies files and does not compile them;
- the Hono framework preset, or the Build Output API: too large a change;
- a build into `api/` on Vercel: Vercel does not document that it works.

The first two were not tried on Vercel. They were rejected because they are
untested, not because they are known to fail.

## Tests and results

- **Where:** `api/deployed-entry.test.ts`, `api/one-function.test.ts`,
  `api/documents-scope.test.ts`, `api/shared-code.test.ts` and the tests of the
  preview guard and the TDD evidence check. Seven seeded faults (F1 to F7)
  each made a test fail.
- **CI:** on the pull request head `1d808ac`, `checks` and `tdd-evidence`
  passed (run 50341464037). On `main` for `d1072f7`, `checks` passed with 833
  unit tests, and 261 end-to-end tests passed and 5 were skipped (run
  50344774594; `tdd-evidence` is skipped there). No pixel baseline changed.
- **Preview** (2026-12-18, code of `82bc9bc`, owner's yes for a share link):
  `/api/health` 200, `/api/documents` 401 `no token`, `/api/a/b/c` 404 from
  Hono, `/__neon-auth/get-session` 404.
- **Production, read in the planning session,** just before and just after the
  merge, with the same answers: `/api/health` 200 (the new commit after the
  merge), `/api/documents` 401 `no token`, `/api/a/b/c` 404,
  `/__neon-auth/get-session` 404, and `/api/documents` with a made-up token
  401 `invalid token`.

## TDD log

| Step  | Commit                                     | Command                                                                                                                                                                                            | Result                                                                                                                                                      |
| ----- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red   | `e4aee8072c2e4cdcdd588c18c6ee72f3809bb16a` | `npx vitest run api/deployed-entry.test.ts api/one-function.test.ts api/documents-scope.test.ts api/shared-code.test.ts scripts/should-build-preview.test.mjs scripts/check-tdd-evidence.test.mjs` | fails with: `Error: not implemented` (C1); 18 tests failed, the others on assertions such as `expected [ '[...all].ts' ] to deeply equal [ '[...all].js' ]` |
| Green | `6e90d79fe5070a9addc78d61195c08e9a039135d` | the same command                                                                                                                                                                                   | passes: 6 files, 181 tests                                                                                                                                  |

**Exception for C10: tests for existing behaviour.** The move itself changes
no behaviour, so no test can fail first. The existing API tests are the
regression tests. Their bodies do not change; only their import line does.
The seeded faults (above) show that they still see the moved code.

## Still open

- **Acceptance, not confirmed:** signed in on the deployed site, the teacher's
  planner loads and saves as before. The reads above used no sign-in.
- The preview guard counts `scripts/` as unable to change the deployment, but
  Vercel's build now runs `scripts/build-api.mjs --check`. A pull request that
  changes only that script builds no preview. It fails safe: a broken check
  fails the production build, and the live deployment stays.
- The number of functions in the Vercel deployment is not verified.
  `api/one-function.test.ts` checks it on the repository side.
- The preview's Neon branch `preview/claude/p7-04-server-in-several-files-24dac2`
  copies production (DEF-035). Deleting it needs the owner's yes
  ([#144](https://github.com/denysLystopadskyy/lesson-planner/issues/144),
  [#116](https://github.com/denysLystopadskyy/lesson-planner/issues/116)).
  Whether it is deleted now: not checked.
