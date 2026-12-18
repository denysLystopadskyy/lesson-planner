# Batch 7.2 — The records are right, and issues are the task list

Phase 7 · [Plan home](README.md) · [The whole plan](../superpowers/plans/2026-12-17-lesson-tracking.md) · Prev: [7.1](p7-01-tdd-evidence-npm-settings.md) · Issues: [#108](https://github.com/denysLystopadskyy/lesson-planner/issues/108), [#109](https://github.com/denysLystopadskyy/lesson-planner/issues/109), [#110](https://github.com/denysLystopadskyy/lesson-planner/issues/110) (all closed 2026-12-17)

**Merged** on 2026-12-17 in #130 (`d1db970`). Shortened on 2026-12-18; the full
page is `d1db970:docs/plan/p7-02-records-and-issues.md`.

## Goal

The README says where the data is, who can read it and how to delete it, and it
is true. The agent setup record matches what was read about cloud sessions on
2026-12-17. A batch has an issue form, labels and a rule for who may mark it
ready for a cloud session. Documents only.

## What landed

- **#108, the README:** "Where the data lives" is rewritten. Neon Postgres in
  the EU (Frankfurt); the owner of the database can read the data; Neon and
  Vercel are processors; Save Backup; the steps of "Delete my account and data".
  "Ten" research reports became "twelve". `docs/functionality.md` is marked as
  history.
- **#110, `agentic-setup.md`:** cloud sessions, the skills for this work, the
  issue rules, and two new `TBD` rows. The last task of #110 was **not** done
  (see "Open").
- **#109, issues as the task list:** the issue form `.github/ISSUE_TEMPLATE/batch.yml`;
  the labels `batch`, `cloud-ready` and `owner-decision` (the owner approved
  creating them in #109); `batch-template.md`; `CLAUDE.md`. The rule "only the
  owner adds `cloud-ready`, and a cloud session builds only from an issue that
  has it" stands in four places: `agentic-setup.md`, `CLAUDE.md`, `batch.yml`
  and `batch-template.md`.
- **The hub's Open items became a list of issues** (the owner said yes on
  2026-12-17, in chat): [#131](https://github.com/denysLystopadskyy/lesson-planner/issues/131)
  (the `TBD`s of testing.md), [#132](https://github.com/denysLystopadskyy/lesson-planner/issues/132)
  (DEF-015, the identifiers in git history) and [#133](https://github.com/denysLystopadskyy/lesson-planner/issues/133)
  (DEF-027, DEF-032, Clear All without undo), and a comment on
  [#105](https://github.com/denysLystopadskyy/lesson-planner/issues/105). The
  other items were already covered by #101 to #106 and #110.
- **Test conditions** (all static testing, so no dynamic test; 39 coverage items):
  C1 each claim of the README privacy text is true (checklist-based review, 18
  claims, each with a source); C2 no claim that the records do not support (a
  fresh reviewer, a sonnet subagent that did not write the text); C3 the same
  rule in four places; C4 each fact of #108, #109 and #110 is in a file; C5
  every relative link and anchor in the 7 changed Markdown files resolves (a
  script, 0 broken); C6 `format:check`, `lint` and `check:pii` exit 0; C7 the
  issue form is valid (Prettier parses the YAML) and its three labels exist.
- **The fresh review** gave 17 findings; 10 were about the README, and the text
  was changed for each one that was right (a sign-in screen is not shown when
  sign-in cannot be reached, #104; "does not save" instead of "keeps no copy";
  erasure does not clear the browser; the open check of the processors' terms;
  the missing retention rule). The reviewer's note that "built-in GitHub tools
  and `gh api` work", beyond the three refused commands, comes from facts the
  owner's session gave from the documentation. **It was not checked by the
  building session, and it is not checked here.**
- **Risks** (the building session's own ratings, not in testing.md §1.8): a
  privacy text says more than the system does (6, high); a public issue holds a
  real name, price, earning or lesson count (6, high); a session builds from an
  issue a stranger wrote (6, high); the setup record names a wrong cloud fact
  (4, medium).

## TDD log

**Exception: docs only.** No file in `app/`, `api/`, `db/` or `scripts/`
changed. The issue form is a configuration file for GitHub outside those folders.

## Criteria

- **Exit criteria.** In the full text all boxes are open. Checked on
  2026-12-18:
  - `format:check`, `lint` and `check:pii` (and the other commands of the
    `checks` job) exit 0 in CI on the pull request head `f26286c` (run
    50172738286): `checks` passed, `tdd-evidence` passed, 881 unit tests and 294
    end-to-end tests passed. CI on `main` for `d1db970` (run 50174169496):
    `checks` passed; `tdd-evidence` was skipped.
  - The TDD log names an exception. The pull request closed #108, #109 and #110.
  - Coverage 39 / 39 as recorded in the full text. That count is the building
    session's own and was not repeated here.
- **Acceptance criteria.** In the full text all three boxes are open. What is
  now known:
  - README: it says where the data is (Neon, Frankfurt), that the owner of the
    database can read it, how to save a backup and how to delete the account
    (read in `README.md` on 2026-12-18).
  - Issue form: its first element says that the repository is public (read in
    `batch.yml`). **How GitHub shows the form was not checked.** A person has to
    open "New issue" and choose "Batch". This is the "system integration" step of C7.
  - `cloud-ready`: `CLAUDE.md` says a cloud session never starts from an issue
    without the label (read on 2026-12-18; not run as a test).

## Open

- **The two Neon `TBD` dates** in `.claude/context/agentic-setup.md` ("TBD"
  section: the date the owner signs in to the Neon MCP server, and the date the
  owner installs the Neon agent skills at user scope) are the last task of
  #110. Only the owner knows them. #110 was closed with this task not done,
  and it was **reopened on 2026-12-18** for these two rows (label
  `owner-decision`). The hub's Open items link #110 for them.
- **The issue form on GitHub** (see above): not checked.

**Done: the preview branch in Neon.** The full text says "delete it after the
merge, with the owner's yes". Neon made the branch
`preview/claude/p7-02-records-19b696` (`br-lucky-thunder-b1ov3ckw`) for #130,
although the pull request built no preview (DEF-035a). The planning session
deleted it on 2026-12-18 at 08:56 UTC, with the owner's yes in the chat
("Delete the four"). This is the planning session's word; it was not read from
Neon. Old branches are in
[#116](https://github.com/denysLystopadskyy/lesson-planner/issues/116).

Depends on nothing. No file of the app or the API changed.
