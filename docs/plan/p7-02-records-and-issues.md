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

**Not in this batch:** moving the hub's **Open items** into issues. The owner
must see the list of new issues and say yes first. The list is in "Results".
Because of this, #109 stays open.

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
| C1  | Each claim in the README privacy text is true                  | Static testing | Functional, review              | Checklist-based review                        | 16 claims, each with a source (see "Results")                                                                                           | `README.md`                        |
| C2  | The README has no claim that the records do not support        | Static testing | Functional, review              | Review by a fresh reviewer                    | 1: the reviewer's list of unsupported statements is empty or answered                                                                   | `README.md`                        |
| C3  | The same rule is written the same way in every place           | Static testing | Functional, review              | Checklist-based review                        | 4 places for "only the owner adds `cloud-ready`": `agentic-setup.md`, `CLAUDE.md`, `batch.yml`, `batch-template.md`                     | the four files                     |
| C4  | Each fact of #108, #109 and #110 is in a file                  | Static testing | Functional, review              | Checklist-based review                        | 8 tasks of #110 and #109 that this batch does, and the 2 "done when" lines of #108 (see "Results")                                      | the changed files                  |
| C5  | Every link in the changed files resolves                       | Static testing | Non-functional: maintainability | Tool check (a script that reads each link)    | every relative link and every `#anchor` in the 7 changed Markdown files                                                                 | the changed files                  |
| C6  | The files keep the project's format and the personal data rule | Static testing | Non-functional: maintainability | Tool check                                    | 3 commands: `format:check`, `lint`, `check:pii`                                                                                         | whole repository                   |
| C7  | The issue form is valid, and its labels exist                  | Static testing | Functional                      | Tool check, and a person once it is on `main` | 2 checks: Prettier parses the YAML; `gh label list` shows the 3 labels. A person opens "New issue" after the merge (system integration) | `.github/ISSUE_TEMPLATE/batch.yml` |

Coverage items: 16 + 1 + 4 + 10 + 1 + 3 + 2 = 37.

## Tasks

- [x] Put the branch on `origin/main` (`065f727`), run `npm ci`.
- [x] #108: rewrite "Where the data lives" in `README.md`; correct "ten" to
      "twelve" research reports; mark `docs/functionality.md` as history.
- [x] #110: update `agentic-setup.md` (cloud sessions, the skills for this work,
      the issue rules, two new `TBD` rows).
- [x] #109: `batch.yml`; the labels; `batch-template.md`; `CLAUDE.md`.
- [x] Compare the hub's Open items with the open issues, and write the list of
      new issues. Do not create any issue.
- [x] A fresh reviewer (sonnet) checks the text against the context files.
- [ ] The owner says yes or no to the list of new issues, then #109 can close.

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
- [ ] Coverage: 37 / 37 coverage items checked (see "Results").
- [ ] The TDD log names an exception.
- [ ] No new anomaly. A statement that could not be checked is named in
      "Results".
- [ ] The pull request closes #108 and #110. It does not close #109.

## Confirmation and regression testing

- **What else could this change break?** A link to a heading of
  `agentic-setup.md` or `batch-template.md` from another page. C5 reads every
  link in the changed files. A link in an unchanged file to a heading that this
  batch renamed is not covered: no heading of these files was renamed.
- **The `tdd-evidence` job** reads batch pages. This page has the exception line
  in the form that `check-tdd-evidence.mjs` reads.
- **No `test.fixme` changes.** No defect is fixed.

## Results

See the filled sections in the pull request. Static checks are recorded here
when they have run. A statement that I could not check is marked "not checked".

## Merge order and dependencies

Depends on nothing. Deployable: yes. No file of the app or the API changes, so
the deployment serves the same app. The pull request builds no preview, because
it cannot change the deployment (DEF-035a). Neon may still make a branch: delete
it after the merge, with the owner's yes.
