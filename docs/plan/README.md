# Execution plan — from one HTML file to a tested React app

This is the plan hub. One page per PR batch. Every batch is atomic: one small,
reviewable change. Every batch keeps the live site deployable: on GitHub Pages
until the cutover in batch 4.3, on Vercel after it. Decisions live in the
[context files](../../CLAUDE.md), not here.

- Research behind this plan: [docs/research/](../research/README.md). The
  service evaluation of 2026-09-09 that shaped Phases 4–6:
  [RP-10](../research/rp10-service-evaluation/rp10-service-evaluation.md).
- Known defects and their pins: [DEF registry](def-registry.md)
- What executing the plan taught us: [Lessons learned](lessons-learned.md)
- Merge-target rule: every batch is a PR into `main`
  (see [deployment.md](../../.claude/context/deployment.md)).

## Phases

| Phase                    | Goal                                                                                                                                                | Batches                             |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| 1 — Test infrastructure  | Cover the current app with Playwright tests                                                                                                         | 1.0 – 1.13                          |
| 2a — React, one big App  | Same app inside one `<App>`, deployed the new way                                                                                                   | 2a.1 – 2a.4                         |
| 2b — Componentization    | Components, styles, icons, visual tests, routing, state store                                                                                       | 2b.1 – 2b.10                        |
| 3 — Stabilization        | Fix the pinned defects, clean up, verify accessibility                                                                                              | 3.1 – 3.7                           |
| 4 — Hosting migration    | A Vercel project with previews, one API function, the origin move, GitHub Pages retired                                                             | 4.1 – 4.4                           |
| 5 — Sign-in              | Neon database plumbing, Google sign-in through Neon Auth, the allowlist webhook, the account view, a security review, the records corrected         | 5.0 – 5.10                          |
| T — Test process (ISTQB) | The test strategy in ISTQB terms, a batch template, the AI setup for future sessions, a CI check for TDD evidence, every batch page on the template | T.1 – T.10 (T.10 absorbed into 6.0) |
| 6 — Data in the database | Server-first: the documents API, remote mode in the store, the move of her local data, the Backup menu, recovery drills and erasure, close-out      | 6.0 – 6.6                           |

## What changed on 2026-09-09

The old Phase 4 was one batch, 4.1, that would write an options document about
the database and stop. That document exists now:
[RP-10](../research/rp10-service-evaluation/rp10-service-evaluation.md). It
evaluated Vercel, Neon and Better Auth against their alternatives and
recommended a stack. The plan was reworked from it:

- **Hosting migration is its own phase, Phase 4, and it comes before sign-in
  and data.** The old plan moved hosting implicitly, as part of the database
  work. Now the host is proven, the teacher moves once, and only then does
  anything sign her in or store her data.
- **Batches 4.1 and 4.2 are inert for the live site and may merge as soon as
  3.3 is merged**, in parallel with 3.4a–3.7. They give preview URLs to the
  remaining Phase 3 reviews. **Batch 4.3, the cutover, waits for 3.7**, so she
  moves to a stabilized app. If the architect prefers a simpler order, land
  all of Phase 4 after 3.7; nothing else changes.
- **Batch 5.0 links the Neon project and is inert**, so it may land while 4.3
  waits on Vercel Support. It adds no schema, no database client and no
  dependency the app or the API reads. The database work itself stays in 5.1,
  whose gates need a live production and a preview deployment.
- **Batch 5.1a is the same split applied again.** It builds the database
  plumbing — the workspace package, the driver seam, PGlite, the health query —
  and stops at the line where a console or a deployment is needed. It stores
  nothing, so the DPA gate is untouched. What is left in 5.1 is the owner's
  agreements, the Sensitive flags, and the two gates that need a live
  production and a preview.
- **Sign-in (Phase 5) ends with a security review (5.4)** that covers secret
  management, deployment security and the Google OAuth flow, and gates Phase 6.
- **Data in the database (Phase 6) starts with the schema version and group
  ids (6.1)**, the prerequisite three research reports flagged and none solved.
- Phases 1–3 are unchanged. The old page `p4-01-database-options-doc.md` was
  removed; RP-10 supersedes it.

## What changed on 2026-09-17

