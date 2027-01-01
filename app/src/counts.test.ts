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
 * The counts of a month for a group (batch 8.9b, rules; C1 to C7). The test
 * basis is "Counts for statistics" in the design of 2026-12-31, and "The life
 * of a lesson" in the design of 2026-12-17. The lessons are made by the steps
 * of that table. The page is docs/plan/p8-09b-counts.md.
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
const inTime: LessonAction = { type: "cancel", stillPaid: false };
const late: LessonAction = { type: "cancel", stillPaid: true };
const postpone: LessonAction = { type: "postpone" };
const undo: LessonAction = { type: "undo" };
const remove: LessonAction = { type: "remove" };
const move = (to: string, newId: Id): LessonAction => ({
  type: "move",
  to,
  startTime: "17:00",
  newId,
});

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

const counts = (some: Partial<MonthCounts> = {}): MonthCounts => ({
  given: 0,
  cancelledInTime: 0,
  cancelledLate: 0,
  rescheduled: 0,
  waiting: 0,
  ...some,
});

afterEach(() => {
  vi.useRealTimers();
});

describe("C1 which count a lesson is in — decision table testing: state × of the month × of the group", () => {
  const states: {
    state: string;
    lessons: LessonItem[];
    expected: MonthCounts;
  }[] = [
    { state: "planned", lessons: life(), expected: counts() },
    {
      state: "completed",
      lessons: life([FIRST, complete]),
      expected: counts({ given: 1 }),
    },
    {
      state: "cancelled in time",
      lessons: life([FIRST, inTime]),
      expected: counts({ cancelledInTime: 1 }),
    },
    {
      state: "cancelled late",
      lessons: life([FIRST, late]),
      expected: counts({ cancelledLate: 1 }),
    },
    {
      state: "postponed",
      lessons: life([FIRST, postpone]),
      expected: counts({ waiting: 1 }),
    },
    {
      state: "moved",
      lessons: life([FIRST, move("2027-01-20", SECOND)]),
      expected: counts({ rescheduled: 1 }),
    },
  ];

  const rules = states.flatMap(({ state, lessons, expected }) =>
    [true, false].flatMap((ofMonth) =>
      [true, false].map((ofGroup) => ({
        state,
        lessons,
        ofMonth,
        ofGroup,
        expected: ofMonth && ofGroup ? expected : counts(),
      })),
    ),
  );

  it("covers every cell of the table", () => {
    expect(rules).toHaveLength(6 * 2 * 2);
  });

  it.each(rules)(
    "$state, of the month: $ofMonth, of the group: $ofGroup",
    ({ lessons, ofMonth, ofGroup, expected }) => {
      expect(
        counted(lessons, ofMonth ? JANUARY : "2027-03", ofGroup ? A : B),
      ).toEqual(expected);
    },
  );

  it.each([
    { when: "a week before", at: "2027-01-06T12:00:00.000Z" },
    { when: "a week after", at: "2027-01-20T12:00:00.000Z" },
  ])("counts a planned lesson in nothing $when its end", ({ at }) => {
    const lessons = life();
    vi.useFakeTimers({ now: new Date(at) });
    expect(counted(lessons)).toEqual(counts());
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
        late,
        postpone,
        move(`${year}-01-20`, id(300)),
      ];
      const lessons = steps.reduce((found: LessonItem[], action, index) => {
        const lessonId = id(310 + index);
        const added = add(found, lessonId, `${year}-01-0${String(index + 1)}`);
        return step(added, lessonId, action, undefined, later);
      }, []);
      expect(counted(lessons, `${year}-01`)).toEqual({
        given: 1,
        cancelledInTime: 1,
        cancelledLate: 1,
        rescheduled: 1,
        waiting: 1,
      });
    },
  );

  it("adds up two lessons of each state", () => {
    const day = (n: number): string => `2027-01-${String(n).padStart(2, "0")}`;
    const steps = [complete, inTime, late, postpone, move(day(20), id(200))];
    const again = [complete, inTime, late, postpone, move(day(21), id(201))];
    const lessons = [...steps, ...again].reduce(
      (found: LessonItem[], action, index) => {
        const lessonId = id(100 + index);
        return step(add(found, lessonId, day(index + 1)), lessonId, action);
      },
      [],
    );
    expect(counted(lessons)).toEqual({
      given: 2,
      cancelledInTime: 2,
      cancelledLate: 2,
      rescheduled: 2,
      waiting: 2,
    });
  });
});

