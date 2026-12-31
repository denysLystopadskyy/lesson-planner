# Lesson Tracking Implementation Plan — Phases 7 and 8

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement a batch task by task (the owner named it on 2026-12-17). In a cloud session without that plugin, follow the batch page and `.claude/context/testing.md` Part 1. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The main page shows the week and what the teacher earned, she confirms each lesson, and her data moves safely from one document into tables.

**Architecture:** The week appears first, read only, on today's data. Then the ground work makes releases safer and the server code easier to grow. Then groups and lessons get tables, the app switches to them without a visible change, and the new features follow on top. Every batch is one pull request and can go to production alone.

**Tech Stack:** React 19, Vite 8, TypeScript 6 strict, Hono 4, drizzle-orm 0.45 with `pg`, Neon Postgres 18, PGlite 0.5.8 in tests, Vitest 5, Playwright 1.63 with the Screenplay layer.

**Spec:** [Lessons and week view](../specs/2026-12-17-lessons-and-week-view-design.md) and [the whole direction](../specs/2026-12-17-lesson-tracking-overview.md). The data rules DM-1 to DM-30 are in [data-modeling.md](../../../.claude/context/data-modeling.md). Read them with this plan.

## How to use this plan

- **This page is the map.** It fixes the order, the files, the names and the test focus of every batch.
- **Each batch has its own page in `docs/plan/`**, made from [batch-template.md](../../plan/batch-template.md). The page has the test conditions and the small steps. [Batch 8.1](../../plan/p8-01-week-schedule.md) is written and ready.
- **The next pages are written when their turn comes**, in a local session with the ISTQB skills, and committed before the code. The reason: batch 7.4 decides where shared code lives, and a page written before that would name the wrong files.
- **A batch gets the label `cloud-ready`** when its page has complete test conditions and the table below says "cloud".

## Global Constraints

- Red commit first, then green, with both SHAs and the failure message in the TDD log (`testing.md` §1.5).
- The name of the test technique stands in the `describe` title of every coverage group.
- TypeScript strict, no `any`. Class names are joined with `cx()`. File names are kebab-case, components PascalCase.
- The deployed server entry imports published npm packages only. Since 7.4 it is built from `server/` and `shared/`, which may import each other by relative paths ([backend.md](../../../.claude/context/backend.md), "Decided on 2026-12-18").
- A database migration only adds. It reaches Neon production before the batch that needs it merges, and only with the owner's yes.
- Weeks start on Monday. Prices are 0 to 1,000,000 with at most two decimals. Participants are 1 to 500. Lesson length is 5 to 1440 minutes, 60 at first.
- A late cancellation is less than 24 hours before the start. Exactly 24 hours is not late.
- Limits: 256 KB and 500 items for one `changes` request, 2 MB for a replacement.
- The repository is public: no names, prices, earnings or lesson counts of a real planner in any file, issue or screenshot.
- Documents are in plain English, B2 level.

## Review Focus

Cases the spec implies and a person will meet. Each has a test in the batch named.

1. **The page stays open over midnight.** When she looks at it again on Monday, it shows the new week. → 8.1
2. **Two groups have the same name, or a name is very long.** Both lessons are shown, and the row does not break the page. → 8.1
3. **She clicks "Completed" twice on a slow connection.** The lesson is completed once and counted once. → 8.8
4. **She travels, and her laptop has another time zone.** "Today" and "to confirm" follow the time zone of her account. → 8.7
5. **She changes the currency of a group after lessons were completed.** The old lessons stay in the old currency, and the week shows both totals. → 8.9

## The batches

