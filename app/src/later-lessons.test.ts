import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { amountsOf, periodOf } from "../../shared/planner/amounts.ts";
import {
  groupProblem,
  lessonProblem,
  lessonSetProblem,
} from "../../shared/planner/changes.ts";
import { addDays, weekdayOn } from "../../shared/planner/clock.ts";
import { countsOf } from "../../shared/planner/counts.ts";
import {
  changeSchedule,
  laterLessonsOf,
  removeLater,
  type LateAnswer,
  type LaterResult,
  type LessonLine,
  type NewSchedule,
  type WhyItStays,
} from "../../shared/planner/later-lessons.ts";
import {
  applyAction,
  type LessonAction,
  type LifePlanner,
} from "../../shared/planner/lesson-life.ts";
import { owedOf } from "../../shared/planner/lesson-lists.ts";
import type {
  DateKey,
  GroupItem,
  Id,
  LessonItem,
  TimeKey,
} from "../../shared/planner/types";
import { chargedLessons, paymentMessageOf } from "./message";

/**
 * This lesson, or this and all later ones (batch 8.12, C4 to C11): the rules of
 * a schedule change and of Remove. Component tests; the scenarios also use the
 * message, the money, the counts and what is owed. The test basis is "Part 1"
 * and "Worked example" of the design of 2027-01-02. The page is
 * docs/plan/p8-12-later-lessons.md. All names and prices are invented.
 */

const id = (n: number): Id =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const NEW = id(900);
const NBSP = "\u00A0";
const TEMPLATE = "{{month}}: {{lessons}} lessons, {{total}}";
/** A Thursday, before every lesson of most tests. */
const NOW = new Date("2027-06-10T10:00:00.000Z");

const group = (overrides: Partial<GroupItem> = {}): GroupItem => ({
  id: id(1),
  name: "Beginners A",
  priceMinor: 25_000,
  currency: "UAH",
  participants: 4,
  usualTimes: { "2": "17:00" },
  usualMinutes: 90,
  position: 0,
  months: {},
  ...overrides,
});

const lesson = (
  n: number,
  localDate: DateKey,
  overrides: Partial<LessonItem> = {},
): LessonItem => ({
  id: id(n),
  groupId: id(1),
  localDate,
  startTime: "17:00",
  minutes: 90,
  timeZone: "Europe/Warsaw",
  status: "planned",
  movedTo: null,
  chargedMonth: localDate.slice(0, 7),
  stillPaid: false,
  closedAt: null,
  earned: null,
  ...overrides,
});

const planner = (
  lessons: LessonItem[],
  groups: GroupItem[] = [group()],
): LifePlanner => ({ timeZone: "Europe/Warsaw", groups, lessons });

/** No function may change what it gets: a write to it throws. */
const frozen = <T>(value: T): T => {
  if (typeof value === "object" && value !== null) {
    Object.values(value).forEach(frozen);
    Object.freeze(value);
  }
  return value;
};

type Done = Extract<LaterResult, { ok: true }>;

/** A step that is allowed. The server takes each item and the whole set. */
const done = (result: LaterResult): Done => {
  if (!result.ok) throw new Error(`refused: ${result.reason}`);
  expect(result.groups.map(groupProblem)).toEqual(
    result.groups.map(() => null),
  );
  expect(result.lessons.map(lessonProblem)).toEqual(
    result.lessons.map(() => null),
  );
  expect(lessonSetProblem(result.lessons)).toBeNull();
  const active = result.lessons
    .filter(({ status }) => status === "planned" || status === "completed")
    .map(({ groupId, localDate }) => `${groupId}/${localDate}`);
  expect(new Set(active).size).toBe(active.length);
  return result;
};
const refused = (reason: string) => ({ ok: false, reason });

const change = (overrides: Partial<NewSchedule> = {}): NewSchedule => ({
  to: "2027-06-17",
  startTime: "17:00",
  late: null,
  newId: NEW,
  ...overrides,
});
const changed = (
  from: LifePlanner,
  pickedId: Id,
  overrides: Partial<NewSchedule> = {},
  now = NOW,
): Done => done(changeSchedule(frozen(from), pickedId, change(overrides), now));
const removed = (
  from: LifePlanner,
  pickedId: Id,
  scope: "lesson" | "weekday" | "group",
  now = NOW,
): Done => done(removeLater(frozen(from), pickedId, scope, now));

const step = (
  from: LifePlanner,
  lessonId: Id,
  action: LessonAction,
  now = NOW,
): LifePlanner => {
  const result = applyAction(from, lessonId, action, now);
  if (!result.ok) throw new Error(`refused: ${result.reason}`);
  return { ...from, lessons: result.lessons };
};

const find = (lessons: readonly LessonItem[], lessonId: Id) =>
  lessons.find((entry) => entry.id === lessonId);
const lineOf = (lines: readonly LessonLine[], lessonId: Id) =>
  lines.find((line) => line.lessonId === lessonId);
const slot = (localDate: DateKey, startTime: TimeKey | null = "17:00") => ({
  localDate,
  startTime,
});
/** The days on which the group has an active lesson, in order. */
const daysOf = (lessons: readonly LessonItem[]): DateKey[] =>
  lessons
    .filter(({ status }) => status === "planned" || status === "completed")
    .map(({ localDate }) => localDate)
    .sort();

const message = (from: LifePlanner, month: string, groupId = id(1)): string => {
  const own = from.groups.find((entry) => entry.id === groupId);
  if (own === undefined) throw new Error("expected a group");
  return paymentMessageOf(TEMPLATE, own, from.lessons, month);
};

const CALLED_OFF = { status: "postponed", calledOff: "teacher" } as const;
const GIVEN = {
  status: "completed",
  closedAt: "2027-06-10T09:00:00.000Z",
  earned: { priceMinor: 25_000, participants: 4, currency: "UAH" },
} as const;

// The Tuesdays of the worked example.
const T1 = lesson(101, "2027-06-01");
const T8 = lesson(108, "2027-06-08");
const T15 = lesson(115, "2027-06-15");
const T22 = lesson(122, "2027-06-22");
const T29 = lesson(129, "2027-06-29");
const JUNE = [T1, T8, T15, T22, T29];

describe("C4 which lessons are later — decision table testing of the four conditions", () => {
  it.each<[string, LessonItem[], boolean]>([
    ["all four are true", [T22], true],
    ["another group", [{ ...T22, groupId: id(2) }], false],
    ["another weekday", [lesson(123, "2027-06-23")], false],
    ["an earlier day", [lesson(122, "2027-06-08")], false],
    ["waits for a day", [{ ...T22, ...CALLED_OFF }], false],
    ["given", [{ ...T22, ...GIVEN }], false],
    [
      "placed by hand: a called-off lesson points to it",
      [
        T22,
        lesson(130, "2027-06-11", {
          status: "moved",
          movedTo: T22.id,
          calledOff: "teacher",
        }),
      ],
      false,
    ],
    [
      "placed by hand: a free lesson",
      [
        { ...T22, freeFor: id(130) },
        lesson(130, "2027-06-11", {
          status: "postponed",
          calledOff: "teacher-late",
        }),
      ],
      false,
    ],
  ])("%s", (_title, others, isLater) => {
    const from = planner(
      [T15, ...others],
      [group(), group({ id: id(2), position: 1 })],
    );
    expect(laterLessonsOf(frozen(from), T15.id, NOW)).toEqual({
      ok: true,
      lessons: isLater ? [T22] : [],
    });
  });

  it("they come in the order of their days", () => {
    expect(laterLessonsOf(planner([T29, T22, T15]), T15.id, NOW)).toEqual({
      ok: true,
      lessons: [T22, T29],
    });
  });
});

