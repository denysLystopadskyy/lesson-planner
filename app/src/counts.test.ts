import { afterEach, describe, expect, it, vi } from "vitest";

import { amountsOf, periodOf } from "../../shared/planner/amounts.ts";
import {
  lessonProblem,
  lessonSetProblem,
} from "../../shared/planner/changes.ts";
import { countsOf, type MonthCounts } from "../../shared/planner/counts.ts";
import {
  applyAction,
  type LessonAction,
} from "../../shared/planner/lesson-life.ts";
import type {
  GroupItem,
  Id,
  LessonItem,
  MonthKey,
} from "../../shared/planner/types";
import { chargedLessons } from "./message";

/**
 * The counts of a month for a group (batch 8.9b, rules; C1 to C7), as batch
 * 8.11 replaced them (its C7). The test basis is "The counts of a month" in the
 * design of 2027-01-01: where the paid lessons are, what happened, and the free
 * lessons. The lessons are made by the steps of that design. The pages are
 * docs/plan/p8-09b-counts.md and docs/plan/p8-11-cancel-rule.md.
 */

const id = (n: number): string =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const A = id(1);
const B = id(2);

/** Four people at 500, and 419.99 in February 2027. */
const groupA: GroupItem = {
  id: A,
  name: "Group A",
  priceMinor: 50_000,
  currency: "UAH",
  participants: 4,
  usualTimes: { "1": "17:00" },
  usualMinutes: 90,
  position: 0,
  months: { "2027-02": 41_999 },
};
/** Three people at 19.99, in another currency. */
const groupB: GroupItem = {
  ...groupA,
  id: B,
  name: "Group B",
  priceMinor: 1_999,
  currency: "PLN",
  participants: 3,
  position: 1,
  months: {},
};

/** After every date here, so that each lesson can be completed. */
const NOW = new Date("2029-01-01T12:00:00.000Z");

const step = (
  lessons: LessonItem[],
  lessonId: Id,
  action: LessonAction,
  groups: GroupItem[] = [groupA, groupB],
  now: Date = NOW,
): LessonItem[] => {
  const result = applyAction(
    { timeZone: "Europe/Warsaw", groups, lessons },
    lessonId,
    action,
    now,
  );
  if (!result.ok) throw new Error(`${action.type}: ${result.reason}`);
  return result.lessons;
};

const add = (
  lessons: LessonItem[],
  lessonId: Id,
  on: string,
  groupId: Id = A,
): LessonItem[] =>
  step(lessons, lessonId, { type: "add", groupId, on, startTime: "17:00" });

const complete: LessonAction = { type: "complete" };
const countIt: LessonAction = { type: "countAsCompleted" };
const writeOff: LessonAction = { type: "writeOff" };
const undo: LessonAction = { type: "undo" };
const remove: LessonAction = { type: "remove" };
const day = (to: string, newId: Id) => ({ to, startTime: "17:00", newId });
/** Called off with no new day yet. */
const off = (who: "participants" | "teacher", late = false): LessonAction => ({
  type: "callOff",
  who,
  late,
  newDay: null,
});
/** The participants move a lesson in time. */
const move = (to: string, newId: Id): LessonAction => ({
  type: "callOff",
  who: "participants",
  late: false,
  newDay: day(to, newId),
});
const giveDay = (to: string, newId: Id): LessonAction => ({
  type: "giveDay",
  ...day(to, newId),
});
const giveFree = (to: string, newId: Id): LessonAction => ({
  type: "giveFreeLessonDay",
  ...day(to, newId),
});
const inTime = off("participants");
const lateByHer = off("teacher", true);

const JANUARY: MonthKey = "2027-01";
const FIRST = id(10);
const SECOND = id(11);
const THIRD = id(12);

