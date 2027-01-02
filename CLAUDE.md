# Lesson Planner — project guide

## What this project is

A small web app for one teacher. She plans lesson dates for her teaching groups,
sets prices, and copies a payment message for each month. It is a React app
built with Vite, in `app/`.

- **The teacher** is the app's one user. **The owner** is the maintainer who
  runs these sessions and decides for the project.
- **She uses the Vercel site:** `https://lesson-planner-lac.vercel.app`. It
  serves the app and the API in `api/`. Sign-in is **Neon Auth** (Neon's
  managed Better Auth) with Google.
- **Her data is in Neon.** She moved on 2026-12-09: she signed in, loaded her
  backup into her account and confirmed her data (batch 4.3). Production then
  held 3 documents from 2 users (read on 2026-12-09). Neon is
  the main store; the app keeps no planner key in `localStorage` while she is
  signed in.
- **Where in Neon, since the switch** (batch 8.6b, merged 2026-12-31 as
  `f7ce230`): an account moves from the `documents` table into the planner
  tables at its first open of the new version. Settings and the message
  template stay in `documents`. The owner's account has moved.
  The teacher's account moved on 2026-12-31 at 10:39 UTC, and her rows were
  compared with her old `data` document, which is untouched.
- **GitHub Pages is retired** (batch 4.4): disabled on 2026-12-10. The old site
  had no sign-in and kept data only in `localStorage`.
- **A preview copies her data, so a pull request gets none.** A Vercel preview
  makes Neon copy production (DEF-035). Since batch DEF-035b (2027-01-01) a
  branch named `claude/…` or `revert-…` gets no deployment; any other name still
  does. **Name every branch `claude/…`.**
  A preview is made only on request
  ([deployment.md](.claude/context/deployment.md)).

## How we test and build — read before any work

We use ISTQB terms (International Software Testing Qualifications Board) and
test-driven development (TDD). The strategy is
[testing.md](.claude/context/testing.md) Part 1.

1. **Load the skills.** At the start of any batch, and before you plan, write
   or review a test, load `istqb-foundation:istqb-foundation-level` and
   `istqb-test-design:istqb-advanced-level-test-analyst`. Before you change a
   file in `app/`, `api/`, `server/`, `shared/`, `db/`, `scripts/` or `e2e/`, load
   `superpowers:test-driven-development`. If a skill is not available, tell the
   owner and follow testing.md Part 1. Details:
   [agentic-setup.md](.claude/context/agentic-setup.md).
2. **Start each new batch page from [batch-template.md](docs/plan/batch-template.md)**
   and fill every section. When the batch closes, shorten its page
   ([testing.md](.claude/context/testing.md) says how).
