# Batch 7.2 — The records are right, and issues are the task list

Phase 7 · [Plan home](README.md) · [The whole plan](../superpowers/plans/2026-12-17-lesson-tracking.md) · Prev: 7.1 · Next: 7.3 · Issues: [#108](https://github.com/denysLystopadskyy/lesson-planner/issues/108), [#109](https://github.com/denysLystopadskyy/lesson-planner/issues/109), [#110](https://github.com/denysLystopadskyy/lesson-planner/issues/110)

## Goal

The README says where the data is, who can read it and how to delete it, and it
is true. The agent setup record matches what was read about cloud sessions on
2026-12-17. A batch has an issue form, labels and a rule for who may mark it
ready for a cloud session. Documents only.

## Test basis

- Issue #108: the README says the data is only in the browser, and that nobody
  can read it. This has been false since 2026-12-09.
- Issue #110: `agentic-setup.md` does not match what was read on 2026-12-17.
- Issue #109: GitHub issues become the task list next to the batch pages.
- The [overview](../superpowers/specs/2026-12-17-lesson-tracking-overview.md),
  "How the work runs".
- The facts the README may claim:
  [security-auth.md](../../.claude/context/security-auth.md),
  [backend.md](../../.claude/context/backend.md),
  [state-management.md](../../.claude/context/state-management.md),
  [storage-data-contract.md](../../.claude/context/storage-data-contract.md),
  batches [6.3](p6-03-move-local-data.md), [6.4](p6-04-backup-menu.md) and
  [6.5](p6-05-recovery-erasure.md), and DEF-035 in the
  [registry](def-registry.md).

**Added after the owner's yes (2026-12-17):** the hub's **Open items** moved into issues. The owner first saw the list of new issues, which is in "Results".

## Product risks

| Risk                                                                            | Likelihood | Impact | Risk level | Effect on testing                                                                                |
| ------------------------------------------------------------------------------- | ---------- | ------ | ---------- | ------------------------------------------------------------------------------------------------ |
| A privacy text says more than the system does, and a friend trusts it           | 2          | 3      | 6 high     | Every claim in the README is traced to a record; a fresh reviewer checks them                    |
| A public issue or page holds a real name, price, earning or lesson count        | 2          | 3      | 6 high     | The issue form warns and asks for a tick; `check:pii` runs                                       |
| A session builds from an issue that a stranger wrote                            | 2          | 3      | 6 high     | Only the owner adds `cloud-ready`; the rule stands in four places and a review checks they agree |
| The setup record names a fact about cloud sessions that is wrong or has changed | 2          | 2      | 4 medium   | The record says who read it, when, and that the owner's Mac was not checked                      |

These ratings are mine for this batch. They are not in testing.md §1.8.

## Entry criteria

- [x] The plan is on `main` (#118, `065f727`).
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships. The
      issue form can be shown only after it is on `main`: GitHub reads issue
      forms from the default branch. This is recorded in "Results".

## Test conditions

This batch changes documents and one issue form. No dynamic test applies, so
the test level is **static testing** (a review and tool checks). The test type
is functional for the content and non-functional (maintainability) for the
links.

| ID  | Test condition                                                 | Test level     | Test type                       | Technique                                     | Coverage items                                                                                                                          | File                               |
| --- | -------------------------------------------------------------- | -------------- | ------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| C1  | Each claim in the README privacy text is true                  | Static testing | Functional, review              | Checklist-based review                        | 18 claims, each with a source (see "Results")                                                                                           | `README.md`                        |
| C2  | The README has no claim that the records do not support        | Static testing | Functional, review              | Review by a fresh reviewer                    | 1: the reviewer's list of unsupported statements is empty or answered                                                                   | `README.md`                        |
| C3  | The same rule is written the same way in every place           | Static testing | Functional, review              | Checklist-based review                        | 4 places for "only the owner adds `cloud-ready`": `agentic-setup.md`, `CLAUDE.md`, `batch.yml`, `batch-template.md`                     | the four files                     |
| C4  | Each fact of #108, #109 and #110 is in a file                  | Static testing | Functional, review              | Checklist-based review                        | 8 tasks of #110 and #109 that this batch does, and the 2 "done when" lines of #108 (see "Results")                                      | the changed files                  |
| C5  | Every link in the changed files resolves                       | Static testing | Non-functional: maintainability | Tool check (a script that reads each link)    | every relative link and every `#anchor` in the 7 changed Markdown files                                                                 | the changed files                  |
| C6  | The files keep the project's format and the personal data rule | Static testing | Non-functional: maintainability | Tool check                                    | 3 commands: `format:check`, `lint`, `check:pii`                                                                                         | whole repository                   |
| C7  | The issue form is valid, and its labels exist                  | Static testing | Functional                      | Tool check, and a person once it is on `main` | 2 checks: Prettier parses the YAML; `gh label list` shows the 3 labels. A person opens "New issue" after the merge (system integration) | `.github/ISSUE_TEMPLATE/batch.yml` |

Coverage items: 18 + 1 + 4 + 10 + 1 + 3 + 2 = 39.

## Tasks

- [x] Put the branch on `origin/main` (`065f727`), run `npm ci`.
- [x] #108: rewrite "Where the data lives" in `README.md`; correct "ten" to
      "twelve" research reports; mark `docs/functionality.md` as history.
- [x] #110: update `agentic-setup.md` (cloud sessions, the skills for this work,
      the issue rules, two new `TBD` rows).
- [x] #109: `batch.yml`; the labels; `batch-template.md`; `CLAUDE.md`.
- [x] Compare the hub's Open items with the open issues, and write the list of
      new issues (in "Results"). Do not create any issue.
- [x] A fresh reviewer (sonnet) checks the text against the context files.
- [x] The owner said yes to the list of new issues (2026-12-17, in chat). The
      issues are #131, #132 and #133, and a comment on #105. The hub's Open items
      are now a list of links.
- [ ] The owner confirms the dates of the two Neon `TBD`s in `agentic-setup.md`.
      This is the last task of #110. It is not done: the two rows stay open.

## TDD log

**Exception: docs only.** No file in `app/`, `api/`, `db/` or `scripts/`
changed. The issue form is a configuration file for GitHub outside those folders.

## Acceptance criteria

- [ ] **Given** a friend reads the README **When** they look for where their
      data is **Then** it says that it is in Neon Postgres in the EU (Frankfurt),
      that the owner of the database can read it, how to save a backup and how
      to delete the account.
- [ ] **Given** a person opens "New issue" **When** they choose "Batch" **Then**
      the first thing they read is that the repository is public.
- [ ] **Given** an issue without the label `cloud-ready` **When** a session reads
      `CLAUDE.md` **Then** it does not start work from that issue.

## Exit criteria

- [ ] `format:check`, `lint` and `check:pii` exit 0. CI is green.
- [ ] Coverage: 39 / 39 coverage items checked (see "Results").
- [ ] The TDD log names an exception.
- [ ] No new anomaly. A statement that could not be checked is named in
      "Results".
- [ ] The pull request closes #108, #109 and #110. The last task of #110 (the two
      Neon `TBD`s) needs the owner's dates and is named in the pull request.