describe("C4 when the second choice is there — decision table testing, boundary value analysis of the day", () => {
  const extra = lesson(116, "2027-06-16");
  it.each<[string, LessonItem[], Id, string | null]>([
    ["later lessons, a usual day", JUNE, T15.id, null],
    ["no later lesson, a usual day", [T15], T15.id, null],
    [
      "later lessons, no usual day",
      [extra, lesson(123, "2027-06-23")],
      extra.id,
      null,
    ],
    ["no later lesson, no usual day", [extra], extra.id, "nothing-later"],
    ["a lesson that is not there", JUNE, id(999), "unknown-lesson"],
    [
      "a group that is not there",
      [{ ...T15, groupId: id(9) }],
      T15.id,
      "unknown-group",
    ],
    [
      "it waits for a day",
      [{ ...T15, ...CALLED_OFF }, T22],
      T15.id,
      "not-from-here",
    ],
    ["it was given", [{ ...T15, ...GIVEN }, T22], T15.id, "not-from-here"],
    [
      "it is a new day of a called-off lesson",
      [
        T15,
        T22,
        lesson(130, "2027-06-11", {
          status: "moved",
          movedTo: T15.id,
          calledOff: "participants",
        }),
      ],
      T15.id,
      "placed-by-hand",
    ],
    [
      "it is a free lesson",
      [
        { ...T15, freeFor: id(130) },
        T22,
        lesson(130, "2027-06-11", {
          status: "postponed",
          calledOff: "teacher-late",
        }),
      ],
      T15.id,
      "placed-by-hand",
    ],
  ])("%s", (_title, lessons, pickedId, reason) => {
    const from = planner(lessons);
    const result = laterLessonsOf(from, pickedId, NOW);
    expect(result.ok ? null : result.reason).toBe(reason);
    // Both other functions say the same about "all later".
    const other = changeSchedule(
      from,
      pickedId,
      change({
        to: addDays(find(lessons, pickedId)?.localDate ?? "2027-06-15", 2),
      }),
      NOW,
    );
    expect(other.ok ? null : other.reason).toBe(reason);
    const gone = removeLater(from, pickedId, "weekday", NOW);
    expect(gone.ok ? null : gone.reason).toBe(reason);
  });

  // 22:30 UTC is already the next day in Warsaw.
  it.each([
    ["yesterday", "2027-06-15T22:30:00.000Z", "past-day"],
    ["today", "2027-06-15T21:30:00.000Z", null],
    ["tomorrow", "2027-06-14T21:30:00.000Z", null],
  ])("its day is %s, in the zone of the account", (_title, now, reason) => {
    const result = laterLessonsOf(planner(JUNE), T15.id, new Date(now));
    expect(result.ok ? null : result.reason).toBe(reason);
  });
});

describe("C5 a new weekday: one later lesson — decision table testing", () => {
  /** Its time × what she changed → its time after the change. */
  const times = [
    ["the usual time", "17:00", "only the day", "17:00", "17:00"],
    ["the usual time", "17:00", "the day and the time", "18:30", "18:30"],
    ["no time", null, "only the day", "17:00", null],
    ["no time", null, "the day and the time", "18:30", "18:30"],
    ["its own time", "19:00", "only the day", "17:00", "19:00"],
    ["its own time", "19:00", "the day and the time", "18:30", "19:00"],
  ] as const;
  const rules = times.flatMap(([has, time, what, startTime, after]) =>
    [false, true].flatMap((taken) =>
      [false, true].map(
        (byHand) => [has, what, taken, byHand, time, startTime, after] as const,
      ),
    ),
  );

  it.each(rules)(
    "%s, %s, new day taken: %s, placed by hand: %s",
    (_has, _what, taken, byHand, time, startTime, after) => {
      const later = { ...T22, startTime: time };
      const from = planner([
        T15,
        later,
        ...(taken ? [lesson(200, "2027-06-24", { startTime: "11:00" })] : []),
        ...(byHand
          ? [
              lesson(201, "2027-06-09", {
                status: "moved",
                movedTo: later.id,
                calledOff: "teacher",
              }),
            ]
          : []),
      ]);
      const result = changed(from, T15.id, { startTime });
      const stays: WhyItStays | null = byHand
        ? "placed-by-hand"
        : taken
          ? "day-taken"
          : null;
      const line = { lessonId: later.id, from: slot("2027-06-22", time) };
      if (stays === null) {
        const to = slot("2027-06-24", after);
        expect(find(result.lessons, later.id)).toEqual({ ...later, ...to });
        expect(lineOf(result.lines, later.id)).toEqual({
          ...line,
          what: "moves",
          to,
        });
      } else {
        expect(find(result.lessons, later.id)).toBe(later);
        expect(lineOf(result.lines, later.id)).toEqual({
          ...line,
          what: "stays",
          why: stays,
        });
      }
      // The picked lesson takes the day and the time that she chose.
      expect(find(result.lessons, T15.id)).toEqual({
        ...T15,
        ...slot("2027-06-17", startTime),
      });
    },
  );

  it("nothing else changes: an earlier one, another weekday, another group, a given one, one that waits", () => {
    const others = [
      T1,
      // From today on and before the picked one: the group editor would reach it.
      T15,
      lesson(121, "2027-06-21"),
      lesson(220, "2027-06-29", { groupId: id(2) }),
      { ...T29, ...CALLED_OFF },
      lesson(206, "2027-07-06", GIVEN),
      // A Thursday with no time does not take the new usual time.
      lesson(208, "2027-07-08", { startTime: null }),
    ];
    const last = lesson(213, "2027-07-13");
    const from = planner(
      [...others, T22, last],
      [group(), group({ id: id(2), position: 1 })],
    );
    const result = changed(from, T22.id, { to: "2027-06-24" });
    for (const entry of others) expect(result.lessons).toContain(entry);
    expect(result.groups[1]).toBe(from.groups[1]);
    // One line for each lesson of the weekday from the picked day on.
    expect(result.lines).toEqual([
      {
        lessonId: T22.id,
        from: slot("2027-06-22"),
        what: "moves",
        to: slot("2027-06-24"),
      },
      {
        lessonId: T29.id,
        from: slot("2027-06-29"),
        what: "stays",
        why: "called-off",
      },
      {
        lessonId: id(206),
        from: slot("2027-07-06"),
        what: "stays",
        why: "given",
      },
      {
        lessonId: last.id,
        from: slot("2027-07-13"),
        what: "moves",
        to: slot("2027-07-15"),
      },
    ]);
  });
});

