import { describe, expect, it } from "vitest";

import { amountsOf, periodOf } from "../../shared/planner/amounts.ts";
import {
  lessonProblem,
  lessonSetProblem,
} from "../../shared/planner/changes.ts";
import { countsOf, type MonthCounts } from "../../shared/planner/counts.ts";
import {
  applyAction,
  type LessonAction,
  type LifePlanner,
} from "../../shared/planner/lesson-life.ts";
import { owedOf } from "../../shared/planner/lesson-lists.ts";
import type {
  CalledOff,
  GroupItem,
  Id,
  LessonItem,
  MonthKey,
} from "../../shared/planner/types";
import { paymentMessageOf } from "./message";

/**
 * The cancel rule over all its modules (batch 8.11, C10 and C11): the steps,
 * the payment message, "Earned", what a group is owed, and the counts.
 * Component integration tests. The test basis is "The rule" and "Worked
 * examples" of the design of 2027-01-01; every expected number is from its
 * tables. The page is docs/plan/p8-11-cancel-rule.md.
 */

const id = (n: number): string =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const NBSP = "\u00A0";
const TEMPLATE = "{{month}}: {{lessons}} lessons, {{total}}";
const JUNE = "2027-06";
const JULY = "2027-07";

/** The example of the design: 4 people at UAH 500, an invented group. */
const G = id(1);
const group: GroupItem = {
  id: G,
  name: "Group A",
  priceMinor: 50_000,
  currency: "UAH",
  participants: 4,
  usualTimes: { "1": "17:00" },
  usualMinutes: 90,
  position: 0,
  months: {},
};

/** After every date here, so that each lesson can be given. */
const NOW = new Date("2027-08-02T12:00:00.000Z");

const run = (
  lessons: readonly LessonItem[],
  on: Id,
  action: LessonAction,
): LessonItem[] => {
  const planner: LifePlanner = {
    timeZone: "Europe/Warsaw",
    groups: [group],
    lessons,
  };
  const result = applyAction(planner, on, action, NOW);
  if (!result.ok) throw new Error(`${action.type}: ${result.reason}`);
  expect(result.lessons.map(lessonProblem)).toEqual(
    result.lessons.map(() => null),
  );
  expect(lessonSetProblem(result.lessons)).toBeNull();
  return result.lessons;
};

const daysOf = (month: MonthKey, days: number[]): string[] =>
  days.map((day) => `${month}-${String(day).padStart(2, "0")}`);
/** Ten lessons in each month; 30 June, 2 July and 7 July are free. */
const DATES = [
  ...daysOf(JUNE, [1, 3, 8, 10, 15, 18, 21, 23, 25, 28]),
  ...daysOf(JULY, [1, 5, 8, 12, 14, 15, 19, 21, 26, 28]),
];
const idOf = (date: string): Id => id(100 + DATES.indexOf(date));
/** The lesson of 18 June: every example calls this one off. */
const L = idOf("2027-06-18");
const NEW = id(200);
const FREE = id(201);

const planned = DATES.reduce(
  (lessons: LessonItem[], on) =>
    run(lessons, idOf(on), {
      type: "add",
      groupId: G,
      on,
      startTime: "17:00",
    }),
  [],
);

/** "It was given" for every planned lesson that stands on a day of `month`. */
const allGiven = (lessons: LessonItem[], month: MonthKey): LessonItem[] =>
  lessons
    .filter(
      (lesson) =>
        lesson.status === "planned" && lesson.localDate.startsWith(month),
    )
    .reduce(
      (found, lesson) => run(found, lesson.id, { type: "complete" }),
      lessons,
    );

const earned = (lessons: LessonItem[], month: MonthKey) => {
  const { byCurrency } = amountsOf(
    { groups: [group], lessons },
    periodOf("month", `${month}-01`),
  );
  return byCurrency["UAH"];
};
const message = (lessons: LessonItem[], month: MonthKey): string =>
  paymentMessageOf(TEMPLATE, group, lessons, month);
const JUNE_PAID = `June: 10 lessons, UAH${NBSP}5,000.00`;
const JULY_PAID = `July: 10 lessons, UAH${NBSP}5,000.00`;
const given = (lessons: LessonItem[], month: MonthKey): number =>
  lessons.filter(
    (lesson) =>
      lesson.status === "completed" && lesson.localDate.startsWith(month),
  ).length;

