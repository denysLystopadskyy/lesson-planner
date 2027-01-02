import fc from "fast-check";
import { describe, expect, it } from "vitest";

import {
  lessonProblem,
  lessonSetProblem,
} from "../../shared/planner/changes.ts";
import {
  applyAction,
  monthPriceMinor,
  type LessonAction,
  type LifePlanner,
} from "../../shared/planner/lesson-life.ts";
import type { GroupItem, LessonItem } from "../../shared/planner/types";
import { chargedLessons, isCharged, paymentMessageOf } from "./message";

/**
 * The month a lesson is charged in (batch 8.8a, C7 and C8; batch 8.11, C5 and
 * C6). The test basis is "The payment message" of the design of 2026-12-17 and
 * "No payment ever changes" of the design of 2027-01-01. That the message of a planner with only planned lessons stays
 * the text of today is C1, in `api/planner-message.test.ts`.
 */

const NOW = new Date("2027-01-31T12:00:00.000Z");
const NBSP = "\u00A0";
const TEMPLATE = "{{month}}: {{lessons}} lessons, {{total}}";

const id = (n: number): string =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const G = id(1);

const group = (overrides: Partial<GroupItem> = {}): GroupItem => ({
  id: G,
  name: "Group A",
  priceMinor: 50000,
  currency: "UAH",
  participants: 4,
  usualTimes: { "1": "17:00" },
  usualMinutes: 90,
  position: 0,
  months: {},
  ...overrides,
});

const lesson = (overrides: Partial<LessonItem> = {}): LessonItem => ({
  id: id(100),
  groupId: G,
  localDate: "2027-01-04",
  startTime: null,
  minutes: 90,
  timeZone: "Europe/Warsaw",
  status: "planned",
  movedTo: null,
  chargedMonth: "2027-01",
  stillPaid: false,
  closedAt: null,
  earned: null,
  ...overrides,
});

const step = (
  planner: LifePlanner,
  lessonId: string,
  action: LessonAction,
  now = NOW,
): LifePlanner => {
  const result = applyAction(planner, lessonId, action, now);
  if (!result.ok) throw new Error(`refused: ${result.reason}`);
  return { ...planner, lessons: result.lessons };
};

const message = (planner: LifePlanner, month: string): string => {
  const [first] = planner.groups;
  if (first === undefined) throw new Error("expected a group");
  return paymentMessageOf(TEMPLATE, first, planner.lessons, month);
};

describe("8.11 C5 which lesson is charged: state × an ordinary or a free lesson — decision table testing", () => {
  const states = [
    ["planned", { status: "planned" }, true],
    ["completed", { status: "completed" }, true],
    ["postponed", { status: "postponed", calledOff: "teacher" }, true],
    [
      "counted as completed",
      { status: "cancelled", stillPaid: true, calledOff: "participants-late" },
      true,
    ],
    [
      "cancelled, not paid, from before the rule",
      { status: "cancelled", stillPaid: false },
      false,
    ],
    [
      "moved (its new lesson is charged)",
      { status: "moved", movedTo: id(2), calledOff: "teacher" },
      false,
    ],
    ["written off", { status: "written_off", calledOff: "teacher" }, true],
  ] as const;

  it.each(states)("%s", (_title, overrides, charged) => {
    expect(isCharged(lesson(overrides))).toBe(charged);
  });

  it.each(states)("%s, a free lesson: never", (_title, overrides) => {
    expect(isCharged(lesson({ ...overrides, freeFor: id(3) }))).toBe(false);
  });

  it("counts by the charged month and the group, not by the day", () => {
    const january = lesson({ id: id(101) });
    const movedIn = lesson({ id: id(102), localDate: "2027-02-01" });
    const february = lesson({
      id: id(103),
      localDate: "2027-02-08",
      chargedMonth: "2027-02",
    });
    const elsewhere = lesson({ id: id(104), groupId: id(2) });
    expect(
      chargedLessons([january, movedIn, february, elsewhere], G, "2027-01"),
    ).toEqual([january, movedIn]);
  });
});

describe("8.8a C7 the message of a month — equivalence partitioning", () => {
  it("uses the price of the month, or the price of the group for a month with none", () => {
    const lessons = [lesson()];
    const total = (months: GroupItem["months"]) =>
      paymentMessageOf("{{total}}", group({ months }), lessons, "2027-01");
    expect(total({ "2027-01": 1999 })).toBe(`UAH${NBSP}19.99`);
    expect(total({ "2027-02": 1999 })).toBe(`UAH${NBSP}500.00`);
  });

  it("a month with no charged lesson has no message", () => {
    const cancelled = lesson({ status: "cancelled" });
    expect(paymentMessageOf(TEMPLATE, group(), [cancelled], "2027-01")).toBe(
      "",
    );
  });

  it("a month whose lessons all moved away still has its message", () => {
    let planner: LifePlanner = {
      timeZone: "Europe/Warsaw",
      groups: [group()],
      lessons: [lesson()],
    };
    planner = step(planner, id(100), {
      type: "callOff",
      who: "participants",
      late: false,
      newDay: { to: "2027-02-01", startTime: null, newId: id(200) },
    });
    expect(message(planner, "2027-01")).toBe(
      `January: 1 lessons, UAH${NBSP}500.00`,
    );
    expect(message(planner, "2027-02")).toBe("");
  });
});