/** One lesson of group A on 13 January 2027, after the steps. */
const life = (...steps: [Id, LessonAction][]): LessonItem[] =>
  steps.reduce(
    (lessons, [lessonId, action]) => step(lessons, lessonId, action),
    add([], FIRST, "2027-01-13"),
  );

/** A rule must never change what it is given. */
const frozen = <T>(value: T): T => {
  if (typeof value === "object" && value !== null) {
    Object.values(value).forEach(frozen);
    Object.freeze(value);
  }
  return value;
};

/** The counts of lessons that the planner can really hold. */
const counted = (
  lessons: LessonItem[],
  month: MonthKey = JANUARY,
  groupId: Id = A,
): MonthCounts => {
  expect(lessons.map(lessonProblem)).toEqual(lessons.map(() => null));
  expect(lessonSetProblem(lessons)).toBeNull();
  return countsOf(frozen(lessons), groupId, month);
};

type Flat = MonthCounts["paid"] &
  MonthCounts["calledOff"] & { free: MonthCounts["free"] };

/** The counts that are not 0. Every other one must be 0. */
const counts = (some: Partial<Flat> = {}): MonthCounts => ({
  paid: {
    planned: some.planned ?? 0,
    given: some.given ?? 0,
    countedAsCompleted: some.countedAsCompleted ?? 0,
    waiting: some.waiting ?? 0,
    writtenOff: some.writtenOff ?? 0,
  },
  calledOff: {
    participants: some.participants ?? 0,
    "participants-late": some["participants-late"] ?? 0,
    teacher: some.teacher ?? 0,
    "teacher-late": some["teacher-late"] ?? 0,
  },
  free: some.free ?? 0,
});

/** "Cancelled, not paid", as the rules before batch 8.11 stored it. */
const notPaid = (lessons: LessonItem[], lessonId: Id): LessonItem[] =>
  lessons.map((lesson) =>
    lesson.id === lessonId ? { ...lesson, status: "cancelled" } : lesson,
  );

afterEach(() => {
  vi.useRealTimers();
});