**Sign-in moved to Neon Auth** (owner's decision, batch
[5.5](p5-05-switch-to-neon-auth.md)). Neon runs Better Auth for us and offers
Google through its own shared OAuth application, so the project needs no Google
Cloud project of its own.

- The self-run Better Auth server from 5.2a and 5.3a was parked in 5.5 and
  removed in [5.7](p5-07-neon-auth-client.md).
- The allowlist became a webhook that Neon calls before it creates a user
  ([5.6](p5-06-allowlist-webhook.md)).
- Specs stopped signing in for real; a stub answers the session request in the
  browser ([5.8](p5-08-a-session-for-specs.md)). 5.8 merged before 5.7 on
  purpose, so 5.7 did not have to fix the suite.
- All of Phase 5 merged ahead of rows 44 and 45, because none of it stores the
  teacher's data. Rows 46–48 (5.1, 5.2, 5.3) were done as 5.1a to 5.3b and
  then replaced by 5.5 to 5.8; their pages stay as the plan they were.

## What changed on 2026-10-17

The review [RP-11](../research/rp11-docs-process-review/rp11-docs-process-review.md)
found that the records had not kept up with Neon Auth, that one record was false
(DEF-028), and that TDD was not recorded for feature work. The owner chose:

- [5.9](p5-09-review-and-records.md) adds RP-11 and corrects the records.
- [5.10](p5-10-dead-test-door.md) removes the dead test-only code that DEF-028
  describes.
- A new phase, **T — Test process (ISTQB)**, comes before Phase 6 (changed on 2026-11-15, see below). It writes the
  test strategy in ISTQB terms, adds a batch page template, makes future
  sessions use the method, adds a CI check for TDD evidence, and rewrites every
  batch page to the template. Its rows are T1–T10 in the table below. T.4 to
  T.10 depend only on T.1, so they may run in parallel.

## What changed on 2026-11-15

**Phase 6 is server-first, and it moves ahead of Phase T and Phase 4.** The owner
decided this in chat on 2026-11-15 and confirmed the details on 2026-11-16. The
plan is
[Phase 6, server-first](../superpowers/plans/2026-11-15-phase-6-server-first.md).
The decisions are recorded in the context files, each marked with its date;
rules they replace say **Superseded on 2026-11-15**.

- **Neon is the main storage when she is signed in.** Data in the browser's
  `localStorage` is uploaded once, read back and compared, and only then
  removed. The old rule "the local write is the commit; the server is the
  replica" is superseded. The GitHub Pages build has no sign-in and stays in
  local mode.
- **The old batch 6.1 is dropped** (group ids and a schema-version key). The
  server row carries the version. The old pages `p6-01` to `p6-05` were
  replaced by seven new pages, [6.0](p6-00-record-server-first.md) to
  [6.6](p6-06-security-closeout.md). Git history keeps the old ones.
- **The teacher moves after Phase 6, not before.** Batch
  [4.3](p4-03-cutover-to-vercel.md) now runs after 6.6, and her six steps were
  rewritten: she saves a backup on the old site, signs in on the new one and
  loads the file into her account. Batch [4.4](p4-04-retire-github-pages.md)
  gains a cleanup task for the old site.
- **Phase T no longer gates Phase 6.** T.4 to T.9 stay open and may merge at any
  time, in parallel. [T.10](pt-10-phase-6-pages-and-lessons.md) is absorbed
  into 6.0.
  A follow-up batch, [DEF-031](def-031-tdd-evidence-merged-pages.md), fixes the
  TDD evidence check for pull requests that edit a merged batch page. It
  depends only on T.3 and runs in parallel with Phase 6 (owner, 2026-11-16).