| Batch | What it delivers                                            | Issue            | Needs                      | Where |
| ----- | ----------------------------------------------------------- | ---------------- | -------------------------- | ----- |
| 8.1   | The week schedule, read only. **Goes first**                | #119             | —                          | local |
| 7.1   | The TDD evidence tests pass on every machine                | #115             | —                          | cloud |
| 7.2   | Correct README, agent setup record, issues as the task list | #108, #109, #110 | —                          | cloud |
| 7.3   | Vite and the Neon sign-in package are up to date            | #114             | —                          | local |
| 7.4   | Server code in several files, shared code in one place      | #111             | —                          | local |
| 7.5   | The signed-out planner goes; a local test sign-in           | #104             | 7.3                        | local |
| 7.6   | Browser tests start signed in and can choose a time zone    | #112, #113       | 7.5                        | cloud |
| 7.7   | Backups that reach back at least one day: **a post step**   | #103             | 8.10 (owner, 2026-12-19)   | local |
| —     | CI is a required check (a GitHub setting)                   | #101             | owner                      | owner |
| 8.2   | Limits for prices, currencies and repeated dates            | #120             | 7.5                        | cloud |
| 8.3   | Tables, history, the conversion, and `open`                 | #121             | 7.4, 8.2                   | cloud |
| 8.4   | Saving routes: `changes`, replace, delete, conflicts        | #122             | 8.3                        | cloud |
| 8.5   | The browser side of saving, not yet switched on             | #123             | 8.4                        | cloud |
| 8.6a  | The server is ready for the move, not switched on           | #124             | 8.5                        | local |
| 8.6b  | **The switch:** her data moves                              | #124             | 8.6a, 7.6, #101            | local |
| 8.7   | Participants, usual times, lesson times, time zone          | #125             | 8.6b                       | local |
| 8.8a  | The rules to confirm, cancel, postpone, move and undo       | #126             | 8.7                        | local |
| 8.8b  | The screens of those rules                                  | #173             | 8.8a, a redesign direction | local |
| 8.9   | The amounts of the week; earlier lessons                    | #127             | 8.8b                       | local |
| 8.10  | Neutral words for other activities                          | #128             | 8.9                        | cloud |