describe("C1 which counts a lesson is in — decision table testing: state × an ordinary or a free lesson × of the month × of the group", () => {
  const states: {
    state: string;
    steps: [Id, LessonAction][];
    /** Where a paid lesson in this state is, and what happened to it. */
    paid: Partial<Flat>;
    /** What a free lesson in this state adds. */
    free: Partial<Flat>;
  }[] = [
    { state: "planned", steps: [], paid: { planned: 1 }, free: {} },
    {
      state: "given",
      steps: [[FIRST, complete]],
      paid: { given: 1 },
      free: { free: 1 },
    },
    {
      state: "counted as completed",
      steps: [[FIRST, countIt]],
      paid: { countedAsCompleted: 1, "participants-late": 1 },
      free: { free: 1, "participants-late": 1 },
    },
    {
      state: "called off by the participants in time",
      steps: [[FIRST, off("participants")]],
      paid: { waiting: 1, participants: 1 },
      free: { participants: 1 },
    },
    {
      state: "called off by the participants late, and she moves it anyway",
      steps: [[FIRST, off("participants", true)]],
      paid: { waiting: 1, "participants-late": 1 },
      free: { "participants-late": 1 },
    },
    {
      state: "called off by the teacher in time",
      steps: [[FIRST, off("teacher")]],
      paid: { waiting: 1, teacher: 1 },
      free: { teacher: 1 },
    },
    {
      state: "called off by the teacher late",
      steps: [[FIRST, lateByHer]],
      paid: { waiting: 1, "teacher-late": 1 },
      free: { "teacher-late": 1 },
    },
    {
      state: "moved, and planned on its new day",
      steps: [[FIRST, move("2027-01-20", SECOND)]],
      paid: { planned: 1, participants: 1 },
      free: { participants: 1 },
    },
    {
      state: "written off",
      steps: [
        [FIRST, off("teacher")],
        [FIRST, writeOff],
      ],
      paid: { writtenOff: 1, teacher: 1 },
      free: { teacher: 1 },
    },
  ];

  /** A free lesson `FIRST`, for a lesson of March that is charged there. */
  const freeLife = (steps: [Id, LessonAction][]): LessonItem[] => {
    const source = id(90);
    let lessons = add([], source, "2027-03-03");
    lessons = step(lessons, source, lateByHer);
    lessons = step(lessons, source, giveFree("2027-01-13", FIRST)).map(
      (lesson) =>
        // Of January, so that the source is in none of the counts here.
        lesson.id === FIRST ? { ...lesson, chargedMonth: JANUARY } : lesson,
    );
    return steps.reduce(
      (found, [lessonId, action]) => step(found, lessonId, action),
      lessons,
    );
  };

  const rules = states.flatMap(({ state, steps, paid, free }) =>
    [false, true].flatMap((isFree) =>
      [true, false].flatMap((ofMonth) =>
        [true, false].map((ofGroup) => ({
          state,
          isFree,
          ofMonth,
          ofGroup,
          steps,
          expected:
            ofMonth && ofGroup ? counts(isFree ? free : paid) : counts(),
        })),
      ),
    ),
  );

  it("covers every cell of the table", () => {
    expect(rules).toHaveLength(9 * 2 * 2 * 2);
  });

  it.each(rules)(
    "$state, a free lesson: $isFree, of the month: $ofMonth, of the group: $ofGroup",
    ({ steps, isFree, ofMonth, ofGroup, expected }) => {
      const lessons = isFree ? freeLife(steps) : life(...steps);
      expect(
        counted(lessons, ofMonth ? JANUARY : "2027-05", ofGroup ? A : B),
      ).toEqual(expected);
    },
  );

  it("counts the free lesson in the month of the lesson she called off, beside 'late by me'", () => {
    const lessons = life(
      [FIRST, lateByHer],
      [FIRST, giveFree("2027-02-03", SECOND)],
      [SECOND, complete],
    );
    expect(counted(lessons)).toEqual(
      counts({ waiting: 1, "teacher-late": 1, free: 1 }),
    );
    expect(counted(lessons, "2027-02")).toEqual(counts());
  });

  const withNobody = (lessons: LessonItem[]): LessonItem[] =>
    lessons.map((lesson) => {
      const old = { ...lesson };
      delete old.calledOff;
      return old;
    });
  it.each<[string, () => LessonItem[], MonthCounts]>([
    ["cancelled, not paid", () => notPaid(life(), FIRST), counts()],
    [
      "waiting",
      () => withNobody(life([FIRST, inTime])),
      counts({ waiting: 1 }),
    ],
    [
      "moved",
      () => withNobody(life([FIRST, move("2027-01-20", SECOND)])),
      counts({ planned: 1 }),
    ],
    [
      "counted as completed",
      () => withNobody(life([FIRST, countIt])),
      counts({ countedAsCompleted: 1 }),
    ],
  ])(
    "a lesson from before the rule names nobody: %s",
    (_title, lessons, expected) => {
      expect(counted(lessons())).toEqual(expected);
    },
  );

  it.each([
    { when: "a week before", at: "2027-01-06T12:00:00.000Z" },
    { when: "a week after", at: "2027-01-20T12:00:00.000Z" },
  ])("counts a planned lesson as planned $when its end", ({ at }) => {
    const lessons = life();
    vi.useFakeTimers({ now: new Date(at) });
    expect(counted(lessons)).toEqual(counts({ planned: 1 }));
  });

  /**
   * One year is long past and one far ahead, whatever day the suite runs on.
   * So a rule that reads the clock fails on one of them.
   */
  it.each(["2001", "2099"])(
    "counts each state the same for lessons of %s",
    (year) => {
      const later = new Date("2100-01-01T12:00:00.000Z");
      const steps = [
        complete,
        inTime,
        countIt,
        lateByHer,
        move(`${year}-01-20`, id(300)),
      ];
      const lessons = steps.reduce((found: LessonItem[], action, index) => {
        const lessonId = id(310 + index);
        const added = add(found, lessonId, `${year}-01-0${String(index + 1)}`);
        return step(added, lessonId, action, undefined, later);
      }, []);
      expect(counted(lessons, `${year}-01`)).toEqual(
        counts({
          planned: 1,
          given: 1,
          countedAsCompleted: 1,
          waiting: 2,
          participants: 2,
          "participants-late": 1,
          "teacher-late": 1,
        }),
      );
    },
  );

  it("adds up two lessons of each state", () => {
    const on = (n: number): string => `2027-01-${String(n).padStart(2, "0")}`;
    const steps = [complete, inTime, countIt, lateByHer, move(on(20), id(200))];
    const again = [complete, inTime, countIt, lateByHer, move(on(21), id(201))];
    const lessons = [...steps, ...again].reduce(
      (found: LessonItem[], action, index) => {
        const lessonId = id(100 + index);
        return step(add(found, lessonId, on(index + 1)), lessonId, action);
      },
      [],
    );
    expect(counted(lessons)).toEqual(
      counts({
        planned: 2,
        given: 2,
        countedAsCompleted: 2,
        waiting: 4,
        participants: 4,
        "participants-late": 2,
        "teacher-late": 2,
      }),
    );
  });
});