describe("C5 the list — equivalence partitioning of the order and of the picked day", () => {
  // Stored out of order. Another lesson of Tue 15 June waits for a day.
  const waits = lesson(415, "2027-06-15", CALLED_OFF);
  const from = planner([T29, waits, T8, T22, T15]);
  const ORDER = [T15.id, waits.id, T22.id, T29.id];

  it("a schedule change: the picked lesson first, then by day", () => {
    const { lines } = changed(from, T15.id);
    expect(lines.map(({ lessonId }) => lessonId)).toEqual(ORDER);
    expect(lineOf(lines, waits.id)).toMatchObject({
      what: "stays",
      why: "called-off",
    });
  });

  it.each(["weekday", "group"] as const)("Remove, %s: the same", (scope) => {
    const { lines, lessons } = removed(from, T15.id, scope);
    expect(lines.map(({ lessonId }) => lessonId)).toEqual(ORDER);
    expect(lessons).toEqual([waits, T8]);
  });
});

describe("C5 a new weekday: the usual times — decision table testing", () => {
  const usual = { "1": "16:00", "2": "17:00" } as const;
  it.each<[string, TimeKey | null, TimeKey | null, GroupItem["usualTimes"]]>([
    ["only the day", "17:00", "17:00", { "1": "16:00", "4": "17:00" }],
    [
      "only the day, and the picked one has its own time",
      "19:00",
      "19:00",
      { "1": "16:00", "4": "17:00" },
    ],
    [
      "only the day, and the picked one has no time",
      null,
      null,
      { "1": "16:00", "4": "17:00" },
    ],
    ["the day and the time", "17:00", "18:30", { "1": "16:00", "4": "18:30" }],
    [
      "the day and the time, and the picked one has its own time",
      "19:00",
      "18:30",
      { "1": "16:00", "4": "18:30" },
    ],
  ])("%s", (_title, has, startTime, expected) => {
    const picked = { ...T15, startTime: has };
    const from = planner([picked, T22], [group({ usualTimes: usual })]);
    const result = changed(from, T15.id, { startTime });
    expect(result.groups).toEqual([group({ usualTimes: expected })]);
  });

  it.each([
    ["only the day", "17:00"],
    ["the day and the time", "18:30"],
  ])(
    "a weekday that is no usual day, %s: the new one is none either",
    (_title, startTime) => {
      const from = planner([
        lesson(116, "2027-06-16"),
        lesson(123, "2027-06-23", { startTime: null }),
        lesson(130, "2027-06-30"),
      ]);
      const result = changed(from, id(116), { to: "2027-06-18", startTime });
      expect(result.groups[0]).toBe(from.groups[0]);
      expect(result.lessons.map(({ localDate }) => localDate)).toEqual([
        "2027-06-18",
        "2027-06-25",
        "2027-07-02",
      ]);
      // With no usual time on that weekday, a time is the lesson's own.
      expect(result.lessons.map((entry) => entry.startTime)).toEqual([
        startTime,
        startTime === "17:00" ? null : "18:30",
        "17:00",
      ]);
    },
  );

  it("no later lesson is planned: the picked one and the usual day change", () => {
    const result = changed(planner([T29]), T29.id, { to: "2027-07-01" });
    expect(daysOf(result.lessons)).toEqual(["2027-07-01"]);
    expect(result.groups[0]?.usualTimes).toEqual({ "4": "17:00" });
  });

  it("a group with no usual time keeps its lessons without a time", () => {
    const from = planner(
      [
        lesson(116, "2027-06-16", { startTime: null }),
        lesson(123, "2027-06-23", { startTime: null }),
      ],
      [group({ usualTimes: {} })],
    );
    const result = changed(from, id(116), {
      to: "2027-06-17",
      startTime: null,
    });
    expect(result.groups[0]).toBe(from.groups[0]);
    expect(result.lessons.map(({ startTime }) => startTime)).toEqual([
      null,
      null,
    ]);
  });
});

describe("C5 how far the picked lesson can go — boundary value analysis", () => {
  // Saturdays, which are no usual day. No new weekday here is a Tuesday.
  const s19 = lesson(119, "2027-06-19");
  const s26 = lesson(126, "2027-06-26");
  it.each([
    ["5 days later", 5, null],
    ["6 days later", 6, null],
    ["7 days later", 7, "more-than-6-days"],
    ["5 days earlier", -5, null],
    ["6 days earlier", -6, null],
    ["7 days earlier", -7, "more-than-6-days"],
  ])("%s", (_title, days, reason) => {
    const from = planner([s19, s26]);
    const to = addDays("2027-06-19", days);
    const result = changeSchedule(from, s19.id, change({ to }), NOW);
    if (reason === null) {
      expect(daysOf(done(result).lessons)).toEqual(
        [to, addDays("2027-06-26", days)].sort(),
      );
    } else expect(result).toEqual(refused(reason));
  });

  // Today is Thursday 10 June in Warsaw.
  it.each([
    ["yesterday", "2027-06-09", "before-today"],
    ["today", "2027-06-10", null],
    ["tomorrow", "2027-06-11", null],
  ])("the first new day is %s", (_title, to, reason) => {
    const result = changeSchedule(planner(JUNE), T15.id, change({ to }), NOW);
    expect(result.ok ? null : result.reason).toBe(reason);
  });

  // Half an hour after midnight in Warsaw it is still the day before in UTC.
  it.each([
    ["yesterday", "2027-06-10", "before-today"],
    ["today", "2027-06-11", null],
  ])(
    "just after midnight in the zone of the account, the first new day is %s",
    (_title, to, reason) => {
      const now = new Date("2027-06-10T22:30:00.000Z");
      const result = changeSchedule(planner(JUNE), T15.id, change({ to }), now);
      expect(result.ok ? null : result.reason).toBe(reason);
    },
  );

  // The clocks go back on Sunday 7 November there, and west of Greenwich the
  // start of a day in UTC is still the day before.
  it("a change over the end of summer time, on a machine in Los Angeles", () => {
    const original = process.env.TZ;
    process.env.TZ = "America/Los_Angeles";
    try {
      expect(new Date("2027-11-07T00:00:00.000Z").getDate()).toBe(6);
      const november = ["2027-11-02", "2027-11-09"].map((day, index) =>
        lesson(1000 + index, day),
      );
      const result = changed(planner(november), id(1000), { to: "2027-11-08" });
      expect(daysOf(result.lessons)).toEqual(["2027-11-08", "2027-11-15"]);
      expect(result.groups[0]?.usualTimes).toEqual({ "1": "17:00" });
    } finally {
      if (original === undefined) delete process.env.TZ;
      else process.env.TZ = original;
    }
  });

  it.each([
    [
      "over the end of a month",
      "2027-06-29",
      "2027-07-01",
      "2027-07-06",
      "2027-07-08",
    ],
    [
      "back over the end of a month",
      "2027-08-03",
      "2027-07-30",
      "2027-08-10",
      "2027-08-06",
    ],
    [
      "over the end of a year",
      "2027-12-28",
      "2028-01-01",
      "2028-01-04",
      "2028-01-08",
    ],
    [
      "back over the end of a year",
      "2028-01-04",
      "2027-12-31",
      "2028-01-11",
      "2028-01-07",
    ],
    [
      "over 29 February",
      "2028-02-22",
      "2028-02-24",
      "2028-02-29",
      "2028-03-02",
    ],
  ])("%s: every lesson keeps its charged month", (_title, a, newA, b, newB) => {
    const first = lesson(1000, a);
    const second = lesson(1001, b);
    const result = changed(planner([first, second]), first.id, { to: newA });
    expect(result.lessons).toEqual([
      { ...first, localDate: newA },
      { ...second, localDate: newB },
    ]);
    expect(result.lessons.map(({ chargedMonth }) => chargedMonth)).toEqual([
      a.slice(0, 7),
      b.slice(0, 7),
    ]);
  });
});