const counts = (
  paid: Partial<MonthCounts["paid"]>,
  calledOff: Partial<MonthCounts["calledOff"]> = {},
  free = 0,
): MonthCounts => ({
  paid: {
    planned: 0,
    given: 0,
    countedAsCompleted: 0,
    waiting: 0,
    writtenOff: 0,
    ...paid,
  },
  calledOff: {
    participants: 0,
    "participants-late": 0,
    teacher: 0,
    "teacher-late": 0,
    ...calledOff,
  },
  free,
});
const owed = (withDay: number, withoutDay: number) => ({
  lessons: withDay + withoutDay,
  withDay,
  withoutDay,
});

const callOff = (
  who: "participants" | "teacher",
  late: boolean,
  to: string | null = null,
): LessonAction => ({
  type: "callOff",
  who,
  late,
  newDay: to === null ? null : { to, startTime: "17:00", newId: NEW },
});
const freeOn = (to: string): LessonAction => ({
  type: "giveFreeLessonDay",
  to,
  startTime: "17:00",
  newId: FREE,
});

describe("C10 the teacher is late: 11 lessons, 10 paid and 1 free — scenario-based testing", () => {
  const paysTheSame = (lessons: LessonItem[]): void => {
    expect([message(lessons, JUNE), message(lessons, JULY)]).toEqual([
      JUNE_PAID,
      JULY_PAID,
    ]);
  };
  /** How many lessons took place for the money of June. */
  const heldForJune = (lessons: LessonItem[]): number =>
    lessons.filter(
      (lesson) => lesson.status === "completed" && lesson.chargedMonth === JUNE,
    ).length;

  it("nothing is called off", () => {
    const end = allGiven(allGiven(planned, JUNE), JULY);
    paysTheSame(end);
    expect(owedOf(end, G)).toEqual(owed(0, 0));
    expect(heldForJune(end)).toBe(10);
    expect(earned(end, JUNE)?.givenMinor).toBe(2_000_000);
    expect(earned(end, JULY)?.givenMinor).toBe(2_000_000);
    expect(countsOf(end, G, JUNE)).toEqual(counts({ given: 10 }));
  });

  it("every number of the table, after each step", () => {
    const off = allGiven(run(planned, L, callOff("teacher", true)), JUNE);
    paysTheSame(off);
    expect(owedOf(off, G)).toEqual(owed(0, 2));
    expect(heldForJune(off)).toBe(9);
    expect(earned(off, JUNE)?.givenMinor).toBe(1_800_000);
    expect(earned(off, JULY)?.givenMinor).toBe(0);
    expect(countsOf(off, G, JUNE)).toEqual(
      counts({ given: 9, waiting: 1 }, { "teacher-late": 1 }),
    );

    const dated = run(off, L, {
      type: "giveDay",
      to: "2027-06-30",
      startTime: "17:00",
      newId: NEW,
    });
    paysTheSame(dated);
    expect(owedOf(dated, G)).toEqual(owed(1, 1));

    const held = run(dated, NEW, { type: "complete" });
    paysTheSame(held);
    expect(owedOf(held, G)).toEqual(owed(0, 1));
    expect(heldForJune(held)).toBe(10);
    expect(earned(held, JUNE)?.givenMinor).toBe(2_000_000);
    expect(countsOf(held, G, JUNE)).toEqual(
      counts({ given: 10 }, { "teacher-late": 1 }),
    );

    const end = allGiven(run(held, L, freeOn("2027-07-07")), JULY);
    paysTheSame(end);
    expect(owedOf(end, G)).toEqual(owed(0, 0));
    expect(heldForJune(end)).toBe(11);
    expect(earned(end, JUNE)?.givenMinor).toBe(2_000_000);
    expect(earned(end, JULY)?.givenMinor).toBe(2_000_000);
    expect(countsOf(end, G, JUNE)).toEqual(
      counts({ given: 10 }, { "teacher-late": 1 }, 1),
    );
    expect(countsOf(end, G, JULY)).toEqual(counts({ given: 10 }));
  });

  it("a late move is the same in one step", () => {
    const moved = run(planned, L, callOff("teacher", true, "2027-06-30"));
    paysTheSame(moved);
    expect(owedOf(moved, G)).toEqual(owed(1, 1));
  });
});