describe("C2 the counts after each step — state transition testing: every step of the life table", () => {
  const toMoved: [Id, LessonAction] = [FIRST, move("2027-01-20", SECOND)];

  it.each([
    { name: "add", steps: [], expected: counts() },
    {
      name: "change the time",
      steps: [[FIRST, { type: "changeTime", startTime: "09:30" }]],
      expected: counts(),
    },
    {
      name: "complete",
      steps: [[FIRST, complete]],
      expected: counts({ given: 1 }),
    },
    {
      name: "cancel in time",
      steps: [[FIRST, inTime]],
      expected: counts({ cancelledInTime: 1 }),
    },
    {
      name: "cancel late",
      steps: [[FIRST, late]],
      expected: counts({ cancelledLate: 1 }),
    },
    {
      name: "postpone",
      steps: [[FIRST, postpone]],
      expected: counts({ waiting: 1 }),
    },
    {
      name: "move a planned lesson",
      steps: [toMoved],
      expected: counts({ rescheduled: 1 }),
    },
    {
      name: "postpone, then choose a date",
      steps: [[FIRST, postpone], toMoved],
      expected: counts({ rescheduled: 1 }),
    },
    {
      name: "postpone, then choose the same day again",
      steps: [
        [FIRST, postpone],
        [FIRST, move("2027-01-13", SECOND)],
      ],
      expected: counts({ rescheduled: 1 }),
    },
    { name: "remove", steps: [[FIRST, remove]], expected: counts() },
    {
      name: "undo completed",
      steps: [
        [FIRST, complete],
        [FIRST, undo],
      ],
      expected: counts(),
    },
    {
      name: "undo cancelled in time",
      steps: [
        [FIRST, inTime],
        [FIRST, undo],
      ],
      expected: counts(),
    },
    {
      name: "undo cancelled late",
      steps: [
        [FIRST, late],
        [FIRST, undo],
      ],
      expected: counts(),
    },
    {
      name: "undo postponed",
      steps: [
        [FIRST, postpone],
        [FIRST, undo],
      ],
      expected: counts(),
    },
    { name: "undo moved", steps: [toMoved, [FIRST, undo]], expected: counts() },
    {
      name: "move, then remove the new lesson",
      steps: [toMoved, [SECOND, remove]],
      expected: counts({ waiting: 1 }),
    },
    {
      name: "move, then complete the new lesson",
      steps: [toMoved, [SECOND, complete]],
      expected: counts({ rescheduled: 1, given: 1 }),
    },
    {
      name: "move, then cancel the new lesson in time",
      steps: [toMoved, [SECOND, inTime]],
      expected: counts({ rescheduled: 1, cancelledInTime: 1 }),
    },
    {
      name: "move, then cancel the new lesson late",
      steps: [toMoved, [SECOND, late]],
      expected: counts({ rescheduled: 1, cancelledLate: 1 }),
    },
    {
      name: "move, then postpone the new lesson",
      steps: [toMoved, [SECOND, postpone]],
      expected: counts({ rescheduled: 1, waiting: 1 }),
    },
    {
      name: "move twice: both moved lessons are counted",
      steps: [toMoved, [SECOND, move("2027-01-27", THIRD)]],
      expected: counts({ rescheduled: 2 }),
    },
    {
      name: "move twice, then remove the last lesson",
      steps: [toMoved, [SECOND, move("2027-01-27", THIRD)], [THIRD, remove]],
      expected: counts({ rescheduled: 1, waiting: 1 }),
    },
  ] as { name: string; steps: [Id, LessonAction][]; expected: MonthCounts }[])(
    "$name",
    ({ steps, expected }) => {
      expect(counted(life(...steps))).toEqual(expected);
    },
  );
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
      counted(step(add([], FIRST, on), FIRST, complete), month).given;
    expect(inside.map(given)).toEqual(inside.map(() => 1));
    expect(outside.map(given)).toEqual(outside.map(() => 0));
  });

  /** Each row dates its last lesson outside the month that it counts in. */
  it.each([
    {
      from: "2027-01-31",
      to: "2027-02-01",
      charged: "2027-01",
      then: "completed",
      step: complete,
      expected: counts({ rescheduled: 1, given: 1 }),
    },
    {
      from: "2027-02-01",
      to: "2027-01-31",
      charged: "2027-02",
      then: "cancelled in time",
      step: inTime,
      expected: counts({ rescheduled: 1, cancelledInTime: 1 }),
    },
    {
      from: "2027-02-28",
      to: "2027-03-01",
      charged: "2027-02",
      then: "cancelled late",
      step: late,
      expected: counts({ rescheduled: 1, cancelledLate: 1 }),
    },
    {
      from: "2028-02-29",
      to: "2028-03-01",
      charged: "2028-02",
      then: "postponed",
      step: postpone,
      expected: counts({ rescheduled: 1, waiting: 1 }),
    },
    {
      from: "2027-05-01",
      to: "2027-04-30",
      charged: "2027-05",
      then: "moved again",
      step: move("2027-04-29", THIRD),
      expected: counts({ rescheduled: 2 }),
    },
    {
      from: "2026-12-31",
      to: "2027-01-01",
      charged: "2026-12",
      then: "planned",
      step: null,
      expected: counts({ rescheduled: 1 }),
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
  it("counts a move on the old lesson, not on the new one", () => {
    const stored = life([FIRST, move("2027-02-10", SECOND)]).map((lesson) =>
      lesson.id === SECOND ? { ...lesson, chargedMonth: "2027-02" } : lesson,
    );
    expect(counted(stored)).toEqual(counts({ rescheduled: 1 }));
    expect(counted(stored, "2027-02")).toEqual(counts());
  });

  it("keeps the first charged month over two moves", () => {
    let lessons = add([], FIRST, "2027-01-13");
    lessons = step(lessons, FIRST, move("2027-02-10", SECOND));
    lessons = step(lessons, SECOND, move("2027-03-10", THIRD));
    lessons = step(lessons, THIRD, late);
    expect(counted(lessons)).toEqual(
      counts({ rescheduled: 2, cancelledLate: 1 }),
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
  /** The day of a cancelled lesson is free for a new one. */
  it("counts two lessons of a group on one day", () => {
    let lessons = life([FIRST, inTime]);
    lessons = step(add(lessons, SECOND, "2027-01-13"), SECOND, complete);
    expect(counted(lessons)).toEqual(counts({ cancelledInTime: 1, given: 1 }));
  });

  it("counts two lessons of the same state on one day", () => {
    let lessons = life([FIRST, inTime]);
    lessons = step(add(lessons, SECOND, "2027-01-13"), SECOND, inTime);
    expect(counted(lessons)).toEqual(counts({ cancelledInTime: 2 }));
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
    const lessons = step(made.lessons, FIRST, late);
    expect(counted(lessons)).toEqual(counts({ cancelledLate: 1 }));
  });
});

/**
 * Two groups with every state, moves into other months included. Group A has in
 * January: 2 given, 1 cancelled in time, 1 late, 3 moved, 1 waiting, and 3
 * planned lessons that are charged in it (one of them on a day of February).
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
      if (action.type === "move") current = action.newId;
    }
  };
  one(20, "2027-01-04", A, complete);
  one(21, "2027-01-05", A, move("2027-02-02", id(40)), complete);
  one(22, "2027-01-06", A, inTime);
  one(23, "2027-01-07", A, late);
  one(24, "2027-01-08", A, postpone);
  one(25, "2027-01-11", A, move("2027-02-03", id(41)));
  one(26, "2027-01-12", A, move("2027-01-18", id(42)));
  one(27, "2027-01-13", A);
  one(28, "2027-02-08", A, late);
  one(29, "2027-02-09", A, move("2027-01-25", id(43)), inTime);
  one(30, "2027-01-04", B, postpone);
  one(31, "2027-01-05", B, complete);
  one(32, "2027-01-06", B, complete);
  one(33, "2027-02-01", B, move("2027-03-01", id(44)), late);
  return lessons;
};

describe("C5 the counts fit the payment message — metamorphic testing: the counts and chargedLessons of the same group and month", () => {
  const months = ["2026-12", "2027-01", "2027-02", "2027-03"];

  it("gives the counts of the mixed planner", () => {
    expect(counted(mixed())).toEqual({
      given: 2,
      cancelledInTime: 1,
      cancelledLate: 1,
      rescheduled: 3,
      waiting: 1,
    });
    expect(counted(mixed(), "2027-02")).toEqual(
      counts({ cancelledLate: 1, cancelledInTime: 1, rescheduled: 1 }),
    );
    expect(counted(mixed(), "2027-02", B)).toEqual(
      counts({ rescheduled: 1, cancelledLate: 1 }),
    );
  });

  it.each(
    [A, B].flatMap((groupId) => months.map((month) => ({ groupId, month }))),
  )("group $groupId, month $month", ({ groupId, month }) => {
    const lessons = mixed();
    const found = counted(lessons, month, groupId);
    const ofMonth = lessons.filter(
      (lesson) => lesson.groupId === groupId && lesson.chargedMonth === month,
    );
    const planned = ofMonth.filter((lesson) => lesson.status === "planned");
    const charged = chargedLessons(lessons, groupId, month);

    expect(
      found.given + found.cancelledLate + found.waiting + planned.length,
    ).toBe(charged.length);
    expect(found.cancelledInTime + found.rescheduled).toBe(
      ofMonth.length - charged.length,
    );
  });

  /** The golden example of the design of 2026-12-17, "Free". */
  it("keeps 8 lessons in the message when one is moved to the next month", () => {
    let lessons: LessonItem[] = [];
    for (let day = 4; day <= 11; day += 1) {
      lessons = add(
        lessons,
        id(50 + day),
        `2027-01-${String(day).padStart(2, "0")}`,
      );
    }
    lessons = step(lessons, id(54), postpone);
    lessons = step(lessons, id(54), move("2027-02-01", id(70)));
    expect(chargedLessons(lessons, A, JANUARY)).toHaveLength(8);
    expect(chargedLessons(lessons, A, "2027-02")).toHaveLength(0);
    expect(counted(lessons)).toEqual(counts({ rescheduled: 1 }));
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

  it.each([
    { name: "planned", action: null },
    { name: "completed", action: complete },
    { name: "cancelled in time", action: inTime },
    { name: "cancelled late", action: late },
    { name: "postponed", action: postpone },
    { name: "moved", action: move("2027-01-29", id(91)) },
  ])(
    "adds to the money what it adds to the counts: one more $name lesson",
    ({ action }) => {
      const before = mixed();
      let after = add(before, id(90), "2027-01-28");
      if (action !== null) after = step(after, id(90), action, [OTHER, groupB]);
      // The new lesson has its date and its charged month in January.
      const given = counted(after).given - counted(before).given;
      const notHeld =
        counted(after).cancelledLate - counted(before).cancelledLate;
      const moneyBefore = moneyOf(before, JANUARY);
      const moneyAfter = moneyOf(after, JANUARY);

      expect(moneyAfter.givenMinor - moneyBefore.givenMinor).toBe(
        (given + notHeld) * VALUE,
      );
      expect(moneyAfter.givenNotHeldMinor - moneyBefore.givenNotHeldMinor).toBe(
        notHeld * VALUE,
      );
    },
  );

  it("is the given and the late cancelled lessons behind the money of a month, when none left its month", () => {
    let lessons = add([], FIRST, "2027-01-13");
    lessons = step(lessons, FIRST, complete);
    lessons = add(lessons, SECOND, "2027-01-14");
    lessons = step(lessons, SECOND, late);
    lessons = add(lessons, THIRD, "2027-01-15");
    lessons = step(lessons, THIRD, complete);

    const found = counted(lessons);
    expect(moneyOf(lessons, JANUARY).givenMinor).toBe(
      (found.given + found.cancelledLate) * 200_000,
    );
    expect(moneyOf(lessons, JANUARY).givenNotHeldMinor).toBe(
      found.cancelledLate * 200_000,
    );
  });

  it("parts from the money of one month after a move into another, and agrees over the months", () => {
    let lessons = add([], FIRST, "2027-01-13");
    lessons = step(lessons, FIRST, move("2027-02-10", SECOND));
    lessons = step(lessons, SECOND, complete);

    // Counted where it is charged, January; paid out where it was held.
    expect(counted(lessons).given).toBe(1);
    expect(moneyOf(lessons, JANUARY).givenMinor).toBe(0);
    expect(counted(lessons, "2027-02").given).toBe(0);
    expect(moneyOf(lessons, "2027-02").givenMinor).toBe(200_000);
  });
});