describe("8.8a C8 the design's example: 8 lessons at 500 stay 4,000 — scenario-based testing", () => {
  const eight: LifePlanner = {
    timeZone: "Europe/Warsaw",
    groups: [group()],
    lessons: [4, 6, 11, 13, 18, 20, 25, 27].map((day, index) =>
      lesson({
        id: id(100 + index),
        localDate: `2027-01-${String(day).padStart(2, "0")}`,
      }),
    ),
  };
  const PAID = `January: 8 lessons, UAH${NBSP}4,000.00`;
  const FEBRUARY = {
    to: "2027-02-01",
    startTime: "17:00",
    newId: id(200),
  };
  const toFebruary: LessonAction = {
    type: "callOff",
    who: "teacher",
    late: false,
    newDay: FEBRUARY,
  };
  const later = (
    who: "participants" | "teacher",
    late: boolean,
  ): LessonAction => ({ type: "callOff", who, late, newDay: null });

  it("main scenario: the teacher calls one off in time, then gives it a day in February", () => {
    expect(message(eight, "2027-01")).toBe(PAID);
    const waits = step(eight, id(107), later("teacher", false));
    expect(message(waits, "2027-01")).toBe(PAID);
    const dated = step(waits, id(107), { type: "giveDay", ...FEBRUARY });
    expect(message(dated, "2027-01")).toBe(PAID);
    expect(message(dated, "2027-02")).toBe("");
  });

  it("extension: February has lessons of its own, and pays only for those", () => {
    const withFebruary = step(eight, id(300), {
      type: "add",
      groupId: G,
      on: "2027-02-08",
      startTime: null,
    });
    const moved = step(withFebruary, id(107), toFebruary);
    expect(message(moved, "2027-01")).toBe(PAID);
    expect(message(moved, "2027-02")).toBe(
      `February: 1 lessons, UAH${NBSP}500.00`,
    );
  });

  it("extension: the participants call one off late, and one in time: both stay paid", () => {
    const late = step(eight, id(107), { type: "countAsCompleted" });
    expect(message(late, "2027-01")).toBe(PAID);
    const inTime = step(eight, id(107), later("participants", false));
    expect(message(inTime, "2027-01")).toBe(PAID);
  });

  it("extension: a lesson that is no longer owed stays paid", () => {
    const waits = step(eight, id(107), later("participants", false));
    const off = step(waits, id(107), { type: "writeOff" });
    expect(message(off, "2027-01")).toBe(PAID);
  });

  it("extension: the free lesson after a late call-off is in no message, in either month", () => {
    const waits = step(eight, id(107), later("teacher", true));
    const free = step(waits, id(107), {
      type: "giveFreeLessonDay",
      to: "2027-01-29",
      startTime: null,
      newId: id(201),
    });
    expect(message(free, "2027-01")).toBe(PAID);
    const moved = step(free, id(201), toFebruary);
    expect(message(moved, "2027-01")).toBe(PAID);
    expect(message(moved, "2027-02")).toBe("");
  });

  it("exception: the undo of a 'cancelled, not paid' lesson from before the rule puts it back into its month", () => {
    const old: LifePlanner = {
      ...eight,
      lessons: eight.lessons.map((entry) =>
        entry.id === id(107) ? { ...entry, status: "cancelled" } : entry,
      ),
    };
    expect(message(old, "2027-01")).toBe(
      `January: 7 lessons, UAH${NBSP}3,500.00`,
    );
    expect(message(step(old, id(107), { type: "undo" }), "2027-01")).toBe(PAID);
  });

  it("extension: the moved lesson is given in February, and nothing is charged again", () => {
    // February has a price of its own, so that the two months can be told apart.
    const twoPrices = {
      ...eight,
      groups: [group({ months: { "2027-01": 50000, "2027-02": 70000 } })],
    };
    const moved = step(twoPrices, id(107), toFebruary);
    const given = step(
      moved,
      id(200),
      { type: "complete" },
      new Date("2027-02-01T18:30:00.000Z"),
    );
    expect(given.lessons.at(-1)).toMatchObject({
      localDate: "2027-02-01",
      status: "completed",
      earned: { priceMinor: 50000 },
    });
    expect(message(given, "2027-01")).toBe(PAID);
    expect(message(given, "2027-02")).toBe("");
  });
});

