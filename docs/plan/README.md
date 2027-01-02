# Execution plan — from one HTML file to a tested React app on Vercel and Neon

This is the plan hub. There is one page per batch, and one batch per pull
request into `main`. Decisions live in the [context files](../../CLAUDE.md),
not here. A closed batch has a short page that names the commit holding its
full text ([testing.md](../../.claude/context/testing.md) §1.6, owner,
2026-12-09). This hub was shortened on 2026-12-09; its full text before that
is `39106ad:docs/plan/README.md`.

- Research behind the plan: [docs/research/](../research/README.md). The service
  evaluation that shaped Phases 4–6 is
  [RP-10](../research/rp10-service-evaluation/rp10-service-evaluation.md).
- Known defects: [DEF registry](def-registry.md). What the work taught us:
  [Lessons learned](lessons-learned.md). New pages start from the
  [batch template](batch-template.md).

## Where the project stands (2026-12-10)

**The teacher uses the Vercel site, and her data is in Neon.** She moved on
2026-12-09 (batch [4.3](p4-03-cutover-to-vercel.md)), and GitHub Pages was
disabled on 2026-12-10 ([4.4](p4-04-retire-github-pages.md)). Every planned
batch of Phases 1 to 6 is closed. Phases 7 and 8 are planned (2026-12-17). Phase 10, the redesign, and an outline of Phase 9 are planned too (added 2026-12-31). Everything
still owed from before is in **Open items** below.

## Phases

| Phase                     | Goal                                                                                      | Batches      | Status                                                                                 |
| ------------------------- | ----------------------------------------------------------------------------------------- | ------------ | -------------------------------------------------------------------------------------- |
| 1 — Test infrastructure   | Cover the one-file app with Playwright tests                                              | 1.0 – 1.13   | Closed 2026-09-06                                                                      |
| 2a — React, one big App   | The same app inside one `<App>`, deployed the new way                                     | 2a.1 – 2a.4  | Closed 2026-09-06                                                                      |
| 2b — Componentization     | Components, styles, icons, visual tests, routing, a state store                           | 2b.1 – 2b.10 | Closed 2026-09-07                                                                      |
| 3 — Stabilization         | Fix the pinned defects, clean up, verify accessibility                                    | 3.1 – 3.7    | Closed 2026-09-12                                                                      |
| 4 — Hosting migration     | A Vercel project, one API function, the move, GitHub Pages retired                        | 4.1 – 4.4    | Closed 2026-12-10                                                                      |
| 5 — Sign-in               | Neon database plumbing, Google sign-in through Neon Auth, the allowlist webhook, a review | 5.0 – 5.10   | Closed 2026-10-17                                                                      |
| T — Test process (ISTQB)  | The test strategy, the batch template, the session setup, a CI check for TDD evidence     | T.1 – T.10   | Closed 2026-12-09 (T.4–T.9 superseded)                                                 |
| 6 — Data in the database  | Server-first: the documents API, remote mode, the move of local data, Backup, erasure     | 6.0 – 6.6    | Closed 2026-12-09                                                                      |
| 7 — Ground work           | Safer releases, server code in several files, the signed-out planner removed              | 7.1 – 7.7    | Planned 2026-12-17                                                                     |
| 8 — Lessons and week view | The week on the main page, tables for groups and lessons, confirmation, weekly earnings   | 8.1 – 8.16   | 8.1 to 8.8a, 8.9a, 8.11, 8.12 and the rules of 8.8b and 8.9b merged; the rest planned  |
| 9 — Students' calendars   | One public Google calendar for each group, for the students; merged after Phase 10        | Outline      | Outline 2026-12-31                                                                     |
| 10 — Redesign             | The new look, Account, three places, the calendar and the money                           | 10.1 – 10.4  | 10.1 to 10.3 merged by 2027-01-02; of 10.4 the rules are merged, the screens in review |

## History of the plan

- **2026-09-01** — the plan and the context files are written from the eight
  research reports and their synthesis (RP-01 to RP-09).
- **2026-09-09** — RP-10 evaluates Vercel, Neon and Better Auth. Hosting
  becomes its own Phase 4, before sign-in (Phase 5) and data (Phase 6).
- **2026-09-17** — sign-in moves to Neon Auth (owner,
  [5.5](p5-05-switch-to-neon-auth.md)). The self-run Better Auth server is
  removed in 5.7; the allowlist becomes a webhook (5.6). Pages 5.1–5.3 stay as
  the plan they were and are marked replaced.
- **2026-10-17** — the review RP-11 finds the records behind Neon Auth (5.9)
  and dead test code (5.10). A new Phase T writes the test strategy in ISTQB
  terms.
- **2026-11-15** — Phase 6 becomes server-first and moves ahead of Phase T and
  of the move (owner). Neon is the main store when she is signed in. The
  teacher moves after 6.6, once, into her account. T.10 is absorbed into 6.0.
- **2026-12-08** — 6.6 runs the data-layer security check; DEF-033 to DEF-035
  are found.
- **2026-12-09** — the teacher moves and confirms her data (4.3). DEF-035 is
  re-rated high and partly mitigated (DEF-035a). GitHub Pages retires at once
  (4.4). Closed pages are shortened, and T.4–T.9 are superseded (owner).
- **2026-12-10** — GitHub Pages is disabled and its workflow, the moved banner
  and the `/moved/` build are deleted (4.4).