describe("C5 why a schedule change is refused — decision table testing", () => {
  it.each<[string, Partial<NewSchedule>, LifePlanner, string]>([
    [
      "the group meets on the new weekday",
      {},
      planner(JUNE, [group({ usualTimes: { "2": "17:00", "4": "18:00" } })]),
      "already-a-usual-day",
    ],
    [
      "the picked lesson's new day is taken",
      {},
      planner([...JUNE, lesson(200, "2027-06-17")]),
      "day-taken",
    ],
    ["nothing changes", { to: "2027-06-15" }, planner(JUNE), "no-change"],
    [
      "it takes the time away",
      { startTime: null },
      planner(JUNE),
      "needs-a-time",
    ],
    [
      "it takes the time away on the same day",
      { to: "2027-06-15", startTime: null },
      planner(JUNE),
      "needs-a-time",
    ],
    [
      "a day that does not exist",
      { to: "2027-06-31" },
      planner(JUNE),
      "not-a-date",
    ],
    [
      "a new time in a group with no usual time",
      { to: "2027-06-17", startTime: "18:00" },
      planner([{ ...T15, startTime: null }, T22], [group({ usualTimes: {} })]),
      "no-usual-time",
    ],
  ])("%s", (_title, overrides, from, reason) => {
    expect(changeSchedule(from, T15.id, change(overrides), NOW)).toEqual(
      refused(reason),
    );
  });

  it("a called-off lesson does not take the day, and a given one does", () => {
    const on = (overrides: Partial<LessonItem>) =>
      changeSchedule(
        planner([T15, T22, lesson(200, "2027-06-17", overrides)]),
        T15.id,
        change(),
        NOW,
      );
    expect(on(CALLED_OFF).ok).toBe(true);
    expect(on(GIVEN)).toEqual(refused("day-taken"));
  });
});

describe("C6 a new time on the same day — decision table testing", () => {
  const SAME = { to: "2027-06-15", startTime: "18:30" };
  it.each<[string, TimeKey | null, WhyItStays | null]>([
    ["the usual time", "17:00", null],
    ["no time", null, null],
    ["its own time", "19:00", "own-time"],
    ["the new time already", "18:30", "has-this-time"],
  ])("a later lesson with %s", (_title, time, why) => {
    const later = { ...T22, startTime: time };
    const result = changed(planner([T8, T15, later]), T15.id, SAME);
    const line = { lessonId: later.id, from: slot("2027-06-22", time) };
    expect(find(result.lessons, later.id)).toEqual(
      why === null ? { ...later, startTime: "18:30" } : later,
    );
    expect(lineOf(result.lines, later.id)).toEqual(
      why === null
        ? { ...line, what: "gets-new-time", to: slot("2027-06-22", "18:30") }
        : { ...line, what: "stays", why },
    );
    expect(find(result.lessons, T15.id)?.startTime).toBe("18:30");
    expect(result.groups[0]?.usualTimes).toEqual({ "2": "18:30" });
  });

  it("a lesson between today and the picked one keeps its time: the group editor would change it", () => {
    const result = changed(planner([T15, T22, T29]), T22.id, {
      to: "2027-06-22",
      startTime: "18:30",
    });
    expect(result.lessons).toEqual([
      T15,
      { ...T22, startTime: "18:30" },
      { ...T29, startTime: "18:30" },
    ]);
  });

  it("the picked one goes back to the usual time: nothing else changes", () => {
    const own = { ...T15, startTime: "19:00" };
    const from = planner([own, T22]);
    const result = changed(from, own.id, { to: "2027-06-15" });
    expect(result.lessons).toEqual([T15, T22]);
    expect(result.groups).toEqual(from.groups);
    expect(lineOf(result.lines, T22.id)).toMatchObject({
      what: "stays",
      why: "has-this-time",
    });
  });

  it("a weekday that is no usual day gets no usual time", () => {
    const from = planner([
      lesson(116, "2027-06-16"),
      lesson(123, "2027-06-23"),
    ]);
    const result = changed(from, id(116), {
      to: "2027-06-16",
      startTime: "18:30",
    });
    expect(result.groups[0]).toBe(from.groups[0]);
    expect(lineOf(result.lines, id(123))).toMatchObject({ why: "own-time" });
  });

  it("nobody is asked who, also when the lesson is late", () => {
    const late = new Date("2027-06-15T12:00:00.000Z");
    const from = planner(JUNE);
    const result = changed(from, T15.id, SAME, late);
    expect(find(result.lessons, T15.id)).toEqual({
      ...T15,
      startTime: "18:30",
    });
    expect(
      changeSchedule(from, T15.id, change({ ...SAME, late: "teacher" }), late),
    ).toEqual(refused("late-answer-not-needed"));
  });
});

const ANSWERS: readonly LateAnswer[] = [
  "teacher",
  "count-as-completed",
  "move-anyway",
  "agreed-in-time",
];

describe("C7 is she asked who? — boundary value analysis at 24 hours", () => {
  // The lesson of Tue 15 June starts at 17:00 in Warsaw: 15:00 UTC.
  const asked = (now: string, startTime: TimeKey | null = "17:00") => {
    const from = planner([{ ...T15, startTime }, T22]);
    const results = [null, ...ANSWERS].map((late) =>
      changeSchedule(from, T15.id, change({ startTime, late }), new Date(now)),
    );
    return results.map((result) => (result.ok ? null : result.reason));
  };
  const ASKED = ["late-answer-missing", null, null, null, null];
  const NOT_ASKED = [null, ...ANSWERS.map(() => "late-answer-not-needed")];

  it.each([
    ["24:01 hours before", "2027-06-14T14:59:00.000Z", NOT_ASKED],
    ["24:00 hours before", "2027-06-14T15:00:00.000Z", NOT_ASKED],
    ["23:59 hours before", "2027-06-14T15:01:00.000Z", ASKED],
    ["it has begun", "2027-06-15T15:30:00.000Z", ASKED],
  ])("%s", (_title, now, expected) => {
    expect(asked(now)).toEqual(expected);
  });

  // 17:00 in New York is 21:00 UTC. The account is in Warsaw.
  it.each([
    [
      "24:00 hours before",
      "2027-06-14T21:00:00.000Z",
      "late-answer-not-needed",
    ],
    ["23:59 hours before", "2027-06-14T21:01:00.000Z", null],
  ])(
    "a lesson in another time zone than the account, %s: its own zone counts",
    (_title, now, reason) => {
      const abroad = { ...T15, timeZone: "America/New_York" };
      const result = changeSchedule(
        planner([abroad, T22]),
        T15.id,
        change({ late: "teacher" }),
        new Date(now),
      );
      expect(result.ok ? null : result.reason).toBe(reason);
    },
  );

  it.each([
    ["the day after tomorrow", "2027-06-13T21:59:00.000Z", NOT_ASKED],
    ["tomorrow", "2027-06-13T22:00:00.000Z", ASKED],
    ["today", "2027-06-14T22:00:00.000Z", ASKED],
  ])("no start time, and its day is %s", (_title, now, expected) => {
    expect(asked(now, null)).toEqual(expected);
  });
});

