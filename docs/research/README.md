# Research programme — React migration, durable storage, functionality audit

Nine reports on the Group Lesson Planner, produced 2026-08-20, a tenth on 2026-09-09
(RP-10, the service evaluation that shaped plan Phases 4–6), an eleventh on 2026-10-17
(RP-11, a review of the docs, the test process and the AI setup), a twelfth on 2026-12-17
(RP-12, how to organise the data for lesson tracking), a thirteenth on 2026-12-19
(RP-13, testing an app that signs in with Google), two on 2026-12-31
(RP-14, a simpler flow for participants and lesson times, and RP-15, a redesign of the
whole app around a calendar), and three on 2027-01-01 (RP-16, the Account page, RP-17, the
three places, and RP-18, the calendar library).

Two more on 2027-01-02: RP-19, managing lessons the way a calendar does, and RP-20,
Apple's guidelines for apps and sites. RP-21, of the same day, is the audit of the app
against the numbered rules that came out of RP-20.

**Only the Markdown is committed, and it is the source of record.** Each report can also be
built as a standalone offline HTML file and an A4 PDF with page numbers, identical in
content — see "Building the HTML and PDF" below. Those two formats are generated artifacts
and are gitignored, so edit the `.md` and rebuild rather than editing them directly.

## Start here

**[RP-09 — Synthesis and execution roadmap](rp09-roadmap/rp09-roadmap.md)** is the one to
read first. Its section 1 is ten bullets of decisions, section 4 is the immediate-action
block, and section 9 carries 34 ready-to-run implementation prompts in priority order. The
other eight reports are its evidence base.

For the hosting, database and sign-in decision of 2026-09-09, read
**[RP-10 — Service evaluation](rp10-service-evaluation/rp10-service-evaluation.md)** — its
executive summary is the recommended stack, its §4 lists what it changes against RP-04 to
RP-09, and the three pages under it hold the vendor figures with access dates.

## The reports