## Confirmation and regression testing

- **What else could this change break?** A link to a heading of
  `agentic-setup.md` or `batch-template.md` from another page. C5 reads every
  link in the changed files. A link in an unchanged file to a heading that this
  batch renamed is not covered: no heading of these files was renamed.
- **The `tdd-evidence` job** reads batch pages. This page has the exception line
  in the form that `check-tdd-evidence.mjs` reads.
- **No `test.fixme` changes.** No defect is fixed.

## Results

**C1: the claims of the README, and where each is recorded.** Checked by me
on 2026-12-17, then by a fresh reviewer (below).

| #   | Claim                                                                            | Source                                                        |
| --- | -------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| 1   | Neon Postgres, Frankfurt                                                         | backend.md, "Region and account"                              |
| 2   | Google sign-in through Neon; the consent screen names Neon                       | security-auth.md, processor posture (5.4)                     |
| 3   | While signed in, the app does not save the planner in the browser                | storage-data-contract.md and state-management.md, remote mode |
| 4   | Data from before sign-in stays until the app moves it                            | batch 6.3                                                     |
| 5   | The owner of the database can read it                                            | CLAUDE.md: production held 3 documents, read 2026-12-09       |
| 6   | Neon and Vercel are processors                                                   | security-auth.md, "Processors and regions"                    |
| 7   | The check of their terms is still open                                           | security-auth.md, TBD list                                    |
| 8   | The sign-in record: e-mail, name, picture link                                   | security-auth.md, "What is stored about a person"             |
| 9   | Only addresses on the maintainer's list can sign in                              | security-auth.md, the allowlist webhook                       |
| 10  | The list is checked on every request; every query is limited to your rows        | CLAUDE.md, `api/`; backend.md                                 |
| 11  | No retention rule; nothing deletes data unless you do                            | security-auth.md, TBD list                                    |
| 12  | Save Backup and Load Backup, under Backup                                        | batch 6.4                                                     |
| 13  | The steps of "Delete my account and data"                                        | batch 6.5; `AccountView.tsx`; `EraseAccountDialog.tsx`        |
| 14  | Not known whether Neon accepts the sign-in record delete on production           | backend.md, "Built in batch 6.5"                              |
| 15  | 6 hours of history on the Free plan; copies of the database; DEF-035             | backend.md; def-registry.md                                   |
| 16  | Erasure does not clear the browser; a second tab; a token lives up to 15 minutes | batch 6.5; backend.md                                         |
| 17  | Signed out, data in `localStorage`, no planner data sent                         | state-management.md; storage-data-contract.md                 |
| 18  | Sign-in screen normally; an empty local planner when sign-in cannot be reached   | state-management.md; issue #104                               |

