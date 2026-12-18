# Batch 7.4 — The server code lives in several files, and one built file deploys

Phase 7 · [Plan home](README.md) · [The whole plan](../superpowers/plans/2026-12-17-lesson-tracking.md)
· Prev: [7.3](p7-03-vite-and-neon-auth.md) · Next: [7.5](p7-05-signed-out-planner-goes.md)
· Issue: [#111](https://github.com/denysLystopadskyy/lesson-planner/issues/111)

## Goal

The server source is split by subject into `server/`, and code that the app
and the server both use lives in `shared/`. A build step bundles both into one
committed file, `api/[...all].js`, which imports published npm packages only.
That file is the one Vercel deploys, so the deployment keeps the shape that
production has proven since batch 5.1b.

## Test basis

- Issue [#111](https://github.com/denysLystopadskyy/lesson-planner/issues/111)
  and the plan, section 7.4: the files, the proof on a preview, and the
  record in `backend.md`.
- [Lessons](lessons-learned.md) 26, 30, 31 and 33: what failed on Vercel when
  the entry imported a project file, and why local tests could not see it.
- [backend.md](../../.claude/context/backend.md): "Nothing under `api/` may
  import a sibling by a relative path" (2026-09-15), the workspace package
  that failed (2026-09-17, batch 5.1a), and "`shared/` is not created"
  (2026-11-15).
- [deployment.md](../../.claude/context/deployment.md): the build settings
  (`npm run build:app`, output `app/dist`), the Ignored Build Step
  (DEF-035a), and previews behind Vercel Authentication.
- The code that exists: `api/[...all].ts` (945 lines) and its tests
  (`api/*.test.ts`), `scripts/local-api.mjs`, `scripts/serve.mjs`,
  `scripts/dev.mjs`.

## Existing solutions

**What lesson 26 and lesson 31 really were.** Both are the same platform rule,
seen twice. Vercel's Node.js builder compiles the TypeScript files it traces
from the entry, one by one, and does not rewrite import specifiers.

- Lesson 26: `import app from "./app.ts"`. Vercel compiled `app.ts` to
  `app.js`, and the specifier still named `app.ts`. Node 24's type stripping
  needs the `.ts` name, and Vercel's output needs the `.js` name. No one
  spelling works in both places.
- Lesson 31: a workspace package whose `exports` named `index.ts`. Vercel
  traced the package into `node_modules` but did not compile or ship the
  TypeScript inside it. A Vercel community thread shows the same failure in a
  Turborepo with `workspace:*` packages
  ([thread](https://community.vercel.com/t/module-not-found-when-deploying-hono-backend-to-vercel/21164)).
  The fix people use there is to build the internal package to JavaScript
  first.

So "the entry may import published npm packages only" is **stricter than
Vercel's documentation**. The Node.js runtime page says to "keep shared
utilities and route modules outside `api/` and import them from your function
entry point"
([Node.js runtime](https://vercel.com/docs/functions/runtimes/node-js)). That
works when the source spells each relative import with the compiled name
(`./x.js`), as a community answer also says
([thread](https://community.vercel.com/t/hono-api-on-vercel-crashes-with-err-module-not-found-when-importing-server-files/35901)).
TypeScript 5.7's `rewriteRelativeImportExtensions` could make `./x.ts` work for
both, if Vercel's compiler reads that option. **Neither of these was tried in
this project.** They are rejected below because they are untested, not
because they are known to fail.

**What was looked at:**

| Option                                                                                                                                                  | What it is                                                                                                             | Decision                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Relative imports with `.js` names ([Node.js runtime](https://vercel.com/docs/functions/runtimes/node-js))                                               | Vercel compiles each traced file.                                                                                      | Rejected. Node 24 type stripping cannot load `./x.js` when only `x.ts` exists, so `npm run serve`, `dev:app` and every script would need a build step anyway. Untested on Vercel here.                     |
| `rewriteRelativeImportExtensions` ([TypeScript 5.7](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-7.html))                    | `tsc` rewrites `./x.ts` to `./x.js` when it emits.                                                                     | Rejected. Whether Vercel's builder reads this option is not documented, and finding out costs a preview with a copy of her data each time.                                                                 |
| `functions.includeFiles` ([vercel.json](https://vercel.com/docs/project-configuration/vercel-json))                                                     | Copies more files into the function.                                                                                   | Rejected. It includes files; it does not compile them.                                                                                                                                                     |
| The Hono framework preset ([Hono on Vercel](https://vercel.com/docs/frameworks/backend/hono), [hono.dev](https://hono.dev/docs/getting-started/vercel)) | Vercel finds `index.ts` or `src/index.ts` and builds it.                                                               | Rejected. It changes the project's framework (now `vite`), serves static files from `public/` only, and the page points to Vercel Services for a separate frontend. Too large a change to the deployment.  |
| Build Output API                                                                                                                                        | The build writes `.vercel/output/` itself.                                                                             | Rejected. The build would also have to produce the static site and the routes.                                                                                                                             |
| Build the entry on Vercel (`buildCommand`)                                                                                                              | The build writes the bundle into `api/`.                                                                               | Rejected. Vercel does not document whether a file that the build writes into `api/` becomes a function, or in which order the builds run. It can be proven only on previews.                               |
| **A committed bundle**                                                                                                                                  | Bundle `server/` and `shared/` into `api/[...all].js` with every npm package left as a bare import. Commit the result. | **Chosen.** Vercel receives one file that imports npm packages only: the shape proven on production since batch 5.1b. The only new platform fact is the `.js` extension. Most of it can be proven locally. |

**The bundler.** Vite 8 is already a pinned devDependency, and its `build()`
API bundles with Rolldown. Its SSR mode is the documented way to build a
server file ([Vite SSR](https://vite.dev/guide/ssr)). A spike on the current
entry (2026-12-18) gave one 640-line file, the same bytes on two runs, with
the seven npm imports unchanged and `export { app, app as default, … }`. No
new dependency. esbuild and Rolldown are in `node_modules` only as transitive
packages, so they are not used directly.

**How to split a Hono app.** Hono's guide for larger applications mounts one
`Hono` instance per file with `app.route()`
([best practices](https://hono.dev/docs/guides/best-practices#building-a-larger-application)).
This batch follows it.

**The guard against a stale bundle.** CI is advisory and `main` has no branch
protection, so a unit test alone cannot stop a stale bundle from deploying.
`build:app`, which Vercel runs on every deployment, therefore checks first that
the committed bundle is what `server/` and `shared/` build to. A stale bundle
fails the Vercel build, and the live deployment stays as it is.

## Rulings

- **The built entry is committed**, as `api/[...all].js`. Reasons above. It is
  generated: never edit it. `npm run build:api` writes it.
- **The extension is `.js`.** A bundler writes JavaScript. JavaScript in a
  `.ts` file would go through Vercel's TypeScript compiler in a way nobody has
  tried. `api/package.json` already makes `.js` files in `api/` ESM.
- **One module instance per process.** The local servers
  (`scripts/local-api.mjs`) import the built entry, so the end-to-end suite
  runs the bytes that deploy. The API unit tests import the source
  (`server/index.ts`). No process imports both.
- **`npm run serve` and `npm run dev:app` build the entry first.** A local
  server never runs an old bundle.
- **TypeScript projects.** `api/tsconfig.json` (Node, no DOM) now includes
  `../server`, so `typecheck:api` checks the server source. `server/tsconfig.json`
  only extends it, because ESLint's `projectService` finds a file's project
  by walking up from the file. `shared/` is in the root project, and the app
  and the server check it again through their imports. There are still three
  typecheck commands.
- **The bundle is not formatted, linted or typechecked.** It is in
  `.prettierignore` and ESLint's `ignores`, excluded from `api/tsconfig.json`,
  and starts with `// @ts-nocheck` for the scripts that import it. Its source
  is checked instead. `check:pii` still scans it.
- **`shared/` is created**, with one real file: `shared/documents.ts` holds
  `DocumentKey`, `DOCUMENT_KEYS` and `SCHEMA_VERSION`, which were written twice
  (in the entry and in `app/src/documents-api.ts`). It proves the path through
  the app's Vite build and the server bundle.

## Product risks

| Risk                                                                                         | Likelihood | Impact | Risk level | Effect on testing                                                                                                                 |
| -------------------------------------------------------------------------------------------- | ---------- | ------ | ---------- | --------------------------------------------------------------------------------------------------------------------------------- |
| New: the deployed function cannot start, or answers differently (lessons 26, 27, 31, 33)     | 2          | 3      | 6 high     | The built file is loaded alone and answers real requests; its import list is checked; a preview answers a shallow and a deep path |
| New: a stale bundle deploys                                                                  | 2          | 3      | 6 high     | A test and the Vercel build compare the committed file with a fresh build                                                         |
| New: test-only code reaches production (the local sign-in, PGlite; lesson 30)                | 1          | 3      | 3 medium   | The bundle's text is searched for those names; production `/__neon-auth/get-session` stays 404                                    |
| R5, R6: the allowlist and the per-user scope                                                 | 1          | 3      | 3 medium   | The existing API tests run unchanged; the scope checklist reads every file under `server/`                                        |
| New: a guard stops seeing server code after the move (preview guard, TDD evidence, PII scan) | 2          | 2      | 4 medium   | Equivalence partitioning on each guard's path list                                                                                |

## Entry criteria

- [x] Batches 7.3 and 7.5 are merged; `main` is at `8f4eb71`.
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships. The
      preview proof needs the owner's yes for one share link, asked in chat.

## Test conditions

| ID  | Test condition                                                                                                                                                                     | Test level                        | Test type                               | Technique                                                      | Coverage items                               | File                                    |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- | --------------------------------------- | -------------------------------------------------------------- | -------------------------------------------- | --------------------------------------- |
| C1  | The committed entry is exactly what `build:api` makes from `server/` and `shared/`                                                                                                 | Component integration testing     | Functional, white-box                   | Equivalence partitioning: fresh / stale                        | 1 file compared byte for byte                | `api/deployed-entry.test.ts`            |
| C2  | The entry, loaded alone with only `node_modules` around it, has the export shape Vercel reads and answers `GET /api/health` 200 and `GET /api/documents` 401 with Hono's JSON      | Component integration testing     | Functional, black-box                   | Equivalence partitioning: shallow route / deep route           | 2 routes, 1 export shape                     | `api/deployed-entry.test.ts`            |
| C3  | Every import in the entry is a bare specifier on an allowlist, or `node:`; none is relative and none resolves to TypeScript                                                        | Component testing                 | Non-functional (portability), white-box | Checklist-based testing                                        | Each import statement                        | `api/deployed-entry.test.ts`            |
| C4  | The entry holds no test-only code: no PGlite, no local sign-in, no test-token routes                                                                                               | Component testing                 | Functional, white-box                   | Error guessing (lesson 30)                                     | 4 names                                      | `api/deployed-entry.test.ts`            |
| C5  | `api/` deploys one function: any source extension Vercel reads counts, and the only deployable file is `[...all].js`                                                               | Component testing                 | Functional, white-box                   | Equivalence partitioning on file extensions                    | `.ts`, `.js`, `.mjs`, `.cjs`, `.mts`, `.cts` | `api/one-function.test.ts`              |
| C6  | A change under `server/` or `shared/` builds a preview                                                                                                                             | Component testing                 | Functional, black-box                   | Equivalence partitioning                                       | 2 new folders                                | `scripts/should-build-preview.test.mjs` |
| C7  | A change under `server/` or `shared/` is production code for the TDD evidence check; a test there is not                                                                           | Component testing                 | Functional, black-box                   | Equivalence partitioning                                       | 2 folders × code / test                      | `scripts/check-tdd-evidence.test.mjs`   |
| C8  | Every query in every file under `server/` is scoped to the caller                                                                                                                  | Component testing                 | Functional, white-box                   | Checklist-based testing                                        | Each `sql` template; at least one file read  | `api/documents-scope.test.ts`           |
| C9  | The app and the server use one `DOCUMENT_KEYS` and one `SCHEMA_VERSION`                                                                                                            | Component integration testing     | Functional, white-box                   | Equivalence partitioning: one copy / two copies                | 2 names                                      | `api/shared-code.test.ts`               |
| C10 | Every route, status code and message is unchanged                                                                                                                                  | Component testing, system testing | Functional, black-box                   | Regression testing: the existing suites, test bodies unchanged | Every existing API test and spec             | `api/*.test.ts`, `e2e/`                 |
| C11 | A preview deployment answers `/api/health` (200, its commit) and `/api/documents` (401, Hono's body), a deep unknown path with Hono's 404, and `/__neon-auth/get-session` with 404 | System integration testing        | Functional, black-box                   | Checklist-based testing                                        | 4 requests                                   | Results, below                          |
| C12 | Production still answers `/__neon-auth/get-session` with 404                                                                                                                       | System integration testing        | Functional, black-box                   | Checklist-based testing                                        | 1 request                                    | Results, below                          |

`check:pii` gets `server` and `shared` in its scanned folders. It has no unit
test; its `--self-test` runs on every call. The change is checked by running
it.

## Tasks

- [x] Research, and this page (commit before any code).
- [x] Red: C1–C9 as failing tests; `scripts/build-api.mjs` as a stub that
      throws, and `shared/documents.ts` with the names.
- [x] Green: split `api/[...all].ts` into `server/` (a mechanical move), add
      `shared/documents.ts`, build the entry, update the guards, the local
      scripts, the configs and the npm scripts.
- [x] All checks and both suites locally, with no server left running.
- [x] Pull request [#149](https://github.com/denysLystopadskyy/lesson-planner/pull/149); the owner's yes for the share link; C11 and C12.
- [x] Records: `backend.md`, `deployment.md`, `CLAUDE.md`, lesson 36, the hub.

## TDD log

| Step  | Commit                                     | Command                                                                                                                                                                                            | Result                                                                                                                                                      |
| ----- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red   | `e4aee8072c2e4cdcdd588c18c6ee72f3809bb16a` | `npx vitest run api/deployed-entry.test.ts api/one-function.test.ts api/documents-scope.test.ts api/shared-code.test.ts scripts/should-build-preview.test.mjs scripts/check-tdd-evidence.test.mjs` | fails with: `Error: not implemented` (C1); 18 tests failed, the others on assertions such as `expected [ '[...all].ts' ] to deeply equal [ '[...all].js' ]` |
| Green | `6e90d79fe5070a9addc78d61195c08e9a039135d` | the same command                                                                                                                                                                                   | passes: 6 files, 181 tests                                                                                                                                  |

**Exception for C10: tests for existing behaviour.** The move itself changes
no behaviour, so no test can fail first. The existing API tests are the
regression tests. Their bodies do not change; only their import line does.
The fault seeding below shows that they still see the moved code.

## Acceptance criteria

- [ ] **Given** the teacher signs in on the deployed site **When** her planner
      loads and saves **Then** it works exactly as before.
- [x] **Given** a developer adds a route in a new file under `server/` **When**
      they run `npm run build:api` and commit **Then** the deployment serves it
      from the one built file. Shown on the preview for the moved routes; the
      function count on Vercel is not verified (Results).

## Exit criteria

- [x] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI: run 50340128302 on
      `82bc9bc`, the last commit with code (`checks` and `tdd-evidence`
      passed; 261 end-to-end passed, 5 skipped). The later commits change
      documents only; their CI result is in the pull request.
- [x] Coverage: C1–C12 each run at least once: 12 / 12.
- [x] The TDD log is complete.
- [x] No pixel baseline changes.
- [x] A preview of the final code answers C11 (`82bc9bc`; later commits change
      documents only).
- [x] Counts: `test:unit` 833, `test:e2e` 266 (261 pass, 5 skipped).

## Confirmation and regression testing

Impact analysis: every API route moves, so every API unit test and every
end-to-end spec that saves or loads is regression testing for this batch. The
local servers now run the built entry, so the end-to-end suite also runs the
bytes that deploy. The guards that read paths (preview, TDD evidence, PII,
scope, one function) each get a test for the new folders.

## Fault seeding

Run on 2026-12-18 at the green commit, each defect undone before the next.

| Defect put in on purpose                                                             | Result                                                                                              |
| ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| F1. A message in `server/identify.ts` changed, the entry not rebuilt (a stale entry) | C1 fails; `node scripts/build-api.mjs --check` exits 1 with "is not what server/index.ts builds to" |
| F2. The health routes not mounted in `server/app.ts`                                 | 5 of 9 tests in `api/health.test.ts` fail: the moved code is what the existing tests run            |
| F3. A new file `server/leak.ts` with a query on `documents` and no `user_id`         | C8 fails twice: the count is 9, not 8, and query 1 has no caller predicate                          |
| F4. `import "@electric-sql/pglite"` added to the entry                               | C1, C3 (a devDependency) and C4 (`pglite`) fail                                                     |
| F5. `import "../server/app.ts"` added to the entry                                   | C1, C2 (the entry no longer loads alone) and C3 (relative; not a package; TypeScript) fail: 7 tests |
| F6. A second file `api/extra.mjs`                                                    | C5 fails                                                                                            |
| F7. `export default app.fetch` in `server/index.ts`, entry rebuilt                   | C2 fails: the export shape and both requests                                                        |

## Results

**Local, 2026-12-18, at the green commit `6e90d79`:**

- `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
  `check:pii`: exit 0.
- `npm run test:unit`: 33 files, 833 tests passed.
- `npm run test:e2e`: 261 passed, 5 skipped, exit 0, in 54.8 s. No pixel
  baseline changed. No server was left on port 4173.
- The built entry: 370 lines, against 945 lines of `api/[...all].ts`, because
  comments are left out. Its imports are `hono`, `drizzle-orm`,
  `@vercel/functions`, `drizzle-orm/node-postgres`, `pg`, `jose` and
  `node:crypto`: the same seven as before. It exports the same 13 names. Two
  builds give the same bytes, into a folder inside or outside the repository.
- **The move is mechanical.** Every non-empty line of `api/[...all].ts` from
  line 69 on is in a file under `server/`, except 28 lines: the route owners
  (`app.get` → `documentRoutes.get` and so on), `export` added to names that
  another file now imports, the definitions that moved to
  `shared/documents.ts`, and two comments that were no longer true (the reason
  for not importing `db/schema.ts`, and "the catch-all name is proven", which
  lesson 33 corrected).
- **C10, the API tests:** the diffs of `api/documents.test.ts`,
  `api/health.test.ts`, `api/webhook.test.ts`, `api/validation-parity.test.ts`,
  `api/db-seam.test.ts` and `scripts/local-sign-in.test.mjs` change only their
  import lines, and one comment in `api/db-seam.test.ts`.
- **Found while building:** without a `package.json` holding
  `"type": "module"`, `nodenext` reads `server/*.ts` as CommonJS. Then
  `drizzle-orm` resolves to its CommonJS types, and `typecheck:api` failed in
  three tests on two `SQL` types with "separate declarations of a private
  property". `server/package.json` and `shared/package.json` fix it, as
  `api/package.json` did in batch 4.2.

**Vercel's build, 2026-12-18.** Both preview builds of #149 ran
`build:app` and printed `build-api: api/[...all].js matches server/index.ts.`
So the bundle built on Vercel's Linux machine has the same bytes as the one
built on macOS and committed.

**C11, the preview, 2026-12-18 16:41 UTC.** The owner said yes in chat
("Yes, read it"). The Vercel MCP's `web_fetch_vercel_url` read the preview of
`82bc9bc` (`lesson-planner-1qsmlu1n8-denys13.vercel.app`) through a temporary
share link. No sign-in.

| Request                        | Status | Body                                                                                           | Reached the function?                                                         |
| ------------------------------ | ------ | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `GET /api/health`              | 200    | `{"ok":true,"commit":"82bc9bc663f1…","region":"fra1","db":"ok","dbQueryMs":65,"auth":"ready"}` | yes (`x-vercel-id` `iad1::fra1::…`)                                           |
| `GET /api/documents`           | 401    | `{"error":"no token"}`                                                                         | yes: Hono's JSON                                                              |
| `GET /api/a/b/c`               | 404    | `404 Not Found` (text)                                                                         | yes: Hono's 404, so the rewrite sends a deep path to the function (lesson 33) |
| `GET /__neon-auth/get-session` | 404    | `NOT_FOUND`, `x-vercel-error: NOT_FOUND`                                                       | no: Vercel's 404, so no local sign-in route exists there                      |

`db: "ok"` is the preview's own Neon branch,
`preview/claude/p7-04-server-in-several-files-24dac2`
(`br-restless-cell-b1v62ox7`). The response headers of `vercel.json` (the
Content-Security-Policy and the others) are on every answer.

**C12, production, 2026-12-18.** `curl` of
`https://lesson-planner-lac.vercel.app/__neon-auth/get-session` answered 404,
and `/api/health` reported `8f4eb71` (the code before this batch).

**A gap left open, on purpose.** `scripts/build-api.mjs --check` now runs in
Vercel's build, but the preview guard counts `scripts/` as unable to change
the deployment. A pull request that changes only that script builds no
preview. It fails safe (a broken check fails the production build, and the
live deployment stays), so it is recorded here, not fixed in this batch.

**Not verified:** the number of functions in the deployment. The Vercel CLI
is not installed on this machine, and no MCP read gives it.
`api/one-function.test.ts` (C5) checks it on the repository side. The commits
after `82bc9bc` change documents only.

## Merge order and dependencies

Depends on 7.3 and 7.5 (merged). Batches 8.2 and 8.3 wait for this page's
decision on `server/` and `shared/`. Deployable: yes. The deployed function
keeps its routes, and the static site does not change.

The pull request description ends with `Closes #111`.