describe("C10 the other cases, when everything is over — scenario-based testing", () => {
  type Case = {
    name: string;
    steps: [Id, LessonAction][];
    held: [number, number];
    earnedJune: [total: number, notHeld: number];
    earnedJuly: number;
    june: MonthCounts;
  };
  const cases: Case[] = [
    {
      name: "the participants are late, counted as completed",
      steps: [[L, { type: "countAsCompleted" }]],
      held: [9, 10],
      earnedJune: [2_000_000, 200_000],
      earnedJuly: 2_000_000,
      june: counts(
        { given: 9, countedAsCompleted: 1 },
        { "participants-late": 1 },
      ),
    },
    {
      name: "the participants are late, she moves it to 30 June anyway",
      steps: [[L, callOff("participants", true, "2027-06-30")]],
      held: [10, 10],
      earnedJune: [2_000_000, 0],
      earnedJuly: 2_000_000,
      june: counts({ given: 10 }, { "participants-late": 1 }),
    },
    {
      name: "in time, by the participants, new day 30 June",
      steps: [[L, callOff("participants", false, "2027-06-30")]],
      held: [10, 10],
      earnedJune: [2_000_000, 0],
      earnedJuly: 2_000_000,
      june: counts({ given: 10 }, { participants: 1 }),
    },
    {
      name: "in time, by the teacher, new day 2 July",
      steps: [[L, callOff("teacher", false, "2027-07-02")]],
      held: [9, 11],
      earnedJune: [1_800_000, 0],
      earnedJuly: 2_200_000,
      june: counts({ given: 10 }, { teacher: 1 }),
    },
    {
      name: "the teacher is late, both lessons given in July",
      steps: [
        [L, callOff("teacher", true, "2027-07-02")],
        [L, freeOn("2027-07-07")],
      ],
      held: [9, 12],
      earnedJune: [1_800_000, 0],
      earnedJuly: 2_200_000,
      june: counts({ given: 10 }, { "teacher-late": 1 }, 1),
    },
    {
      name: "in time, never a new day, written off",
      steps: [
        [L, callOff("participants", false)],
        [L, { type: "writeOff" }],
      ],
      held: [9, 10],
      earnedJune: [2_000_000, 200_000],
      earnedJuly: 2_000_000,
      june: counts({ given: 9, writtenOff: 1 }, { participants: 1 }),
    },
  ];

  it.each(cases)("$name", ({ steps, held, earnedJune, earnedJuly, june }) => {
    const after = steps.reduce(
      (lessons, [on, action]) => run(lessons, on, action),
      planned,
    );
    const end = allGiven(allGiven(after, JUNE), JULY);

    expect(message(end, JUNE)).toBe(JUNE_PAID);
    expect(message(end, JULY)).toBe(JULY_PAID);
    expect([given(end, JUNE), given(end, JULY)]).toEqual(held);
    const inJune = earned(end, JUNE);
    expect([inJune?.givenMinor, inJune?.givenNotHeldMinor]).toEqual(earnedJune);
    expect(earned(end, JULY)?.givenMinor).toBe(earnedJuly);
    // Both months together are the two messages for 4 people.
    expect((inJune?.givenMinor ?? 0) + earnedJuly).toBe(4_000_000);
    expect(countsOf(end, G, JUNE)).toEqual(june);
    expect(countsOf(end, G, JULY)).toEqual(counts({ given: 10 }));
    expect(owedOf(end, G)).toEqual(owed(0, 0));
  });
});

describe("C10 how an owed lesson ends, and comes back — scenario-based testing", () => {
  const moved = (): LessonItem[] =>
    run(planned, L, callOff("participants", false, "2027-07-02"));
  const again = (
    who: "participants" | "teacher",
    late: boolean,
  ): LessonAction => ({ type: "callOff", who, late, newDay: null });

  it.each<[string, LessonAction, ReturnType<typeof owed>]>([
    ["she gives it", { type: "complete" }, owed(0, 0)],
    [
      "the participants call it off late, and she counts it as completed",
      { type: "countAsCompleted" },
      owed(0, 0),
    ],
    [
      "the participants call its new day off in time",
      again("participants", false),
      owed(0, 1),
    ],
    [
      "the teacher calls its new day off in time",
      again("teacher", false),
      owed(0, 1),
    ],
    [
      "the teacher calls its new day off late: 1 more free lesson",
      again("teacher", true),
      owed(0, 2),
    ],
    ["its new day goes", { type: "remove" }, owed(0, 1)],
  ])("%s", (_title, action, expected) => {
    expect(owedOf(moved(), G)).toEqual(owed(1, 0));
    const next = run(moved(), NEW, action);
    expect(owedOf(next, G)).toEqual(expected);
    expect(message(next, JUNE)).toBe(JUNE_PAID);
    expect(message(next, JULY)).toBe(JULY_PAID);
  });

  it("no longer owed, and Undo makes it owed again", () => {
    const waits = run(planned, L, callOff("teacher", false));
    const off = run(waits, L, { type: "writeOff" });
    expect(owedOf(off, G)).toEqual(owed(0, 0));
    expect(owedOf(run(off, L, { type: "undo" }), G)).toEqual(owed(0, 1));
  });

  it("the free lesson no longer owed, and its own undo makes it owed again", () => {
    const waits = run(planned, L, callOff("teacher", true));
    const off = run(waits, L, { type: "writeOffFreeLesson" });
    expect(owedOf(off, G)).toEqual(owed(0, 1));
    const back = run(off, L, { type: "undoWriteOffFreeLesson" });
    expect(owedOf(back, G)).toEqual(owed(0, 2));
  });

  it("a write-off in August raises 'Earned' of June, with the people of August, and its undo lowers it", () => {
    const waits = allGiven(run(planned, L, callOff("teacher", false)), JUNE);
    const five = { ...group, participants: 5 };
    const result = applyAction(
      { timeZone: "Europe/Warsaw", groups: [five], lessons: waits },
      L,
      { type: "writeOff" },
      NOW,
    );
    if (!result.ok) throw new Error(result.reason);
    expect(earned(waits, JUNE)?.givenMinor).toBe(1_800_000);
    // 9 × 2,000 and 5 people at 500.
    expect(earned(result.lessons, JUNE)?.givenMinor).toBe(2_050_000);
    const back = run(result.lessons, L, { type: "undo" });
    expect(earned(back, JUNE)?.givenMinor).toBe(1_800_000);
  });
});