describe("C2 the counts after each step — state transition testing: every step", () => {
  const toMoved: [Id, LessonAction] = [FIRST, move("2027-01-20", SECOND)];
  const waits: [Id, LessonAction] = [FIRST, lateByHer];

  it.each<{ name: string; steps: [Id, LessonAction][]; expected: MonthCounts }>(
    [
      { name: "add", steps: [], expected: counts({ planned: 1 }) },
      {
        name: "change the time",
        steps: [[FIRST, { type: "changeTime", startTime: "09:30" }]],
        expected: counts({ planned: 1 }),
      },
      {
        name: "call off, then give it a day: it still counts as called off",
        steps: [
          [FIRST, inTime],
          [FIRST, giveDay("2027-01-20", SECOND)],
        ],
        expected: counts({ planned: 1, participants: 1 }),
      },
      {
        name: "call off, give it a day, and it is given",
        steps: [
          waits,
          [FIRST, giveDay("2027-01-20", SECOND)],
          [SECOND, complete],
        ],
        expected: counts({ given: 1, "teacher-late": 1 }),
      },
      { name: "remove", steps: [[FIRST, remove]], expected: counts() },
      ...(
        [
          ["given", [complete]],
          ["counted as completed", [countIt]],
          ["called off", [lateByHer]],
          ["moved", [move("2027-01-20", SECOND)]],
        ] as const
      ).map(([name, actions]) => ({
        name: `undo ${name}`,
        steps: [...actions, undo].map((action): [Id, LessonAction] => [
          FIRST,
          action,
        ]),
        expected: counts({ planned: 1 }),
      })),
      {
        name: "undo no longer owed",
        steps: [waits, [FIRST, writeOff], [FIRST, undo]],
        expected: counts({ waiting: 1, "teacher-late": 1 }),
      },
      {
        name: "the free lesson is no longer owed: no count changes",
        steps: [waits, [FIRST, { type: "writeOffFreeLesson" }]],
        expected: counts({ waiting: 1, "teacher-late": 1 }),
      },
      {
        name: "the free lesson gets a day: no count changes",
        steps: [waits, [FIRST, giveFree("2027-01-21", THIRD)]],
        expected: counts({ waiting: 1, "teacher-late": 1 }),
      },
      {
        name: "move, then remove the new lesson",
        steps: [toMoved, [SECOND, remove]],
        expected: counts({ waiting: 1, participants: 1 }),
      },
      {
        name: "called off twice by different people: both count",
        steps: [toMoved, [SECOND, lateByHer]],
        expected: counts({ waiting: 1, participants: 1, "teacher-late": 1 }),
      },
      {
        name: "called off twice in the same way: counts twice",
        steps: [toMoved, [SECOND, move("2027-01-27", THIRD)]],
        expected: counts({ planned: 1, participants: 2 }),
      },
      {
        name: "moved, and then counted as completed",
        steps: [toMoved, [SECOND, countIt]],
        expected: counts({
          countedAsCompleted: 1,
          participants: 1,
          "participants-late": 1,
        }),
      },
    ],
  )("$name", ({ steps, expected }) => {
    expect(counted(life(...steps))).toEqual(expected);
  });
});