- **How the steps of the design map to batches:** step 1 is 8.1; step 2 is Phase 7; step 3 is 8.2 to 8.4; step 4 is 8.5 and 8.6; step 5 is 8.7; step 6 is 8.8 and 8.9; step 7 is 8.10.
- **This plan, the design and the data rules go to `main` first**, in one pull request with documents only. A cloud session can read only what is on GitHub.
- **What can run at the same time:** 8.1, 7.1, 7.2, and then 7.3 followed by 7.4. 7.3 and 7.4 both change `package.json`, so one waits for the other. Every batch also changes its row on the plan hub: take `main` in again before the merge.
- **At most three pull requests are open at once.** Each makes a Neon branch, and 5 of the 10 branches of the Free plan are in use (2026-12-17). Delete the old Neon branches of #116 first.
- **"Local"** means: the batch needs new macOS pixel baselines, a preview or production check, or the owner.
- Every pull request makes a Neon copy of her data (#102, #106). Delete that branch after each merge, with the owner's yes.

## Names that several batches share

The exact names are fixed here, so that batches written at different times fit together. Where the files live is decided in 7.4. The plan assumes `shared/planner/`, used by the app and the server. If 7.4 fails, the app keeps its copy in `app/src/planner/`, the server has its own in the entry, and a parity test compares them.

```ts
// shared/planner/types.ts — batch 8.3
type Id = string; // a UUID in lower case, made in the browser (DM-7)
type TimeKey = string; // "17:00"
type LessonStatus =
  "planned" | "completed" | "cancelled" | "postponed" | "moved";

type GroupItem = {
  id: Id;
  name: string;
  priceMinor: number;
  currency: string;
  participants: number | null;
  usualTimes: Partial<Record<"1" | "2" | "3" | "4" | "5" | "6" | "7", TimeKey>>; // "1" is Monday
  usualMinutes: number;
  position: number;
  months: Record<MonthKey, number>; // price in minor units
};

type LessonItem = {
  id: Id;
  groupId: Id;
  localDate: DateKey;
  startTime: TimeKey | null;
  minutes: number;
  timeZone: string;
  status: LessonStatus;
  movedTo: Id | null;
  chargedMonth: MonthKey;
  stillPaid: boolean;
  closedAt: string | null;
  earned: { priceMinor: number; participants: number; currency: string } | null;
};

type Versioned<T> = { value: T; updatedAt: string };

type Planner = {
  revision: number;
  replacedRevision: number; // batch 8.6c: the number of the last replacement
  timeZone: Versioned<string>;
  confirmFrom: DateKey | null;
  groups: Versioned<GroupItem>[];
  lessons: Versioned<LessonItem>[];
  settings: Versioned<Settings> | null;
  template: Versioned<string | null> | null;
};

// the body of POST /api/planner/open — batch 8.3; confirmFrom is sent from 8.9 on
// and saved only when the server has none
type OpenRequest = { timeZone: string; confirmFrom?: DateKey };

// shared/planner/convert.ts — batch 8.3
const fromDocument: (
  data: Group[],
  timeZone: string,
  newId: () => Id,
) => { groups: GroupItem[]; lessons: LessonItem[] };
const toDocument: (groups: GroupItem[], lessons: LessonItem[]) => Group[];

// shared/planner/changes.ts — batch 8.4
type ItemKind = "group" | "lesson" | "settings" | "template" | "timeZone";
type Change = { kind: ItemKind; id: string; base: string | null } & (
  | { value: unknown }
  // a group deletion lists every lesson of the group it knows (batch 8.5)
  | { deleted: true; lessons?: { id: Id; base: string }[] }
); // a template of null is a value, not a deletion
// the body of POST /api/planner/changes; batch 8.6c: the replacement the
// sender's planner is from (a tab from before 8.6c does not send it)
type ChangesRequest = { changes: Change[]; replacedRevision?: number };
// the body of PUT /api/planner; the server gives every item a new version
type ReplaceRequest = {
  revision: number;
  replacedRevision?: number; // batch 8.6c, as in ChangesRequest
  timeZone: string;
  groups: GroupItem[];
  lessons: LessonItem[];
  settings: Settings;
  template: string | null;
};
type ChangesAnswer = {
  revision: number;
  written: boolean; // batch 8.5: the revision rose for this request
  saved: { kind: ItemKind; id: string; updatedAt: string | null }[];
};
type Conflict =
  | {
      kind: ItemKind;
      id: string;
      reason: "newer" | "deleted" | "day-taken" | "group-deleted";
      current: Versioned<unknown> | null;
    }
  // batch 8.5: a group deletion meets a lesson it did not know, or knew older
  | {
      kind: "group";
      id: Id;
      reason: "lessons-changed";
      current: Versioned<GroupItem>;
      lessons: Versioned<LessonItem>[]; // every lesson of the group, as stored
    };
// the body of every 409 of the saving routes; `replaced` (batch 8.6c): another
// device replaced the whole planner, so the sender can only load again
type ConflictAnswer = {
  revision: number | null;
  conflicts: Conflict[];
  error?: string;
  replaced?: true;
};

// shared/planner/lesson-life.ts — batch 8.8a (built; the length of one lesson
// went, by the owner's "Time only" of 2026-12-31)
type LessonAction =
  | { type: "add"; groupId: Id; on: DateKey; startTime: TimeKey | null }
  | { type: "changeTime"; startTime: TimeKey | null }
  | { type: "complete" }
  | { type: "cancel"; stillPaid: boolean }
  | { type: "postpone" }
  | { type: "move"; to: DateKey; startTime: TimeKey | null; newId: Id } // from planned or postponed
  | { type: "remove" }
  | { type: "undo" };
const applyAction: (
  // the zone of the account says what "today" is
  planner: { timeZone: string; groups: GroupItem[]; lessons: LessonItem[] },
  lessonId: Id, // for "add": the id of the new lesson
  action: LessonAction,
  now: Date,
) => { ok: true; lessons: LessonItem[] } | { ok: false; reason: Refusal };
// the answer the app proposes to "less than 24 hours before?"; null: she chooses
const isLateCancel: (lesson: LessonItem, now: Date) => boolean | null;

// shared/planner/amounts.ts — batch 8.9
type Amounts = {
  earned: number;
  earnedNotHeld: number;
  toConfirm: number;
  planned: number;
};
const weekAmounts: (
  planner: { groups: GroupItem[]; lessons: LessonItem[] },
  monday: DateKey,
  now: Date,
) => { byCurrency: Record<string, Amounts>; groupsWithoutNumber: Id[] };
```

## Phase 7 — Ground work

Each issue has the problem and the "done when". This section adds only what the plan decides.

### 7.1 — The TDD evidence tests pass on every machine (#115)

- **Files:** `scripts/check-tdd-evidence.mjs`, `scripts/check-tdd-evidence.git.test.mjs`.
- **Test focus:** equivalence partitioning on the setting: absent, empty, a list of packages.

### 7.2 — The records are right, and issues are the task list (#108, #109, #110)

- **Files:** `README.md`, `docs/functionality.md`, `.claude/context/agentic-setup.md`, `docs/plan/batch-template.md`, `docs/plan/README.md`, `CLAUDE.md`, new `.github/ISSUE_TEMPLATE/batch.yml`.
- **Exception in the TDD log:** docs only.

### 7.3 — Vite and the Neon sign-in package (#114)

- **Files:** `package.json`, `package-lock.json`, `app/src/auth-client.ts`.
- **Test focus:** the existing suites as regression testing; a person signs in with Google on production.

### 7.4 — Server code in several files (#111)

- **Files:** a new `server/` folder for the source, `shared/` for code that the app also uses, `api/[...all].ts` as the built entry, `scripts/serve.mjs`, `vercel.json` or the build command, `api/deployed-entry.test.ts`.
- **Proof:** a preview deployment answers `/api/health` and `/api/documents`. Nothing local can show that.
- **Records:** `backend.md` ("`shared/` is not created" of 2026-11-15 ends here, or is confirmed).
- **Decided (2026-12-18, the [7.4 page](../../plan/p7-04-server-in-several-files.md)):** `shared/` exists, so the names above live in `shared/planner/`. Server routes go in `server/<subject>/`.

### 7.5 — The signed-out planner goes (#104)

- **Files:** `app/src/start-mode.ts`, `RemoteGate.tsx`, `StoreProvider.tsx`, `App.tsx`, `storage.ts`; deleted: `migration.ts`, `MoveDataDialog.tsx` and their specs; `scripts/` gets the local test sign-in for `npm run serve` and `npm run dev:app`.
- **Test focus:** the decision table of `startMode` again, now with three results: planner, sign-in screen, "cannot reach sign-in". An editable planner never appears without a session.
- **Closes:** DEF-029 and DEF-030 as "cannot occur", and DEF-042 (pinned in `sign-in-screen.spec.ts`).
- **Moved here from 7.6 (2026-12-18, the [7.5 page](../../plan/p7-05-signed-out-planner-goes.md)):** the 28 spec files that ran signed out now start signed in, opted in file by file. Without the signed-out planner they could not pass, so 7.5 could not meet its own exit criteria. Also: `Toolbar.tsx` (the backup reminder goes), `auth-client.ts` (a `401` and Try again), `scripts/dev.mjs` and one line of `package.json` (`dev:app` needs the API).

### 7.6 — Tests start signed in and can choose a time zone (#112, #113)

- **Files:** `e2e/ui/fixtures/test.ts`, the specs, `testing.md` §2.3 and §2.9.
- **What is left after 7.5:** the fixture's default becomes signed in; the explicit `signedIn: true` of each file can go; `plannerState` either goes or is renamed for the few specs that seed an old browser on purpose; the time zone (#113); the CI time.
- **Proof that nothing is lost:** the list of test titles before and after, with a reason for every difference.
- **Decided (2026-12-18, the [7.6 page](../../plan/p7-06-tests-start-signed-in.md)):** "signed in" is a token minted for each test and a stubbed session, not the local sign-in routes, which have one fixed user. `plannerState` is now `oldBrowser`.

### 7.7 — Backups (#103)

- **Postponed by the owner on 2026-12-19, in chat: "Postpone backups as post steps in our plan".** This batch is no longer a condition of 8.6. It runs after batch 8.10, as a post step (see "After Phase 8").
- The owner chooses the mechanism. One restore drill from at least one day back is recorded in `backend.md`.

## Phase 8 — Lessons and week view

### 8.1 — The week schedule, read only

The full page: [p8-01](../../plan/p8-01-week-schedule.md).

### 8.2 — Limits for stored values

- **Files:** `app/src/GroupModal.tsx`, `CalendarEditor.tsx`, `csv.ts`, `backup.ts`, a new `app/src/limits.ts`, and `isGroup` on the server.
- **Produces:** `checkPrice(text: string): { ok: true; price: number } | { ok: false; reason: string }`; the server's `400` names the group and the value.
- **Test focus:** 3-value boundary values: -0.01, 0, 0.01; 999,999.99, 1,000,000, 1,000,000.01; 19.99 is accepted, 19.999 is refused. They replace the pinned -5 and 999999999 cases. A refused value never blocks the save of another group.
- **On release day:** count on production, read only, that no stored value breaks a limit.

### 8.3 — Tables, history, the conversion, and `open`

- **Files:** `db/schema.ts`, a new migration, `shared/planner/types.ts`, `shared/planner/convert.ts`, the server route `POST /api/planner/open`, `api/documents-scope.test.ts` with the new tables.
- **Her data must not move early.** The server app is made by `createApp({ planner: boolean })`. The deployed entry uses `false` until 8.6, so every `/api/planner` route answers `404` in production. Tests use `true`. If `open` ran before 8.6, the app would keep saving to the old document, and 8.6 would then show old data.
- **A test asks the deployed entry** for `/api/planner/open` and expects `404`. Batch 8.6 changes that line and that test.
- **Test focus:** the round trip `toDocument(fromDocument(x))` equals `x`, on every stored fixture and on random planners (metamorphic testing); two `open` calls at the same time move once; a failed comparison leaves no row. Fault seeding: a lost date, a price off by one, a month without its price.
- **Types from the driver:** one test sends every column through the real `pg` conversion (DM-17).
- **With the owner's yes:** the migration is tested on a Neon branch, then applied to production before the merge.

### 8.4 — Saving routes

- **Files:** the server routes `POST /api/planner/changes`, `PUT /api/planner`, `DELETE /api/planner`, `shared/planner/changes.ts`, and the runbook `db/runbooks/restore-planner.sql` (one row, or everything at a given time).
- **History:** every change writes the old row to `row_history` in the same transaction. Versions older than 90 days are removed on a save.
- **Test focus:** a decision table of the four two-device cases × keep mine or use saved; all or nothing; the same change sent twice is saved once; a broken database rule is a `409` and never a `500`; a version of 89, 90 and 91 days; the runbook runs on PGlite; user B can never read or change user A's rows.

### 8.5 — The browser side of saving

- **Files:** new `app/src/planner-api.ts`, `planner-sync.ts`, `planner-backup.ts` (version 2, and version 1 through `fromDocument`).
- **Test focus:** which items changed; a save of more than 500 items is split, groups first and both halves of a move together; the revision rule (state transitions: current, behind, behind with unsaved edits).
- **Not switched on:** only the tests use these modules. `state-management.md` gets the new trigger 4 and the answer for trigger 2.

### 8.6 — The switch

- **Split on 2026-12-19 (owner, in chat: "Split in two").** The batch was too large for one pull request. **8.6a** ([page](../../plan/p8-06a-server-ready-for-the-move.md)) is the server half that ships inert: `410` on the old routes for a moved account, the DEF-047 locks proven on a real Postgres, the runbook `return-to-documents.sql`, and the rehearsal script. **8.6b** is everything else below: `planner: true`, the app files, the browser tests, the rehearsal on release day and the release-day list (on the 8.6a page).
- **8.6b** ([page](../../plan/p8-06b-the-switch.md)) built the switch on 2026-12-19. The screens keep the old group shape through an adapter (`app/src/planner-screen.ts`), so `schedule.ts`, `message.ts` and `csv.ts` did not change; the page says why.
- **Files:** the server entry with `planner: true`, `StoreProvider.tsx`, `RemoteGate.tsx`, `store.ts`, `App.tsx`, `ConflictDialog.tsx`, `route.ts` (`#/group/<id>`), `schedule.ts`, `message.ts`, `csv.ts`, `erase-account.ts`; `410` on the old routes; the runbook `db/runbooks/return-to-documents.sql`.
- **Before the merge:** #101 is done; the move ran on a Neon branch of production on the same day; a Neon snapshot exists; the teacher has a backup file.
- **Without 7.7 (owner, 2026-12-19: "Postpone backups as post steps in our plan").** The three safety steps above cover the switch: the rehearsal on a branch of production on the same day, one Neon snapshot before the merge (the Free plan allows one manual snapshot), and the teacher's backup file. **What it costs:** after the switch, a mistake that is noticed later than 6 hours (Neon's restore window on the Free plan) rests only on that snapshot, on the backup file, and on the history of rows, which lives in the same database.
- **Test focus:** every payment message of every group and month is the same before and after, byte for byte; move, change, go back, compare, move again; an old tab gets `410`; the browser test with two tabs.
- **After the merge, on production:** a person compares the number of groups and lessons and two payment messages. Batch 8.7 merges only after that, because then there is no way back.