describe("C7 the four answers about a late lesson × a number of people — decision table testing", () => {
  const LATE = new Date("2027-06-15T11:00:00.000Z");
  const NOBODY = {
    participants: 0,
    "participants-late": 0,
    teacher: 0,
    "teacher-late": 0,
  };
  const LATER = ["2027-06-24", "2027-07-01"];
  /** Answer, days of the lessons, owed, late counts. */
  const rules = [
    {
      late: "teacher",
      days: ["2027-06-17", ...LATER],
      owed: { lessons: 2, withDay: 1, withoutDay: 1 },
      calledOff: { ...NOBODY, "teacher-late": 1 },
      line: {
        what: "is-called-off",
        to: slot("2027-06-17"),
        newId: NEW,
      },
    },
    {
      late: "move-anyway",
      days: ["2027-06-17", ...LATER],
      owed: { lessons: 1, withDay: 1, withoutDay: 0 },
      calledOff: { ...NOBODY, "participants-late": 1 },
      line: {
        what: "is-called-off",
        to: slot("2027-06-17"),
        newId: NEW,
      },
    },
    {
      late: "count-as-completed",
      days: LATER,
      owed: { lessons: 0, withDay: 0, withoutDay: 0 },
      calledOff: { ...NOBODY, "participants-late": 1 },
      line: { what: "is-counted-as-completed" },
    },
    {
      late: "agreed-in-time",
      days: ["2027-06-17", ...LATER],
      owed: { lessons: 0, withDay: 0, withoutDay: 0 },
      calledOff: NOBODY,
      line: { what: "moves", to: slot("2027-06-17") },
    },
  ] as const;

  it.each(
    rules.flatMap((rule) =>
      [4, null].map((participants) => ({ ...rule, participants })),
    ),
  )(
    "$late, number of people: $participants",
    ({ late, participants, days, owed, calledOff, line }) => {
      const from = planner([T15, T22, T29], [group({ participants })]);
      const result = changeSchedule(
        frozen(from),
        T15.id,
        change({ late }),
        LATE,
      );
      if (late === "count-as-completed" && participants === null) {
        expect(result).toEqual(refused("no-participants"));
        return;
      }
      const { lessons, groups, lines } = done(result);
      expect(daysOf(lessons)).toEqual(days);
      expect(owedOf(lessons, id(1))).toEqual(owed);
      const counts = countsOf(lessons, id(1), "2027-06");
      expect(counts.calledOff).toEqual(calledOff);
      expect(counts.paid.countedAsCompleted).toBe(
        late === "count-as-completed" ? 1 : 0,
      );
      expect(groups[0]?.usualTimes).toEqual({ "4": "17:00" });
      expect(lines[0]).toEqual({
        lessonId: T15.id,
        from: slot("2027-06-15"),
        ...line,
      });
      expect(lines.slice(1).map(({ what }) => what)).toEqual([
        "moves",
        "moves",
      ]);
      // In every case June is paid for 3 lessons, and July for none.
      const after = planner(lessons, groups);
      expect(message(after, "2027-06")).toBe(message(from, "2027-06"));
      expect(message(after, "2027-07")).toBe("");
    },
  );

  it("a new time goes to the later lessons, and not to the one that is counted as completed", () => {
    const { lessons, groups } = changed(
      planner([T15, T22]),
      T15.id,
      { startTime: "18:30", late: "count-as-completed" },
      LATE,
    );
    expect(lessons.map(({ startTime }) => startTime)).toEqual([
      "17:00",
      "18:30",
    ]);
    expect(groups[0]?.usualTimes).toEqual({ "4": "18:30" });
  });

  it.each([
    ["teacher", "day-taken"],
    ["move-anyway", "day-taken"],
    ["agreed-in-time", "day-taken"],
    // It stays on its old day, so nothing needs the new one.
    ["count-as-completed", null],
  ] as const)("the new day is taken, %s", (late, reason) => {
    const from = planner([T15, T22, lesson(200, "2027-06-17")]);
    const result = changeSchedule(from, T15.id, change({ late }), LATE);
    expect(result.ok ? null : result.reason).toBe(reason);
  });

  it("the lesson on the new day is placed by hand, so the next change leaves it", () => {
    const first = changed(
      planner([T15, T22]),
      T15.id,
      { late: "teacher" },
      LATE,
    );
    const placed = find(first.lessons, NEW);
    expect(placed).toMatchObject({ localDate: "2027-06-17", groupId: id(1) });
    expect(
      laterLessonsOf(planner(first.lessons, first.groups), NEW, LATE),
    ).toEqual(refused("placed-by-hand"));
  });
});