- **2026-12-17** — lesson tracking is designed and approved (owner): the
  [direction](../superpowers/specs/2026-12-17-lesson-tracking-overview.md), the
  [design](../superpowers/specs/2026-12-17-lessons-and-week-view-design.md) and the
  [plan](../superpowers/plans/2026-12-17-lesson-tracking.md) with every batch of
  Phases 7 and 8. Groups and lessons get tables; GitHub issues become the task list.

## Open items

What is still owed is a list of GitHub issues, and each batch has its own issue
(owner, 2026-12-17; [CLAUDE.md](../../CLAUDE.md)). The list that stood here
before is in `065f727:docs/plan/README.md`. Each issue links to the page or
record that holds the detail.

- **Security and data:** [#102](https://github.com/denysLystopadskyy/lesson-planner/issues/102) (DEF-035: since [DEF-035b](def-035-no-automatic-previews.md) a pull request gets no preview; a preview made on request still copies her data),
  [#106](https://github.com/denysLystopadskyy/lesson-planner/issues/106) (the preview guard does not stop the Neon copy; solved by DEF-035b),
  [#101](https://github.com/denysLystopadskyy/lesson-planner/issues/101) (the `checks` job is a required check on `main` since 2026-12-21, owner: "Checks only"; closed with pull request #164 on 2026-12-21), [#103](https://github.com/denysLystopadskyy/lesson-planner/issues/103) (backups reach
  back 6 hours; the retention period and Neon's 90-day rule). #103 (batch 7.7) is a post step after batch 8.10
  (owner, 2026-12-19: "Postpone backups as post steps in our plan"); it is no longer a condition of batch 8.6.
- **Leftovers:** [#105](https://github.com/denysLystopadskyy/lesson-planner/issues/105) (the 5.4 checklist rows, the 6.6 carry-overs, the
  checks never recorded, the records and the owner confirmations).
- **Owner decisions:** [#131](https://github.com/denysLystopadskyy/lesson-planner/issues/131) (the `TBD`s in the test strategy),
  [#132](https://github.com/denysLystopadskyy/lesson-planner/issues/132) (DEF-015, the identifiers in git history),
  [#110](https://github.com/denysLystopadskyy/lesson-planner/issues/110) (the Neon MCP and skills setup items).
- **Small defects:** [#133](https://github.com/denysLystopadskyy/lesson-planner/issues/133) (DEF-027, DEF-032, Clear All without undo). DEF-041 (a `401` from the
  sign-in server) is in the [registry](def-registry.md) and has no issue yet.
- **From DEF-102** ([page](def-102-copy-and-close.md)): a close icon in every dialog, at the top right
  (owner, 2027-01-02: "Every dialog" and "Top right everywhere (Recommended)"). Only the payment message has it. It
  needs pictures and the owner's approval, and it starts after the screens of 10.4, which change the shared
  dialog. The issue is [#212](https://github.com/denysLystopadskyy/lesson-planner/issues/212).
- **From the audit of 2027-01-02** ([RP-21](../research/rp21-ui-rules-audit/rp21-ui-rules-audit.md)): DEF-110 to
  DEF-118 and the tickets [#212](https://github.com/denysLystopadskyy/lesson-planner/issues/212),
  [#213](https://github.com/denysLystopadskyy/lesson-planner/issues/213),
  [#214](https://github.com/denysLystopadskyy/lesson-planner/issues/214) and
  [#215](https://github.com/denysLystopadskyy/lesson-planner/issues/215). The
  [design](../superpowers/specs/2027-01-02-ui-repairs-design.md) is approved, with a
  [plan](../superpowers/plans/2027-01-02-ui-repairs.md) for the batches
  [10.5](https://github.com/denysLystopadskyy/lesson-planner/issues/217) and
  [10.6](https://github.com/denysLystopadskyy/lesson-planner/issues/218), before 8.8b, and
  [10.7](https://github.com/denysLystopadskyy/lesson-planner/issues/219), after it.
- **From batch 7.3:** [#147](https://github.com/denysLystopadskyy/lesson-planner/issues/147) (does a browser stay signed in after 7.3; the
  owner tests it). Why an older browser of the owner was signed out is not
  proven; see "Open" on the [7.3 page](p7-03-vite-and-neon-auth.md).
- **From batch 7.5:** [#133](https://github.com/denysLystopadskyy/lesson-planner/issues/133) also holds two leads (`scripts/serve.mjs`
  listens on every interface; a possible cause of DEF-032), and
  [#123](https://github.com/denysLystopadskyy/lesson-planner/issues/123) (batch 8.5) held the unused `store.ts` state and DEF-043; [8.5](p8-05-browser-side-of-saving.md) moved both to batch 8.6, which rebuilds the save loop.
  [#147](https://github.com/denysLystopadskyy/lesson-planner/issues/147) has a first answer: signed in, the planner opens on the live site
  (owner, 2026-12-18); the two-browser test is not reported yet.
- **From batch 7.4:** two items with no issue yet, both on the
  [7.4 page](p7-04-server-in-several-files.md) under "Still open": signed in
  on the live site, loading and saving are not confirmed after the server
  split; and the preview guard did not count `scripts/build-api.mjs`, which
  Vercel's build runs (solved by [DEF-035b](def-035-no-automatic-previews.md)).
- **From DEF-049** ([page](def-049-broken-character.md)): DEF-049 is fixed, which the 8.4 line below was
  written before. DEF-056 (a very deep body is a `500`, found by its review) is open.
- **Lesson tracking, from batch 8.1:** [#139](https://github.com/denysLystopadskyy/lesson-planner/issues/139) (fix DEF-036 to DEF-039; batch 10.4 does it, in review),
  [#140](https://github.com/denysLystopadskyy/lesson-planner/issues/140) (DEF-040, the intermittent test),
  [#141](https://github.com/denysLystopadskyy/lesson-planner/issues/141) (the owner shows the week page to the teacher).
- **From batches 8.3 to 8.6a** (pages [8.3](p8-03-tables-and-conversion.md), [8.4](p8-04-saving-routes.md), [8.5](p8-05-browser-side-of-saving.md), [8.6a](p8-06a-server-ready-for-the-move.md)): DEF-046 (`moved_to` is not tied to one group in the database) was fixed in 8.4 by a server check; there is no database rule. DEF-050 and DEF-051 (move defects of conflicts, pinned with skipped tests) are open, for 8.8b. DEF-052 to DEF-055 are fixed in [8.8a](p8-08a-lesson-rules.md). Batch 8.6b confirmed that none of DEF-050 to DEF-055 can happen until moves are written. DEF-056 (a very deep body is a `500` on the old `PUT`) is open on purpose; no file of the app sends to that route since 8.6b. Not verified: a signed-in load and save on production after #151 and #154. Risks R10 and R2 are not rated.
- **From batch 8.6** ([8.6b](p8-06b-the-switch.md), [8.6c](p8-06c-replaced-on-another-device.md)): **closed on 2026-12-31.** The switch and its follow-up are on production, and the owner answered "Accept the switch". Batch 8.7 ([#125](https://github.com/denysLystopadskyy/lesson-planner/issues/125)), next at that time, was the first batch after which there is no way back to the old document; Release-day step 13 lets it merge only after a person compared both planners on production (step 10). The owner's was compared on screen (B2, by the rule of its step). For the teacher's: (1) About 10:40 UTC the owner reported that the teacher had tested: "tested, everything is okay". The account had moved at 10:39:01, so this was the new version; it is a report that the teacher looked at the planner, not a recorded comparison with the teacher's note. (2) The planning session compared the rows in the database, group by group, and every check was true. (3) About 11:46 UTC the owner answered "Accept the switch", on a question card that said that batch 8.7, the next one, has no way back to the old storage. Step 13 asks for a person's comparison of both planners; for the teacher's planner the record is these three facts, and the owner accepted the switch on that basis. Not verified: the teacher's first sign-in and first save with the code of `d5f2e2d`. Open: DEF-060, DEF-061, DEF-069 (the Undo offer can end too early) and DEF-070 (the "Saved" time after a save that only removes; [#169](https://github.com/denysLystopadskyy/lesson-planner/issues/169)), all low, and DEF-067 (medium, low priority).
- **From batch 8.7** ([page](p8-07-lesson-times.md)): **closed on 2026-12-31.** It is on production (`4eba791`), and the owner checked it on their own account. Batch 8.8a was next (closed, below). Batch 8.8 is split (owner, 2026-12-31: "Rules now, screens later (Recommended)"): 8.8a ([#126](https://github.com/denysLystopadskyy/lesson-planner/issues/126)) has the rules and no screen; 8.8b ([#173](https://github.com/denysLystopadskyy/lesson-planner/issues/173)) has the screens and waits for 8.8a, 8.9a, 10.4 and an approved demo. **The redesign direction is chosen** (owner, 2026-12-31): [The planner around a calendar](../superpowers/specs/2026-12-31-app-redesign-design.md). **The batch plan of the redesign is approved** (owner, 2026-12-31): see the [plan](../superpowers/plans/2026-12-17-lesson-tracking.md); 8.10 stays, on the new screens. Where an older line or a DEF row says "for 8.8" about a rule or a conflict defect, it means 8.8a. **Not verified:** the teacher's first open of the new version; the owner wrote "skip", and the step was not done. An account that has saved a value of 8.7 has no way back to the old document. Open, each pinned with a skipped test: DEF-070 ([#169](https://github.com/denysLystopadskyy/lesson-planner/issues/169)) and DEF-071 to DEF-077 (severity and priority in the [DEF registry](def-registry.md); DEF-071 is fixed in 8.8a, with DEF-052 to DEF-055 and DEF-078; DEF-076 is fixed in 10.1). DEF-095 to DEF-098 are four findings of batch 10.3 (below). The first free defect number is DEF-101: DEF-099 and DEF-100 are from batch 8.12.
- **From batch 8.8a** ([page](p8-08a-lesson-rules.md)): **closed on 2026-12-31.** It is on production (`efc6240`), and the owner checked it in release steps R1 to R3. **R4 is not verified:** "Use the saved version" in two windows (DEF-071) was not tried on production. The teacher's first open of this version is not verified. Batch 10.1 was next (merged, below). Open, each pinned with a skipped test: DEF-050, DEF-051, DEF-079 (no batch), DEF-080 and DEF-081. What must be done before the first button of 8.8b writes a state is one list on that page, "What issue #126 lists and this batch does not do": DEF-050, DEF-051, DEF-080 and DEF-081, the five conditions from the review of batch 8.6b, the call of `paymentMessageOf` in `App.tsx`, and the rule of `remove` in the calendar editor.
- **From batches 8.9a and 10.1** (pages [8.9a](p8-09a-amounts.md), [10.1](p10-01-new-look.md)): both merged on 2027-01-01 (`ae06422`, `93d9819`) and live. **Owed by the owner:** release steps R1 to R8 on the 10.1 page ([#176](https://github.com/denysLystopadskyy/lesson-planner/issues/176)), **not done yet**. **Not verified:** Safari, Firefox, a real phone, a tablet, a screen reader and a text size of 200 percent with the new look; the figures of 8.9a on any screen. Open, with no test yet: DEF-082 to DEF-085 (known limits of the new look, [DEF registry](def-registry.md)). Two notes for batch 10.4 are on [#179](https://github.com/denysLystopadskyy/lesson-planner/issues/179).
- **From batch 10.2** ([page](p10-02-account.md)): **closed on 2027-01-01.** Merged (#189, `fd944b4`) and live. **Not verified by hand:** two release steps, the copy of the payment message to the clipboard (R6) and the backup file saved and loaded (R9); the owner answered "Skip both" ([#177](https://github.com/denysLystopadskyy/lesson-planner/issues/177)). Open and accepted by the owner, with no test yet: DEF-086 and DEF-087 ([DEF registry](def-registry.md)). A backup of version 2 brings its own time zone, and the question does not say so. **Also not verified:** the teacher has not seen it; Safari, Firefox, a real phone and a screen reader.
- **From the rules of 8.9b and 8.8b** (pages [8.9b](p8-09b-counts.md), [8.8b](p8-08b-lists.md)): merged on 2027-01-01 (#188, #190) and live, with no screen. [#180](https://github.com/denysLystopadskyy/lesson-planner/issues/180) and [#173](https://github.com/denysLystopadskyy/lesson-planner/issues/173) stay open for the screens; each page says what the screens must know. **Open for the screens:** which lessons "1 lesson to confirm" counts (to settle first), how `confirmFrom` reaches the app with the first request (8.8b), and the owner's words for the two counts of cancelled lessons (#180).
- **From batch 10.3** ([page](p10-03-three-places.md)): merged on 2027-01-02 (#193, `a52ba4c`) and live. **Owed by the owner:** release steps R1 to R7 on the page, **not done yet**. The merge closed [#178](https://github.com/denysLystopadskyy/lesson-planner/issues/178) itself, so the state of the issue does not show this. **Not verified:** Safari, Firefox, a real phone, the Android back gesture, a screen reader. Open, known, low priority, for a later batch with no number yet (owner, 2027-01-02: "Merge, record them (Recommended)"), each pinned with a skipped test: DEF-095 to DEF-098 ([DEF registry](def-registry.md)).
- **Next (2027-01-02):** batch 10.4 ([#179](https://github.com/denysLystopadskyy/lesson-planner/issues/179), [page](p10-04-calendar.md)) has its demo approved, and its parts without a screen are merged (#192, `9bcabc1`). Its two columns are on production since 2027-01-01, about 17:49 UTC ([record](https://github.com/denysLystopadskyy/lesson-planner/issues/179)). **Its screens are in review** (Part B of the page): the calendar, the money of the period, **Add lesson**, the bar with Undo, and the saving of a group's colour and letters. They wait for the owner's card with the real screens. Then the screens of 8.8b and 8.9b, 8.8c, 8.13 to 8.16, 8.10, then 7.7 with issue 102, and then Phase 9. Batch 8.12, the rules for 8.13, is merged (#205, `af72363`). The status sentences of one bullet in `CLAUDE.md` were updated the same day (#206, `2d0c7e2`), with the owner's yes on a question card, for that one bullet only: "Update it (Recommended)".
- **DEF-068** (a second Back can take her out of the app; low): open, **no batch**. The owner on 2026-12-22: "Leave it open". Look again when the teacher uses the app more often, or when skills or an MCP (Model Context Protocol) server for agents are planned.
- **The cancel rule is approved (the owner, 2027-01-01, about 22:00 UTC):** the design [The cancel rule: owed lessons and the free lesson](../superpowers/specs/2027-01-01-teacher-cancel-rule-design.md), with no question open ([picture](https://claude.ai/artifact/T2iymnbXB4CMm6E9iMXsVN)). Batch 8.11 ([page](p8-11-cancel-rule.md), [#196](https://github.com/denysLystopadskyy/lesson-planner/issues/196)) built its rules, before the screens of 8.8b and 8.9b. **Closed on 2027-01-02:** merged (#197, `cebb25c`) and live, and checked with the owner's account; the teacher's account was not opened. **Its migration `0004` is on production since 2027-01-01,** about 23:51 UTC, with the owner's yes, and the new columns are empty. Open, pinned with skipped tests, for 8.8b before its first button writes a state: DEF-093 and DEF-094 ([DEF registry](def-registry.md)).
- **Lessons like a calendar: the design is approved (the owner, 2027-01-02).** [Managing lessons like a calendar](../superpowers/specs/2027-01-02-calendar-like-lessons-design.md): one lesson or also all later ones, find a time, plan a month, teaching hours and holidays. Research: [RP-19](../research/rp19-calendar-like-lessons.md). The batches 8.12 to 8.16 are in the [plan](../superpowers/plans/2026-12-17-lesson-tracking.md), before Phase 9. Their issues are: [#199](https://github.com/denysLystopadskyy/lesson-planner/issues/199) (8.12), [#200](https://github.com/denysLystopadskyy/lesson-planner/issues/200) (8.13), [#201](https://github.com/denysLystopadskyy/lesson-planner/issues/201) (8.14), [#202](https://github.com/denysLystopadskyy/lesson-planner/issues/202) (8.15) and [#203](https://github.com/denysLystopadskyy/lesson-planner/issues/203) (8.16). **Batch 8.12 ([page](p8-12-later-lessons.md)) is closed:** merged on 2027-01-02 (#205, `af72363`) and live, and checked with a real account. It has the rules of a schedule change and of Remove, with no screen. Batches 8.13 to 8.16 are not built, and their issues are open. **Open from it, each pinned with skipped tests:** DEF-099 ("Keep this screen" after a move onto a taken day loses a paid lesson; the owner, 2027-01-02: "Repair it in 8.8b (Recommended)") and DEF-100 ([DEF registry](def-registry.md)). The owner also answered question 7 of the page, for that case only: "Her screen stays (Recommended)". **Left out, no batch:** an end or an archive for a group that stopped, and students.
- **Block the screen while a whole-planner operation runs:** [#166](https://github.com/denysLystopadskyy/lesson-planner/issues/166), design only, low priority, not scheduled.
- **Housekeeping and friends:** [#116](https://github.com/denysLystopadskyy/lesson-planner/issues/116) (old branches and preview
  databases; the preview branches of #116 itself were deleted on 2026-12-18),
  [#144](https://github.com/denysLystopadskyy/lesson-planner/issues/144) (delete the Neon preview branch when a pull request closes: two settings of the owner, steps O1 and O2 of [DEF-035b](def-035-no-automatic-previews.md)),
  [#117](https://github.com/denysLystopadskyy/lesson-planner/issues/117) (the checklist before the first friend joins).

## Batches

Status is the merge date and pull request. "Replaced" pages are the plan as it
was; the batches named replaced them. The merge order and its exceptions are
in the full hub at `39106ad`.

| Batch                                                             | Title                                                                                                | Status                          |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------- |
| [1.0](p1-00-docs-and-memory-bootstrap.md)                         | Docs and memory bootstrap                                                                            | Merged 2026-09-02, #1           |
| [1.1](p1-01-toolchain-bootstrap.md)                               | Toolchain bootstrap                                                                                  | Merged 2026-09-05, #2           |
| [1.2](p1-02-land-test-hooks.md)                                   | Land the test-hook index.html                                                                        | Merged 2026-09-05, #3 and #4    |
| [1.3](p1-03-scaffold-core.md)                                     | Scaffold core + smoke + testid contract                                                              | Merged 2026-09-05, #5           |
| [1.4](p1-04-feature-specs-1.md)                                   | Feature specs I                                                                                      | Merged 2026-09-05, #7           |
| [1.5](p1-05-feature-specs-2.md)                                   | Feature specs II                                                                                     | Merged 2026-09-05, #8           |
| [1.6](p1-06-eslint.md)                                            | ESLint                                                                                               | Merged 2026-09-05, #9           |
| [1.7](p1-07-ci-advisory.md)                                       | CI (advisory)                                                                                        | Merged 2026-09-05, #10          |
| [1.8](p1-08-coverage-groups.md)                                   | Coverage: groups                                                                                     | Merged 2026-09-05, #11          |
| [1.9](p1-09-coverage-schedule-calendar.md)                        | Coverage: schedule/calendar                                                                          | Merged 2026-09-06, #12          |
| [1.10](p1-10-coverage-overrides-pricing.md)                       | Coverage: overrides/pricing                                                                          | Merged 2026-09-06, #13          |
| [1.11](p1-11-coverage-message-template.md)                        | Coverage: message/template                                                                           | Merged 2026-09-06, #14          |
| [1.12](p1-12-coverage-csv.md)                                     | Coverage: CSV                                                                                        | Merged 2026-09-06, #15          |
| [1.13](p1-13-storage-contract.md)                                 | Storage contract specs                                                                               | Merged 2026-09-06, #16          |
| [2a.1](p2a-01-vite-scaffold.md)                                   | Vite scaffold in app/                                                                                | Merged 2026-09-06, #17          |
| [2a.2](p2a-02-deploy-workflow-runbook.md)                         | Deploy workflow + owner runbook                                                                      | Merged 2026-09-06, #18 and #20  |
| [2a.3a](p2a-03a-port-shell-storage.md)                            | Port: shell + storage adapter                                                                        | Merged 2026-09-06, #19          |
| [2a.3b](p2a-03b-port-groups.md)                                   | Port: groups                                                                                         | Merged 2026-09-06, #21          |
| [2a.3c](p2a-03c-port-calendar-overrides.md)                       | Port: calendar + overrides                                                                           | Merged 2026-09-06, #22          |
| [2a.3d](p2a-03d-port-template-message-csv.md)                     | Port: template/message/CSV, full suite                                                               | Merged 2026-09-06, #23          |
| [2a.3e](p2a-03e-port-styles.md)                                   | Port: the stylesheet, verbatim                                                                       | Merged 2026-09-06, #24          |
| [2a.3f](p2a-03f-layout-fix-visual-checks.md)                      | Layout fix + visual checks                                                                           | Merged 2026-09-06, #26          |
| [2a.4](p2a-04-cutover.md)                                         | Cutover                                                                                              | Merged 2026-09-06, #25          |
| [2b.1](p2b-01-logic-modules-adrs.md)                              | Logic modules + ADRs (Vitest, CSS)                                                                   | Merged 2026-09-06, #31          |
| [2b.2](p2b-02-toolbar-group-list.md)                              | Toolbar + group list                                                                                 | Merged 2026-09-07, #32          |
| [2b.3](p2b-03-group-modal.md)                                     | Group modal (dialog)                                                                                 | Merged 2026-09-07, #33          |
| [2b.4](p2b-04-calendar-editor.md)                                 | Calendar editor (keyboard)                                                                           | Merged 2026-09-07, #34          |
| [2b.5](p2b-05-template-review-modals.md)                          | Template + review modals                                                                             | Merged 2026-09-07, #35          |
| [2b.6](p2b-06-svg-icons.md)                                       | SVG icons replace emoji                                                                              | Merged 2026-09-07, #36          |
| [2b.7](p2b-07-styles-extraction.md)                               | Styles extraction + tokens                                                                           | Merged 2026-09-07, #37 and #38  |
| [2b.8](p2b-08-visual-regression.md)                               | Visual regression suite                                                                              | Merged 2026-09-06, #28 and #29  |
| [2b.9](p2b-09-hash-routing.md)                                    | Hash routing                                                                                         | Merged 2026-09-07, #39          |
| [2b.10](p2b-10-state-store.md)                                    | State store (built-in)                                                                               | Merged 2026-09-07, #40          |
| [3.1](p3-01-storage-guards.md)                                    | Storage guards (DEF-021, DEF-022)                                                                    | Merged 2026-09-11, #44          |
| [3.2](p3-02-input-import-sanitation.md)                           | Input/import sanitation (DEF-002, DEF-020)                                                           | Merged 2026-09-11, #45          |
| [3.3](p3-03-json-backup.md)                                       | Versioned JSON backup                                                                                | Merged 2026-09-11, #46          |
| [3.4a](p3-04a-interaction-defects.md)                             | Interaction defects                                                                                  | Merged 2026-09-12, #47          |
| [3.4b](p3-04b-csv-clipboard-defects.md)                           | CSV / data-reset defects                                                                             | Merged 2026-09-12, #48          |
| [3.5](p3-05-pii-template-cleanup.md)                              | Personal-data cleanup                                                                                | Merged 2026-09-12, #49 and #52  |
| [3.6](p3-06-a11y-verification.md)                                 | Accessibility verification                                                                           | Merged 2026-09-12, #50          |
| [3.7](p3-07-cleanup.md)                                           | Cleanup                                                                                              | Merged 2026-09-12, #51          |
| [4.1](p4-01-vercel-project-previews.md)                           | Vercel project + previews                                                                            | Merged 2026-09-15, #53          |
| [4.2](p4-02-api-skeleton-local-server.md)                         | API skeleton + local server                                                                          | Merged 2026-09-15, #55          |
| [4.2a](p4-02a-fix-vercel-entry.md)                                | Fix the entry the deployment could not start                                                         | Merged 2026-09-15, #57          |
| [4.2b](p4-02b-vercel-export-shape.md)                             | Export the shape Vercel actually reads                                                               | Merged 2026-09-15, #58          |
| [4.2c](p4-02c-one-function.md)                                    | One function, not four                                                                               | Merged 2026-09-15, #60          |
| [4.3a](p4-03a-moved-banner.md)                                    | The "moved" banner, built but switched off                                                           | Merged 2026-09-15, #61          |
| [4.3b](p4-03b-deployment-probe.md)                                | A probe that names the wall it hits                                                                  | Merged 2026-10-17, #80          |
| [4.3](p4-03-cutover-to-vercel.md)                                 | Cutover to the new origin                                                                            | Done 2026-12-09 (her move)      |
| [4.4](p4-04-retire-github-pages.md)                               | Retire GitHub Pages                                                                                  | Closed 2026-12-10               |
| [5.0](p5-00-neon-project-link.md)                                 | The Neon project, linked                                                                             | Merged 2026-09-17, #63          |
| [5.1](p5-01-neon-database-plumbing.md)                            | Neon project + database plumbing                                                                     | Replaced by 5.1a, 5.1b          |
| [5.1a](p5-01a-database-plumbing.md)                               | Database plumbing, proven without an account                                                         | Merged 2026-09-17, #64          |
| [5.1b](p5-01b-inline-the-seam.md)                                 | The seam moves into the entry                                                                        | Merged 2026-09-17, #65          |
| [5.2](p5-02-better-auth-google-allowlist.md)                      | Better Auth server                                                                                   | Replaced by 5.2a, 5.2b, 5.5–5.7 |
| [5.2a](p5-02a-better-auth.md)                                     | Better Auth, the allowlist, the test-only door                                                       | Merged 2026-09-17, #67          |
| [5.2b](p5-02b-api-routing-and-rate-limit.md)                      | The catch-all matched one segment                                                                    | Merged 2026-09-17, #68          |
| [5.3](p5-03-sign-in-ui-account-route.md)                          | Sign-in UI + account route                                                                           | Replaced by 5.3a, 5.3b          |
| [5.3a](p5-03a-sign-in-ui.md)                                      | Sign-in UI, account route, a session for tests                                                       | Merged 2026-09-17, #70          |
| [5.3b](p5-03b-hide-unavailable-sign-in.md)                        | A button that could only fail                                                                        | Merged 2026-09-17, #71          |
| [5.4a](p5-04a-response-headers.md)                                | Response headers and a policy somebody ran                                                           | Merged 2026-09-17, #72          |
| [5.5](p5-05-switch-to-neon-auth.md)                               | Switch to Neon Auth, park the self-run server                                                        | Merged 2026-09-17, #74          |
| [5.6](p5-06-allowlist-webhook.md)                                 | The allowlist, as a webhook                                                                          | Merged 2026-09-17, #75 and #76  |
| [5.8](p5-08-a-session-for-specs.md)                               | How a spec holds a session                                                                           | Merged 2026-09-17, #77          |
| [5.7](p5-07-neon-auth-client.md)                                  | The client moves to Neon; the server goes                                                            | Merged 2026-09-17, #78          |
| [5.4](p5-04-security-review.md)                                   | Security review I                                                                                    | Merged 2026-10-17, #79          |
| [5.9](p5-09-review-and-records.md)                                | The review, and the records catch up                                                                 | Merged 2026-10-17, #81          |
| [5.10](p5-10-dead-test-door.md)                                   | Remove the dead test door (DEF-028)                                                                  | Merged 2026-10-17, #83          |
| [T.1](pt-01-test-strategy.md)                                     | The test strategy in ISTQB terms                                                                     | Merged 2026-10-17, #84          |
| [T.2](pt-02-project-settings-hook.md)                             | Project settings and the SessionStart hook                                                           | Merged 2026-10-17, #85          |
| [T.3](pt-03-tdd-evidence-check.md)                                | A CI check for TDD evidence                                                                          | Merged 2026-10-17, #86          |
| [T.4](pt-04-rewrite-phase-1.md) – [T.9](pt-09-rewrite-phase-5.md) | Rewrite the closed pages to the template                                                             | Superseded 2026-12-09           |
| [T.10](pt-10-phase-6-pages-and-lessons.md)                        | Absorbed into 6.0; the lessons rewrite is an open item                                               | Absorbed 2026-11-16             |
| [DEF-031](def-031-tdd-evidence-merged-pages.md)                   | The TDD check skips merged batch pages                                                               | Merged 2026-11-29, #92          |
| [6.0](p6-00-record-server-first.md)                               | Record server-first and rewrite the Phase 6 pages                                                    | Merged 2026-11-16, #88          |
| [6.1](p6-01-documents-api.md)                                     | Documents API                                                                                        | Merged 2026-11-16, #90          |
| [6.4](p6-04-backup-menu.md)                                       | The Backup menu                                                                                      | Merged 2026-11-16, #89          |
| [6.2](p6-02-remote-store.md)                                      | Remote mode in the store                                                                             | Merged 2026-11-29, #91          |
| [6.3](p6-03-move-local-data.md)                                   | Move local data into the account, then clean localStorage                                            | Merged 2026-11-30, #94          |
| [6.5](p6-05-recovery-erasure.md)                                  | Recovery drills and erasure                                                                          | Merged 2026-12-07, #96          |
| [6.6](p6-06-security-closeout.md)                                 | Data-layer security check and close-out                                                              | Merged 2026-12-08, #97          |
| [DEF-035a](def-035-skip-docs-previews.md)                         | No preview build for a change that cannot change the deployment                                      | Merged 2026-12-09, #98          |
| [7.1](p7-01-tdd-evidence-npm-settings.md)                         | The TDD evidence tests pass on every machine                                                         | Merged 2026-12-17, #129         |
| [7.2](p7-02-records-and-issues.md)                                | The records are right, and issues are the task list                                                  | Merged 2026-12-17, #130         |
| [7.3](p7-03-vite-and-neon-auth.md)                                | Vite and the Neon sign-in package are up to date                                                     | Merged 2026-12-18, #143         |
| [DEF-040](def-040-wait-for-the-save.md)                           | Specs wait for the save they made                                                                    | Merged 2026-12-18, #146         |
| [DEF-049](def-049-broken-character.md)                            | A broken character is refused, not saved forever                                                     | Merged 2026-12-19, #157         |
| [7.4](p7-04-server-in-several-files.md)                           | The server code lives in several files, and one built file deploys                                   | Merged 2026-12-18, #149         |
| [7.5](p7-05-signed-out-planner-goes.md)                           | The signed-out planner goes, and local runs get a test sign-in                                       | Merged 2026-12-18, #148         |
| [7.6](p7-06-tests-start-signed-in.md)                             | Browser tests start signed in and can choose a time zone                                             | Merged 2026-12-18, #152         |
| [7.6a](p7-06a-ci-time.md)                                         | The `checks` job runs within its 5-minute limit                                                      | Merged 2026-12-19, #156         |
| 7.7                                                               | Backups that reach back at least one day                                                             | Post step after 8.10            |
| [8.1](p8-01-week-schedule.md)                                     | The week schedule, read only                                                                         | Merged 2026-12-18, #134         |
| [8.2](p8-02-limits-for-stored-values.md)                          | Limits for prices, currencies and repeated dates                                                     | Merged 2026-12-18, #150         |
| [8.3](p8-03-tables-and-conversion.md)                             | Tables for groups and lessons, the conversion, and `open`                                            | Merged 2026-12-18, #151         |
| [8.4](p8-04-saving-routes.md)                                     | The server saves changes, replaces and deletes the planner                                           | Merged 2026-12-18, #154         |
| [8.5](p8-05-browser-side-of-saving.md)                            | The browser side of saving, not switched on                                                          | Merged 2026-12-19, #155         |
| [8.6a](p8-06a-server-ready-for-the-move.md)                       | The server is ready for the move, not switched on                                                    | Merged 2026-12-19, #158         |
| [8.6d](p8-06d-rehearsal-workflow.md)                              | The rehearsal of the move and the snapshot run as one workflow                                       | Merged 2026-12-21, #162         |
| [8.6b](p8-06b-the-switch.md)                                      | The switch: her planner moves into the tables                                                        | Merged 2026-12-31, #159         |
| [8.6e](p8-06e-environment-branch-rule.md)                         | The first check of that workflow asks for "main only" and no administrator bypass                    | Merged 2026-12-21, #164         |
| [DEF-066](def-066-hook-time-limit.md)                             | A hook that starts a database gets 60 seconds, not 10                                                | Merged 2026-12-21, #165         |
| [DEF-035b](def-035-no-automatic-previews.md)                      | No automatic preview for a pull request                                                              | Merged 2027-01-01, #195         |
| [8.6c](p8-06c-replaced-on-another-device.md)                      | After a replacement on another device: reload, and no old Undo                                       | Merged 2026-12-31, #168         |
| [8.7](p8-07-lesson-times.md)                                      | Participants, usual times, lesson times and the time zone                                            | Merged 2026-12-31, #170         |
| [8.8a](p8-08a-lesson-rules.md)                                    | Rules to confirm, cancel, postpone, move and undo (no screen)                                        | Merged 2026-12-31, #183         |
| [10.1](p10-01-new-look.md)                                        | The new look in the code                                                                             | Merged 2027-01-01, #185         |
| [10.2](p10-02-account.md)                                         | Account and the defaults                                                                             | Merged 2027-01-01, #189         |
| [10.3](p10-03-three-places.md)                                    | Three places and the Groups page: see the [plan](../superpowers/plans/2026-12-17-lesson-tracking.md) | Merged 2027-01-02, #193         |
| [DEF-102](def-102-copy-and-close.md)                              | The payment message closes after half a second, and its way out is always in view                    | Merged 2027-01-02, #209         |
| [DEF-102, follow-up](def-102-copy-and-close.md)                   | Its close icon goes to the top right                                                                 | Pull request open               |
| [8.9a](p8-09a-amounts.md)                                         | Amounts for any period, rules (no screen)                                                            | Merged 2027-01-01, #186         |
| [8.9b, rules](p8-09b-counts.md)                                   | The counts of a month (no screen)                                                                    | Merged 2027-01-01, #188         |
| [10.4, rules](p10-04-calendar.md)                                 | The value of a lesson, the signs of groups, two columns as a file (no screen)                        | Merged 2027-01-01, #192         |
| 10.4                                                              | The calendar and the money: screens, with the bar with Undo and the columns on production            | In review, #179                 |
| [8.8b, rules](p8-08b-lists.md)                                    | The lists to confirm (no screen)                                                                     | Merged 2027-01-01, #190         |
| [8.11](p8-11-cancel-rule.md)                                      | The cancel rule, owed lessons and the free lesson: rules and data (no screen)                        | Merged 2027-01-02, #197         |
| 8.8b                                                              | Actions on a lesson: screens                                                                         | Planned, #173                   |
| 8.9b                                                              | Two figures and the counts: screens                                                                  | Planned, #180                   |
| 8.8c                                                              | Dragging                                                                                             | Planned, #181                   |
| [8.12](p8-12-later-lessons.md)                                    | This and all later lessons: rules (no screen)                                                        | Merged 2027-01-02, #205         |
| 8.13                                                              | This and all later lessons: screens                                                                  | Planned, #200                   |
| 8.14                                                              | Teaching hours and holidays                                                                          | Planned, #201                   |
| 8.15                                                              | Find a time, and a warning about an overlap                                                          | Planned, #202                   |
| 8.16                                                              | Plan a month for all groups                                                                          | Planned, #203                   |
| 8.10                                                              | Neutral words for other activities                                                                   | Planned, #128                   |
| Phase 9                                                           | Students' calendars (outline)                                                                        | Planned, #136                   |

## Phase gates

- **Phase 1 — closed by 1.13 (#16, 2026-09-06, "close Phase 1").** Gate: format, lint and typecheck exit 0; the suite
  passes three times in a row with only `fixme` skips.
- **Phase 2a — closed by the cutover 2a.4 (#25, 2026-09-06).** Gate: the full suite is green against the deployed
  app; the cutover pull request held only the expected changes.
- **Phase 2b — closed by 2b.10 (#40, 2026-09-07).** Gate: suite and unit tests green; visual baselines
  committed; the persistence contract (the same three keys) green.
- **Phase 3 — met 2026-09-12.** The DEF registry went from 17 open rows to one,
  DEF-027, deferred with a recorded decision. A corrupt seed shows recovery,
  not a dead page. The suite carries no `fixme` pins.
- **Phase 4 — closed 2026-12-10.** The live app is the Vercel origin; the
  teacher confirmed her data there (2026-12-09); GitHub Pages is retired
  (disabled 2026-12-10, 4.4). Two gate items were changed by the owner on
  2026-12-10, with reasons in
  [deployment.md](../../.claude/context/deployment.md): the full suite against
  production is replaced by a production smoke check (passed 2026-12-10), and
  the Hobby plan is accepted without Vercel Support's answer.
- **Phase 5 — met 2026-09-17.** Sign-in works on production through Neon Auth;
  an address not on the allowlist is refused by the webhook, observed end to
  end; the 5.4 checklist has a result per row.
- **Phase T — closed 2026-12-09.** The strategy (T.1), the session setup (T.2)
  and the TDD evidence check (T.3) are merged. The gate item "every batch page
  follows the template" is replaced by the short-page rule (owner,
  2026-12-09).
- **Phase 6 — met 2026-12-09.** RP-09 acceptance criteria 18, 19, 21 and 23
  are green (23 on the server, 6.1); the no-`localStorage` check in remote mode
  is green; the recovery drills are recorded (6.5); no `TBD` lacks a date and
  an owner; the teacher confirmed the move (4.3). The owner's real Google
  sign-in on production is done (6.6 D2, 2026-12-09). The 6.6 carry-overs are
  in Open items.