### 8.7 — Participants, usual times, lesson times, time zone

- **Merged and closed on 2026-12-31** (#170, `4eba791`). The teacher's first open of the new version is not verified. What was built differs from the lines below: see the [page](../../plan/p8-07-lesson-times.md).
- **Files:** `GroupModal.tsx`, `AccountView.tsx`, `WeekView.tsx`, a new `GroupSetupForm.tsx` (all groups in one form), `app/src/lesson-times.ts`.
- **Test focus:** which planned lessons get a new usual time (decision table: no time, old usual time, changed by hand × past, today, later); "today" in the time zone of the account; both clock changes in `Europe/Warsaw`.

### 8.8 — Confirm, cancel, postpone, move, undo

**Split on 2026-12-31** by the owner: "Rules now, screens later (Recommended)" ([record](https://github.com/denysLystopadskyy/lesson-planner/issues/126#issuecomment-8261192153)). The new main page of the redesign would change these screens. Each new batch writes its own page.

#### 8.8a — The rules, no screen (#126)

- **Page:** [p8-08a](../../plan/p8-08a-lesson-rules.md). The rules, the repair of "Use the saved version" and `paymentMessageOf` are built there.
- **Decided:** a step that the life table does not list is refused in the app only (owner, 2026-12-31: "In the app only (Recommended)").
- **Left for 8.8b, before its first button writes a state:** the list "What issue #126 lists and this batch does not do" on that page.
- **Needs:** 8.7. It starts when the closing records of 8.7 are merged.
- **First:** DEF-052 to DEF-055 and DEF-071 (all in `app/src/planner-sync.ts`).
- **Files:** `shared/planner/lesson-life.ts`, `message.ts` (charged month).
- **Test focus:** every row of the life table, and every refused combination (all transitions); who × late × status for the payment; 23:59, 24:00 and 24:01 hours before; a move into another month leaves the sum of all months unchanged.
- **Golden example for the payment:** 8 lessons at 500, one postponed to the next month. The first month stays 4,000, and the next month does not charge that lesson.

#### 8.8b — The screens (#173)

- **Direction chosen on 2026-12-31:** [The planner around a calendar](../specs/2026-12-31-app-redesign-design.md). To be planned again by the orchestrating session. The lines below are from before that choice.
- **Needs:** 8.8a; the owner's choice of a redesign direction (research report RP-15, being written on 2026-12-31); and the research, the demo and the owner's approval of [ui-design.md](../../../.claude/context/ui-design.md).
- **First:** a clickable mock-up of the list, the dialog and the cancel question. The teacher sees it before the code.
- **Files:** `LessonsToConfirm.tsx`, `LessonsToReschedule.tsx`, `LessonDialog.tsx` (made in 8.7 with the start time only), `CancelLessonDialog.tsx`, `WeekView.tsx`, `CalendarEditor.tsx` (locked days).
- **Test focus:** the question before a group is deleted names its completed lessons; every control is at least 24 × 24 pixels on a phone.

### 8.9 — The amounts of the week

- **Direction chosen on 2026-12-31:** [The planner around a calendar](../specs/2026-12-31-app-redesign-design.md). The amounts become two figures for the period on screen (day, week or month). To be planned again by the orchestrating session.
- **Files:** `shared/planner/amounts.ts`, `WeekAmounts.tsx`, `EarlierLessons.tsx`; `confirm_from` is set at the first start.
- **Test focus:** decision table: status × end passed × number known × currency; totals with two currencies; a lesson that ends exactly now; the amount above 2.1 billion minor units.

### 8.10 — Neutral words

- **Screens:** the redesign keeps this batch. Its words go on the screens of [The planner around a calendar](../specs/2026-12-31-app-redesign-design.md).
- **Files:** `app/index.html`, `App.tsx`, `SignInScreen.tsx`, `message.ts` (the default template only), labels that say "student".
- **Test focus:** a template that a user has written stays as it is; the golden message changes on purpose in one place.

## After Phase 8

- **Post step: batch 7.7, backups (#103).** Moved here by the owner on 2026-12-19 ("Postpone backups as post steps in our plan"). It needs the owner's choice of mechanism and one restore drill from at least one day back.

Google Calendar, payments, and Classroom with Miro each get their own design and plan ([the whole direction](../specs/2026-12-17-lesson-tracking-overview.md)). Before the Calendar design, the owner looks up in the Google Cloud Console how the calendar permission is classified.

**Phase 9 (Google Calendar), direction chosen on 2026-12-31:** one public calendar for each group, for the students: [The planner around a calendar](../specs/2026-12-31-app-redesign-design.md), Part 5. To be planned again by the orchestrating session.