| # | Report | What it settles | Pages |
|---|---|---|---|
| RP-01 | [Application inventory](rp01-app-inventory/rp01-app-inventory.md) | Feature inventory, data model, storage map, 26 defects, the observable surface usable as test anchors | 30 |
| RP-02 | [React migration strategy](rp02-react-migration/rp02-react-migration.md) | Test-first vs scaffold-first vs a third option, and the phased plan with rollback | 26 |
| RP-03 | [Test architecture](rp03-test-architecture/rp03-test-architecture.md) | Which test layers earn their cost, the locator policy that survives a rewrite, CI design | 38 |
| RP-04 | [Build tooling and deployment](rp04-build-deploy/rp04-build-deploy.md) | Vite and base-path config, Pages publishing, cutover and rollback checklists | 41 |
| RP-05 | [Durable storage](rp05-durable-storage/rp05-durable-storage.md) | Why the data was lost, the candidate comparison, the primary store and its fallback | 32 |
| RP-06 | [Authentication and data protection](rp06-auth-gdpr/rp06-auth-gdpr.md) | Sign-in choice, what protects a public client, data classification, GDPR posture | 34 |
| RP-07 | [Data migration, backup and recovery](rp07-data-migration-recovery/rp07-data-migration-recovery.md) | Schema versioning, one-time import, backup design, restore drill, residual failure modes | 32 |
| RP-08 | [Functionality, UX and accessibility](rp08-ux-a11y-audit/rp08-ux-a11y-audit.md) | Capability coverage, UX and WCAG findings, mobile and scale behaviour, improvement backlog | 28 |
| RP-09 | [Synthesis and roadmap](rp09-roadmap/rp09-roadmap.md) | 20 resolved conflicts, the sequenced roadmap, the consolidated quick-win backlog | 61 |
| RP-10 | [Service evaluation: hosting, database, sign-in](rp10-service-evaluation/rp10-service-evaluation.md) | Vercel vs Netlify, Cloudflare, Render, staying on Pages; Neon vs Supabase, Turso, PlanetScale, plain Postgres, D1, Firestore; Better Auth vs Auth.js, Clerk, Auth0, Supabase Auth, Firebase Auth, Cloudflare Access, Neon Auth; the recommended stack, what changes against RP-04–RP-09, and the plan rework into Phases 4–6 | — (markdown wiki, four pages) |
| RP-11 | [Review: docs, test process, AI setup](rp11-docs-process-review/rp11-docs-process-review.md) | Whether development is test-first, which records are stale or false after the switch to Neon Auth, whether the MCP servers and skills work, and which sentences are too hard for B2 readers | — (markdown wiki, five pages) |
| RP-12 | [How to organise the data: documents, tables or NoSQL](rp12-data-modeling/rp12-data-modeling.md) | Whether lesson tracking should use a NoSQL database, why lessons need one record each, and the sources behind the data modelling rules | — (markdown, one page) |
| RP-13 | [Testing apps with Google sign-in](rp13-google-sign-in-testing/rp13-google-sign-in-testing.md) | Whether a session signed in by hand can drive checks on production, and what other products do instead | — (markdown, one page) |
| RP-14 | [Setting up groups and lesson times: a simpler flow](rp14-ux-lesson-times-setup.md) | How lesson products, calendars, schedulers and design guides handle weekly times, and ranked proposals to simplify the screens of batch 8.7 | — (markdown, one page) |
| RP-15 | [A redesign of the whole app around a calendar](rp15-app-redesign/rp15-app-redesign.md) | Whether Google Calendar can be the main page (an embed cannot), who should hold the lessons, which calendar library fits, where every feature and default goes, and what the owner chose | — (markdown wiki, nine pages) |
| RP-16 | [The Account page: defaults, files and deleting](rp16-account-defaults.md) | How products explain a changed default, where backup, import and deleting go in the settings, and how **Clear All Data** asks | — (markdown, one page) |
| RP-17 | [Three places, a list with one main action, and old links](rp17-three-places.md) | How many places a bar holds and where it stands, what a row with one main action looks like, and what Back and an old link must do when a dialog becomes a page | — (markdown, one page) |
| RP-18 | [The calendar library under our security policy](rp18-calendar-library.md) | Whether FullCalendar 7 works under the security policy, its size, its keyboard use, and seven limits with what the app does about each | — (markdown, one page) |
| RP-19 | [Managing lessons the way a calendar does](rp19-calendar-like-lessons.md) | How calendars and lesson products change one event or also the later ones, find a free time, warn about two events at once and handle participants, and why we need no repeating rule | — (markdown, one page) |
| RP-20 | [Apple's guidelines for apps and sites](rp20-apple-guidelines/rp20-apple-guidelines.md) | How a dialog is left, what the keyboard of an iPhone covers, Apple's sizes beside those of WCAG, Apple's Calendar, the limits of Safari, and the App Store in short. Its result is the numbered rules `UI-1` to `UI-38` | — (markdown, a hub and nine pages) |
| RP-21 | [The app against the numbered UI rules](rp21-ui-rules-audit/rp21-ui-rules-audit.md) | Every screen and workflow against `UI-1` to `UI-38`, at five sizes and in two engines: a table with each rule, 25 findings with numbers, their tickets, and what needs a real phone | — (markdown, a hub and four pages) |

Totals for RP-01 to RP-09: about 136,000 words, 142 tables, 246 cited sources each with an
access date, and 34 deduplicated implementation prompts. RP-10 adds about 15,000 words
across four pages and 277 cited sources, each with the access date 2026-09-09.

## Conventions used throughout

- RP-13 links its sources in the text and records no access date per source.
- Any figure that could not be verified against a primary source is labelled `TBD` with the
  action that would resolve it. Nothing is estimated.
- Findings distinguish **runtime-verified** (observed in a browser), **statically read**, and
  **inference**.
- Code locations are cited as `index.html:LINE`. These resolve against the **deployed and
  committed** file, which is 1,473 lines. A diverged uncommitted copy of 1,491 lines exists
  in the developer's working checkout; line numbers do not match it. Note that the roadmap's
  step R3 lands that diverged copy — the moment it does, every citation in every report
  shifts by up to 18 lines. R3 therefore carries a re-verification task, and RP-09 §9 opens
  with a standing warning to check line numbers before pasting any prompt.
- The accessibility audit was requested against WCAG 2.1 AA. RP-08 reports against 2.1;
  RP-09 retargets the project to **WCAG 2.2 AA** and says so in its section 2. The practical
  difference is target size: 2.2 adds SC 2.5.8 at Level AA (24x24 CSS px), which the app
  passes, while 2.1's only target-size criterion is SC 2.5.5 at Level AAA (44x44), which it
  fails and which is out of scope at AA. Read any target-size verdict with its version.
- The teacher's personal payment identifiers, hardcoded in the app's default template, are
  never reproduced in these reports — only cited by line reference. A verification gate
  enforces this.
- RP-10 is a small wiki — a hub and three pages — and markdown only. The build and verify
  tools below are single-file, so they are not run on it; it follows the same conventions
  (figures quoted as stated, `TBD` where a page was silent, a Sources table per page with
  URL and access date, no personal data) and says so in its metadata. Vendor pricing and
  limits change often: every RP-10 figure is current-as-of 2026-09-09.

## Building the HTML and PDF

Neither format is committed. Build one when you want it:

```bash
cd docs/research/tools
npm ci
node build-report.js ../rp09-roadmap/rp09-roadmap.md
```

That writes the `.html` and `.pdf` next to the `.md`. Rendering uses `marked` for HTML and
`playwright-core` for the PDF, at pinned versions. On a machine with no cached browser, run
`npx playwright-core install chromium` first, or set `PW_EXEC` to any Chromium or Chrome
binary.

## Verifying a report

Build the report first — the gate checks all three formats, so it fails on a fresh clone
where only the Markdown exists.

```bash
./docs/research/tools/verify-report.sh docs/research/rp09-roadmap/rp09-roadmap.md
```

Checks that all three formats exist, that the HTML is fully self-contained, that its
structure matches the Markdown, that every source row carries a bare resolvable URL and an
access date, that each quick-win prompt has all five required parts, and that no personal
data from `index.html` is reproduced. It exits non-zero on failure and prints figures that
need a human check.

Visual PDF inspection — page-number footers, unclipped tables — needs poppler
(`brew install poppler`), then `pdftoppm -png -r 80 -f 1 -l 1 <pdf> <prefix>`.
