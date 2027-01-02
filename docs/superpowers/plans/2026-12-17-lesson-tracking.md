# Lesson Tracking Implementation Plan — Phases 7 and 8

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement a batch task by task (the owner named it on 2026-12-17). In a cloud session without that plugin, follow the batch page and `.claude/context/testing.md` Part 1. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The main page shows the week and what the teacher earned, she confirms each lesson, and her data moves safely from one document into tables.

**Added after the approval, 2026-12-31:** Phase 10, the redesign, changes the main page: it becomes a calendar with the money for the period that it shows.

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
- Weeks start on Monday. Prices are 0 to 1,000,000 with at most two decimals. Participants are 1 to 500. Lesson length is 5 to 1440 minutes, 90 at first. (Added after the approval, 2026-12-31: it was 60 until the owner decided 90 in batch 8.7.)
- A late cancellation is less than 24 hours before the start. Exactly 24 hours is not late.
- Limits: 256 KB and 500 items for one `changes` request, 2 MB for a replacement.
- The repository is public: no names, prices, earnings or lesson counts of a real planner in any file, issue or screenshot.
- Documents are in plain English, B2 level.

## Review Focus

Cases the spec implies and a person will meet. Each has a test in the batch named.

1. **The page stays open over midnight.** When she looks at it again on Monday, it shows the new week. → 8.1
2. **Two groups have the same name, or a name is very long.** Both lessons are shown, and the row does not break the page. → 8.1
3. **She clicks "Completed" twice on a slow connection.** The lesson is completed once and counted once. → 8.8b (added after the approval, 2026-12-31: was 8.8)
4. **She travels, and her laptop has another time zone.** Nothing follows the laptop: "today" and the start of confirming are in the time zone of her account, and a lesson ends in its own zone (DM-43). → 8.7 (Rewritten on 2027-01-01 in batch 8.8b: it said that "to confirm" follows the zone of the account.)
5. **She changes the currency of a group after lessons were completed.** The old lessons stay in the old currency, and the week shows both totals. → 8.9a (added after the approval, 2026-12-31: was 8.9)

## The batches

| Batch | What it delivers                                            | Issue            | Needs                           | Where |
| ----- | ----------------------------------------------------------- | ---------------- | ------------------------------- | ----- |
| 8.1   | The week schedule, read only. **Goes first**                | #119             | —                               | local |
| 7.1   | The TDD evidence tests pass on every machine                | #115             | —                               | cloud |
| 7.2   | Correct README, agent setup record, issues as the task list | #108, #109, #110 | —                               | cloud |
| 7.3   | Vite and the Neon sign-in package are up to date            | #114             | —                               | local |
| 7.4   | Server code in several files, shared code in one place      | #111             | —                               | local |
| 7.5   | The signed-out planner goes; a local test sign-in           | #104             | 7.3                             | local |
| 7.6   | Browser tests start signed in and can choose a time zone    | #112, #113       | 7.5                             | cloud |
| —     | CI is a required check (a GitHub setting)                   | #101             | owner                           | owner |
| 8.2   | Limits for prices, currencies and repeated dates            | #120             | 7.5                             | cloud |
| 8.3   | Tables, history, the conversion, and `open`                 | #121             | 7.4, 8.2                        | cloud |
| 8.4   | Saving routes: `changes`, replace, delete, conflicts        | #122             | 8.3                             | cloud |
| 8.5   | The browser side of saving, not yet switched on             | #123             | 8.4                             | cloud |
| 8.6a  | The server is ready for the move, not switched on           | #124             | 8.5                             | local |
| 8.6b  | **The switch:** her data moves                              | #124             | 8.6a, 7.6, #101                 | local |
| 8.7   | Participants, usual times, lesson times, time zone          | #125             | 8.6b                            | local |
| 8.8a  | The rules to confirm, cancel, postpone, move and undo       | #126             | 8.7                             | local |
| 10.1  | The new look in the code                                    | #176             | owner sees the pictures         | —     |
| 10.2  | Account and the defaults                                    | #177             | 10.1; demo approved             | —     |
| 10.3  | Three places and the Groups page                            | #178             | 10.2; demo approved             | —     |
| 8.9a  | Amounts for any period, rules                               | #127             | 8.8a                            | —     |
| 10.4  | The calendar and the money                                  | #179             | 10.3, 8.9a; two demo gates      | —     |
| 8.11  | The cancel rule, owed lessons, free lesson: rules and data  | #196             | owner: DB change                | local |
| 10.5  | UI repairs with no new look                                 | #217             | 10.4                            | local |
| 10.6  | Every dialog: a close icon, a way out in view               | #218             | 10.5; demo approved             | local |
| 8.8b  | The actions on a lesson                                     | #173             | 8.11, 8.9a, 10.4, 10.6; demo OK | local |
| 10.7  | Forms and pages: the rest of the audit                      | #219             | 10.6, 8.8b; demo approved       | local |
| 8.9b  | Two figures and the counts                                  | #180             | 8.8b, 8.11; demo approved       | —     |
| 8.8c  | Dragging a planned lesson on a wide screen                  | #181             | 8.8b; demo approved             | —     |
| 8.12  | This and all later lessons: rules, no screen                | #199             | 8.11                            | local |
| 8.13  | This and all later lessons: screens                         | #200             | 8.12, 8.8b, 8.8c; demo OK       | local |
| 8.14  | Teaching hours and holidays                                 | #201             | 10.4; demo OK                   | local |
| 8.15  | Find a time, and a warning about an overlap                 | #202             | 8.14, 8.8b; demo OK             | local |
| 8.16  | Plan a month for all groups                                 | #203             | 8.14, 10.3, 10.4; demo OK       | local |
| 8.10  | Neutral words for other activities                          | #128             | 8.9b                            | cloud |
| 7.7   | Backups that reach back at least one day: **a post step**   | #103, #102       | 8.10; owner: backup choice      | local |
| Ph. 9 | Students' calendars: one public Google calendar per group   | #136             | #102, trial, privacy page       | —     |