- **Risks R3, R4, R6 and the new R8 are rated high** by the owner
  ([testing.md §1.8](../../.claude/context/testing.md#18-product-risks)).
- **The merge order changed.** A new session starts one child session per batch
  and merges each pull request itself when CI is green. GitHub auto-merge stays
  off, because `main` has no required checks
  ([deployment.md](../../.claude/context/deployment.md)).

## Merge order

The list below is the merge sequence. "Parallel dev" means work can happen at
the same time, but merges stay in this order — with three recorded exceptions:
rows 42 and 43 may merge anywhere after row 36, and rows 43e to 43s may merge
any time after row 43. Row 43e links the Neon project and row 43f builds the
database plumbing against an in-process Postgres; both store nothing, so none
of their gates needs a deployment. The same holds for the rest of Phase 5
(rows 43g to 43s): none of it stores the teacher's data.

**Changed on 2026-11-15:** Phase 6 (rows 50 to 56) merges ahead of T.4 to T.9, and
rows 44 and 45 (batches 4.3 and 4.4) moved to the end, behind 6.6. Batch 6.1 and
batch 6.4 may merge in parallel. Step 0 is the orchestrator's setup of the cloud
environment, Vercel access and the baseline suite; it has no batch page.

Within Phase 3, the parallel-safe set is **3.2, 3.4a and 3.5**, which name each
other on their own pages. **3.1 is deliberately not in it**: it rewrites every
storage read and write, and the defects routed to 3.2 and 3.4a sit on paths it
touches. Run 3.1 on its own.

| #   | Batch                                           | Title                                                               | Depends on               |
| --- | ----------------------------------------------- | ------------------------------------------------------------------- | ------------------------ |
| 1   | [1.0](p1-00-docs-and-memory-bootstrap.md)       | Docs and memory bootstrap                                           | —                        |
| 2   | [1.1](p1-01-toolchain-bootstrap.md)             | Toolchain bootstrap                                                 | 1.0                      |
| 3   | [1.2](p1-02-land-test-hooks.md)                 | Land the test-hook index.html                                       | 1.1                      |
| 4   | [1.3](p1-03-scaffold-core.md)                   | Scaffold core + smoke + testid contract                             | 1.2                      |
| 5   | [1.4](p1-04-feature-specs-1.md)                 | Feature specs I                                                     | 1.3                      |
| 6   | [1.5](p1-05-feature-specs-2.md)                 | Feature specs II                                                    | 1.4                      |
| 7   | [1.6](p1-06-eslint.md)                          | ESLint                                                              | 1.5                      |
| 8   | [1.7](p1-07-ci-advisory.md)                     | CI (advisory)                                                       | 1.6                      |
| 9   | [1.8](p1-08-coverage-groups.md)                 | Coverage: groups (parallel dev)                                     | 1.7                      |
| 10  | [1.9](p1-09-coverage-schedule-calendar.md)      | Coverage: schedule/calendar (parallel dev)                          | 1.7                      |
| 11  | [1.10](p1-10-coverage-overrides-pricing.md)     | Coverage: overrides/pricing (parallel dev)                          | 1.7                      |
| 12  | [1.11](p1-11-coverage-message-template.md)      | Coverage: message/template (parallel dev)                           | 1.7                      |
| 13  | [1.12](p1-12-coverage-csv.md)                   | Coverage: CSV (parallel dev)                                        | 1.7                      |
| 14  | [1.13](p1-13-storage-contract.md)               | Storage contract specs                                              | 1.7                      |
| 15  | [2a.1](p2a-01-vite-scaffold.md)                 | Vite scaffold in app/ (dev may start after 1.7)                     | 1.7                      |
| 16  | [2a.2](p2a-02-deploy-workflow-runbook.md)       | Deploy workflow + owner runbook                                     | 2a.1                     |
| 17  | [2a.3a](p2a-03a-port-shell-storage.md)          | Port: shell + storage adapter                                       | 2a.2, 1.13               |
| 18  | [2a.3b](p2a-03b-port-groups.md)                 | Port: groups                                                        | 2a.3a                    |
| 19  | [2a.3c](p2a-03c-port-calendar-overrides.md)     | Port: calendar + overrides                                          | 2a.3b                    |
| 20  | [2a.3d](p2a-03d-port-template-message-csv.md)   | Port: template/message/CSV, full suite                              | 2a.3c, 1.8–1.12          |
| 21  | [2a.3e](p2a-03e-port-styles.md)                 | Port: the stylesheet, verbatim                                      | 2a.3d                    |
| 22  | [2a.3f](p2a-03f-layout-fix-visual-checks.md)    | Layout fix + visual checks                                          | 2a.3e                    |
| 23  | [2a.4](p2a-04-cutover.md)                       | Cutover                                                             | 2a.3f                    |
| 24  | [2b.1](p2b-01-logic-modules-adrs.md)            | Logic modules + ADRs (Vitest, CSS)                                  | 2a.4                     |
| 25  | [2b.2](p2b-02-toolbar-group-list.md)            | Toolbar + group list                                                | 2b.1                     |
| 26  | [2b.3](p2b-03-group-modal.md)                   | Group modal (dialog)                                                | 2b.2                     |
| 27  | [2b.4](p2b-04-calendar-editor.md)               | Calendar editor (keyboard)                                          | 2b.3                     |
| 28  | [2b.5](p2b-05-template-review-modals.md)        | Template + review modals                                            | 2b.4                     |
| 29  | [2b.6](p2b-06-svg-icons.md)                     | SVG icons replace emoji                                             | 2b.5                     |
| 30  | [2b.7](p2b-07-styles-extraction.md)             | Styles extraction + tokens                                          | 2b.6                     |
| 31  | [2b.8](p2b-08-visual-regression.md)             | Visual regression suite                                             | 2b.6, 2b.7               |
| 32  | [2b.9](p2b-09-hash-routing.md)                  | Hash routing                                                        | 2b.8                     |
| 33  | [2b.10](p2b-10-state-store.md)                  | State store (built-in)                                              | 2b.9                     |
| 34  | [3.1](p3-01-storage-guards.md)                  | Storage guards (DEF-021, DEF-022)                                   | 2b.10                    |
| 35  | [3.2](p3-02-input-import-sanitation.md)         | Input/import sanitation (DEF-002, DEF-020)                          | 2b.10                    |
| 36  | [3.3](p3-03-json-backup.md)                     | Versioned JSON backup                                               | 3.1                      |
| 37  | [3.4a](p3-04a-interaction-defects.md)           | Interaction defects (parallel-safe)                                 | 2b.10                    |
| 38  | [3.4b](p3-04b-csv-clipboard-defects.md)         | CSV / data-reset defects                                            | 3.2                      |
| 39  | [3.5](p3-05-pii-template-cleanup.md)            | Personal-data cleanup (LOW, parallel-safe)                          | 2b.10                    |
| 40  | [3.6](p3-06-a11y-verification.md)               | Accessibility verification                                          | 3.1–3.5                  |
| 41  | [3.7](p3-07-cleanup.md)                         | Cleanup                                                             | 3.6                      |
| 42  | [4.1](p4-01-vercel-project-previews.md)         | Vercel project + previews (inert)                                   | 3.3 (parallel 3.4a–3.7)  |
| 43  | [4.2](p4-02-api-skeleton-local-server.md)       | API skeleton + local server                                         | 4.1 (parallel Phase 3)   |
| 43a | [4.2a](p4-02a-fix-vercel-entry.md)              | Fix the entry the deployment could not start                        | 4.2                      |
| 43b | [4.2b](p4-02b-vercel-export-shape.md)           | Export the shape Vercel actually reads                              | 4.2a                     |
| 43c | [4.2c](p4-02c-one-function.md)                  | One function, not four                                              | 4.2b                     |
| 43d | [4.3a](p4-03a-moved-banner.md)                  | The "moved" banner, built but switched off                          | 3.3, 4.2c                |
| 43e | [5.0](p5-00-neon-project-link.md)               | The Neon project, linked                                            | 4.2                      |
| 43f | [5.1a](p5-01a-database-plumbing.md)             | Database plumbing, proven without an account                        | 5.0                      |
| 43g | [5.1b](p5-01b-inline-the-seam.md)               | The seam moves into the entry (fixes 5.1a)                          | 5.1a                     |
| 43h | [5.2a](p5-02a-better-auth.md)                   | Better Auth, the allowlist, the test-only door                      | 5.1b                     |
| 43i | [5.2b](p5-02b-api-routing-and-rate-limit.md)    | The catch-all matched one segment                                   | 5.2a                     |
| 43j | [5.3a](p5-03a-sign-in-ui.md)                    | Sign-in UI, account route, a session for tests                      | 5.2b                     |
| 43k | [5.3b](p5-03b-hide-unavailable-sign-in.md)      | A button that could only fail                                       | 5.3a                     |
| 43l | [5.4a](p5-04a-response-headers.md)              | Response headers and a policy somebody ran                          | 5.3a                     |
| 43m | [5.5](p5-05-switch-to-neon-auth.md)             | Switch to Neon Auth, park the self-run server                       | 5.4a                     |
| 43n | [5.6](p5-06-allowlist-webhook.md)               | The allowlist, as a webhook                                         | 5.5                      |
| 43o | [5.8](p5-08-a-session-for-specs.md)             | How a spec holds a session                                          | 5.6                      |
| 43p | [5.7](p5-07-neon-auth-client.md)                | The client moves to Neon; the server goes                           | 5.8                      |
| 43q | [4.3b](p4-03b-deployment-probe.md)              | A probe that names the wall it hits                                 | 5.4                      |
| 43r | [5.9](p5-09-review-and-records.md)              | The review, and the records catch up                                | 5.4                      |
| 43s | [5.10](p5-10-dead-test-door.md)                 | Remove the dead test door (DEF-028)                                 | 5.9                      |
| T1  | [T.1](pt-01-test-strategy.md)                   | The test strategy in ISTQB terms                                    | 5.10                     |
| T2  | [T.2](pt-02-project-settings-hook.md)           | Project settings and the SessionStart hook                          | T.1                      |
| T3  | [T.3](pt-03-tdd-evidence-check.md)              | A CI check for TDD evidence                                         | T.2                      |
| T4  | [T.4](pt-04-rewrite-phase-1.md)                 | Rewrite the Phase 1 pages (parallel)                                | T.1                      |
| T5  | [T.5](pt-05-rewrite-phase-2a.md)                | Rewrite the Phase 2a pages (parallel)                               | T.1                      |
| T6  | [T.6](pt-06-rewrite-phase-2b.md)                | Rewrite the Phase 2b pages (parallel)                               | T.1                      |
| T7  | [T.7](pt-07-rewrite-phase-3.md)                 | Rewrite the Phase 3 pages (parallel)                                | T.1                      |
| T8  | [T.8](pt-08-rewrite-phase-4.md)                 | Rewrite the Phase 4 pages (parallel)                                | T.1                      |
| T9  | [T.9](pt-09-rewrite-phase-5.md)                 | Rewrite the Phase 5 pages (parallel)                                | T.1                      |
| T10 | [T.10](pt-10-phase-6-pages-and-lessons.md)      | Absorbed into 6.0 on 2026-11-15 (lessons rewrite still open)        | —                        |
| D31 | [DEF-031](def-031-tdd-evidence-merged-pages.md) | TDD check skips merged batch pages (DEF-031; parallel)              | T.3                      |
| 46  | [5.1](p5-01-neon-database-plumbing.md)          | Neon project + database plumbing (done as 5.1a, 5.1b)               | 4.4                      |
| 47  | [5.2](p5-02-better-auth-google-allowlist.md)    | Better Auth server (done as 5.2a, 5.2b; replaced by 5.5–5.7)        | 5.1                      |
| 48  | [5.3](p5-03-sign-in-ui-account-route.md)        | Sign-in UI + account route (done as 5.3a, 5.3b)                     | 5.2                      |
| 49  | [5.4](p5-04-security-review.md)                 | Security review I (merged 2026-09-17, after 5.7)                    | 5.3                      |
| 50  | [6.0](p6-00-record-server-first.md)             | Record server-first and rewrite the Phase 6 pages (docs)            | Step 0, 5.4              |
| 51  | [6.1](p6-01-documents-api.md)                   | Documents API (Neon migration on production before merge)           | 6.0                      |
| 52  | [6.4](p6-04-backup-menu.md)                     | The Backup menu (parallel with 6.1)                                 | 6.0                      |
| 53  | [6.2](p6-02-remote-store.md)                    | Remote mode in the store                                            | 6.1                      |
| 54  | [6.3](p6-03-move-local-data.md)                 | Move local data into the account, then clean localStorage           | 6.2                      |
| 55  | [6.5](p6-05-recovery-erasure.md)                | Recovery drills and erasure                                         | 6.3                      |
| 56  | [6.6](p6-06-security-closeout.md)               | Data-layer security check and close-out (run 2026-12-08; in review) | 6.5                      |
| 44  | [4.3](p4-03-cutover-to-vercel.md)               | Cutover to the new origin (moved behind 6.6 on 2026-11-15)          | 3.7, 4.2, 6.6            |
| 45  | [4.4](p4-04-retire-github-pages.md)             | Retire GitHub Pages                                                 | 4.3, the window end date |

## Phase gates

- **Phase 1 done:** `format:check`, `lint`, `typecheck` exit 0;
  `npx playwright test --repeat-each=3` exit 0 with only fixme-marked skips.
- **Phase 2a done:** full suite green against the deployed `/`; cutover PR
  contains only the three expected changes (rollback = one revert).
- **Phase 2b done:** suite + unit tests green; visual baselines committed;
  persistence contract test green (same three keys).
- **Phase 3 done — met on 2026-09-12.** DEF registry has zero open rows (or a
  recorded decision); corrupt-seed test shows recovery, not a dead page. It went
  from 17 open rows to one, DEF-027, found by 3.6's own accessibility checklist
  and deferred with a recorded decision. `storage-guards.spec.ts` seeds
  unreadable text and the app loads, says so, leaves the value untouched and
  keeps a copy under `.corrupt.backup`. The suite carries no `fixme` pins; it
  had nine.
- **Phase 4 done:** the live URL is the new origin; the teacher confirms her
  data there; the full suite is green against production; Vercel Support's
  answer (or the Pro decision) is recorded; GitHub Pages redirects or is
  retired.
- **Phase 5 done — met on 2026-09-17.** Sign-in works on production through
  Neon's Managed Better Auth; a non-allowlisted account is refused by the
  `user.before_create` webhook with this project's own message, observed
  end-to-end; the 5.4 checklist has a result per row; and no app data is stored
  on any server — `public` holds no tables. The phase changed shape midway: the
  self-run Better Auth server was replaced by Neon's, recorded in
  [5.5](p5-05-switch-to-neon-auth.md).
- **Phase T done:** testing.md Part 1 is the test strategy and the owner has
  rated the product risks; every batch page follows the
  [template](batch-template.md) with its facts unchanged (checked by script);
  a new session loads the ISTQB and TDD skills without being told; the
  `tdd-evidence` CI job fails a code batch with no red commit. **Override on
  2026-11-15:** this was an entry criterion for Phase 6. The owner moved Phase 6
  ahead of T.4 to T.9, so Phase 6 starts without it. T.4 to T.9 run later, in
  parallel, and T.10 is absorbed into 6.0.
- **Phase 6 done (rewritten on 2026-11-15 for server-first):**
  - RP-09's acceptance criteria 18 (a wiped profile restores by signing in), 19
    (the indicator does not advance offline), 21 (a second account cannot read
    the data) and 23 (a client with another schema version writes nothing) are
    green specs. AC 23 is met on the server by [6.1](p6-01-documents-api.md),
    test condition C5: the API refuses a `PUT` whose `schemaVersion` is not 1
    (owner decision, 2026-11-16);
  - the remote-mode check that no planner key reaches `localStorage` is a green
    spec;
  - the recovery drills are recorded, with dates;
  - no `TBD` in the context files lacks a date and an owner;
  - the teacher confirms the move in batch 4.3.

  **Status on 2026-12-08 (batch [6.6](p6-06-security-closeout.md)): not met.**
  Met: AC 18, 19 and 21 are green specs; the no-localStorage check is green;
  the drills are recorded (6.5); no `TBD` lacks a date and an owner. The two-user,
  body-limit and version-cap checks pass on a local build and on the preview
  (2026-12-08). The owner's five decisions of 2026-12-08 are carried out
  (Organization plugin off, `allow_localhost` off, origins at 3, Dependabot
  on). **Open:** rows 13, 14, 17 and 21 of the 5.4 checklist are partly or not
  run; a real owner Google sign-in on production is still owed; the owner
  deletes three branch-scoped Vercel variables after the merge; and the teacher
  confirms in 4.3.

  The old batch 6.1, which added a client-side version, was dropped. The server
  row carries `schema_version = 1`, and criterion 23 moved to the server.