describe("C8 a schedule change alters no payment message — metamorphic testing, on random planners", () => {
  const MONTHS = ["2027-11", "2027-12", "2028-01", "2028-02", "2028-03"];
  const FIRST = "2027-11-29";
  const TIMES = ["17:00", "18:30", "19:00", null] as const;
  const groups = [
    group({
      usualTimes: { "1": "16:00", "2": "17:00" },
      months: { "2027-12": 31_000, "2028-01": 47_000 },
    }),
    group({ id: id(2), name: "Teens Club", position: 1 }),
  ];
  const messages = (from: LifePlanner): string[] =>
    from.groups.flatMap((own) =>
      MONTHS.map((month) => message(from, month, own.id)),
    );

  const startArb = fc
    .uniqueArray(
      fc.record({
        day: fc.integer({ min: 0, max: 62 }),
        own: fc.constantFrom(1, 1, 1, 2),
        time: fc.constantFrom(...TIMES),
      }),
      {
        minLength: 6,
        maxLength: 30,
        selector: ({ day, own }) => `${String(day)}/${String(own)}`,
      },
    )
    .map((entries) =>
      planner(
        entries.map(({ day, own, time }, index) =>
          lesson(1000 + index, addDays(FIRST, day), {
            groupId: id(own),
            startTime: time,
          }),
        ),
        groups,
      ),
    );
  const lifeArb = fc.array(
    fc.tuple(fc.nat({ max: 29 }), fc.nat({ max: 4 }), fc.nat({ max: 62 })),
    { maxLength: 6 },
  );
  const changeArb = fc.record({
    which: fc.nat({ max: 29 }),
    days: fc.integer({ min: -7, max: 7 }),
    time: fc.constantFrom(undefined, undefined, ...TIMES),
    late: fc.constantFrom(...ANSWERS),
    hours: fc.integer({ min: -2, max: 60 }),
  });

  it("every month of every group keeps its message, and each change of a lesson is in the list", () => {
    const seen = new Set<string>();
    fc.assert(
      fc.property(
        startArb,
        lifeArb,
        fc.array(changeArb, { minLength: 1, maxLength: 4 }),
        (start, life, tries) => {
          let now = start;
          // Some lessons are called off, moved, given or free before it.
          life.forEach(([which, what, day], index) => {
            const target = now.lessons[which % now.lessons.length];
            if (target === undefined) return;
            const newDay = {
              to: addDays(FIRST, day),
              startTime: target.startTime,
              newId: id(3000 + index),
            };
            const actions: LessonAction[] = [
              { type: "callOff", who: "teacher", late: true, newDay },
              {
                type: "callOff",
                who: "participants",
                late: false,
                newDay: null,
              },
              { type: "complete" },
              { type: "giveFreeLessonDay", ...newDay },
              { type: "countAsCompleted" },
            ];
            const action = actions[what];
            if (action === undefined) return;
            const moment = new Date("2028-03-01T12:00:00.000Z");
            const result = applyAction(now, target.id, action, moment);
            if (result.ok) now = { ...now, lessons: result.lessons };
          });
          const before = messages(now);

          tries.forEach(({ which, days, time, late, hours }, index) => {
            const picked = now.lessons[which % now.lessons.length];
            if (picked === undefined) return;
            // Near the lesson, so that both sides of 24 hours are met.
            const moment = new Date(
              Date.parse(`${picked.localDate}T16:00:00.000Z`) -
                hours * 60 * 60 * 1000,
            );
            const asked = change({
              to: addDays(picked.localDate, days),
              startTime: time === undefined ? picked.startTime : time,
              newId: id(5000 + index),
            });
            let result = changeSchedule(now, picked.id, asked, moment);
            if (!result.ok && result.reason === "late-answer-missing") {
              result = changeSchedule(
                now,
                picked.id,
                { ...asked, late },
                moment,
              );
              if (result.ok) seen.add(late);
            }
            if (!result.ok) {
              seen.add(result.reason);
              return;
            }
            const { lessons, groups: after, lines } = done(result);
            expect(messages(planner(lessons, after))).toEqual(before);

            // What changed, and only that, is in the list.
            for (const was of now.lessons) {
              const is = find(lessons, was.id);
              const line = lineOf(lines, was.id);
              if (line !== undefined) seen.add(line.what);
              if (line?.what === "moves" || line?.what === "gets-new-time") {
                expect(is).toEqual({ ...was, ...line.to });
              } else if (line === undefined || line.what === "stays") {
                expect(is).toBe(was);
              } else {
                expect(was.id).toBe(picked.id);
                expect(is?.localDate).toBe(was.localDate);
              }
            }
            const ids = new Set(now.lessons.map((entry) => entry.id));
            expect(
              lessons.filter((entry) => !ids.has(entry.id)).map(({ id }) => id),
            ).toEqual(
              lines.flatMap((line) =>
                line.what === "is-called-off" ? [line.newId] : [],
              ),
            );
            now = { ...now, groups: after, lessons };
          });
        },
      ),
      { seed: 812, numRuns: 1_000 },
    );
    // The random cases reached every answer, every kind of line, and refusals.
    expect([...seen]).toEqual(
      expect.arrayContaining([
        ...ANSWERS,
        "moves",
        "gets-new-time",
        "is-called-off",
        "is-counted-as-completed",
        "stays",
        "already-a-usual-day",
        "day-taken",
        "more-than-6-days",
        "no-change",
        "placed-by-hand",
      ]),
    );
  }, 60_000);
});

describe("C9 Remove: what goes — decision table testing of the three choices", () => {
  // Mondays and Wednesdays; the Wednesday of 16 June has its own lesson.
  const both = group({ usualTimes: { "1": "17:00", "3": "18:00" } });
  const M14 = lesson(214, "2027-06-14");
  const W16 = lesson(216, "2027-06-16");
  const M21 = lesson(221, "2027-06-21");
  const W23 = lesson(223, "2027-06-23");
  const M28 = lesson(228, "2027-06-28");
  const from = planner([M14, W16, M21, W23, M28], [both]);

  it.each([
    ["lesson", [M14, W16, W23, M28], both.usualTimes, 1],
    ["weekday", [M14, W16, W23], { "3": "18:00" }, 2],
    ["group", [M14, W16], both.usualTimes, 3],
  ] as const)("%s", (scope, stay, usualTimes, lines) => {
    const result = removed(from, M21.id, scope);
    expect(result.lessons).toEqual(stay);
    expect(result.groups).toEqual([{ ...both, usualTimes }]);
    expect(result.lines).toHaveLength(lines);
    expect(result.lines.every(({ what }) => what === "goes")).toBe(true);
  });

  it("the last Monday of the plan: it goes, and the usual day too", () => {
    const result = removed(from, M28.id, "weekday");
    expect(result.lessons).toEqual([M14, W16, M21, W23]);
    expect(result.groups[0]?.usualTimes).toEqual({ "3": "18:00" });
  });

  it("a weekday that is no usual day: the usual times stay", () => {
    const extra = planner(
      [lesson(217, "2027-06-17"), lesson(224, "2027-06-24")],
      [both],
    );
    const result = removed(extra, id(217), "weekday");
    expect(result.lessons).toEqual([]);
    expect(result.groups[0]).toBe(both);
  });

  it("an extra lesson with no later one of its weekday: the third choice is still there", () => {
    const extra = lesson(217, "2027-06-17");
    const with17 = planner([...from.lessons, extra], [both]);
    expect(removeLater(with17, extra.id, "weekday", NOW)).toEqual(
      refused("nothing-later"),
    );
    expect(removed(with17, extra.id, "group").lessons).toEqual([M14, W16]);
  });

  it("lessons of another group stay", () => {
    const other = lesson(300, "2027-06-21", { groupId: id(2) });
    const two = planner(
      [...from.lessons, other],
      [both, group({ id: id(2), position: 1 })],
    );
    for (const scope of ["weekday", "group"] as const) {
      expect(removed(two, M21.id, scope).lessons).toContain(other);
    }
  });
});