- **Phase 10**, the redesign, is the batches 10.1 to 10.4. It is merged **before Phase 9**, the students' calendars. The number of a batch is its name, not its place: the table gives the order. (Added after the approval.)
- **10.5 to 10.7 repair what the audit of 2027-01-02 found.** They have a [plan of their own](2027-01-02-ui-repairs.md). The owner: "1 and 2 before 8.8b (Recommended)", so 10.5 and 10.6 come before 8.8b and 10.7 after it.
- A session may split its batch when it writes the batch page. It records the split, as 8.6 and 8.8 did.
- The column **Needs** is short; each batch's section below has the full list. In the column **Where**, "—" means that the approved plan does not say. (Added after the approval.)
- **How the steps of the design map to batches:** step 1 is 8.1; step 2 is Phase 7; step 3 is 8.2 to 8.4; step 4 is 8.5 and 8.6; step 5 is 8.7; step 6 is 8.8a, 8.8b, 8.8c, 8.9a and 8.9b; step 7 is 8.10. (Added after the approval, 2026-12-31: the letters of step 6.)
- **This plan, the design and the data rules go to `main` first**, in one pull request with documents only. A cloud session can read only what is on GitHub.
- **What can run at the same time:** 8.1, 7.1, 7.2, and then 7.3 followed by 7.4. 7.3 and 7.4 both change `package.json`, so one waits for the other. Every batch also changes its row on the plan hub: take `main` in again before the merge.
- **At most three pull requests are open at once.** Each makes a Neon branch, and 5 of the 10 branches of the Free plan are in use (2026-12-17). Delete the old Neon branches of #116 first.
- **"Local"** means: the batch needs new macOS pixel baselines, a preview or production check, or the owner.
- Every pull request makes a Neon copy of her data (#102, #106). Delete that branch after each merge, with the owner's yes.

## What limits the order

1. **Every merge goes live to her.** After each batch the app must work, and **Copy message** must stay within 3 taps for the first group.
2. **The owner's rule for screens:** each batch that builds a screen shows a demo first, and the owner approves it before any screen code.
3. **The design system is approved** (2026-12-31: "Old money notebook", bottle green, "Approve it as shown"), but it is not in the app. Its look should reach the code once, before new screens are built, so that no screen is built twice.
4. **The teacher sees a demo** before the calendar's actions and the money are built (approved on 2026-12-17, kept by the note). In this order the money first reaches her screen in 10.4, so she sees the demo before 10.4.
5. **The Google part has three gates:** issue 102 (previews copy production data), the owner's small trial with a real Google account (it also answers issue 135), and a privacy page.

## Approved by the owner on 2026-12-31

1. The question, asked by the orchestrating session on 2026-12-31 with the draft attached: "Do you approve the redesign batch plan as drafted?"
2. The owner's answer, word for word: "Approve"
3. The draft's section 4 holds six proposals, A to F, each with a pick. The orchestrating session's reading: the approval covers the draft as written, so it covers these picks.

The draft was built from the design note, the research report RP-15 and the plan of 2026-12-17. Its proposals, where the note is silent, follow, copied from the draft. In them, "I" and "my" mean the orchestrating session, and "you" means the owner. (Added after the approval.)

- **A. The main page between 10.3 and 10.4.** The note does not say what the page
  Calendar shows before the calendar exists. My pick: today's week list. The other
  way is to build the calendar first and the three places after it; then the group
  list stays under the calendar for one batch.
- **B. The new look first.** My pick: 10.1 goes before the new screens, so that each
  new screen is built once. It needs your approval of the design system. If that
  takes longer, 10.2 and 10.3 can go first in today's look, and get the new look
  with 10.1 later.
- **C. The money as rules first.** You chose "Rules now, screens later" for 8.8 only.
  My pick: the same split for 8.9, because the calendar of 10.4 needs the amounts of
  a period before 8.8b exists.
- **E. Show the teacher the mock-ups early.** The canvas "Lesson Planner redesign
  flows" can be clicked through today. My pick: she sees it before 10.3 is built,
  because 10.3 moves **Copy message** to the Groups page, and nobody has checked
  that she finds it there.
- **F. Where the design system meets the redesign.** The design system session
  proposes three things, and you have not seen them yet. My pick: yes to all three.
  (1) The redesign's two money figures replace the three in the design system's
  samples. (2) The double line, which means a final total, goes under "Given".
  (3) "To confirm" is a label in ink; a dashed edge means cancelled, so the
  redesign's mock-ups change there.
- **D. Small calls:** Account (10.2) before the three places (10.3), because it is
  small and empties the toolbar; dragging as its own batch after the money; the name
  "Phase 10" for the redesign batches.

## Names that several batches share

The exact names are fixed here, so that batches written at different times fit together. Where the files live is decided in 7.4. The plan assumes `shared/planner/`, used by the app and the server. If 7.4 fails, the app keeps its copy in `app/src/planner/`, the server has its own in the entry, and a parity test compares them.

```ts
// shared/planner/types.ts — batch 8.3
type Id = string; // a UUID in lower case, made in the browser (DM-7)
type TimeKey = string; // "17:00"
type LessonStatus =
  "planned" | "completed" | "cancelled" | "postponed" | "moved" | "written_off"; // batch 8.11: "no longer owed"
// batch 8.11: who called the lesson off its day; the short ones mean "in time"
type CalledOff =
  "participants" | "participants-late" | "teacher" | "teacher-late";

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
  // batch 10.4: the sign. Missing means "not given yet" or, in a save, "keep it"
  color?: number; // 1 to 8
  letters?: string; // one or two characters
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
  // batch 8.11: there only when they say something, never null or false
  calledOff?: CalledOff;
  freeFor?: Id; // the free lesson for that lesson
  freeWrittenOff?: true; // its free lesson never got a day, and is no longer owed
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

// the body of POST /api/planner/open — batch 8.3; confirmFrom is sent from 8.8b on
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

// shared/planner/lesson-life.ts — batch 8.8a (added after the approval, 2026-12-31: was 8.8).
// Built. The length of one lesson went, by the owner's "Time only" of 2026-12-31.
// Batch 8.11: `callOff` and the steps after it replace cancel, postpone and move.
type NewDay = { to: DateKey; startTime: TimeKey | null; newId: Id };
type LessonAction =
  | { type: "add"; groupId: Id; on: DateKey; startTime: TimeKey | null }
  | { type: "changeTime"; startTime: TimeKey | null }
  | { type: "complete" }
  | {
      type: "callOff";
      who: "participants" | "teacher";
      late: boolean; // her answer; `isLateCancel` proposes it
      newDay: NewDay | null; // null: later
    }
  | { type: "countAsCompleted" } // the participants, late
  | ({ type: "giveDay" } & NewDay) // from postponed
  | { type: "writeOff" } // "No longer owed", from postponed
  // on the lesson that she called off late
  | ({ type: "giveFreeLessonDay" } & NewDay)
  | { type: "writeOffFreeLesson" }
  | { type: "undoWriteOffFreeLesson" }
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

// shared/planner/amounts.ts — batch 8.9a. Built. (Rewritten on 2027-01-01: two
// figures for any period, by the redesign; it was four amounts for a week.)
type PeriodKind = "day" | "week" | "month";
type Period = { first: DateKey; last: DateKey }; // both days belong to it
// whole minor units, as `priceMinor`
type Amounts = {
  givenMinor: number; // "Given"
  givenNotHeldMinor: number; // the part of "Given" from lessons that did not take place
  ifAllGivenMinor: number; // "If every lesson is given"; "Given" is in it
};
type PeriodAmounts = {
  byCurrency: Record<string, Amounts>;
  // the groups with no number of people that have a planned lesson in the period
  groupsWithoutNumber: Id[];
};
// the period that holds a date; for today: todayIn(now, planner.timeZone)
const periodOf: (kind: PeriodKind, on: DateKey) => Period;
// only the lessons of `groups` count: leave a hidden group out
const amountsOf: (
  planner: { groups: GroupItem[]; lessons: LessonItem[] },
  period: Period,
) => PeriodAmounts;

// shared/planner/counts.ts — batch 8.9b, the rules; replaced in batch 8.11. Built.
type MonthCounts = {
  // where the paid lessons are: the sum is the number in the payment message
  paid: {
    planned: number;
    given: number;
    countedAsCompleted: number;
    waiting: number;
    writtenOff: number;
  };
  // what happened: each time that a lesson was called off, a free one too
  calledOff: Record<CalledOff, number>;
  free: number; // free lessons that were given or used up
};
// the lessons of the group that are CHARGED in the month
const countsOf: (
  lessons: readonly LessonItem[],
  groupId: Id,
  month: MonthKey,
) => MonthCounts;

// shared/planner/lesson-lists.ts — batch 8.8b, the rules. Built.
// `planner` is the input of `applyAction`: timeZone, groups, lessons
// the saved confirm_from, or this week's Monday in the account's zone
const startOfConfirming: (
  confirmFrom: DateKey | null,
  now: Date,
  timeZone: string,
) => DateKey;
// in the zone of the LESSON; with no start time, when its day ends
const hasEnded: (lesson: LessonItem, now: Date) => boolean;
const lessonLists: (
  planner: LifePlanner,
  confirmFrom: DateKey | null,
  now: Date,
) => {
  toConfirm: LessonItem[];
  earlier: LessonItem[]; // the line "N earlier lessons"
  toReschedule: LessonItem[]; // postponed
  freeWithoutDay: LessonItem[]; // batch 8.11: called off late by her, the free lesson has no day
};
// batch 8.11: what a group is owed; `lessons` is the sum of the other two
const owedOf: (
  lessons: readonly LessonItem[],
  groupId: Id,
) => { lessons: number; withDay: number; withoutDay: number };
// for the question, and again on "yes" with the same ids
const completeAll: (
  planner: LifePlanner,
  lessonIds: readonly Id[],
  now: Date,
) => {
  lessons: LessonItem[];
  completed: Id[];
  refused: { lessonId: Id; reason: Refusal }[];
  sums: Record<string, number>; // minor units, by currency
};
// null: allowed. The steps are those of `LessonAction`, without "add"
const stepsOf: (
  planner: LifePlanner,
  lessonId: Id,
  now: Date,
) => Record<LessonStep, Refusal | null>;
// the days with a completed lesson
const lockedDays: (
  lessons: readonly LessonItem[],
  groupId: Id,
  month: MonthKey,
) => DateKey[];
const groupDeletionOf: (
  planner: { groups: GroupItem[]; lessons: LessonItem[] },
  groupId: Id,
) => {
  lessons: number; // every lesson item of the group
  given: number; // completed
  cancelledStillPaid: number;
  owed: number; // batch 8.11
  lostByCurrency: Record<string, number>;
};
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

- **Merged and closed on 2026-12-31** (#183, `efc6240`). The owner checked release steps R1 to R3; R4 is not verified.
- **Page:** [p8-08a](../../plan/p8-08a-lesson-rules.md). The rules, the repair of "Use the saved version" and `paymentMessageOf` are built there.
- **Decided:** a step that the life table does not list is refused in the app only (owner, 2026-12-31: "In the app only (Recommended)").
- **Left for 8.8b, before its first button writes a state:** the list "What issue #126 lists and this batch does not do" on that page.
- **Needs:** 8.7. It starts when the closing records of 8.7 are merged.
- **First:** DEF-052 to DEF-055 and DEF-071 (all in `app/src/planner-sync.ts`).
- **Files:** `shared/planner/lesson-life.ts`, `message.ts` (charged month).
- **Test focus:** every row of the life table, and every refused combination (all transitions); who × late × status for the payment; 23:59, 24:00 and 24:01 hours before; a move into another month leaves the sum of all months unchanged.
- **Golden example for the payment:** 8 lessons at 500, one postponed to the next month. The first month stays 4,000, and the next month does not charge that lesson.

## After 8.8a: Phase 10 and the rest of Phase 8, in the order of merging

The design note is [The planner around a calendar](../specs/2026-12-31-app-redesign-design.md). A batch that builds a screen follows [ui-design.md](../../../.claude/context/ui-design.md): research, a demo, and the owner's approval before any screen code. (Added after the approval.)

8.8a comes first; its section is above. (Added after the approval.) She sees nothing new after it. Its named exit criterion: the payment message of a planner with only planned lessons stays the same, byte for byte.

A "demo" is a clickable mock-up in Claude design with invented data. "Tokens" are the named colours and sizes of the design system.

The file names of these batches are the builder's: the older lists for 8.8b and 8.9 named screens that the redesign replaces. (Added after the approval.)

### 10.1 — The new look in the code (#176)

- **Status (2027-01-01):** merged (#185, `93d9819`) and live. The owner's release steps R1 to R8 are not done yet. The owner saw the pictures and answered "Approve as shown". The [batch page](../../plan/p10-01-new-look.md) says for each of the eight approved calls where it lands. The 12 pixels of the letters are decided in 10.4, which builds the first badge.
- **Needs:** the owner's yes to this plan. The owner sees the new pictures before the merge.
- **What she sees after the merge:** the same screens in the new look.
- **Delivers:** the tokens of the approved design system (`docs/superpowers/specs/2026-12-31-design-system.md`, in pull request 175) in `app/src/styles.css`, and the shared controls (buttons, fields, dialogs, cards) in that look. No layout and no flow changes. Parts that the redesign removes (the week section, the toolbar) get the tokens only.
- **Also in this batch:** the two font files that the app serves itself, with their licence files and a recorded decision; the four colour and size names that the account page uses and that do not exist today; controls of 44 pixels, so fewer things fit on one screen.
- **To decide on the batch page:** the two letters on a group badge are 12 pixels, and the research report proposes no text under 13.
- **Copy message:** 3 taps, as today.
- **Gates:** the owner sees the new pictures of every screen before the merge. The orchestrating session compared the system with the section "For the design system" of the report page `docs/research/rp15-app-redesign/apple-guidelines.md`: sizes in `rem`, 44 pixels, one main button, a pressed state and its own fonts all fit. The 12 pixels above are the one open point.
- **Test focus:** new pixel baselines on both platforms; a unit test of every colour pair against WCAG 2.2 AA; the whole suite passes with no change except pictures.

### 10.2 — Account and the defaults (#177)

- **Needs:** 10.1; the demo approved.
- **What she sees after the merge:** Account has every default; the toolbar gets shorter.
- **Delivers:** Part 4 of the note. New fields: price for each person, lesson length (5 to 1440 minutes, 90 at first). Currency becomes its own field, and saving a group no longer changes it. The message text, backup, CSV and **Clear All Data** move to Account. The review step gets the link **Edit the text**.
- **Data:** two more fields in the settings document. No table changes. An older backup loads with 0 and 90.
- **Copy message:** 3 taps, as today.
- **Status (2027-01-01):** merged and closed (#189, `fd944b4`) and live. Two release steps are not verified by hand. The [batch page](../../plan/p10-02-account.md) has the approved demo and the owner's answers.
- **Test focus:** boundary values 4, 5, 1440, 1441 minutes; a new group takes the defaults and an existing group keeps its values (decision table); a backup with and without the new fields; a CSV import keeps her defaults; the payment message stays byte for byte.

### 10.3 — Three places and the Groups page (#178)

- **Status (2027-01-02):** merged (#193, `a52ba4c`) and live. The owner's release steps R1 to R7 are not done yet. The [batch page](../../plan/p10-03-three-places.md) has the approved demo, the owner's answers and the tests.
- **Needs:** 10.2; the demo approved.
- **What she sees after the merge:** main page: only the week she knows. Groups on their own page.
- **Delivers:** the bar Calendar, Groups, Account; the Groups page with **Copy message** in each row; a group is a page. Parts 1 and 3 of the note, without the counts. The toolbar goes. The save status, the conflict dialog and the undo after an import stay on every page. Old links keep working.
- **What the main page shows until 10.4:** today's week list, under the name Calendar. See proposal A.
- **Copy message:** Groups, **Copy message**, **Copy & Close**: 3 taps for the first group and 2 for each next one (today 3 and 4).
- **Test focus:** state transitions of the three places and the old links; an open editor is not lost when she changes the place; the month of the Groups page (the next month in the last ten days: boundary values for months of 28, 29, 30 and 31 days); controls of 44 pixels on a phone.

### 8.9a — Amounts for any period, rules only (#127, proposal C)

- **Status (2027-01-01):** merged and closed (#186, `ae06422`). It has no release steps, because no screen uses it. The [batch page](../../plan/p8-09a-amounts.md) names the source of each rule.
- **Needs:** 8.8a.
- **What she sees after the merge:** nothing new.
- **Delivers:** the rules that give "Given" and "If every lesson is given" for a day, a week or a month, for each currency. No screen.
- **Test focus:** decision table: state × end passed × in the period × currency × number of people known; boundary values at the ends of a day, a week and a month in the account's time zone; an amount above 2.1 billion minor units.
- **"End passed" changes no amount** (settled on the batch page): the redesign counts planned lessons "past or future". The rules take no moment, and a test shows it.

### 10.4 — The calendar and the money (#179)

- **Split on 2027-01-01,** so that more work runs at the same time, as the owner asked. **The rules** are a pull request of their own ([batch page](../../plan/p10-04-calendar.md), Part A): the value of one lesson, the colour and the letters of a group, the two columns as a file, and the proof of the library. She sees nothing new. The lines below are for **the screens**, which stay in issue #179.
- **Two changes of this plan, found in stage 1 (2027-01-01).** (1) **The bar with Undo comes with this batch,** for an added lesson and a new start time; 8.8b adds its own actions to it. The owner approved it with the demo (call 1). (2) **This batch changes the database:** a group gets the columns `color` and `letters` (call 4). They reach production before the screens merge, with the owner's yes.
- **Needs:** 10.3, 8.9a; the demo approved; the teacher saw the demo.
- **What she sees after the merge:** main page: the calendar with "If every lesson is given".
- **Delivers:** Part 2 of the note without the actions of 8.8b: the calendar library FullCalendar 7, three views, the list on a phone, the row "No time", lessons side by side, one colour and one sign for each group, **Show** to hide a group, **Add lesson**, the lesson panel with the start time, **Payment messages** in month view.
- **The money:** one figure, "If every lesson is given", because no lesson can be "given" before 8.8b. The note says so.
- **Copy message:** through Groups 3 taps; through the month view 4.
- **Gates:** the owner's approval of the demo. **The teacher has seen a clickable demo of the calendar, the actions on a lesson and the money before this batch is built.**
- **Test focus:** the money always fits the period on screen (the main risk of the note); the view she used last; no violation of the security policy with the library; keyboard and screen reader in each view; the size of the app after the library (the note says about 88 kB more).

### 8.11 — The cancel rule, owed lessons and the free lesson: rules and data (#196)

Added on 2027-01-01, after the approval of this plan, because the owner gave a new rule. Rewritten the same evening to the rule that the owner confirmed at about 20:04 UTC. The design is [The cancel rule: owed lessons and the free lesson](../specs/2027-01-01-teacher-cancel-rule-design.md). **The owner approved the design on 2027-01-01 at about 22:00 UTC** ("Approve the design (Recommended)") and answered its two questions: a written-off lesson counts in "Earned", and a move always asks who wanted it.

- **Why this number, and why here:** 8.11 is the first free number of Phase 8, and the number of a batch is its name, not its place. A letter of 8.8 would hide that it also changes the amounts, the counts and the database. It comes before the screens of 8.8b, because they are the first to write a cancelled or moved lesson.
- **Status (2027-01-02):** merged and closed (#197, `cebb25c`) and live. Migration `0004` is on production since 2027-01-01, with the owner's yes. The [batch page](../../plan/p8-11-cancel-rule.md) has the tests and the release steps.
- **Goal:** one step calls a lesson off, with who, late or in time, and the new day now or later. The tables hold it, the free lesson and the write-off. No payment message changes because of it. The app can say what a group is owed.
- **What she sees after the merge:** nothing new.
- **Needs, before the work starts:** nothing is open. The design is approved, and the rules of 8.8a, 8.9a, 8.8b, 8.9b and 10.4 are merged.
- **Needs, before the merge:** the owner's yes to the database change, migration `0004`. The approval of the design does not give it. The orchestrating session runs it: a trial on a temporary branch of Neon, then production. **Done on 2027-01-01,** with the owner's yes.
- **Files:** `shared/planner/types.ts`, `lesson-life.ts`, `amounts.ts`, `lesson-lists.ts`, `counts.ts`, `changes.ts`; `app/src/message.ts`; `server/planner/store.ts`, `save.ts`; the built entry `api/[...all].js`; `db/schema.ts` with one migration (`0004`, the next free number on 2027-01-01); `db/runbooks/restore-planner.sql`; `data-modeling.md`, where the drafts DM-47 to DM-50 become rules, DM-35, DM-38 and DM-40 are changed, and the new rule numbers are checked; the block "Names that several batches share" above. The design lists the merged tests that become wrong.
- **Test focus, with ISTQB techniques** (component testing; the server, the migration and the runbook on PGlite are component integration testing):
  - decision table testing: who × late or in time × the new day now or later × an ordinary or a free lesson, with the payment, "Earned", "Owed" and the counts as results;
  - state transition testing: every step from every state, with each refused one, and the round trips "call off and undo", "give a day and take it away", "no longer owed and undo"; the undo that is refused while the free lesson has a lesson item;
  - scenario-based testing: every worked example of the design, with every amount after each step, and a new day in the next month;
  - boundary value analysis: 23:59, 24:00 and 24:01 hours before, as a regression test of `isLateCancel`; 0, 1 and 2 free lessons for one lesson;
  - metamorphic testing: the new steps, in any order, change no payment message of any month, when they start from planned lessons (the undo of an old "cancelled, not paid" lesson does, and gets a test of its own); the counts of "where the paid lessons are" add up to the number in the message;
  - equivalence partitioning: a backup file and a request with none of the new fields, with each one, and with a wrong value; a lesson stored under the old rules in each state;
  - error guessing: the three cases of two devices in the design, each pinned with a DEF row and a `test.fixme`. The server answers `400`, and the repair is for 8.8b;
  - regression testing: for a planner in which nothing was called off, the messages, the answers of the server and the backup file are the same, byte for byte.
- **Exit criteria:** the tests above pass; the migration runs on PGlite (the test database) and changes no row; the runbook restores a lesson that was called off and a free lesson on PGlite, also from a version of a row that is older than the columns; no screen offers a new step; the data rules are recorded with their final numbers. All of this can be met with what the batch ships. The change on production is a condition for the merge, not an exit criterion.
- **Which screen batches take the new words:** 8.8b takes the sheet that calls a lesson off, the owed lessons in the panel with a way to choose a day and "No longer owed", the word on a free lesson, and "Owed: N lessons" on the group's card. 8.9b takes the counts. 8.8c takes the question "who?" after a drop. 8.8b also takes the questions before a CSV import and before a group is deleted. Each shows them in its demo.

### 8.8b — The actions on a lesson (#173)

- **Split on 2027-01-01,** so that more work runs at the same time, as the owner asked. **The rules of the lists** are a pull request of their own: [batch page](../../plan/p8-08b-lists.md), merged (#190), she sees nothing new. The lines below are for **the screens**, which stay in issue #173.
- **Needs:** 8.8a, 8.9a, 10.4; the demo approved.
- **What she sees after the merge:** she can confirm, cancel and move lessons.
- **Delivers:** the buttons **It was given**, **Cancel**, **Move** and **Undo**; the panel of a lesson with the actions that the rules of 8.8a allow; the cancel question (who and when); its own actions in the bar with **Undo**, which 10.4 brings (changed on 2027-01-01); the line "1 lesson to confirm" with its lists and **Mark all as completed**; locked days in "Lesson dates"; the question before a group with given lessons is deleted.
- **The cancel sheet changed on 2027-01-01** (the owner: "Approve, with exception"): one tap, and the app asks nothing about the 24 hours. **The owner also gave a new rule that no batch has built:** when the teacher cancels less than 24 hours before, the lesson is not held and the next lesson is free. It needs its own question, with amounts, before these screens. Both are on [issue #173](https://github.com/denysLystopadskyy/lesson-planner/issues/173#issuecomment-8284280519).
- **The start of confirming.** Nearly all her saved lessons are in the past. So this batch also sets the start of confirming (`confirm_from`, the Monday of the week of the first start) and shows older lessons as one line, "N earlier lessons", with its own **Mark all as completed**. Without it the line would count every lesson she ever saved. The plan of 2026-12-17 had this in 8.9; it must come with the list.
- **Gates:** the owner's approval of the demo.
- **Test focus:** every row of the life table from the screen, and no button for a refused step; a double click on a slow connection counts once; 44 pixels on a phone. (Added after the approval: the redesign note asks for 44 pixels on touch screens; 24 pixels stay the lower limit elsewhere.)
- **Changed on 2027-01-01:** every cancel and move, by anyone, follows the [new design](../specs/2027-01-01-teacher-cancel-rule-design.md). So the two lines above on the cancel sheet are older: when the participants are late, she chooses "Count it as completed" or "Move it anyway", and there is no "no charge" button. This batch also needs 8.11, and takes the words that 8.11 lists. **Before its first button writes a state,** it also repairs the pair of a free lesson and its lesson on two devices, together with DEF-050, DEF-051, DEF-080, DEF-081, DEF-093 (the pair), DEF-094 and **DEF-099**, in `planner-sync.ts` and `use-saved.ts`, and `withScreenGroups` uses the step "remove". **DEF-099 (the owner, 2027-01-02: "Repair it in 8.8b (Recommended)"):** the option said: "The rule of your newer card wins: a conflict never removes a paid lesson. The repair is built and tested in batch 8.8b, before its first button that moves a lesson, together with three related defects (DEF-051, DEF-081, DEF-094)." Its row in the [DEF registry](../../plan/def-registry.md) has three cases: the laptop moves and the phone adds, the phone moves and the laptop adds, and a free lesson. One repair does not cover all three. The demo must show how an owed lesson gets its day: a day that she ticks in "Lesson dates" makes an ordinary lesson that is charged.

### 8.9b — Two figures and the counts (#180)

- **The words changed on 2027-01-01** (the owner: "Money says "Earned""): the figure is **Earned**, not "Given". The counts say "cancelled, not paid" and "cancelled, still paid". The record is on [issue #180](https://github.com/denysLystopadskyy/lesson-planner/issues/180#issuecomment-8284281005).

- **Split on 2027-01-01,** so that more work runs at the same time, as the owner asked. **The rules of the counts** are a pull request of their own: [batch page](../../plan/p8-09b-counts.md), merged (#188), she sees nothing new. The two lines "Needs" and "What she sees" below are for **the screens**, which stay in issue #180.
- **Needs:** 8.8b, 8.9a; the demo approved.
- **What she sees after the merge:** both figures; given, cancelled and rescheduled lessons counted.
- **Delivers:** "Given" beside "If every lesson is given"; the line for lessons that did not take place but count; for each month of a group how many lessons were given, cancelled in time, cancelled late and rescheduled (the owner's words: "keep track of canceled event for statistics").
- **Test focus:** the figures equal the rules of 8.9a for the same period; the counts of a month fit the payment message beside them.
- **Changed on 2027-01-01:** this batch also needs 8.11, which replaces the counts. "Cancelled, not paid" and "rescheduled" go. The counts say where the paid lessons of the month are, who called lessons off in time (two counts) or late, and how many were free ([design](../specs/2027-01-01-teacher-cancel-rule-design.md)).

### 8.8c — Dragging (#181)

- **Needs:** 8.8b; the demo approved.
- **Changed on 2027-01-01:** a drop on another day is a move. It always asks who called the lesson off, in time and late (the owner: "Ask always"; [design](../specs/2027-01-01-teacher-cancel-rule-design.md)). The demo finds the quickest form.
- **What she sees after the merge:** she can drag a lesson to another day or time.
- **Delivers:** the line on dragging in Part 2 of the note. Wide screens only. The panel can do the same without dragging.
- **Test focus:** a drop is a move or a new time by the rules of 8.8a; a drop on a day that cannot take the lesson goes back; a given or cancelled lesson cannot be dragged.

### 8.12 to 8.16 — Lessons like a calendar

Added on 2027-01-02, after the approval of this plan. The [design](../specs/2027-01-02-calendar-like-lessons-design.md) is **approved by the owner** ("Approve the design (Recommended)"), and so is the place of the batches: **"Before Phase 9 (Recommended)"**. The research is [RP-19](../../research/rp19-calendar-like-lessons.md). The pictures are [in Claude design](https://claude.ai/artifact/ErVmwhzVdM3g4JVGcjsGfb) (private to the owner). They are a base and not the approval of a screen: 8.13 to 8.16 each show a clickable demo first.

- **The order:** 8.12 is merged (#205, 2027-01-02), after 8.11 (#197). 8.13 comes after 8.8c. 8.14 comes before 8.15 and 8.16, and those two do not need each other. 8.10 and 7.7 can run beside all of them.
- **No batch changes the production database.**
- **The issues** (2027-01-02): 8.12 was #199, done with #205. Open are 8.13 (#200), 8.14 (#201), 8.15 (#202) and 8.16 (#203).
- **Six choices of the design were on no card of the owner.** The demo cards of 8.13, 8.15 and 8.16 must name them in words (**The demo card must name** in each entry), and the owner can still change them there.
- **For every batch:** the payment message stays byte for byte in a planner in which nobody used the new step; **Copy message** stays at 3 taps; the draft rules DM-51 to DM-53 get their numbers at the merge.

#### 8.12 — This and all later lessons: the rules (no screen)

- **Status (2027-01-02):** merged and closed (#205, `af72363`) and live, with no screen. The [batch page](../../plan/p8-12-later-lessons.md) has the tests, the owner's answers and what 8.13 must know.
- **Goal:** one function for each of three steps gives the lessons and the usual times after it, and the list that the sheet shows.
- **Needs:** 8.11, merged.
- **Files:** new `shared/planner/later-lessons.ts` and `app/src/later-lessons.test.ts`; `app/src/use-saved.ts` and `app/src/planner-sync.ts` for two devices; `data-modeling.md` (DM-51, DM-52, the addition to DM-48).
- **Produces,** for 8.13, as built ([page](../../plan/p8-12-later-lessons.md)):
  - `laterLessonsOf(planner, pickedId, now)`: the later lessons, by the four conditions of the design, or why the second choice is not there;
  - `changeSchedule(planner, pickedId, { to, startTime, late, newId }, now)`: all groups (with the new usual times) and all lessons after it, or a refusal. With `to` on the day of the picked lesson it is a new time only. `newId` is for the lesson that a late move makes. `late` is her answer about a picked lesson that is late: `teacher`, `count-as-completed`, `move-anyway` or `agreed-in-time`. It is `null` else. It calls `applyAction` with `callOff` or `countAsCompleted` for that one lesson. Without an answer it refuses (`late-answer-missing`);
  - `removeLater(planner, pickedId, scope, now)`: `scope` is `lesson`, `weekday` or `group`;
  - each result has `lines`, one for every lesson: it moves, it stays and why, or it goes.
- **Two devices, before the other code:** a test for "Keep this screen" on a taken day, where today a paid lesson is deleted; and a test for "Use the saved version" on the group, where today the lessons keep the new day.
- **Test focus** (component testing):
  - metamorphic testing: after any schedule change of planned lessons, the payment message of every month is the same, byte for byte. **For "count it as completed" and "I did" too;**
  - decision table testing: has the usual time, no time or its own time × only the day or also the time × the new day is free or taken × placed by hand;
  - decision table testing: the four answers about a late lesson × a number of people known or not, with "Owed", the free lesson and the counts as results;
  - boundary value analysis: 23:59, 24:00 and 24:01 hours before; 6 and 7 days, both ways; the picked lesson yesterday, today and tomorrow; a change over the end of a month and of a year;
  - equivalence partitioning: the lessons that **Remove** leaves: late, begun, with no time today and tomorrow, owed, given, called off;
  - state transition testing: change and undo, change twice, remove and undo; the same ids come back;
  - scenario-based testing: the worked example of the design, with every number.
- **Exit criteria:** the tests pass; no screen calls the functions; both cases of two devices are repaired, and no lesson is lost (the owner approved this). Another case of two devices may get a DEF row with a skipped test and the reason.

#### 8.13 — This and all later lessons: the screens

- **Needs:** 8.12, 8.8b, 8.8c; the demo approved.
- **What she sees after the merge:** a move, a drop and a new time ask "Only this lesson" or "This and all later Tuesday lessons". A planned lesson has **Remove…**.
- **Owed from 8.12:** the conflict dialog says that with "Keep this screen" her lesson stays on its old day when the new day was taken. DEF-099 (a **move** onto a taken day loses a paid lesson) is repaired in 8.8b, before its first button that moves a lesson. The rules do not check that `startTime` is a real time; the server does.
- **Delivers:** the question before "who"; the list of old and new days with its warnings; the question about a late lesson with four answers; the sheet for **Remove…** with the months before and after; the words in the bar with **Undo**.
- **The warning about another group at the same time** comes in this list with 8.15, or here if 8.15 is merged first.
- **For the demo to solve:** the height of the sheet on a phone of 375 × 667; a list of 12 or more lessons; "which", "who" and "which day" as one flow with **Back**.
- **The demo card must name** (my calls in the design, on no card yet):
  - the second choice is offered also when no later lesson is planned yet, if the weekday is a usual day of the group. It then changes this lesson and the usual day;
  - "All later" always has a time, or keeps what is there. She can take the time away from one lesson only;
  - the third choice of **Remove…**, all later lessons of the group, is there only when it removes more than the second.
  - from 8.12: "all later" with a new time does not reach extra lessons on a weekday that is no usual day. Wednesdays 16, 23 and 30 June were added by hand at 17:00; she picks the 16th and sets 18:30, and only the 16th changes;
  - from 8.12: **Remove…** on the only usual weekday leaves the group with no usual time. Then the group needs details again, and the time of an earlier lesson can no longer be changed;
  - from 8.12: she cannot give the own time of the picked lesson to the later ones without changing it; a new time that is already over today is accepted; a later lesson whose new day is taken also keeps its old time;
  - from 8.12: "Use the saved version" takes back other changes of the same group too: a second schedule change, an edit in the group form, a separate call-off. With "Keep this screen" her own new, unsaved lesson on the old day goes, and the dialog must say it.
  - from 8.12, words that the conflict dialog owes her after "Keep this screen", when her lesson is new and the other device gave a lesson that she knows the same day with "all later" (the owner, 2027-01-02, for this case only: "Her screen stays (Recommended)"): one lesson of the other device went back to its old day; the usual day of that change stays, for example Thursday 17:00; the other lessons of that change stay on their new days, so one lesson stands alone on the old weekday.
- **Test focus** (system testing): scenario-based testing of each way in (drag, panel, new time, remove); decision table testing of when the second choice is there, and its reason when it is not; a drop that she takes back with **Back** changes nothing; the keyboard can do all that a drag can; 44 pixels on a phone.
- **Exit criteria:** every step of 8.12 can be reached from the screen; **Undo** brings back the lessons and the usual times.

#### 8.14 — Teaching hours and holidays

- **Needs:** 10.4; the demo approved.
- **What she sees after the merge:** two parts on **Account**; shaded hours and the word "Holiday" in the calendar.
- **Files:** `shared/planner/types.ts` (`Settings` gets `teachingHours` and `holidays`, both optional), `app/src/settings.ts` (`fullSettings` says what absence means), `settingsProblem` in `shared/planner/changes.ts`, `server/planner/save.ts`, the built entry `api/[...all].js`, `AccountView.tsx`, `storage-data-contract.md`.
- **The rule for old tabs:** a save of changes that lacks a field keeps what is stored. A replacement of the whole planner takes the settings as they are sent.
- **Test focus:** equivalence partitioning: a save, a backup file and a replacement with each field, without it, and with a wrong value; an old tab saves another setting and the holidays stay (component integration testing). Boundary value analysis: "to" one minute before, at and after "from"; a range of one day; a last day before the first; 99, 100 and 101 ranges. A holiday on lessons changes no lesson and no message.
- **Exit criteria:** an account without the fields has Monday to Saturday, 09:00 to 21:00, and no unsaved change after it opens.

#### 8.15 — Find a time, and the warning about an overlap

- **Needs:** 8.14, 8.8b; the demo approved.
- **What she sees after the merge:** **Find a free time** in **Add lesson**, **Move to another day** and when an owed lesson gets its day; a warning when two lessons are at the same time, and a line when a time is outside her teaching hours or in a holiday.
- **Files:** new `shared/planner/free-times.ts` (two pure functions: the free gaps and the proposal of one day, and the lessons that overlap a time) with its tests; the sheets of 10.4 and 8.8b; **Add lesson** gets a start time.
- **No library:** about 30 lines of our own (RP-19).
- **The demo card must name** (my calls in the design, on no card yet):
  - in the month view, **Find a free time** takes the week of the lesson, or the current week;
  - a time outside the teaching hours or in a holiday gets a line, and it never stops a save.
- **Test focus:** boundary value analysis, 3-value: a gap of 89, 90 and 91 minutes for a lesson of 90; lessons that touch, and that overlap by one minute; the first and the last minute of the teaching hours; now, for today. Decision table testing: the day is over, a holiday, without hours, or taken by the group. Equivalence partitioning: a lesson with no time, past midnight, of a hidden group, given, called off; a group with no usual time. Metamorphic testing: a proposed time never overlaps, and one more lesson never adds a free time. Both clock changes. A day given to an owed lesson from here changes no payment message (system testing).
- **Exit criteria:** the worked example of the design gives 16:30; no warning stops a save.

#### 8.16 — Plan a month

- **Needs:** 8.14, 10.3, 10.4; the demo approved.
- **What she sees after the merge:** **Plan July** on **Groups**, and a page with one row for each group.
- **Files:** new `shared/planner/plan-month.ts` with its tests: the row of each group, and the lessons after her choice; a new page and its route; `toggleWeekday` in `app/src/schedule.ts` leaves holidays out; `data-modeling.md` (DM-53).
- **The price of a month that has none** is stored, as **Lesson dates** does (`commitSelection` in `app/src/schedule.ts`).
- **The demo card must name** (my call in the design, on no card yet): the app keeps no list of refused days. A day that she took out of a month is offered again when she plans that month again, and it is not chosen.
- **Test focus:** decision table testing of a day: free, active, called off, in a holiday × the group has a lesson charged in the month or not. Scenario-based testing: July is planned, a schedule change gives a new weekday, and **Plan July** for the other groups charges this group nothing more; a lesson on 1 July that is paid in June. Boundary value analysis: months of 28 to 31 days; today in the middle of the month; 0 and 1 chosen days; more than 500 new lessons, which the app must split. Metamorphic testing: the number of the payment message rises by exactly the number of chosen days. A later change of the group's price leaves the month as it was.
- **Exit criteria:** the numbers of the page are those of the payment message after the step; **Undo** takes out exactly the new lessons.

#### What changes for the other batches

| Batch                             | Change                                                                                                                   |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| 8.11, 10.3, 10.4, 8.9b, 8.10, 7.7 | None                                                                                                                     |
| 8.8b                              | No change of scope. Its move sheet starts with "who", and 8.13 puts a question before it                                 |
| 8.8c                              | No change of scope. Until 8.13 a drop changes one lesson                                                                 |
| Phase 9                           | After a schedule change the entry stands on its new day, with no "Moved to" on the old one. Students do not see holidays |

### 8.10 — Neutral words

- **Needs:** 8.9b.
- **What she sees after the merge:** "Lesson" words where "student" stood.
- **Screens:** the redesign keeps this batch. Its words go on the screens of [The planner around a calendar](../specs/2026-12-31-app-redesign-design.md).
- **Files:** `app/index.html`, `App.tsx`, `SignInScreen.tsx`, `message.ts` (the default template only), labels that say "student".
- **Test focus:** a template that a user has written stays as it is; the golden message changes on purpose in one place.

## After Phase 8

- **Post step: batch 7.7, backups (#103).** Moved here by the owner on 2026-12-19 ("Postpone backups as post steps in our plan"). It needs the owner's choice of mechanism and one restore drill from at least one day back.
- **With it: issue 102** (previews copy production data), as planned before. She sees nothing new.

Google Calendar, payments, and Classroom with Miro each get their own design and plan ([the whole direction](../specs/2026-12-17-lesson-tracking-overview.md)). Before the Calendar design, the owner looks up in the Google Cloud Console how the calendar permission is classified.

**Added after the approval, 2026-12-31:** for Google Calendar, that design is Part 5 of [the redesign note](../specs/2026-12-31-app-redesign-design.md).

## Phase 9 — The students' calendars (outline only, #136)

**Direction chosen on 2026-12-31:** one public calendar for each group, for the students: [The planner around a calendar](../specs/2026-12-31-app-redesign-design.md), Part 5.

- **Added on 2027-01-02:** it comes after the batches 8.12 to 8.16 (the owner: "Before Phase 9 (Recommended)"). A schedule change gives a lesson a new day and keeps its id, so its entry moves, with no "Moved to" on the old day.
- **Needs:** the three gates: issue 102 (previews copy production data), the owner's small trial with a real Google account (it also answers issue 135), and a privacy page.
- **What she sees after the merge:** **Share calendar** on a group.
- **Delivers:** one public Google calendar for each group (Part 5 of the note). About three batches: the connection and its key; writing and repairing the copy, and **Share calendar**; stop sharing, disconnect, and the error states. **The orchestrating session plans it in detail after the trial**, because the trial can change the design of the permissions.

## The owner's steps

1. Click the card of batch 8.8a. (Done: the batch is merged and closed, 2026-12-31, #183. Added after the approval.)
2. Done on 2026-12-31: the owner approved the design system.
3. Approve one demo for each screen batch: 10.2, 10.3, 10.4, 8.8b with 8.9b, and 8.8c. Show the teacher the mock-ups before 10.3 (proposal E), and the demo of the calendar, the actions and the money before 10.4.
4. Before Phase 9: the small trial with a real Google account (the note, Part 5, "Must be true before this part is built").
5. Do release steps R1 to R8 of batch 10.1 on the live site, with your own account ([its page](../../plan/p10-01-new-look.md)). Not done yet. (Added after the approval, 2027-01-01.)

## Not verified

- The size of each batch is the orchestrating session's estimate.
- Nothing was tried with a signed-in Google account, and the teacher has seen nothing yet.
- With colour blindness some group colours come close to the colours of the main button and the delete button. The design system says so; the badge and the time on a lesson tell them apart. Nobody with colour blindness has looked at it.
- The Undo bar, the panel of a lesson and a dragged lesson have no look yet. Their batches (10.4, 8.8b, 8.8c) show a demo first.
- The order that the note proposes was the research session's proposal. This plan changes it in three places: the new look comes first, Account comes before the three places, and the start of confirming moves from 8.9 to 8.8b.