describe("C3 the month is the charged month — boundary value analysis: 3 values at each end of months of 28, 29, 30 and 31 days", () => {
  it.each([
    {
      month: "2027-02",
      days: 28,
      inside: ["2027-02-01", "2027-02-02", "2027-02-27", "2027-02-28"],
      outside: ["2027-01-31", "2027-03-01"],
    },
    {
      month: "2028-02",
      days: 29,
      inside: ["2028-02-01", "2028-02-02", "2028-02-28", "2028-02-29"],
      outside: ["2028-01-31", "2028-03-01"],
    },
    {
      month: "2027-04",
      days: 30,
      inside: ["2027-04-01", "2027-04-02", "2027-04-29", "2027-04-30"],
      outside: ["2027-03-31", "2027-05-01"],
    },
    {
      month: "2027-01",
      days: 31,
      inside: ["2027-01-01", "2027-01-02", "2027-01-30", "2027-01-31"],
      outside: ["2026-12-31", "2027-02-01"],
    },
  ])("$month, $days days", ({ month, inside, outside }) => {
    const given = (on: string): number =>
      counted(step(add([], FIRST, on), FIRST, complete), month).paid.given;
    expect(inside.map(given)).toEqual(inside.map(() => 1));
    expect(outside.map(given)).toEqual(outside.map(() => 0));
  });

  /** Each row dates its last lesson outside the month that it counts in. */
  it.each([
    {
      from: "2027-01-31",
      to: "2027-02-01",
      charged: "2027-01",
      then: "given",
      step: complete,
      expected: counts({ participants: 1, given: 1 }),
    },
    {
      from: "2027-02-01",
      to: "2027-01-31",
      charged: "2027-02",
      then: "called off by her in time",
      step: off("teacher"),
      expected: counts({ participants: 1, teacher: 1, waiting: 1 }),
    },
    {
      from: "2027-02-28",
      to: "2027-03-01",
      charged: "2027-02",
      then: "counted as completed",
      step: countIt,
      expected: counts({
        participants: 1,
        "participants-late": 1,
        countedAsCompleted: 1,
      }),
    },
    {
      from: "2028-02-29",
      to: "2028-03-01",
      charged: "2028-02",
      then: "called off by her late",
      step: lateByHer,
      expected: counts({ participants: 1, "teacher-late": 1, waiting: 1 }),
    },
    {
      from: "2027-05-01",
      to: "2027-04-30",
      charged: "2027-05",
      then: "moved again",
      step: move("2027-04-29", THIRD),
      expected: counts({ participants: 2, planned: 1 }),
    },
    {
      from: "2026-12-31",
      to: "2027-01-01",
      charged: "2026-12",
      then: "planned",
      step: null,
      expected: counts({ participants: 1, planned: 1 }),
    },
  ])(
    "counts the move from $from to $to, then $then, in $charged",
    ({ from, to, charged, step: last, expected }) => {
      let lessons = add([], FIRST, from);
      lessons = step(lessons, FIRST, move(to, SECOND));
      if (last !== null) lessons = step(lessons, SECOND, last);
      expect(counted(lessons, charged)).toEqual(expected);
      expect(counted(lessons, to.slice(0, 7))).toEqual(counts());
    },
  );

  /**
   * The steps keep the charged month of a move. A stored planner need not:
   * `movesProblem` asks only for the same group.
   */
  it("counts a call-off on the old lesson, and the paid lesson on the new one", () => {
    const stored = life([FIRST, move("2027-02-10", SECOND)]).map((lesson) =>
      lesson.id === SECOND ? { ...lesson, chargedMonth: "2027-02" } : lesson,
    );
    expect(counted(stored)).toEqual(counts({ participants: 1 }));
    expect(counted(stored, "2027-02")).toEqual(counts({ planned: 1 }));
  });

  it("keeps the first charged month over two moves", () => {
    let lessons = add([], FIRST, "2027-01-13");
    lessons = step(lessons, FIRST, move("2027-02-10", SECOND));
    lessons = step(lessons, SECOND, move("2027-03-10", THIRD));
    lessons = step(lessons, THIRD, countIt);
    expect(counted(lessons)).toEqual(
      counts({
        participants: 2,
        "participants-late": 1,
        countedAsCompleted: 1,
      }),
    );
    expect(counted(lessons, "2027-02")).toEqual(counts());
    expect(counted(lessons, "2027-03")).toEqual(counts());
  });

  it("keeps the same month of two years apart", () => {
    let lessons = add([], FIRST, "2027-01-13");
    lessons = step(lessons, FIRST, complete);
    expect(counted(lessons, "2026-01")).toEqual(counts());
    expect(counted(lessons, "2028-01")).toEqual(counts());
  });
});