describe("C9 Remove: what stays, and why — equivalence partitioning, 3-value boundary value analysis at 24 hours", () => {
  // Now is Tue 15 June, 08:00 in Warsaw. The picked lesson is Mon 21 June or
  // the lesson of today; the third choice reaches every weekday.
  const MORNING = new Date("2027-06-15T06:00:00.000Z");
  const source = (n: number, target: number) =>
    lesson(n, "2027-06-02", {
      status: "moved",
      movedTo: id(target),
      calledOff: "teacher",
    });
  const free = lesson(401, "2027-06-03", {
    status: "postponed",
    calledOff: "teacher-late",
  });

  it.each<[string, LessonItem, WhyItStays | null, LessonItem[]]>([
    [
      "tomorrow, in less than 24 hours",
      lesson(400, "2027-06-16", { startTime: "07:59" }),
      "late",
      [],
    ],
    [
      "tomorrow, in 24 hours",
      lesson(400, "2027-06-16", { startTime: "08:00" }),
      null,
      [],
    ],
    [
      "tomorrow, in more than 24 hours",
      lesson(400, "2027-06-16", { startTime: "08:01" }),
      null,
      [],
    ],
    [
      "tomorrow with no start time",
      lesson(400, "2027-06-16", { startTime: null }),
      "maybe-late",
      [],
    ],
    [
      "the day after tomorrow with no start time",
      lesson(400, "2027-06-17", { startTime: null }),
      null,
      [],
    ],
    [
      "a new day of a called-off lesson",
      lesson(400, "2027-06-24"),
      "placed-by-hand",
      [source(402, 400)],
    ],
    [
      "a free lesson",
      lesson(400, "2027-06-24", { freeFor: id(401) }),
      "placed-by-hand",
      [free],
    ],
    ["given", lesson(400, "2027-06-24", GIVEN), "given", []],
    [
      "waits for a day",
      lesson(400, "2027-06-24", CALLED_OFF),
      "called-off",
      [],
    ],
    [
      "was moved",
      lesson(400, "2027-06-24", {
        status: "moved",
        movedTo: id(403),
        calledOff: "teacher",
      }),
      "called-off",
      [lesson(403, "2027-06-11")],
    ],
    [
      "counted as completed",
      lesson(400, "2027-06-24", {
        ...GIVEN,
        status: "cancelled",
        stillPaid: true,
        calledOff: "participants-late",
      }),
      "called-off",
      [],
    ],
    [
      "no longer owed",
      lesson(400, "2027-06-24", {
        ...GIVEN,
        status: "written_off",
        calledOff: "participants",
      }),
      "called-off",
      [],
    ],
  ])("%s", (_title, entry, why, others) => {
    const today = lesson(399, "2027-06-15", { startTime: "20:00" });
    const gone = lesson(404, "2027-06-29");
    const from = planner([...others, today, entry, gone]);
    const result = removed(from, today.id, "group", MORNING);
    // The picked lesson of today stays too: it is late.
    expect(result.lessons).toEqual([
      ...others,
      today,
      ...(why === null ? [] : [entry]),
    ]);
    expect(lineOf(result.lines, entry.id)).toEqual({
      lessonId: entry.id,
      from: slot(entry.localDate, entry.startTime),
      ...(why === null ? { what: "goes" } : { what: "stays", why }),
    });
    expect(lineOf(result.lines, today.id)).toMatchObject({ why: "late" });
  });

  it.each([
    ["has begun", "20:00", "2027-06-15T19:00:00.000Z"],
    [
      "has begun, and it is the last minute of the day",
      "20:00",
      "2027-06-15T21:59:00.000Z",
    ],
    ["has no start time", null, "2027-06-15T06:00:00.000Z"],
  ])(
    "the lesson of today %s: the later ones go and it stays",
    (_title, startTime, now) => {
      const today = { ...T15, startTime };
      const result = removed(
        planner([today, T22, T29]),
        T15.id,
        "weekday",
        new Date(now),
      );
      expect(result.lessons).toEqual([today]);
      expect(result.groups[0]?.usualTimes).toEqual({});
    },
  );
});

describe("C9 Remove: the one lesson that is left is late — decision table testing", () => {
  const from = planner([T8, T15]);
  const late = new Date("2027-06-15T06:00:00.000Z");

  it("this and all later Tuesday lessons: no lesson goes, and the usual day goes", () => {
    const result = removed(from, T15.id, "weekday", late);
    expect(result.lessons).toEqual([T8, T15]);
    expect(result.groups[0]?.usualTimes).toEqual({});
    expect(result.lines).toEqual([
      {
        lessonId: T15.id,
        from: slot("2027-06-15"),
        what: "stays",
        why: "late",
      },
    ]);
  });

  it("all later lessons of the group: nothing to remove", () => {
    expect(removeLater(from, T15.id, "group", late)).toEqual(
      refused("nothing-to-remove"),
    );
  });
});

describe("C9 Remove: when it is refused — decision table testing", () => {
  const late = new Date("2027-06-15T06:00:00.000Z");
  const placed = lesson(402, "2027-06-02", {
    status: "moved",
    movedTo: T15.id,
    calledOff: "teacher",
  });
  it.each<[string, LessonItem[], "lesson" | "weekday" | "group", Date, string]>(
    [
      ["only this lesson, and it is late", [T15, T22], "lesson", late, "late"],
      [
        "only this lesson, today with no time",
        [{ ...T15, startTime: null }],
        "lesson",
        late,
        "maybe-late",
      ],
      [
        "only this lesson, of yesterday",
        [T15],
        "lesson",
        new Date("2027-06-16T12:00:00.000Z"),
        "late",
      ],
      [
        "only this lesson, of yesterday with no time",
        [{ ...T15, startTime: null }],
        "lesson",
        new Date("2027-06-16T12:00:00.000Z"),
        "late",
      ],
      [
        "all later, from yesterday",
        [T15, T22],
        "weekday",
        new Date("2027-06-16T12:00:00.000Z"),
        "past-day",
      ],
      [
        "all of the group, from yesterday",
        [T15, T22],
        "group",
        new Date("2027-06-16T12:00:00.000Z"),
        "past-day",
      ],
      [
        "only this lesson, placed by hand",
        [T15, placed],
        "lesson",
        NOW,
        "placed-by-hand",
      ],
      [
        "all of the group, from one placed by hand",
        [T15, T22, placed],
        "group",
        NOW,
        "placed-by-hand",
      ],
      [
        "only this lesson, given",
        [{ ...T15, ...GIVEN }],
        "lesson",
        NOW,
        "not-from-here",
      ],
      [
        "only this lesson, which is not there",
        [T22],
        "lesson",
        NOW,
        "unknown-lesson",
      ],
      [
        "all of the group, and the one lesson is late",
        [T15],
        "group",
        late,
        "nothing-to-remove",
      ],
    ],
  )("%s", (_title, lessons, scope, now, reason) => {
    expect(removeLater(planner(lessons), T15.id, scope, now)).toEqual(
      refused(reason),
    );
  });
});

describe("C9 Remove lowers the months that the lessons are paid in — scenario-based testing", () => {
  it("June: 5 lessons → 2, also for a lesson on 1 July that is paid in June", () => {
    const moved = changed(planner(JUNE), T15.id);
    const thursdays = planner(
      [...moved.lessons, lesson(208, "2027-07-08")],
      moved.groups,
    );
    expect(message(thursdays, "2027-06")).toBe(
      `June: 5 lessons, UAH${NBSP}1,250.00`,
    );
    expect(message(thursdays, "2027-07")).toBe(
      `July: 1 lessons, UAH${NBSP}250.00`,
    );
    const { lessons, groups } = removed(thursdays, T15.id, "weekday");
    const after = planner(lessons, groups);
    expect(message(after, "2027-06")).toBe(`June: 2 lessons, UAH${NBSP}500.00`);
    expect(message(after, "2027-07")).toBe("");
    expect(owedOf(lessons, id(1)).lessons).toBe(0);
  });
});