3. **Red commit first.** Commit the failing tests as `Red: …`, then the code as
   `Green: …`. Record both SHAs and the failure message in the page's TDD log.
   The `tdd-evidence` CI job runs the red commit again. When no test can fail
   first, name an exception from
   [testing.md §1.5](.claude/context/testing.md#15-how-we-develop-tdd-and-bdd).
   Those exceptions are the owner's answer given in advance: where the TDD skill
   says "ask your human partner", §1.5 decides. Characterization tests for
   behaviour that already exists go in a `Test: …` commit; §1.5 says what the
   page must record.
4. **In the page's test conditions table**, give each test condition a test
   level, a test type, a technique and its coverage items. Write the technique
   in the `describe` title of each coverage group.
5. **A known defect gets a DEF row** with severity and priority, and a test
   marked `test.fixme` — or the row says why no test can describe it. Running
   that test after the fix is confirmation testing.
6. **UI work starts with research and a demo.** Before you add or change a UI
   element, follow [ui-design.md](.claude/context/ui-design.md): research, a
   demo in Claude design, and the owner's approval before any screen code.
   Load the project skill `applying-ui-rules` first: it checks the design
   against the numbered rules, `UI-1` and up. Load it for an audit of a screen
   too.

## Where the project stands

The phases, the merge order and every batch page are in the
[plan hub](docs/plan/README.md). The research is in
[docs/research/](docs/research/README.md). Five facts every session needs:

- **Every merge to `main` deploys** to the teacher. Since 2026-12-21 `main` has
  branch protection. It requires **one** job, `checks`; administrators are bound too, and a direct
  push to `main` is refused
  ([#101](https://github.com/denysLystopadskyy/lesson-planner/issues/101);
  decided by the owner on 2026-12-21, in chat: "Checks only"). `tdd-evidence`
  is not required, because it fails a revert; read it before every merge
  ([deployment.md](.claude/context/deployment.md)). Merge only on green CI: use
  `gh pr checks <n> --required` and read `tdd-evidence` by name, because one
  Vercel status stays "pending" on every pull request.
- **The next work is the rest of Phase 8 and Phase 10, then Phase 9** (lesson
  tracking, approved 2026-12-17; the redesign batch plan, approved 2026-12-31):
  the [plan](docs/superpowers/plans/2026-12-17-lesson-tracking.md) has every
  batch. Merged: 8.1 to 8.8a, 8.9a, 8.11, 8.12, 10.1 to 10.4, and the rules
  of 8.8b and 8.9b. **Batch 8.8a is closed and live** (2026-12-31, `efc6240`): the owner
  checked it in release steps R1 to R3, and R4 is not verified. The teacher's
  first open of the 8.8a version is not verified. **8.9a** (money rules, no
  screen) and **10.1** (the new look) are merged and live (2027-01-01,
  `ae06422` and `93d9819`); the owner's release steps of 10.1 are not done yet.
  **10.2** (Account, `fd944b4`) and the rules of 8.9b and 8.8b (no screen) are
  merged and live (2027-01-01); two release steps of 10.2 are not verified by
  hand. **10.3**
  ([#178](https://github.com/denysLystopadskyy/lesson-planner/issues/178), three
  places and Groups) is merged and live (2027-01-02, `a52ba4c`); the owner's
  release steps of 10.3 are not done yet. **8.11** (the rules of the cancel
  rule, no screen) is merged and live (2027-01-02, `cebb25c`), with migration
  `0004` on production. The design "lessons like a calendar" is approved
  (2027-01-02), with batches 8.12 to 8.16 before Phase 9 (issues
  [#199](https://github.com/denysLystopadskyy/lesson-planner/issues/199) to
  [#203](https://github.com/denysLystopadskyy/lesson-planner/issues/203)).
  **8.12** (the rules for "this and all later lessons", no screen) is merged and
  live (2027-01-02, `af72363`). **10.4**
  ([#179](https://github.com/denysLystopadskyy/lesson-planner/issues/179), the
  calendar and the money of the period) is merged and live (2027-01-02,
  `901ffae`); the owner's release steps of 10.4 are not done yet. The payment
  message closes half a second after its copy and keeps a way out in view
  (DEF-102, 2027-01-02, `9d2b141` and `79509fb`). Apple's guidelines are
  numbered UI rules, `UI-1` to `UI-38`, with the project skill
  `applying-ui-rules` (2027-01-02, `de15c17`;
  [ui-design.md](.claude/context/ui-design.md)). The audit against them is RP-21
  (`c89ce4b`), and the design and the plan of its repairs are approved
  (`0a2478d`): batches 10.5
  ([#217](https://github.com/denysLystopadskyy/lesson-planner/issues/217)), 10.6
  ([#218](https://github.com/denysLystopadskyy/lesson-planner/issues/218)) and
  10.7
  ([#219](https://github.com/denysLystopadskyy/lesson-planner/issues/219)). In
  work: 10.5, and the demo of the screens of 8.8b. Next are 10.6, the screens
  of 8.8b, 10.7, then the screens of 8.9b, 8.8c, 8.13 to 8.16, 8.10, then 7.7
  with issue 102, and then Phase 9; 10.1 to 10.7 are the redesign and its
  repairs (the [plan](docs/superpowers/plans/2026-12-17-lesson-tracking.md) has
  each batch).
  An account that has saved a value of 8.7 has no way back to the old document.
  **Each batch has a GitHub issue, and the issue holds its status.** The batch
  page holds the design and the test evidence. The repository is public, so an
  issue holds no name, price, earning or lesson count of a real planner. **Only
  the owner adds the label `cloud-ready`**, and a cloud session never starts
  from an issue without it (rules:
  [agentic-setup.md](.claude/context/agentic-setup.md)).
- **Every batch of Phases 1 to 6 is closed.** The teacher moved on 2026-12-09 (batch
  4.3), and GitHub Pages was retired on 2026-12-10 (batch 4.4). Phases 1 to 6
  are closed. What is still owed from before is one list: the hub's **Open
  items**. The items to fix next are also GitHub issues #101 to #106 (#101 is closed). The owner
  decides when the rest of the list moves into issues (#109).
- **Closed batch pages are short** (owner, 2026-12-09). Each names the commit
  that holds its full text. T.4 to T.9, the rewrites to the template, are
  superseded.
- The app was one file, `index.html`, until batch 2a.4. Git history has it, and
  the older research reports cite its line numbers.

## The decision rule

**Record every global or architectural decision in the right context file below,
in the same pull request.** Do not put a decision in a ticket, a batch page or a
code comment only. If a decision is not made yet, the file marks it `TBD`.

## Context files (grouped decisions)

- [testing.md](.claude/context/testing.md) — the test strategy in ISTQB terms
  (levels, types, techniques, TDD, entry and exit criteria, defects, risks), and
  the test automation rules.
- [agentic-setup.md](.claude/context/agentic-setup.md) — the skills a session
  loads, plugins, MCP servers (Vercel, Neon), hooks, memory.
- [linting-formatting.md](.claude/context/linting-formatting.md) — Prettier,
  ESLint presets, code style.
- [ui-design.md](.claude/context/ui-design.md) — how UI work starts: research,
  a demo in Claude design, the owner's approval.
- [react-migration.md](.claude/context/react-migration.md) — Vite, the migration
  stages, the staging path, icons.
- [state-management.md](.claude/context/state-management.md) — the built-in
  reducer and context, when to move to Redux Toolkit, drafts.
- [storage-data-contract.md](.claude/context/storage-data-contract.md) — the
  `localStorage` keys, their shapes, the origin rule, the staging prefix.
- [deployment.md](.claude/context/deployment.md) — Vercel, previews, the
  merge-target rule, rollback, and the GitHub Pages era as history.
- [security-auth.md](.claude/context/security-auth.md) — the personal data rule,
  secrets, Google sign-in through Neon Auth, the allowlist webhook, processors.
- [data-modeling.md](.claude/context/data-modeling.md) — rules for tables and
  documents: ids, links, money, dates, history. Read it before you change `db/`.
- [backend.md](.claude/context/backend.md) — the one API function (Hono),
  database access, Drizzle migrations, PGlite, local serving.

## Repository layout

- `app/` — the React app. `app/src/` holds the components, the pure modules and
  their tests, a CSS module beside each component that has one, and
  `styles.css` for the design tokens.
- `server/` — the backend source, one Hono app split by subject (batch 7.4).
  It serves `GET /api/health`, `POST /api/hooks/neon-auth` (the allowlist
  webhook) and the documents API: `GET /api/documents`,
  `PUT /api/documents/:key` and `DELETE /api/documents`. Every documents
  request checks the Neon Auth token and the allowlist, and every query
  carries `WHERE user_id = …` (`api/documents-scope.test.ts`).
  `POST /api/planner/open` (batch 8.3) and the saving routes
  `POST /api/planner/changes`, `PUT /api/planner` and `DELETE /api/planner`
  (batch 8.4) exist only in `createApp({ planner: true })`; since batch 8.6b
  the deployed app is built with `true`. Since
  batch 8.6a the old documents routes answer `410` for an account whose planner
  has moved (`server/documents/moved.ts`).
- `shared/` — code the app and the server both use (batch 7.4).
- `api/` — the Vercel function `[...all].js`, **generated** by
  `npm run build:api` from `server/` and `shared/` and committed. Never edit
  it; rebuild it and commit it with the source change. **The deployed entry
  imports published npm packages only** (lessons 26, 31): the bundle inlines
  project code. `build:app` and `api/deployed-entry.test.ts` fail when it is
  stale. `api/` also holds the API tests. `api/tsconfig.json` must stay
  inside `api/`, because ESLint's `projectService` finds a file's project by
  walking up from the file. Details: [backend.md](.claude/context/backend.md).
- `db/` — the Drizzle schema (`documents` and `document_versions`, and since
  batch 8.3 the planner tables, used in production since batch 8.6b),
  migrations, runbooks and the PGlite helper. Only the unit tests and `scripts/local-api.mjs` import it.
- `e2e/` — the Playwright suite: `ui/` holds fixtures, page objects and the
  Screenplay layer; `features/` holds the specs.
- `scripts/` — `serve.mjs` (the local server: the built app and the API on port
  4173), `dev.mjs` (Vite with hot reload and the API on port 5173),
  `local-api.mjs` (the API, the test-token routes and `local-sign-in.mjs`, the
  local test sign-in, for both; never deployed), `check-no-personal-data.mjs` (the build check for personal data),
  `check-tdd-evidence.mjs` (the CI check of a branch's TDD log),
  `probe-deployment.mjs` (run by hand: it reports which page a deployment
  answers with), `rehearse-move.mts` (run by the owner on a Neon branch: the
  move, compared by hashes) and `proofs/move-lock-proof.mts` (run by hand on a
  local Postgres in Docker: the move locks).
- `vercel.json` — the region, the `/api` rewrite and the response headers.
  `neon.ts` — the Neon policy, empty on purpose.
- `docs/plan/` — the plan: the hub, one page per batch, the DEF registry, the
  lessons. `docs/research/` — fourteen research reports.
- `.github/workflows/` — CI (the `checks` job is required on `main`; the `tdd-evidence` job is not)
  and `baselines.yml`, a manual run that renders the Linux pixel baselines.

## Commands

| Command                                   | What it does                                                                          |
| ----------------------------------------- | ------------------------------------------------------------------------------------- |
| `npm ci`                                  | Install the pinned toolchain.                                                         |
| `npm run format` / `npm run format:check` | Prettier over everything not in `.prettierignore`.                                    |
| `npm run lint`                            | ESLint over everything.                                                               |
| `npm run typecheck`                       | `tsc` on the root project (`e2e/`, `db/`, the config files).                          |
| `npm run typecheck:app`                   | `tsc` on `app/src`.                                                                   |
| `npm run typecheck:api`                   | `tsc` on `api/`, `server/` and `scripts/`.                                            |
| `npm run test:unit`                       | Vitest: `app/src/**/*.test.ts`, `api/**/*.test.ts` and `scripts/**/*.test.mjs`.       |
| `npm run test:e2e`                        | Playwright against the built app and the local API.                                   |
| `npm run check:pii`                       | Fails on a bank or tax identifier shape in tracked source.                            |
| `npm run build:api`                       | Build `api/[...all].js` from `server/` and `shared/`. Commit the result.              |
| `npm run serve`                           | Build the API and the app, then serve both on `http://localhost:4173`.                |
| `npm run dev:app`                         | Vite with hot reload, the API and the local test sign-in on `http://localhost:5173`.  |
| `npm run probe:deployment -- <url>`       | Two requests to one deployment; says which page answered. By hand only.               |
| `npm run db:generate` / `db:migrate`      | drizzle-kit: make SQL from `db/schema.ts` / apply it (needs `DATABASE_URL_UNPOOLED`). |

## Working rules

- **Write documentation in plain English at B2 level.** Short sentences. No
  idioms. Expand an abbreviation the first time you use it.
- Follow TypeScript strict style; avoid `any`. Keep functions small. Use 2-space
  indentation, descriptive names and kebab-case file names.
- A CSS-module class is `string | undefined` under `noUncheckedIndexedAccess`.
  Join class names with `cx()` from `app/src/cx.ts`, never a template string.
- **There are three TypeScript projects.** Run all three typechecks locally:
  `typecheck`, `typecheck:app`, `typecheck:api`. CI runs all three.
  `server/tsconfig.json` only extends `api/tsconfig.json`, so that ESLint
  finds a project for `server/`; `typecheck:api` checks `server/`.
- **Stop any server you started with `npm run serve` before you run the suite.**
  Playwright reuses a running server locally, and it may serve an old build.
- **Database unit tests are slow on purpose.** PGlite is Postgres in
  WebAssembly. Share one database unless the test is about isolation.
- **Commits:** a short, imperative subject ("Add lesson duplication flow"), and
  the reason in the body. Batch branches use the `Red:`, `Green:`,
  `Refactor:` and `Test:` prefixes (see above).
- **Pull requests:** one plan batch per pull request, linked to its page in
  `docs/plan/`, into `main` ([deployment.md](.claude/context/deployment.md)).
  Never enable auto-merge. Never merge a red pull request.
- **A batch must be able to meet its own exit criteria** with only what it
  ships. Check this before you start. If a criterion needs a file from a later
  batch, move the file or move the criterion, and record which on the page.
- **Research before a complex coding task**, in the app or on the server. Before
  you write your own solution, look for one that exists: the documentation, the
  changelog and the issue tracker of the libraries the project uses, known
  patterns, and small, well-kept libraries. Your problem may already have a fix.
  "Complex" means a new mechanism (saving and conflicts, routing, dates and time
  zones, sign-in, migrations), a defect whose cause is not clear, or a problem
  that looks common. Write what you looked at and what you chose, with links, in
  the page's **Existing solutions** section. A new dependency is still a
  decision: record it in the right context file.
- **If a recorded rule cannot be honoured, change the record.** Never write a
  weak test, a fake check or a hedged claim so that a rule looks satisfied. Say
  why the rule does not fit and what replaced it. One invented entry makes the
  whole record untrustworthy.
- **Never commit** secrets, `node_modules/`, `test-results/` or
  `playwright-report/`. **Never print or ask for a token or secret value.**
- **An MCP write** (an environment variable, a deployment, a database branch)
  needs the owner's yes in the chat. Reads are free. Details:
  [agentic-setup.md](.claude/context/agentic-setup.md).
- **The main checkout at `/Users/denyslystopadskyy/IdeaProjects/lesson-planner`
  shares this repository's `.git`.** Never run `git checkout`, `git stash`,
  `git add` or any other command that changes the index there. It would destroy
  staged work on another branch, and the stash stack is shared. Work in a
  worktree.
- **Personal data rule.** The owner's real payment identifiers are still in git
  history. A spec that renders a payment message must seed its own template.
  `npm run check:pii` fails the build on an IBAN (International Bank Account
  Number) shape or a long digit run. See
  [security-auth.md](.claude/context/security-auth.md).