describe("C11 who × late or in time × the new day now or later × an ordinary or a free lesson — decision table testing", () => {
  /** `L` is called off by her late, and its free lesson is on 7 July. */
  const withFree = (): LessonItem[] =>
    run(run(planned, L, callOff("teacher", true)), L, freeOn("2027-07-07"));
  const rules = (["participants", "teacher"] as const).flatMap((who) =>
    [false, true].flatMap((late) =>
      [false, true].map((now) => ({ who, late, now })),
    ),
  );
  const VALUE: Record<string, CalledOff> = {
    "participants false": "participants",
    "participants true": "participants-late",
    "teacher false": "teacher",
    "teacher true": "teacher-late",
  };

  it.each(rules)(
    "$who, late: $late, the new day now: $now",
    ({ who, late, now }) => {
      const action = callOff(who, late, now ? "2027-07-09" : null);
      const value = VALUE[`${who} ${late ? "true" : "false"}`] ?? "teacher";
      const moreFree = who === "teacher" && late ? 1 : 0;
      const where = now ? { planned: 10 } : { planned: 9, waiting: 1 };

      const ordinary = run(planned, L, action);
      expect(owedOf(ordinary, G)).toEqual(
        now ? owed(1, moreFree) : owed(0, 1 + moreFree),
      );
      expect(countsOf(ordinary, G, JUNE)).toEqual(
        counts(where, { [value]: 1 }),
      );

      // The free lesson: `L` itself waits beside it, and pays for June.
      const free = run(withFree(), FREE, action);
      expect(owedOf(free, G)).toEqual(
        now ? owed(1, 1 + moreFree) : owed(0, 2 + moreFree),
      );
      expect(countsOf(free, G, JUNE)).toEqual(
        value === "teacher-late"
          ? counts({ planned: 9, waiting: 1 }, { "teacher-late": 2 })
          : counts(
              { planned: 9, waiting: 1 },
              { "teacher-late": 1, [value]: 1 },
            ),
      );

      for (const lessons of [ordinary, free]) {
        expect(message(lessons, JUNE)).toBe(JUNE_PAID);
        expect(message(lessons, JULY)).toBe(JULY_PAID);
        expect(earned(lessons, JUNE)?.givenMinor).toBe(0);
        expect(earned(lessons, JULY)?.givenMinor).toBe(0);
      }
    },
  );

  it("the participants, late, counted as completed: an ordinary lesson is paid, a free one is used up", () => {
    const ordinary = run(planned, L, { type: "countAsCompleted" });
    expect(owedOf(ordinary, G)).toEqual(owed(0, 0));
    expect(earned(ordinary, JUNE)?.givenMinor).toBe(200_000);

    const free = run(withFree(), FREE, { type: "countAsCompleted" });
    expect(owedOf(free, G)).toEqual(owed(0, 1));
    expect(earned(free, JULY)).toMatchObject({
      givenMinor: 0,
      givenNotHeldMinor: 0,
    });
    expect(countsOf(free, G, JUNE)).toEqual(
      counts(
        { planned: 9, waiting: 1 },
        { "teacher-late": 1, "participants-late": 1 },
        1,
      ),
    );
    for (const lessons of [ordinary, free]) {
      expect(message(lessons, JUNE)).toBe(JUNE_PAID);
      expect(message(lessons, JULY)).toBe(JULY_PAID);
    }
  });
});
