# Testing — test strategy and test automation rules

Decisions about how this project tests. Referenced from
[CLAUDE.md](../../CLAUDE.md). Background:
[RP-03 test architecture](../../docs/research/rp03-test-architecture/rp03-test-architecture.md)
(2026-08-20; partly out of date) and the
[RP-11 review](../../docs/research/rp11-docs-process-review/tdd-verdict.md)
(2026-10-17), which led to Part 1.

**Two parts.** [Part 1](#part-1--test-strategy) is the test strategy: what we
test, at which test level, with which test technique, and when a batch is done.
[Part 2](#part-2--test-automation-rules) holds the rules for building and
running the tests. Many files point to rules in Part 2, so a rule stays in this
file when it is reworded.

**Terms.** Part 1 uses the terms of the ISTQB (International Software Testing
Qualifications Board): the Certified Tester Foundation Level (CTFL) v4.0.1, the
Advanced Level Test Analyst (CTAL-TA) v4.0, and the ISTQB Glossary 4.8.1. A
term is written as the glossary writes it, with one meaning only.

**Which skills to load, and when:** CLAUDE.md, "How we test and build", and
[agentic-setup.md](agentic-setup.md).

## Part 1 — Test strategy

Decided on 2026-10-17 (batch [T.1](../../docs/plan/pt-01-test-strategy.md)),
with the owner's choices recorded in
[RP-11](../../docs/research/rp11-docs-process-review/rp11-docs-process-review.md#what-happens-next).
The owner is the maintainer; the teacher is the app's one user.

### 1.1 Test objectives

1. **Find defects before the teacher meets them.** Her data lives in one
   browser. A defect that loses data or shows a wrong amount of money is the
   worst failure this app can have.
2. **Verify** that each batch meets its acceptance criteria. The owner and the
   teacher **validate** that the app still does what she needs.
3. **Keep regression risk low.** Every merge to `main` deploys to her.
4. **Leave evidence a reader can check**: commands, commit SHAs and counts on
   the batch page, never "it works".

### 1.2 Test levels

Name the test level and the test type of each test condition separately, in the
batch page's test conditions table (for example "system testing,
non-functional: accessibility").

| Test level                    | Test object here                                                       | Tool and files                                      |
| ----------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------- |
| Component testing             | One pure module (`schedule.ts`, `csv.ts`, `message.ts`, …)             | Vitest, `app/src/*.test.ts`                         |
| Component testing             | The compiled API entry, built the way Vercel builds it                 | Vitest, `api/deployed-entry.test.ts` (first block)  |
| Component integration testing | The Hono app with its handlers and an in-process database              | Vitest, `api/*.test.ts`, on PGlite                  |
| System testing                | The built app and the local API, in a browser and over HTTP            | Playwright, `e2e/features/*.spec.ts`                |
| System integration testing    | Our deployed function with Neon Auth, Neon Postgres, Google and Vercel | A person, on production; recorded on the batch page |
| Acceptance testing            | The owner's checklists, and the teacher's own use                      | A person; recorded on the batch page                |

- **Signed-in checks on production** are done in the built-in browser pane of
  the Claude desktop app. The owner signs in with Google there by hand, and a
  session then clicks and reads in that pane (first used on 2026-12-21,
  [#131](https://github.com/denysLystopadskyy/lesson-planner/issues/131)). These are checks that a session performs, not test
  scripts in the repository. Every write needs the owner's word for that step.
  The teacher's account stays with the teacher. A browser that Playwright
  started is no way in: on 2026-12-21 Google refused a sign-in typed by the
  owner into one (research:
  [RP-13](../../docs/research/rp13-google-sign-in-testing/rp13-google-sign-in-testing.md)).
- **`api/deployed-entry.test.ts` has two blocks.** The first compiles the entry
  and runs the build output, so its test object is one component: component
  testing. The second reads the entry's source and resolves each import, which
  is static analysis.
- There are **no component tests of React components** (no React Testing
  Library). RP-03 proposed them and they were never built. The behaviour of the
  user interface is tested at system level.
- **System integration testing is manual and small.**
  - A spec cannot sign in with Google
    ([Part 2 §2.9](#29-the-api-and-sign-in-in-tests)), so a person checks real
    Google sign-in on production.
  - Running the full suite against production triggers Vercel's DDoS
    protection ([deployment.md](deployment.md)).
  - Examples: batch [5.6](../../docs/plan/p5-06-allowlist-webhook.md) "Proven
    against a real Neon call", and the probe from batch
    [4.3b](../../docs/plan/p4-03b-deployment-probe.md).

### 1.3 Test types, change-related testing and static testing

**The four test types** (CTFL §2.2.2). Each one can be used at every test level.

- **Functional testing** — what the app does. At every level.
- **Non-functional testing** — how well it does it:
  - accessibility: axe scans in specs tagged `@a11y`, and the manual WCAG 2.2 AA
    checklist of batch [3.6](../../docs/plan/p3-06-a11y-verification.md);
  - visual layout: three kinds of check ([§2.6](#26-snapshots-and-layout-checks));
  - security: `response-headers.spec.ts` (the headers, and the
    Content-Security-Policy blocking an injected script), and the batch
    [5.4](../../docs/plan/p5-04-security-review.md) review checklist;
  - colour contrast: `contrast.test.ts` checks every colour token pair in
    `styles.css`. A token in no checked pair fails the suite, unless it has a
    written exemption; the guard compares names, because a token by meaning has
    the value of a base colour. Since batch 10.1 it also compares each ratio with the one
    that the design system records;
  - the look of the controls: `look-of-controls.spec.ts` measures 12 screens at
    375 and at 1280 pixels (buttons and fields of 44 pixels, no text under 13,
    nothing sideways, no button of the header or of Account on two lines) and reads the states of a button and a field. On
    a phone it also holds the place of the first group and the two lines of the header. It does not
    measure the days of the calendar, which are no buttons, and not the sign-in
    screen, the conflict dialog and the dialog that deletes the account. `design-tokens.test.ts` lets a
    stylesheet use only names that exist and no colour of its own.
    `fonts.test.ts` reads the CSS that Vite writes: every font is the app's own
    file.
  - There is **no performance testing** of the app. The suite has a runtime
    budget ([§2.11](#211-budgets-and-pointers)), and batch 5.7 recorded the
    bundle size.
- **Black-box testing** — tests derived from the specification, not the code.
  Most tests here are black-box; the techniques are in
  [§1.4](#14-test-techniques).
- **White-box testing** — tests derived from the code. No code coverage is
  measured. In this project "coverage" means the coverage items of a black-box
  or experience-based technique (§1.4), and the batch page names them.

**Change-related testing** (CTFL §2.2.3) is not a test type. It is testing after
a change:

- **confirmation testing** — after a defect fix, run the test for the known
  defect without its `test.fixme` flag; it passes ([§1.7](#17-defect-management));
- **regression testing** — the full unit and Playwright suites run in CI on
  every pull request, with `failOnFlakyTests` on. Impact analysis on the batch
  page says what else the change could break.

**Static testing** (CTFL chapter 3) finds defects without running the code:

- static analysis: ESLint, the three typechecks, Prettier, `npm run check:pii`,
  and the import check in `api/deployed-entry.test.ts`;
- reviews: the pull request review, and the owner's review of plan pages. A
  review can find a defect in the test basis before any code exists. Record it
  on the page that will fix it.

### 1.4 Test techniques

Choose the technique from the test basis. When one technique leaves gaps,
combine two. Use stronger coverage when the product risk is high
([§1.8](#18-product-risks)).

| When the test basis shows…                                    | Technique                | Coverage items                                   | Example here                                                 |
| ------------------------------------------------------------- | ------------------------ | ------------------------------------------------ | ------------------------------------------------------------ |
| Groups of values that behave the same (names, routes, files)  | Equivalence partitioning | Valid and invalid partitions                     | `group-name-partitions.spec.ts`, `route.test.ts`             |
| Ordered values with limits (price, year, day, month length)   | Boundary value analysis  | Boundary values (2-value; 3-value for high risk) | `group-price-boundaries.spec.ts`, `schedule.test.ts`         |
| An outcome that depends on a combination of conditions        | Decision table testing   | Feasible decision rules (columns)                | `pricing-decision-table.spec.ts`, `group-form-exits.spec.ts` |
| Behaviour that depends on earlier events                      | State transition testing | Valid transitions (0-switch); more for high risk | `calendar-edit-transitions.spec.ts`, `sign-in.spec.ts`       |
| A user journey with a main path and other paths               | Scenario-based testing   | Main scenario, extensions, exceptions            | `backup-round-trip.spec.ts`                                  |
| Stored entities that are created, read, changed and deleted   | CRUD testing             | Cells of the CRUD matrix                         | `group-regressions.spec.ts`                                  |
| Rules that repeat across the app (accessibility, contracts)   | Checklist-based testing  | Checklist items                                  | `a11y.spec.ts`                                               |
| Weak spots known from experience (CSV quotes, locale numbers) | Error guessing           | Listed failures                                  | `message.test.ts`, `csv-import-safety.spec.ts`               |

The first six are black-box techniques. The last two are experience-based
techniques. Short meanings:

- **Boundary value analysis (BVA):** test the smallest and largest value of
  each ordered partition. 2-value BVA tests the boundary and its neighbour
  outside; 3-value BVA also tests the neighbour inside.
- **Decision rule:** one column of a decision table — one combination of
  conditions and its outcome.
- **0-switch coverage:** every valid transition between two states is tested at
  least once. "All transitions" adds the invalid ones.
- **CRUD:** create, read, update, delete.
- **Defect masking:** one defect hides another, so a test passes or fails for
  the wrong reason.

Rules:

- **Write the technique name in the `describe` title** of every coverage group.
  This applies to API tests too; on 2026-10-17 `db-seam`, `deployed-entry` and
  `one-function` named none (RP-11).
  - A guard spec that checks a frozen contract is not a coverage group.
    `testid-contract.spec.ts` says so in its header and names no technique.
- **Put one invalid value in a test case**, to avoid defect masking.
- **The batch page lists the coverage items** before the tests are written.
  Coverage = covered coverage items ÷ identified coverage items. Report it as a
  number, such as "12 / 12".

### 1.5 How we develop: TDD and BDD

**New code and refactors follow test-driven development (TDD).** Write the test
first and see it fail for the stated reason (red). Write the smallest code that
makes it pass (green). Then improve the code while the tests stay green
(refactor).

**The red commit rule** (from 2026-10-17). A code batch branch keeps at least
two commits:

1. `Red: <test condition>` — the new or changed tests only. Run them; they fail
   for the reason the test states.
2. `Green: <what changed>` — the code that makes them pass. An optional
   `Refactor:` commit may follow.

This replaces the earlier habit of one commit per batch branch. The pull request
is still squash-merged. GitHub keeps the pull request's own commits under
`refs/pull/<n>/head`, so anyone can run the red commit again later.

A rebase rewrites the branch's commits, so it changes the Red and Green SHAs.
After a rebase, update the TDD log. A merge of the base branch into the branch
keeps the SHAs.

**A new module in the red commit.** "Cannot find module" is not a failure for
the stated reason. So the red commit may add the new module as a stub: its
exported names and types, each function throwing `new Error("not implemented")`.
The test then fails on its own assertion or on that error, and the TDD log
records it.

**The TDD log on the batch page** records:

- the red commit SHA;
- the command that was run;
- the failure message, one to three lines;
- the green commit SHA.

Write each of them in a code span (backticks), because the CI check reads them
from there. Write a `|` inside a message as `\|`. A batch with more than one
red-green cycle has one Red row per red commit.

**The `tdd-evidence` CI job checks the log** (from batch T.3). It runs
`scripts/check-tdd-evidence.mjs` on every pull request:

- It passes when no production code changed. Production code is every file
  under `app/`, `api/`, `db/`, `scripts/`, `server/` and `shared/` (the last two
  since batch 7.4), except tests, `*.config.*` files,
  JSON, Markdown and the generated `db/migrations/`.
- Otherwise it reads the TDD log of each batch page that the pull request
  changed. A batch page is `docs/plan/p<phase>-<n>-<name>.md`, or
  `docs/plan/def-<number>-<name>.md` for the follow-up batch of a defect. A pull
  request that changes production code and no batch page fails.
- **It runs only the Red rows of the branch's own commits** (DEF-031, owner
  decision of 2026-11-16). It places each Red row:
  - _on the branch_: the commit is on the branch and not on the base. The job
    runs it.
  - _on the base_: the commit is an ancestor of the base, or the same page at
    the base commit already lists the same SHA. The batch was merged, so the job
    **skips** the row and reports it as skipped, not as failed. The second
    condition is needed because every pull request is squash-merged: the Red
    commits of a merged batch are never on the base, and only its page records
    them. A branch cannot change the page at the base commit.
    Commit names are compared as full SHAs when git knows them, and as the
    same string when it does not. A prefix is never a match.
  - _on neither_: the job fails and names the row.
- A page whose Red rows are all on the base has **no Red row of its own**, and
  it follows the rules for a page with no Red row: a named exception below
  applies, otherwise the job fails. Editing a merged page is no evidence for
  new production code. A pull request that edits a merged page and also changes
  production code needs a batch page with a Red row of its own.
- For each Red row on the branch, it checks out the red commit in a temporary
  worktree, runs `npm ci` and the stated command, and expects a non-zero exit
  with the stated message in the output. Then it runs the same command at the
  head commit and expects exit 0.
- The command must start with `npm run test:unit`, `npm run test:e2e`,
  `npx vitest run` or `npx playwright test`, and use plain words only: no
  quotes and no shell characters. It runs without a shell.
- "Cannot find module" is never an accepted failure message.
- "docs only" or "configuration only" fails when production code changed.
  "dead-code deletion" and "tests for existing behaviour" pass with a note: the
  check cannot verify them, so the owner reviews them.

The job is not a required check on `main`: since 2026-12-21 only `checks` is
(owner: "Checks only",
[#101](https://github.com/denysLystopadskyy/lesson-planner/issues/101)). It
runs on every pull request, and its result is read before a merge. It does not prove that the test checks the right thing; a review of the test still does that.

**Named exceptions.** When no test can fail first, the TDD log names one of the
exceptions below. They are the owner's answer given in advance, so where
`superpowers:test-driven-development` says "ask your human partner", this list
decides. The owner reviews the named exception in the pull request. When a pull
request merges without the owner, the exception stays on the page and in the
pull request for a later review.

- **docs only** — no code changed;
- **configuration only** — for example `vercel.json` or a workflow; the batch
  page says how the change was checked instead;
- **dead-code deletion** — the code is read by nothing; the evidence is the
  search that shows it, and the full suites as regression testing;
- **tests for existing behaviour** — tests written for code that already exists,
  before a refactor. They must be shown to detect a defect: put a defect in on
  purpose and record which tests fail (fault seeding, [§1.7](#17-defect-management)).

- **Characterization tests** (owner decision, 2026-11-29) — tests for behaviour
  that already exists, which cannot fail first. Unlike the exceptions above, it
  is allowed **beside Red rows** on the same page. Each such test must be proven
  by a seeded fault that makes it fail, and the batch page names that fault.
  The commit uses the prefix `Test:` and has no Red row. The `tdd-evidence`
  job reads only the TDD log, so it needs no change: it does not read commit
  prefixes, and a page with Red rows is judged by those rows.

**A revert is not covered by any exception (2026-12-21).** A revert of a
merged batch changes production code and may delete that batch's page. The
`tdd-evidence` job leaves a deleted page out, so it sees no page of the pull
request (rule R2) or only a merged batch's rows (rule R9), and it fails. This
is read from `scripts/check-tdd-evidence.mjs` and not run. No new exception is
invented. **Decided by the owner on 2026-12-21, in chat: "Checks only":** the
job is not a required check, so a revert whose `checks` job is green can merge
(see [deployment.md](deployment.md)).

**A TDD log row whose tests were taken out of the tree** (recorded
2026-12-31; first used on the
[8.6b page](../../docs/plan/p8-06b-the-switch.md)). Sometimes a batch commits a
change Red first and then takes the change out before it merges.

- Keep the rows, so that the log shows what happened. Write the first cell as
  `Red, taken out`, `Green, taken out` or `Test, taken out`.
- Add one `Revert` row with the commit that took the change out.
- A note under the log says why, and where the rows were checked while their
  code was in the tree.
- **Why:** the check script reads only the rows whose first cell is exactly
  `Red` or `Green`. A Red row left in that form would be run at its commit and
  again at the head, and could report a change from red to green that is not in
  the tree. The script has no form for such a row and was not changed.
- Never use this form for a change that is still in the tree. The page still
  needs a Red row of its own or a named exception.

**TBD for the owner: a comment-only change to production code** (owner: owner;
raised 2026-10-17; needed by: the next batch that has only a comment change).
None of the
four exceptions covers it. It is not "docs only", because a production file
changes, and it is not dead code. So the `tdd-evidence` job fails it. Until the
owner decides, make such a change in a batch that changes the same file with a
red commit anyway. (Found in batch T.3: T.10's two comment fixes in `app/src/`
moved to 6.1 for this reason; on 2026-11-15 they moved on to 6.2, because old 6.1 was dropped.)

**A fake check is forbidden** (CLAUDE.md). A fake check only asserts that a
string is present or absent — in a source file or on a batch page — with no
parsing, resolving or running. The import check in `api/deployed-entry.test.ts`
parses and resolves each import, so it is not a fake check.

**BDD.** We write acceptance criteria before the code — acceptance test-driven
development (ATDD) — in the Given / When / Then form of behavior-driven
development (BDD).

- The spec repeats them as `// Given`, `// When`, `// Then` comments.
- The spec file is named after a user scenario (for example
  `schedule-editing.spec.ts`).
- On 2026-10-17, 14 of 38 specs had no such comments (RP-11). Add them when a
  spec is changed for another reason.

**A spec that drives the user interface uses the Screenplay layer**
(`actor.attemptsTo(…)`). A spec that only calls HTTP, such as
`api-health.spec.ts`, does not need it.

### 1.6 Entry criteria and exit criteria

The batch page template is [batch-template.md](../../docs/plan/batch-template.md).

**Decided on 2026-12-09 (owner, in chat) — a closed page is short.** The
template is for a new or open batch. When a batch closes, its page becomes a
short page of about 15–40 lines: a status line with the merge date, the pull
request and the commit that holds the full text; the goal; what landed; links to
the decisions; the DEF ids and lesson numbers; the TDD log rows, kept as they
are; and anything still open, which also goes to the hub's Open items. Never
drop a fact that another record cites. The old plan to rewrite every closed
page to the template (batches T.4 to T.9) is **superseded** by this rule.

**Entry criteria for a batch:**

- every batch it depends on is merged;
- its test basis is written down on the page;
- it can meet its own exit criteria with only what it ships (the CLAUDE.md
  rule). If it cannot, move the file or move the criterion, and record which;
- for a UI element that it adds or changes, the research and the owner's approval
  of the demo are on the page before any screen code is written
  ([ui-design.md](ui-design.md)).

**Exit criteria for a batch** (all must hold before merge):

- `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
  `check:pii`, `test:unit` and `test:e2e` exit 0, in CI;
- every coverage item on the page is covered by a passing test;
- the TDD log is complete: a red commit, or a named exception;
- every new anomaly has a DEF row or a written explanation on the page;
- for a UI element that the batch adds or changes, the page names the UI rules that apply
  (`UI-1` and up) and the result of each check, at the sizes of
  [ui-design.md](ui-design.md#the-numbered-rules-2027-01-02) and in the low window of 375 × 300.
  This counts for a batch page that is opened after 2027-01-02, so not for batch 10.4;
- the acceptance criteria hold.

**Acceptance criteria and exit criteria are different things.** Acceptance
criteria describe behaviour a user can observe, in Given / When / Then.
Commands that must exit 0 and test counts are exit criteria. Older pages mix
them under one heading.

**A phase gate on the [plan hub](../../docs/plan/README.md) is a quality gate**:
the milestone where the phase's exit criteria decide whether the next phase
starts.

**Stopping with a known risk** is allowed only when the owner accepts it on the
batch page.

### 1.7 Defect management

**Words.** A person makes an **error**. The error leaves a **defect** in code or
in a document. When the code runs, the defect can cause a **failure**. An
**anomaly** is anything unexpected whose cause is not known yet. Analysis turns
it into a defect, a false-positive result, or a change request.

**The [DEF registry](../../docs/plan/def-registry.md) holds the defect reports.**
From batch T.1 each row also has:

- **Severity** — how much the defect affects the app:
  - **high**: data is lost or changed, a wrong amount of money is shown, or a
    person who is not allowed can sign in;
  - **medium**: a feature does not work, or a WCAG 2.2 AA criterion fails, but
    data is safe;
  - **low**: a cosmetic problem, or a wrong record in the documentation.
- **Priority** — how soon to fix it: **high** = the next batch; **medium** =
  within the current phase; **low** = when convenient.

Rows from before T.1 say "not recorded" in both columns. Never invent a value.

**A known defect gets a test that describes the desired behaviour**, marked
`test.fixme(true, 'DEF-xxx: <short reason>')`. Such a test never asserts the
defect as the expected result. Two cases differ:

- **When no test can describe the defect** (a record, a missing control, a
  colour that is only measured), the DEF row says why.
- **A component test under an e2e pin** asserts what the function does today,
  with a comment that names the DEF and the batch that fixes it
  ([§2.8](#28-known-defects-and-guard-specs)). The e2e spec holds the desired
  behaviour; the component test shows the fixing batch which assertion must
  change.

**Confirmation testing:** the batch that fixes the defect removes the
`test.fixme` flag in the same pull request as the fix, runs the test, and it
passes.

**Fault seeding:** put a defect into the code on purpose and record which tests
fail. The ISTQB Glossary also uses fault seeding to estimate how many defects
remain; here it is used only to show that a test can find a defect. Older pages
call this a "Break → Result" table. Use it for high-risk test conditions and for
tests written after the code.

### 1.8 Product risks

A risk level decides how strong the tests must be. Risk level = likelihood ×
impact, each rated 1 (low) to 3 (high).

| ID  | Product risk                                                                                       | Likelihood | Impact | Risk level | What testing does                                                                              |
| --- | -------------------------------------------------------------------------------------------------- | ---------- | ------ | ---------- | ---------------------------------------------------------------------------------------------- |
| R1  | The payment message shows a wrong total, price or month                                            | TBD        | TBD    | TBD        | Decision table testing on the price; BVA on totals; a golden message                           |
| R2  | A month has the wrong lesson dates or count (month ends, leap years, weekday)                      | TBD        | TBD    | TBD        | BVA on dates; EP on weekdays; component tests in `schedule.test.ts`                            |
| R3  | An import, a restore or a CSV file loses or corrupts her data                                      | 2–3        | 3      | 6–9 high   | Error guessing; scenario-based round trips; nothing applied partly                             |
| R4  | A refused or broken storage write is not reported, so an edit is lost                              | 2–3        | 3      | 6–9 high   | EP on storage states; state transition testing on recovery                                     |
| R5  | A person who is not on the allowlist signs in                                                      | TBD        | TBD    | TBD        | Decision table testing on the webhook; fault seeding; a real Neon call                         |
| R6  | From Phase 6: another account can read her data on the server                                      | 2–3        | 3      | 6–9 high   | Planned in batch 6.1; RP-09 acceptance criterion 21                                            |
| R7  | A layout change hides or moves a control                                                           | TBD        | TBD    | TBD        | Accessibility snapshots, geometry and pixel checks (§2.6)                                      |
| R8  | Moving her data loses or doubles it, or deletes the local copy before the server copy is confirmed | 2–3        | 3      | 6–9 high   | Batch 6.3: clear only after a verified read-back; fault seeding; a person checks on production |

EP is equivalence partitioning; BVA is boundary value analysis.

**R15 was added on 2026-12-18** (batch 8.2): a stored value that breaks a new
limit blocks every save. The lesson tracking design proposes it as high. Its
likelihood and impact are not rated by the owner (TBD). Testing: decision table
on stored and new values, one full path in the browser, and fault seeding.

**How much the app is used** (the owner, 2026-12-22). One user, about once a
month, for the payment message. More often is expected once the week view with
the earned amounts is live. This is the likelihood behind the low priority of
DEF-068 and of [#166](https://github.com/denysLystopadskyy/lesson-planner/issues/166) (block the screen during a whole-planner
operation). **Rate both again when that view is live.**

**Owner rating, 2026-11-15:** R3, R4, R6 and R8 are **high** (likelihood 2 or
3, impact 3, so the level is 6 to 9). The owner gave the level, not a split of
likelihood between 2 and 3. For high risks, use the strong coverage below:
3-value BVA, all transitions, a fault seeding table, and a person checks on
production. **R1, R2, R5 and R7 are still TBD** (owner: owner; raised
2026-10-17; no due date recorded): until the owner rates them,
treat them as medium. R5's measures were already applied as for a high risk, in
batch 5.6.

**R8 was added on 2026-11-15** with server-first: the one step that can delete
her data is the clean-up of `localStorage` after the move. The rule that
answers it is in
[storage-data-contract.md](storage-data-contract.md): clear only after the
upload is read back and the fingerprints match.

**How the risk level sets the coverage:**

- **6–9 (high):**
  - 3-value BVA;
  - all transitions in state transition testing;
  - a fault seeding table on the batch page;
  - for a deployed system, a person also checks the result on production.
- **3–4 (medium):** 2-value BVA; valid transitions (0-switch); one test case
  per partition and per decision rule.
- **1–2 (low):** one test case per valid partition.

### 1.9 Test data, test environment and test oracle

- **Test data** is synthetic test data from `@faker-js/faker`, seeded from the
  test title ([§2.3](#23-test-data-and-state)). A spec that renders a payment
  message seeds its own template, because the real payment identifiers are in
  git history (CLAUDE.md, the personal data rule).
- **Test environments:**
  - local: `npm run serve` on `http://localhost:4173`, the API on PGlite;
  - CI: the Playwright container pinned by digest, with the Linux pixel
    baselines;
  - production: Vercel (`fra1`) and Neon (Frankfurt), used only by a person for
    system integration testing and acceptance testing.
- **Test oracles** — where the expected result comes from:
  - the acceptance criteria on the batch page;
  - the frozen contracts: the testid list, the storage contract, accessibility
    snapshots and pixel baselines;
  - for pure functions, values worked out by hand and written in the test;
  - when there is no oracle (a new layout), a person looks once, and that result
    becomes the baseline.

### 1.10 House words and ISTQB terms

Older pages use house words. Read them as the ISTQB terms below. New pages use
the ISTQB term.

| House word                                | ISTQB term                                                     |
| ----------------------------------------- | -------------------------------------------------------------- |
| pin, pinned                               | a test case for a known defect, marked `test.fixme`            |
| unpin, "remove the flag"                  | confirmation testing: remove the flag, then run the test       |
| gate (on a batch page), acceptance gate   | exit criteria                                                  |
| phase gate                                | quality gate                                                   |
| prove, proof, proven                      | test result, evidence                                          |
| Depends on                                | entry criteria                                                 |
| Deployable: yes                           | an exit criterion: the live site still serves correctly        |
| "Break → Result" table, mutation-verified | fault seeding                                                  |
| "Layout is checked at three levels"       | three kinds of layout check (not the ISTQB term _test level_)  |
| unit test                                 | component testing (or component integration testing in `api/`) |
| e2e spec                                  | system testing                                                 |
| bug                                       | defect (in the code), or failure (seen when it runs)           |
| flaky                                     | an anomaly: a test result that changes without a code change   |

## Part 2 — Test automation rules

How the tests are built and run. Each rule names the batch that decided it.

### 2.1 Tools and suite structure

- **Playwright with TypeScript for system testing; Vitest for component
  testing** of the pure modules (batch 2b.1) and component integration testing
  of the API (batch 4.2).
- **We adopted the existing scaffold** from the developer's working copy:
  `playwright.config.ts`, `e2e/features/` specs, `e2e/ui/` page objects,
  fixtures, and the Screenplay layer. **The Screenplay layer stays** (user
  decision, 2026-08-20).
- **Why Vitest for the pure modules** (batch 2b.1): the TDD rule. `csv.ts`,
  `schedule.ts`, `message.ts`, `format.ts` and `storage.ts` are pure functions.
  Checking in a browser that a leap-year February has 29 days is so slow that
  nobody would write the hundredth case. `npm run test:unit` runs them in the
  `node` environment. `app/vite.config.ts` collects only `app/src/**/*.test.ts`,
  so the wrong runner can never pick up a Playwright spec.
- **Unit tests are three Vitest projects under one command** (batch 4.2; the
  third from batch T.3). The root `vitest.config.ts` names them:
  `app/vite.config.ts` for the pure modules, `api/vitest.config.ts` for the
  backend, and `scripts/vitest.config.mjs` for the scripts. `npm run test:unit`
  runs `vitest run` with no `--config`, so batch T.3 added the third project as
  one line there, not as a new command. The scripts and their tests are plain
  JavaScript; `typecheck:api` checks them through JSDoc, and ESLint ignores
  `scripts/`.
  - **Why two projects, not one root `include`:** the app's config is rooted at
    `app/` and pins `pool: "forks"`, so that `message.test.ts` can change the
    process time zone. One shared config would have to repeat that setting,
    and a repeated setting can get out of step with its reason.
- **Property-based tests use [fast-check](https://fast-check.dev/)** (batch
  8.3, a devDependency pinned at `4.11.1`). The round trip of the planner
  conversion runs on random planners with a fixed seed, so a run is the same
  on every machine, and a failure is shrunk to the smallest planner that
  breaks. `@faker-js/faker` stays for the browser tests: it makes values, but
  it has no property runner and no shrinking. The 5.x line was two days old;
  move to it in a later batch. The generator is `api/planner-arbitraries.ts`,
  which `.vercelignore` keeps off the deployment.
- **Spec files are named after user scenarios**, and specs carry Given / When /
  Then comments ([§1.5](#15-how-we-develop-tdd-and-bdd)).

### 2.2 Locators and the frozen testid contract

- **Prefer `getByTestId` and user-facing locators** (role, text). Never use CSS
  structure or XPath chains.
- **The `data-testid` names below are a frozen contract.** There were 8 at
  first and 7 since batch 3.7. New testids may be added when a test case needs
  one.
- **Frozen testids:** `copy-payment-message`, `group-card-lesson-count`,
  `group-card-name`, `month-lesson-count`, `month-name`, `month-total`,
  `price-per-lesson`. Since batch [10.3](../../docs/plan/p10-03-three-places.md)
  `group-card-name` and `group-card-lesson-count` are in a row of the page Groups,
  and the count is the one of the month on show. **Frozen dataset hooks:** `groupName`, `groupIndex`,
  `monthKey`, `weekday`, `date`, `day`.
- **Added since the freeze:** `sign-in-screen` (batch 6.3), the sign-in screen
  shown when she is signed out, sign-in is available and this browser holds no
  planner data; `period-title` (the title of the calendar), `calendar-lesson` (each
  lesson on it) and `money-amount` (one for each currency), from batch
  [10.4](../../docs/plan/p10-04-calendar.md). The first two took the place of
  `week-title` and `week-lesson` of batch 8.1, which went with the week list.
  `testid-contract.spec.ts` asserts each where it renders.
- **`e2e/features/testid-contract.spec.ts` enforces the list** (from batch 1.3).
  It fails if a name is missing, renamed or — since batch 3.7 — removed. Change
  that spec and this list in the same commit. This list is the only copy; there
  is no second list.
- **`month-price-input` left the contract in batch 3.7** (owner decision,
  2026-09-11). It marked an inline price input that the app placed in a section
  the same handler hid, so no user could reach it
  ([DEF-017](../../docs/plan/def-registry.md)). The code was deleted, not
  revived: the calendar's bulk price input already sets a month's price, and it
  is the control the user looks at while choosing that month's dates. The
  contract spec now asserts that the hook is **absent**, because a frozen hook
  that disappears without notice is exactly the failure the contract must
  catch.
- **`groupIndex` is replaced by `groupId`: superseded on 2026-11-15.** Old batch
  6.1 is dropped, so `groupIndex` stays. A new testid, `sign-in-screen`, arrived
  in batch [6.3](../../docs/plan/p6-03-move-local-data.md) and was added to the
  contract spec and this list in the same commit.

### 2.3 Test data and state

- **Use `@faker-js/faker`.** Tests are atomic: no state is shared between
  specs. Each test gets a new browser context and a new account.
- **The default start** (batch 7.6, 2026-12-18): signed in, an empty account, a
  clean browser, `FIXED_NOW`, UTC. A spec that needs another start says so in
  `configureTest`:
  - `serverState` fills the account, through the API;
  - `signedIn: false` for the signed-out screen;
  - `accountTimeZone` opens the account in one zone before the page loads
    (batch 8.7). With another `timezoneId` for the browser, a spec can tell the
    zone of the account from the zone of the device;
  - `oldBrowser` (or `storageOverride`, for raw entries) leaves what an older
    version of the app kept in `localStorage`. The app reads none of it.

  `e2e/features/test-start.spec.ts` guards the default.

- **Seed test data from the test title only**, not from the worker index.
  Otherwise the same test makes different data on different workers, so a
  failure cannot be reproduced locally, and a retry on another worker is not the
  same test case.
- **One origin.** Locally, always `http://localhost:4173`. For a run against a
  deployment, the URL comes from `PW_BASE_URL`. Never mix `localhost` and
  `127.0.0.1`: they have separate `localStorage`. Never hard-code an origin in a
  spec.
- **A spec that reads storage directly takes the `storagePrefix` fixture**, so
  the configuration supplies the key prefix. It must not import a constant such
  as `PORTED_STORAGE_PREFIX`: a constant hard-codes one build, and reading the
  wrong key can let a spec pass for the wrong reason.

### 2.4 Clock control

**Two clocks, one instant** (batch 1.5). The app reads `new Date()` in ten
places, so time is pinned to `FIXED_NOW` in `e2e/ui/support/clock.ts`:
2026-06-15, mid-month and mid-year, so no month-end or year-end edge case fires
by accident.

- **Browser:** `context.clock.setFixedTime(now)` in the `context` fixture.
  - On the context, not the page, and before the first `newPage()`. The app reads
    the date while its script runs, so a page-level setting after `goto()` is too
    late.
  - `setFixedTime`, not `install` or `pauseAt`. It freezes what `Date.now()`
    reports but leaves timers running. The app has focus `setTimeout`s that
    `pauseAt` would stop.
  - **One exception: a spec whose stimulus is a time.** `question-second-press.spec.ts`
    (batch 10.2) stops the clock with `pauseAt` after the page is open and moves it
    with `runFor`. So a press comes exactly 499 or 500 ms after a question, on a slow
    machine too.
- **Node:** `faker.setDefaultRefDate(FIXED_NOW)` at module scope in
  `test-data.ts`. `pickMonthContext()` runs while specs are collected and reads
  the Node clock through `faker.date.soon()`, which `page.clock` cannot reach.
  Measured: seed 7707 gives `2027-02` with one reference date and `2027-04` with
  another.
- A spec that needs a different date passes `now` to `configureTest`.

**The time zone** (decided in batch 7.6, 2026-12-18, issue #113):

- **The default is UTC**, set in `playwright.config.ts`. It is the zone of CI, so
  a run gives the same result on every machine. An earlier rule said UTC was
  required, because the legacy page's `formatDate` added the offset back. That
  code went with the page.
- **A spec chooses another zone** with `configureTest({ timezoneId })`, as it
  chooses the time.
- **"Today" is the account's, not the browser's** (batch 8.7). Without
  `accountTimeZone` the account takes the zone of the browser that opens it
  first, so the two are the same in most specs.
  `account-time-zone.spec.ts` is the one where they differ.
- **What the old documents cannot hold** (participants, times) is seeded with
  `editServer`, which saves through the API as another device would.
- **A test of a date, a week or "today" runs in `Europe/Warsaw`.** Choose an
  instant where the date there differs from the date in UTC, so a browser that
  ignores the zone fails the test. Cover midnight from Sunday to Monday, the
  change of year, and both clock changes (in 2026: 29 March and 25 October, both
  at 01:00 UTC).
- **Write instants and expected values as literals.** The Node process of
  Playwright has its own zone, so a value computed with local `Date` methods can
  differ between a developer's machine and CI.
- **On the server, the database driver is the risk** (DM-17 in
  [data-modeling.md](data-modeling.md)). `api/planner-open.test.ts` (C14 of
  batch 8.3) runs the type parsers of `pg` on every column.

### 2.5 Waiting and intermittent failures

- **Never fix an intermittent failure with a longer timeout before you print
  the state the test saw.** In batch 1.10 a failure that happened half the time
  looked like slowness. It was the app taking focus 100 ms after a dialog
  opened, so one field's text landed in another.
- **A test limit has a twin for hooks.** `testTimeout` does not apply to
  `beforeAll` and `afterAll`: `hookTimeout` does, and its default is 10
  seconds. A project whose tests start a database (PGlite) in `beforeAll` sets
  `hookTimeout` too: 60 seconds in `api/` and `scripts/` (batch
  [DEF-066](../../docs/plan/def-066-hook-time-limit.md), 2026-12-21).
  This is not the rule above broken. The failure message named the limit
  ("Hook timed out in 10000ms"), the failed files were exactly the files that
  start a database, and the same load with the longer limit gave no failure. A
  longer limit reports a real hang later, not never: a hook that does not end
  still fails after 60 seconds.
- **Waits key on a signal the app emits** — a value appears, focus arrives —
  never on elapsed time.
- **After an edit, wait for the answer to that save, not for the indicator's
  text** (batch [DEF-040](../../docs/plan/def-040-wait-for-the-save.md),
  2026-12-18). "Saved hh:mm" can be on screen from before the edit, and it stays
  for one render after it (DEF-043). Use `nextSaveAnswer` from
  `e2e/ui/support/save-signal.ts`, asked for before the edit, or `expect.poll`
  on the server's copy. Then check the indicator.
- **`failOnFlakyTests` is on.** CI retries a failed test. Without this setting,
  a test that fails and then passes would be reported as flaky and the run
  would stay green.
- **Network-dependent assertions must pass without a retry.** With `retries: 2`
  in CI, a check that passes on the second attempt would still exit 0. Phase 6
  specs that talk to the local API treat a retry as a failure, not a rescue
  ([lessons learned](../../docs/plan/lessons-learned.md), 21).

### 2.6 Snapshots and layout checks

- **Accessibility snapshots** (`toMatchAriaSnapshot`) are the standard assertion
  for components with complex structure: the calendar grid, month-override
  rows, and dialogs.
- **Structure snapshots anchor on the page section, or on the dialog panel and
  not its overlay.** The page objects expose `section` and `panel` for this. A
  group is a page (`#groupPage`) since batch 10.3, and no dialog.
- **Layout is checked in three kinds of check** (owner decision, 2026-09-06,
  batch [2a.3f](../../docs/plan/p2a-03f-layout-fix-visual-checks.md)). The port
  had shipped a broken header that a fully green behavioural suite could not
  see. Older pages call these "three levels"; they are not test levels.
  1. **Accessibility snapshots** — roles and names, in order. Everywhere.
  2. **Geometry** — relationships between bounding boxes: same row,
     right-aligned, stacked, centred, the backdrop covers the window. Everywhere,
     CI included, because it does not depend on screen size or platform. This is
     the check that catches a layout regression.
  3. **Pixels** — `toHaveScreenshot` against committed baselines, in
     `e2e/features/visual-layout.spec.ts`.

**Pixel baselines exist for both platforms, and CI runs in a pinned container**
(owner decision, 2026-09-06, batch
[2b.8](../../docs/plan/p2b-08-visual-regression.md), brought forward). The
earlier rule ran the pixel checks only when `process.platform === "darwin"`,
because this machine has no container runtime. It was replaced, because a rule that skips seven assertions
is not coverage. GitHub Actions is the container runtime.

- **Every job that runs the suite uses the same image, pinned by digest**:
  `mcr.microsoft.com/playwright@sha256:eff16c…` (`v1.63.0-noble`).
  - Not only the same Ubuntu: `ubuntu-latest` is a moving label, and its OS and
    font packages change. The font version is part of what a baseline records.
  - The tag can change too, so the digest is used.
- **Re-pin when the Playwright version moves.** Each job checks that
  `package.json` and the recorded tag agree, and fails with the fix in the
  message. Find the new digest with:
  `curl -sI -H 'Accept: application/vnd.oci.image.index.v1+json' https://mcr.microsoft.com/v2/playwright/manifests/v<version>-noble | grep -i docker-content-digest`
- **Making baselines:** `.github/workflows/baselines.yml`, started against a
  branch, renders the baselines in that image, checks them in a second pass, and
  uploads them.
  - **It does not commit.** `--update-snapshots` accepts whatever the code
    renders now, so a person must look at the difference first.
  - A push with `GITHUB_TOKEN` would start no workflows. The owner's own push
    starts CI, which compares the committed files again. That second
    comparison is the check.
  - The loop:
    ```bash
    gh workflow run baselines.yml --ref "$(git branch --show-current)"
    gh run watch "$(gh run list --workflow=baselines.yml --limit 1 --json databaseId -q '.[0].databaseId')"
    gh run download "$(gh run list --workflow=baselines.yml --limit 1 --json databaseId -q '.[0].databaseId')" \
      -n linux-baselines -D e2e/features/visual-layout.spec.ts-snapshots/
    ```
- **The macOS baselines stay**, so the local loop keeps its pixel feedback.
  Playwright's platform name is `process.platform`, with no architecture and no
  OS version in it, so a second Mac would overwrite these baselines rather than
  add its own. One machine makes them. On a second machine, or after an OS
  update changes font rendering, regenerate them rather than trust them. Batch
  [5.10](../../docs/plan/p5-10-dead-test-door.md) recorded this anomaly on
  macOS 27.0.1.
- **"The planner is shown" is the bar of the three places** (batch 10.3):
  `getByRole("navigation", { name: "Places" })`. Calendar shows no group rows and
  no **+ Add Group**, so a check that one of these is absent passes with nothing
  tested. Go to Groups first (`openGroups`).
- **Before a picture the mouse leaves the page** (batch 10.3), or the button of
  the last click has its hover look in the baseline.
- **A small difference keeps the old picture.** `--update-snapshots` writes a file
  only when the comparison fails, and a few pixels do not fail it. To make the
  macOS set again use `--update-snapshots=all`, and look at every picture (batch
  10.3: two kept an old hover look).
- **Compare the macOS and the Linux picture of a screen by eye.** A line that just
  fits on one of them breaks on the other, and then on a real phone too (batch
  10.3: the start card had 0.4 pixels to spare).
- **A picture waits for the fonts** (batch 10.1). The `page` fixture waits once
  after the first layout, and the visual spec waits again before each picture.
- Emoji icons were a source of pixel changes. Batch
  [2b.6](../../docs/plan/p2b-06-svg-icons.md) replaced them with SVG, and the
  baselines were regenerated through the loop above.

### 2.7 Focus

- **Focus must arrive by Tab in a focus test, never by `locator.focus()`.**
  Chromium does not match `:focus-visible` on programmatic focus, so a ring
  assertion after `.focus()` fails against a correct implementation.
- Any key press makes Chromium re-evaluate `:focus-visible`. So a "no ring after
  a mouse click" check must happen before the first key press. After an Escape
  the ring is there, correctly.

### 2.8 Known defects and guard specs

- **Verify that a control is reachable before you write a test for it.** Use it
  in a browser; reading the source is not enough. Two `P0`-rated scenarios in
  the prior art were written against code no user can reach (LP-010, and
  [DEF-017](../../docs/plan/def-registry.md)). A test against unreachable code
  passes, proves nothing, and blocks the cleanup that would delete the code.
- **A guard spec needs a completeness check.** Asserting each item where it
  belongs only catches a rename of an item someone remembered to assert. Add a
  check that walks the states, collects what it finds, and fails on anything
  missing from the frozen list. That catches the item asserted nowhere.
  `e2e/features/testid-contract.spec.ts` is the worked example.
- **Known defects are pinned, not blessed.** A spec for a known defect describes
  the _desired_ behaviour and carries
  `test.fixme(true, 'DEF-xxx: <short reason>')`. The fixing batch removes the
  flag in the same pull request as the fix. The registry is
  [docs/plan/def-registry.md](../../docs/plan/def-registry.md).
- **Verify a pin by removing the flag and watching the test fail for the stated
  reason.**
- **Unit tests do not repeat the e2e pins.** For a defect pinned with
  `test.fixme(true, 'DEF-xxx')` in `e2e/`, the unit test asserts what the
  function _actually does today_, with a comment that names the DEF and the
  batch that fixes it. One defect should not need unpinning in two places, and
  the fixing batch must see which unit assertion has to change.

### 2.9 The API and sign-in in tests

The first rules here were decided on 2026-09-09 for Phases 4–6.

- **`npm run serve` serves the API too** (batch
  [4.2](../../docs/plan/p4-02-api-skeleton-local-server.md)). A Node script
  serves `app/dist` and mounts the same Hono app under `/api` on port 4173. The
  `webServer` in `playwright.config.ts` is unchanged, so every spec runs against
  the real API code. Details in [backend.md](backend.md).
- **One value is seeded behind the API** (batch 8.2). The API refuses to store
  a value that breaks a limit, so a spec of "a stored value never blocks her"
  uses `seedStored`, which calls `POST /__test/documents`
  (`scripts/test-seed.mjs`). The route is mounted only with PGlite, answers
  `403` when `DATABASE_URL` is set, and is not deployed. Use it only for a
  value the API refuses; everything else is seeded through the API.
- **API tests run on PGlite**, an in-process Postgres, with the real migrations
  applied. No Docker and no secret in CI. `api/vitest.config.ts` collects them.
  `api/db-seam.test.ts` and `api/health.test.ts` use PGlite.
  - **They are slow on purpose.** The first database in a process takes about
    3.8 seconds and each one after about 1.5, so `api/vitest.config.ts` allows
    30 seconds a test. Share one database unless the test is about isolation.
- **An API route gets three tests, and they check different things:**
  1. A Vitest test calls the Hono application object directly. It is fast and
     can stub the environment, but it would stay green with the server
     unmounted or the path wrong.
  2. A Playwright test goes over HTTP, through the `request` fixture, to the
     port the suite started. It shows that something is listening, but it
     cannot easily vary the environment. `api/health.test.ts` and
     `e2e/features/api-health.spec.ts` are the pair to copy.
  3. `api/deployed-entry.test.ts` compiles the entry the way Vercel does and
     runs the output. The other two run the TypeScript **source**, because
     Node 24 strips types; Vercel compiles it. Without this test, the deployed
     code is the only code no test runs — which is how batch 4.2 shipped a
     function that could not start (lesson 26). Any future runtime that
     compiles what the tests interpret needs the same kind of test.
- **The `signedIn` fixture stubs the session at the network boundary** (batch
  5.8, replacing 5.3a's real sign-in). Neon runs the sign-in server on an origin
  that cannot run offline, and `neon neon-auth user create` creates no session.
  So Playwright answers the client's `get-session` request instead, matched on
  the **path**, so it works whichever host the client points at. The sign-out
  route changes the answer, because a stub that never ends a session would let
  the sign-out spec pass with sign-out broken.
  - **This removes the test-only door from deployed code completely**: no
    `AUTH_TEST_MODE`, no password provider, no allowlisted test address.
  - The cost is real: no spec runs a real sign-in. A person on production does
    that half.
- **A spec never performs a real Google sign-in.** Google allows no wildcard
  redirect URIs, and a real flow would need a real account in CI. A person
  checks real Google sign-in on production and records it on the batch page.
- **E2E sessions for remote mode (decided 2026-11-15, built in batch 6.1).**
  `scripts/serve.mjs`, which is never deployed, makes a throwaway Ed25519 key
  per process. It serves `/__neon-auth/.well-known/jwks.json` and a local-only
  `POST /__neon-auth/__test/mint`. The Playwright `webServer` sets
  `ALLOWED_EMAILS=planner-e2e@example.test`. Each test mints a token with a
  **unique `sub`**, so parallel workers never share server rows.
  `e2e/ui/support/session-token.ts` holds `mintToken`. This supersedes the
  rule above that a `signedIn` spec only stubs the session: from batch 6.2 the
  stub returns a minted token, and the fixture seeds the **server**, through the
  API, when `signedIn` is true. A spec that tests the local contract keeps a
  seeded `localStorage` and runs in local mode. The mint route lives in `scripts/serve.mjs` only, which is never
  deployed.
  - **Built in batch 6.1 (2026-11-16).** The `webServer` sets
    `NEON_AUTH_BASE_URL=http://localhost:4173/__neon-auth` as well, so the API
    fetches the throwaway key from the local server. `mintToken(request,
{sub?, email?})` defaults to `e2e-<uuid>` and `planner-e2e@example.test`.
    `api/documents.test.ts` proves the deployed application answers neither
    the mint nor the JWKS path. `e2e/features/api-documents.spec.ts` is the
    over-HTTP pair of `api/documents.test.ts`.
  - **`api/documents-scope.test.ts` is a static checklist** (batch 6.6, risk
    R6). It reads every file under `server/` as text (one file until batch
    7.4), finds every `sql` template that
    names `documents` or `document_versions`, and requires a caller predicate
    on each. The count is pinned at 8, so a new query fails it on purpose. It
    does not run a query; `api/documents.test.ts` does. It is a
    characterization test (§1.5), and five seeded faults are recorded on the 6.6
    page.
  - **The API unit tests sign their own tokens** with `jose`'s `SignJWT` and
    an Ed25519 key made in the test, and stub `fetch` for the JWKS. They never
    reuse the entry's code to sign, so a verifier mistake cannot hide behind
    the same mistake in the fixture.
  - **The mint never pairs with a real database** (batch 6.1 review,
    2026-11-16). The routes live in `scripts/test-tokens.mjs`, mounted by
    `scripts/serve.mjs`. With `DATABASE_URL` set, the API uses that database,
    so the mint answers `403` and the server logs why when it starts.
    `scripts/test-tokens.test.mjs` tests it. The suite itself never sets
    `DATABASE_URL`: it runs on PGlite.
- **Built in batch 6.2 (2026-11-16): the fixture side.**
  - With `signedIn: true`, the `sessionToken` fixture mints a token (a unique
    `sub` per test) and the stubbed session returns it as `session.token`, so
    the remote planner talks to the real local API.
  - The new option `serverState` seeds the account **through the API**
    (`e2e/ui/support/server-state.ts`), so a seeded row is one the API
    accepted. `plannerState` still seeds `localStorage`; signed in, remote
    mode ignores it.
  - A remote spec ends by reading the server (`readServer`), not only the
    screen, so a "Saved" the server does not back fails.
  - **The `page` fixture waits for the app's ready signal** after `goto`:
    something rendered in `#root`, and not "Loading your planner…". Since the
    gate, the planner appears after the session request is answered, not at
    the `load` event. Two keyboard specs pressed Tab on an empty page without
    it.
- **Built in batch 6.3 (2026-11-29): signed out and empty is the sign-in
  screen.** The serve build has an auth URL, so a spec that starts signed out
  with no groups and no template meets `sign-in-screen`, not the planner.
  - **A spec about the planner starts `signedIn: true`** (an empty account when
    it needs nothing seeded; `serverState` otherwise) and leaves `plannerState`
    at its default. The default seeds only empty keys, so `decideStart` says
    "use the account" and no dialog opens.
  - **A spec about the local contract keeps a seeded `localStorage`** and stays
    signed out: `storage-contract`, `storage-guards`, `backup-round-trip`, the
    CSV specs (`moved-banner` was deleted in 4.4). Local data means local
    mode, which still runs on Vercel for a signed-out browser that holds data
    (start rule R4).
  - **A signed-in spec that seeds `plannerState` with groups meets the move
    dialog.** That is the move's own territory (`move-local-data.spec.ts`). A
    spec that is about something else seeds the account and an empty browser.
  - **The shared helpers are in `e2e/ui/support/planner-keys.ts`:**
    `plannerKeys` (the planner's keys this origin holds), `allStoredItems` and
    `profileWith` (a browser profile of raw entries, for a copy the planner
    made or a foreign key).
  - **A spec for a failing move fails the request at the network**
    (`page.route`) and then compares **every** `localStorage` item before and
    after, not only the planner's keys.
- **Built in batch 7.5 (2026-12-18): no signed-out planner, and a local test
  sign-in.** This supersedes the 6.3 rules above about how a planner spec
  starts, a local contract and the move dialog. It also supersedes what 6.2
  says above about `plannerState`, an option batch 7.6 renamed `oldBrowser`.
  - **Signed out is always the sign-in screen.** A spec about the planner
    starts signed in, with `serverState` when it needs data (the default start
    since batch 7.6, §2.3). The option `plannerState` is now `oldBrowser`: the
    app reads no planner key, and a spec seeds one only to prove that
    (`sign-in-screen.spec.ts` C4 and C5).
  - **An oracle reads the server**, never `localStorage`: `serverGroups`,
    `serverTemplate` and the helpers beside them in
    `e2e/ui/support/server-state.ts`, after the save
    (`nextSaveAnswer` or `expect.poll`).
  - **The suite keeps `stubSession`** with a minted token per test. The local
    test sign-in (`scripts/local-sign-in.mjs`, security-auth.md) has one fixed
    user, so parallel tests would share rows. One spec walks it end to end
    with no stub: `local-sign-in.spec.ts`.
  - **The session answer is a partition** (`sign-in-screen.spec.ts` C2):
    `200` with a session, `200` and `null`, `401`, `500`, no answer.
- **Built in batch 7.3 (2026-12-18): the auth client is tested with the real
  library.** `app/src/auth-client.http.test.ts` runs `auth-client.ts` together
  with the sign-in library and stubs only `fetch`.
  - **Do not replace the library with `vi.mock` to test what it does.** Such a
    test passes with any library behind it, so it cannot show a regression
    when the package changes. `auth-client.test.ts` keeps its mock for the
    wrapper's own check only.
  - **The package is inlined in `app/vite.config.ts`** (`server.deps.inline`).
    The library keeps its session cache in a module variable, and Vitest
    resets a module from `node_modules` only when it is inlined. Without the
    setting about half of the tests fail, because a token cached in one test
    is returned in the next (measured: 10 of 16, and 9 of 17 after one test
    was added). When the package name changes, change it there too.
  - **The return from Google has an end-to-end test**, in
    `sign-in-screen.spec.ts`. It opens the app with Neon's one-time value
    `neon_auth_session_verifier` in the address and a stubbed session. The
    library must send the value with `get-session` and then take it out of
    the address. Unit tests cannot reach this code: it runs only in a browser.
  - The file names no package, so it runs unchanged when the library is
    replaced. It is a set of tests for existing behaviour (§1.5); the seeded
    faults are on the [7.3](../../docs/plan/p7-03-vite-and-neon-auth.md) page.
- **The suite against a preview URL is optional**, not an exit criterion. If it
  is added, it listens for Vercel's `repository_dispatch` event and sends the
  protection-bypass header. That secret is named in
  [security-auth.md](security-auth.md) (batch
  [4.3b](../../docs/plan/p4-03b-deployment-probe.md)) and is **not** a GitHub
  Actions secret: its only reader is `scripts/probe-deployment.mjs`, run by hand
  and never in CI. A workflow that needs it adds it to GitHub and to that list
  in the same pull request.

### 2.10 Running a subset

- **`--grep` on the command line does not override a project's `grep` in
  `playwright.config.ts`.** The two must both match, so a spec outside the
  project's own filter cannot be selected with the flag. The run reports no
  tests and looks like a passing subset. To run such a subset, write a temporary
  config in the scratchpad and point `--config` at it.

### 2.11 Budgets and pointers

Closed in batch 3.7; neither was an open question.

- **Suite runtime is a budget, and it is met.** The CI job took about **58 s** on
  a cold cache when first measured (batch 1.7), and about **2 min** at the end of
  Phase 3, which added about 35 tests, an axe dependency and seven
  accessibility scans. Locally the suite then took about 25 s. Investigate if a CI
  job takes more than **5 minutes**.
- **With 2 Playwright workers** the `checks` job was over the limit on some
  runs: the seven runs compared on the 7.6a page took 3 min 57 s to 5 min 12 s
  ([#153](https://github.com/denysLystopadskyy/lesson-planner/issues/153)).
- **Since 2026-12-19 (batch 7.6a), CI runs one Playwright worker per core**
  (`workers: "100%"`), which is 4 on the runner of a public repository. Four
  measured runs took 3 min 20 s to 4 min 24 s, with no retried test
  ([7.6a page](../../docs/plan/p7-06a-ci-time.md)). Playwright's CI guide
  advises 1 worker for stability. This project uses more because each browser
  test signs in as its own user, and a retried test fails the job.
- **If the job takes more than 5 minutes again,** the next step is to split it
  into two parallel jobs. A split changes the names of the checks, so change the
  required check of
  [#101](https://github.com/denysLystopadskyy/lesson-planner/issues/101) with it.
- **The list of testids is the frozen contract in §2.2**, not a second list.

## History — rules that no longer apply

Kept so older pages still read correctly.

- **Superseded at the cutover (batch 2a.4): two Playwright projects and the
  `@ported` tag.** `@ported` meant "also run this against the React build at
  `/next/`"; `@portedonly` added "and not against the legacy page". A pin tagged
  `@ported` claimed the React app had the defect too; if it passed there, the
  port had fixed it by accident, and the spec belonged in a `ported-*.spec.ts`
  counterpart. `playwright.config.ts`
  lines 10–15 record why both went. The `storagePrefix` rule in §2.3 survives.
- **Superseded in batch 5.8: the `signedIn` fixture signed in over HTTP before
  the browser context existed** (batch 5.3a), through a test-only e-mail and
  password path enabled by `AUTH_TEST_MODE=1`, and put the cookie on the
  context. Two details it had to learn: Better Auth answered 403
  `MISSING_OR_NULL_ORIGIN` to a POST with no `Origin` header, which a browser
  always sends and Node's `fetch` does not; and the fixture reported both the
  sign-in and the sign-up attempt when it failed, because reporting only the
  second once hid a 429.