describe("C4 nothing to count — equivalence partitioning: no lessons, none of the group, none of the month", () => {
  const ofB = step(add([], FIRST, "2027-01-13", B), FIRST, complete);

  it.each([
    { name: "a planner with no lessons", lessons: [], month: JANUARY },
    { name: "a group with no lessons", lessons: ofB, month: JANUARY },
  ])("gives zeros for $name", ({ lessons, month }) => {
    expect(counted(lessons, month)).toEqual(counts());
  });

  it("gives zeros for a month with no lessons", () => {
    expect(counted(ofB, "2027-02", B)).toEqual(counts());
    expect(counted(ofB, JANUARY, B)).toEqual(counts({ given: 1 }));
  });
});

describe("C7 every lesson counts, whatever its other fields are — equivalence partitioning: a second lesson on a day, no start time, another zone and length", () => {
  /** The day of a lesson that waits is free for a new one. */
  it("counts two lessons of a group on one day", () => {
    let lessons = life([FIRST, inTime]);
    lessons = step(add(lessons, SECOND, "2027-01-13"), SECOND, complete);
    expect(counted(lessons)).toEqual(
      counts({ participants: 1, waiting: 1, given: 1 }),
    );
  });

  it("counts two lessons of the same state on one day", () => {
    let lessons = life([FIRST, inTime]);
    lessons = step(add(lessons, SECOND, "2027-01-13"), SECOND, inTime);
    expect(counted(lessons)).toEqual(counts({ participants: 2, waiting: 2 }));
  });

  /** The lessons of the move from the old document have no start time. */
  it("counts a lesson with no start time", () => {
    let lessons = step([], FIRST, {
      type: "add",
      groupId: A,
      on: "2027-01-13",
      startTime: null,
    });
    lessons = step(lessons, FIRST, complete);
    expect(counted(lessons)).toEqual(counts({ given: 1 }));
  });

  it("counts a lesson of another time zone and another length", () => {
    const made = applyAction(
      {
        timeZone: "Pacific/Kiritimati",
        groups: [{ ...groupA, usualMinutes: 45 }],
        lessons: [],
      },
      FIRST,
      { type: "add", groupId: A, on: "2027-01-13", startTime: "08:15" },
      NOW,
    );
    if (!made.ok) throw new Error(made.reason);
    const lessons = step(made.lessons, FIRST, countIt);
    expect(counted(lessons)).toEqual(
      counts({ countedAsCompleted: 1, "participants-late": 1 }),
    );
  });
});