describe("8.11 C6 only planning changes what a month costs — metamorphic testing, on random planners", () => {
  const months = ["2026-12", "2027-01", "2027-02", "2027-03"];
  const dayArb = fc
    .tuple(fc.constantFrom(...months), fc.integer({ min: 1, max: 28 }))
    .map(([month, day]) => `${month}-${String(day).padStart(2, "0")}`);
  const plannerArb = fc
    .record({
      days: fc.uniqueArray(dayArb, { minLength: 1, maxLength: 12 }),
      prices: fc.array(fc.integer({ min: 0, max: 100_000_000 }), {
        minLength: 4,
        maxLength: 4,
      }),
    })
    .map(({ days, prices }): LifePlanner => ({
      timeZone: "Europe/Warsaw",
      groups: [
        group({
          months: Object.fromEntries(
            months.map((month, index) => [month, prices[index] ?? 0]),
          ),
        }),
      ],
      lessons: days.map((localDate, index) =>
        lesson({
          id: id(1000 + index),
          localDate,
          chargedMonth: localDate.slice(0, 7),
        }),
      ),
    }));
  /** What every month costs one participant, in minor units. */
  const costs = (planner: LifePlanner): number[] =>
    months.map(
      (month) =>
        chargedLessons(planner.lessons, G, month).length *
        monthPriceMinor(planner.groups[0] ?? group(), month),
    );

  it("calling off, a new day, a free lesson, a write-off, giving and undoing keep the message of every month", () => {
    const seen = new Set<string>();
    const messages = (planner: LifePlanner): string[] =>
      months.map((month) => message(planner, month));
    fc.assert(
      fc.property(
        plannerArb,
        fc.array(
          fc.tuple(
            fc.constantFrom(0, 0, 0, 1, 1, 2, 3),
            fc.nat({ max: 11 }),
            fc.nat({ max: 3 }),
            dayArb,
          ),
          { minLength: 8, maxLength: 24, size: "max" },
        ),
        fc.constantFrom(0, 2, 4),
        (start, random, first) => {
          let planner = start;
          // Some lives begin with a free lesson on a day, and some with one
          // that is no longer owed, because its own steps are rare otherwise.
          const placed: typeof random = [
            [0, 1, 0, "2027-01-29"],
            [0, 7, 0, "2027-01-30"],
            [0, 0, 0, "2027-01-30"],
            [0, 6, 0, "2027-01-30"],
          ];
          const tries = [...placed.slice(0, first), ...random];
          tries.forEach(([at, which, how, to], index) => {
            // Mostly the newest lessons, so that one lesson takes many steps.
            const back = Math.min(at, planner.lessons.length - 1);
            const target = planner.lessons[planner.lessons.length - 1 - back];
            if (target === undefined) return;
            const newDay = { to, startTime: null, newId: id(5000 + index) };
            const who = how % 2 === 0 ? "teacher" : "participants";
            const late = how > 1;
            const actions: LessonAction[] = [
              { type: "callOff", who, late, newDay: null },
              { type: "callOff", who: "teacher", late: true, newDay: null },
              { type: "callOff", who, late, newDay },
              { type: "countAsCompleted" },
              { type: "complete" },
              { type: "giveDay", ...newDay },
              { type: "writeOff" },
              { type: "giveFreeLessonDay", ...newDay },
              { type: "writeOffFreeLesson" },
              { type: "undoWriteOffFreeLesson" },
              { type: "undo" },
              { type: "undo" },
            ];
            const action = actions[which];
            if (action === undefined) return;
            const result = applyAction(planner, target.id, action, NOW);
            if (!result.ok) return;
            const kind = target.freeFor === undefined ? "" : "free ";
            seen.add(`${kind}${target.status} ${action.type}`);
            planner = { ...planner, lessons: result.lessons };
            // The server takes the result of every step.
            expect(planner.lessons.map(lessonProblem)).toEqual(
              planner.lessons.map(() => null),
            );
            expect(lessonSetProblem(planner.lessons)).toBeNull();
            expect(costs(planner)).toEqual(costs(start));
            expect(messages(planner)).toEqual(messages(start));
          });
        },
      ),
      { seed: 88, numRuns: 600 },
    );
    // The random steps reached every kind of step that this is about.
    const everyStep = [
      "cancelled undo",
      "completed undo",
      "moved giveFreeLessonDay",
      "moved undo",
      "moved undoWriteOffFreeLesson",
      "moved writeOffFreeLesson",
      "planned callOff",
      "planned complete",
      "planned countAsCompleted",
      "postponed giveDay",
      "postponed giveFreeLessonDay",
      "postponed undo",
      "postponed undoWriteOffFreeLesson",
      "postponed writeOff",
      "postponed writeOffFreeLesson",
      "written_off giveFreeLessonDay",
      "written_off undo",
      "written_off undoWriteOffFreeLesson",
      "written_off writeOffFreeLesson",
    ];
    const ofFree = [
      "free cancelled undo",
      "free completed undo",
      "free planned callOff",
      "free planned complete",
      "free planned countAsCompleted",
      "free postponed giveDay",
      "free postponed writeOff",
      "free written_off undo",
    ];
    expect([...seen]).toEqual(
      expect.arrayContaining([...everyStep, ...ofFree]),
    );
  }, 60_000);
});