describe("C10 change, change again and undo — state transition testing", () => {
  const from = planner(JUNE);

  it.each([
    ["a new weekday", (p: LifePlanner) => changed(p, T15.id)],
    [
      "a new time",
      (p: LifePlanner) =>
        changed(p, T15.id, { to: "2027-06-15", startTime: "18:30" }),
    ],
    [
      "a late first lesson",
      (p: LifePlanner) =>
        changed(
          p,
          T15.id,
          { late: "teacher" },
          new Date("2027-06-15T11:00:00.000Z"),
        ),
    ],
    ["Remove", (p: LifePlanner) => removed(p, T15.id, "weekday")],
  ] as const)(
    "%s: the planner of before is untouched, so Undo gives the same lessons and ids",
    (_title, act) => {
      const copy = structuredClone(from);
      const result = act(from);
      expect({ ...from, lessons: result.lessons }).not.toEqual(copy);
      expect(from).toEqual(copy);
    },
  );

  it("there and back is the planner of before", () => {
    const there = changed(from, T15.id);
    const back = changed(planner(there.lessons, there.groups), T15.id, {
      to: "2027-06-15",
    });
    expect(back.lessons).toEqual(from.lessons);
    expect(back.groups).toEqual(from.groups);
  });

  it("twice: from Tuesday to Thursday, and later ones on to Friday", () => {
    const first = changed(from, T15.id);
    const second = changed(planner(first.lessons, first.groups), T22.id, {
      to: "2027-06-25",
      startTime: "18:00",
    });
    expect(daysOf(second.lessons)).toEqual([
      "2027-06-01",
      "2027-06-08",
      "2027-06-17",
      "2027-06-25",
      "2027-07-02",
    ]);
    expect(second.groups[0]?.usualTimes).toEqual({ "5": "18:00" });
    expect(message(planner(second.lessons, second.groups), "2027-06")).toBe(
      message(from, "2027-06"),
    );
  });

  it("a lesson that stayed because its day was taken keeps its place in the next change", () => {
    const holder = lesson(200, "2027-06-24", { startTime: "11:00" });
    const first = changed(planner([T15, T22, T29, holder]), T15.id);
    expect(daysOf(first.lessons)).toEqual([
      "2027-06-17",
      "2027-06-22",
      "2027-06-24",
      "2027-07-01",
    ]);
    // Thursday is now a usual day, so this one can move alone only.
    expect(
      changeSchedule(
        planner(first.lessons, first.groups),
        T22.id,
        change({ to: "2027-06-24" }),
        NOW,
      ),
    ).toEqual(refused("nothing-later"));
  });
});

describe("C11 the worked example of the design — scenario-based testing", () => {
  const june = planner(JUNE);
  /** What each month earns when every lesson is given, in minor units. */
  const money = (from: LifePlanner, month: string): number =>
    amountsOf(from, periodOf("month", `${month}-01`)).byCurrency["UAH"]
      ?.ifAllGivenMinor ?? 0;
  const NO_OWED = { lessons: 0, withDay: 0, withoutDay: 0 };

  it("before: 5 Tuesdays, 1,250 for each person, UAH 5,000 in June", () => {
    expect(message(june, "2027-06")).toBe(
      `June: 5 lessons, UAH${NBSP}1,250.00`,
    );
    expect([money(june, "2027-06"), money(june, "2027-07")]).toEqual([
      500_000, 0,
    ]);
  });

  it("on 10 June she moves Tue 15 and all later ones to Thursday", () => {
    const { lessons, groups, lines } = changed(june, T15.id);
    const after = planner(lessons, groups);
    expect(daysOf(lessons)).toEqual([
      "2027-06-01",
      "2027-06-08",
      "2027-06-17",
      "2027-06-24",
      "2027-07-01",
    ]);
    expect(lessons.map(({ id }) => id)).toEqual(JUNE.map(({ id }) => id));
    expect(new Set(lessons.map((entry) => entry.chargedMonth))).toEqual(
      new Set(["2027-06"]),
    );
    expect(message(after, "2027-06")).toBe(message(june, "2027-06"));
    expect(message(after, "2027-07")).toBe("");
    expect(groups[0]?.usualTimes).toEqual({ "4": "17:00" });
    expect(owedOf(lessons, id(1))).toEqual(NO_OWED);
    expect(countsOf(lessons, id(1), "2027-06")).toEqual(
      countsOf(june.lessons, id(1), "2027-06"),
    );
    expect([money(after, "2027-06"), money(after, "2027-07")]).toEqual([
      400_000, 100_000,
    ]);
    expect(lines.filter(({ what }) => what === "moves")).toHaveLength(3);
  });

  it("then she plans the other Thursdays of July: 4 lessons, UAH 1,000", () => {
    const { lessons, groups } = changed(june, T15.id);
    let july = planner(lessons, groups);
    const thursdays = [
      "2027-07-01",
      "2027-07-08",
      "2027-07-15",
      "2027-07-22",
      "2027-07-29",
    ];
    expect(thursdays.map(weekdayOn)).toEqual(["4", "4", "4", "4", "4"]);
    const taken = new Set(daysOf(july.lessons));
    const free = thursdays.filter((day) => !taken.has(day));
    expect(free).toHaveLength(4);
    free.forEach((on, index) => {
      july = step(july, id(700 + index), {
        type: "add",
        groupId: id(1),
        on,
        startTime: "17:00",
      });
    });
    expect(message(july, "2027-07")).toBe(
      `July: 4 lessons, UAH${NBSP}1,000.00`,
    );
    expect(chargedLessons(july.lessons, id(1), "2027-06")).toHaveLength(5);
  });

  it("the same on Tue 15 June at 14:00, and she says 'I did': owed 2 lessons, 1 has a day", () => {
    const { lessons, groups } = changed(
      june,
      T15.id,
      { late: "teacher" },
      new Date("2027-06-15T12:00:00.000Z"),
    );
    expect(find(lessons, T15.id)).toMatchObject({
      status: "moved",
      movedTo: NEW,
      calledOff: "teacher-late",
      localDate: "2027-06-15",
    });
    expect(find(lessons, NEW)).toMatchObject({
      localDate: "2027-06-17",
      startTime: "17:00",
      chargedMonth: "2027-06",
    });
    expect(daysOf(lessons)).toEqual([
      "2027-06-01",
      "2027-06-08",
      "2027-06-17",
      "2027-06-24",
      "2027-07-01",
    ]);
    expect(owedOf(lessons, id(1))).toEqual({
      lessons: 2,
      withDay: 1,
      withoutDay: 1,
    });
    expect(message(planner(lessons, groups), "2027-06")).toBe(
      `June: 5 lessons, UAH${NBSP}1,250.00`,
    );
  });
});