/**
 * Two groups with every state, moves into other months, free lessons and old
 * lessons included.
 */
const mixed = (): LessonItem[] => {
  let lessons: LessonItem[] = [];
  const one = (
    n: number,
    on: string,
    groupId: Id,
    ...steps: LessonAction[]
  ): void => {
    lessons = add(lessons, id(n), on, groupId);
    let current = id(n);
    for (const action of steps) {
      lessons = step(lessons, current, action);
      if (action.type === "callOff" && action.newDay !== null) {
        current = action.newDay.newId;
      }
      if (action.type === "giveFreeLessonDay") current = action.newId;
    }
  };
  one(20, "2027-01-04", A, complete);
  one(21, "2027-01-05", A, move("2027-02-02", id(40)), complete);
  one(22, "2027-01-06", A, inTime);
  one(23, "2027-01-07", A, countIt);
  // Waits, and its free lesson is given in February.
  one(24, "2027-01-08", A, lateByHer, giveFree("2027-02-04", id(45)), complete);
  one(25, "2027-01-11", A, move("2027-02-03", id(41)));
  one(26, "2027-01-12", A, move("2027-01-18", id(42)));
  one(27, "2027-01-13", A);
  one(28, "2027-02-08", A, countIt);
  one(29, "2027-02-09", A, move("2027-01-25", id(43)), off("teacher"));
  one(30, "2027-01-04", B, off("teacher"), writeOff);
  one(31, "2027-01-05", B, complete);
  one(32, "2027-01-06", B, complete);
  one(33, "2027-02-01", B, move("2027-03-01", id(44)), countIt);
  // The free lesson is used up: the participants called it off late.
  one(34, "2027-01-07", B, lateByHer, giveFree("2027-01-28", id(46)), countIt);
  one(35, "2027-01-14", A);
  return notPaid(lessons, id(35));
};

describe("C5 the counts fit the payment message — metamorphic testing: the counts and chargedLessons of the same group and month", () => {
  const months = ["2026-12", "2027-01", "2027-02", "2027-03"];

  it("gives the counts of the mixed planner", () => {
    expect(counted(mixed())).toEqual(
      counts({
        planned: 3,
        given: 2,
        countedAsCompleted: 1,
        waiting: 2,
        participants: 4,
        "participants-late": 1,
        "teacher-late": 1,
        free: 1,
      }),
    );
    expect(counted(mixed(), "2027-02")).toEqual(
      counts({
        countedAsCompleted: 1,
        waiting: 1,
        participants: 1,
        "participants-late": 1,
        teacher: 1,
      }),
    );
    expect(counted(mixed(), JANUARY, B)).toEqual(
      counts({
        given: 2,
        waiting: 1,
        writtenOff: 1,
        teacher: 1,
        "teacher-late": 1,
        "participants-late": 1,
        free: 1,
      }),
    );
  });

  it.each(
    [A, B].flatMap((groupId) => months.map((month) => ({ groupId, month }))),
  )(
    "group $groupId, month $month: the paid lessons add up to the number in the message",
    ({ groupId, month }) => {
      const lessons = mixed();
      const { paid } = counted(lessons, month, groupId);
      expect(Object.values(paid).reduce((sum, count) => sum + count, 0)).toBe(
        chargedLessons(lessons, groupId, month).length,
      );
    },
  );

  /** The golden example of the design of 2026-12-17, "Free". */
  it("keeps 8 lessons in the message when one is moved to the next month", () => {
    let lessons: LessonItem[] = [];
    for (let n = 4; n <= 11; n += 1) {
      lessons = add(
        lessons,
        id(50 + n),
        `2027-01-${String(n).padStart(2, "0")}`,
      );
    }
    lessons = step(lessons, id(54), off("teacher"));
    lessons = step(lessons, id(54), giveDay("2027-02-01", id(70)));
    expect(chargedLessons(lessons, A, JANUARY)).toHaveLength(8);
    expect(chargedLessons(lessons, A, "2027-02")).toHaveLength(0);
    expect(counted(lessons)).toEqual(counts({ planned: 8, teacher: 1 }));
    expect(counted(lessons, "2027-02")).toEqual(counts());
  });
});