**C2: the fresh review** (a sonnet subagent that did not write the text, given
the context files and the code). It reported 17 findings. Ten were about the
README. I changed the text for each of them that was right:

- The README claimed a sign-in screen in every signed-out case without data.
  Wrong when sign-in cannot be reached (#104). Qualified.
- "Keeps no copy in your browser" was too strong. Changed to "does not save",
  and the data from before sign-in is named.
- Erasure: added the browser, the second tab, the 15-minute token, and copies
  made earlier. Changed "Neon may refuse" to "not yet known", as backend.md says.
- "Can be undone" for Load Backup, and the "last backup" sentence, were wrong
  in remote mode. Removed.
- Added the Google consent screen, the open terms check and the missing
  retention rule.
- `agentic-setup.md`: the skills table was fixed and moved; the Vercel bullet
  was out of place. The `cloud-ready` rule now says "a cloud session" in all
  four places, because the plan marks some batches "local".
- This page: the rows that pointed to an empty "Results" were fixed by this
  section.

Not changed: the reviewer's note that "built-in GitHub tools and `gh api` work"
goes beyond the three refused commands. It is part of the facts the owner's
session gave me from the documentation, and the record says so. Not checked by
me.

**C3 and C4:** the four places of the rule are `agentic-setup.md`,
`CLAUDE.md`, `batch.yml` and `batch-template.md`. #108 is done (the README says
where the data is, who can read it and how to delete it; `functionality.md` is
marked history). #110 is done except its last task. #109 is done: the Open items are now issues.

**C5 and C6:** every relative link and anchor in the 7 changed Markdown files
resolves (a script, 0 broken). `format:check`, `lint` and `check:pii` exit 0
(2026-12-17, local).

**C7:** Prettier parses `batch.yml`. `gh label list` shows `batch`,
`cloud-ready` and `owner-decision`, which I created (the owner approved this in
#109). **Not checked:** how GitHub shows the form. GitHub reads issue forms from
the default branch, so a person opens "New issue" after the merge.

**The list of new issues** (the owner said yes on 2026-12-17; created as #131,
#132 and #133, and a comment on #105). Compared with
the open issues #101 to #106 and #108 to #128:

- Already covered: DEF-035 (#102, #106), the CI gate (#101), the 5.4 rows, the
  6.6 carry-overs, the R4 and R8 checks, erasure on production, pixel baselines,
  screen-reader checks, the lessons rewrite, the LICENSE holder and the product
  questions (#105), backups and Neon's 90-day rule (#103), local mode, DEF-029
  and DEF-030 (#104), the Neon MCP and skills items (#110).
- **New 1, label `owner-decision`:** the owner decisions still `TBD` in
  testing.md: the measured cold start, the TDD exception for a comment-only
  change, and the ratings of R1, R2, R5 and R7.
- **New 2, label `owner-decision`:** DEF-015, the payment identifiers in git
  history (a rewrite and force push). The issue must not copy any value.
- **New 3:** small open defects: DEF-027 (`lang` on Ukrainian data), DEF-032
  (the contrast check differs between a container and CI), and "Clear All" in
  remote mode has no undo.
- **Added to #105 as a comment, not a new issue:** the bypass-secret runbook of
  4.3b (owner), the check of 4.2c that production shows one function, the three
  follow-ups of the 6.2 re-review, and the two screens of 6.3 with no pixel
  baseline.

## Merge order and dependencies

Depends on nothing. Deployable: yes. No file of the app or the API changes, so
the deployment serves the same app. The pull request builds no preview, because
it cannot change the deployment (DEF-035a). Neon may still make a branch: delete
it after the merge, with the owner's yes.