describe("C6 the counts agree with the money of batch 8.9a — metamorphic testing", () => {
  const moneyOf = (lessons: LessonItem[], month: MonthKey) =>
    amountsOf({ groups: [groupA], lessons }, periodOf("month", `${month}-01`))
      .byCurrency["UAH"] ?? {
      givenMinor: 0,
      givenNotHeldMinor: 0,
      ifAllGivenMinor: 0,
    };

  /** A lesson that saves 3 × 123.45, unlike any other lesson here. */
  const OTHER: GroupItem = { ...groupA, priceMinor: 12_345, participants: 3 };
  const VALUE = 37_035;

  it.each<{ name: string; actions: LessonAction[] }>([
    { name: "planned", actions: [] },
    { name: "given", actions: [complete] },
    { name: "counted as completed", actions: [countIt] },
    { name: "waiting", actions: [inTime] },
    { name: "written off", actions: [inTime, writeOff] },
    { name: "moved", actions: [move("2027-01-29", id(91))] },
  ])(
    "adds to the money what it adds to the counts: one more $name lesson",
    ({ actions }) => {
      const before = mixed();
      const after = actions.reduce(
        (found, action) => step(found, id(90), action, [OTHER, groupB]),
        add(before, id(90), "2027-01-28"),
      );
      // The new lesson has its date and its charged month in January.
      const was = counted(before).paid;
      const is = counted(after).paid;
      const notHeld =
        is.countedAsCompleted -
        was.countedAsCompleted +
        (is.writtenOff - was.writtenOff);
      const moneyBefore = moneyOf(before, JANUARY);
      const moneyAfter = moneyOf(after, JANUARY);

      expect(moneyAfter.givenMinor - moneyBefore.givenMinor).toBe(
        (is.given - was.given + notHeld) * VALUE,
      );
      expect(moneyAfter.givenNotHeldMinor - moneyBefore.givenNotHeldMinor).toBe(
        notHeld * VALUE,
      );
    },
  );

  it("is the lessons behind the money of a month, when none left its month", () => {
    let lessons = add([], FIRST, "2027-01-13");
    lessons = step(lessons, FIRST, complete);
    lessons = add(lessons, SECOND, "2027-01-14");
    lessons = step(lessons, SECOND, countIt);
    lessons = add(lessons, THIRD, "2027-01-15");
    lessons = step(lessons, THIRD, inTime);
    lessons = step(lessons, THIRD, writeOff);

    const { paid } = counted(lessons);
    expect(moneyOf(lessons, JANUARY).givenMinor).toBe(
      (paid.given + paid.countedAsCompleted + paid.writtenOff) * 200_000,
    );
    expect(moneyOf(lessons, JANUARY).givenNotHeldMinor).toBe(
      (paid.countedAsCompleted + paid.writtenOff) * 200_000,
    );
  });

  it("parts from the money of one month after a move into another, and agrees over the months", () => {
    let lessons = add([], FIRST, "2027-01-13");
    lessons = step(lessons, FIRST, move("2027-02-10", SECOND));
    lessons = step(lessons, SECOND, complete);

    // Counted where it is charged, January; paid out where it was held.
    expect(counted(lessons).paid.given).toBe(1);
    expect(moneyOf(lessons, JANUARY).givenMinor).toBe(0);
    expect(counted(lessons, "2027-02").paid.given).toBe(0);
    expect(moneyOf(lessons, "2027-02").givenMinor).toBe(200_000);
  });
});
