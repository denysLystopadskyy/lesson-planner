import { afterEach, describe, expect, it, vi } from "vitest";

import {
  type Amounts,
  amountsOf,
  type Period,
  type PeriodAmounts,
  type PeriodKind,
  periodOf,
} from "../../shared/planner/amounts.ts";
import {
  lessonProblem,
  lessonSetProblem,
} from "../../shared/planner/changes.ts";
import { todayIn } from "../../shared/planner/clock.ts";
import { applyAction } from "../../shared/planner/lesson-life.ts";
import type { GroupItem, LessonItem } from "../../shared/planner/types";
import { addDays, weekdayOn } from "../../shared/planner/clock.ts";

/**
 * The money of a day, a week or a month (batch 8.9a, C1 to C8). The test basis
 * is "The money" in the design of 2026-12-31 and "The amounts" in the design
 * of 2026-12-17. The expected amounts are worked out by hand, in minor units.
 * The page is docs/plan/p8-09a-amounts.md. Batch 8.11 adds the rows of a
 * written-off lesson and of a free one (docs/plan/p8-11-cancel-rule.md, C9).
 */

const id = (n: number): string =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const A = id(1);
const B = id(2);

/** Four people. 500 each, and 450 in December 2026. */
const groupA: GroupItem = {
  id: A,
  name: "Group A",
  priceMinor: 50_000,
  currency: "UAH",
  participants: 4,
  usualTimes: { "1": "17:00" },
  usualMinutes: 90,
  position: 0,
  months: { "2026-12": 45_000 },
};
const groupB: GroupItem = {
  ...groupA,
  id: B,
  name: "Group B",
  priceMinor: 30_000,
  participants: 2,
  position: 1,
  months: {},
};

const DAY = "2027-01-13";
const WEEK: Period = { first: "2027-01-11", last: "2027-01-17" };

const lesson = (overrides: Partial<LessonItem> = {}): LessonItem => {
  const localDate = overrides.localDate ?? DAY;
  return {
    id: id(10),
    groupId: A,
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
  };
};

/** Saved when the lesson was closed: 3 people at 400, so 1,200. */
const closed = {
  closedAt: "2027-01-13T18:00:00.000Z",
  earned: { priceMinor: 40_000, participants: 3, currency: "UAH" },
};
const completed = (overrides: Partial<LessonItem> = {}): LessonItem =>
  lesson({ status: "completed", ...closed, ...overrides });
const cancelledLate = (overrides: Partial<LessonItem> = {}): LessonItem =>
  lesson({
    status: "cancelled",
    stillPaid: true,
    ...closed,
    ...overrides,
  });

/** A rule must never change what it is given. */
const frozen = <T>(value: T): T => {
  if (typeof value === "object" && value !== null) {
    Object.values(value).forEach(frozen);
    Object.freeze(value);
  }
  return value;
};

/** The amounts of lessons that the planner can really hold. */
const amounts = (
  lessons: LessonItem[],
  { groups = [groupA, groupB], period = WEEK } = {},
): PeriodAmounts => {
  expect(lessons.map(lessonProblem)).toEqual(lessons.map(() => null));
  expect(lessonSetProblem(lessons)).toBeNull();
  return amountsOf(frozen({ groups, lessons }), frozen(period));
};

const sums = (
  givenMinor: number,
  givenNotHeldMinor: number,
  ifAllGivenMinor: number,
): Amounts => ({ givenMinor, givenNotHeldMinor, ifAllGivenMinor });

const NOTHING: PeriodAmounts = { byCurrency: {}, groupsWithoutNumber: [] };
const inUah = (...values: Parameters<typeof sums>): PeriodAmounts => ({
  byCurrency: { UAH: sums(...values) },
  groupsWithoutNumber: [],
});

/** Runs `run` on a machine in another time zone (see `week.test.ts`). */
const inTimeZone = <T>(timeZone: string, run: () => T): T => {
  const original = process.env.TZ;
  process.env.TZ = timeZone;
  try {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(timeZone);
    return run();
  } finally {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  }
};

afterEach(() => {
  vi.useRealTimers();
});

describe("C1 which lesson counts, and how — decision table testing: state × end passed × in the period × number of people known", () => {
  const moved = lesson({ status: "moved", movedTo: id(11) });
  /** The new lesson of the move is far outside every period here. */
  const target = lesson({ id: id(11), localDate: "2027-06-01" });
  /** She called this one off late, far outside every period here. */
  const source = lesson({
    id: id(12),
    localDate: "2027-05-03",
    status: "postponed",
    calledOff: "teacher-late",
  });
  const freeClosed = { earned: { ...closed.earned, priceMinor: 0 } };

  const states: {
    state: string;
    lessons: LessonItem[];
    known: PeriodAmounts;
    unknown: PeriodAmounts;
  }[] = [
    {
      state: "planned",
      lessons: [lesson()],
      known: inUah(0, 0, 200_000),
      unknown: { byCurrency: {}, groupsWithoutNumber: [A] },
    },
    {
      state: "completed",
      lessons: [completed()],
      known: inUah(120_000, 0, 120_000),
      unknown: inUah(120_000, 0, 120_000),
    },
    {
      state: "cancelled late",
      lessons: [cancelledLate()],
      known: inUah(120_000, 120_000, 120_000),
      unknown: inUah(120_000, 120_000, 120_000),
    },
    {
      state: "cancelled in time",
      lessons: [lesson({ status: "cancelled" })],
      known: NOTHING,
      unknown: NOTHING,
    },
    {
      state: "postponed",
      lessons: [lesson({ status: "postponed" })],
      known: NOTHING,
      unknown: NOTHING,
    },
    {
      state: "moved",
      lessons: [moved, target],
      known: NOTHING,
      unknown: NOTHING,
    },
    // Batch 8.11: the money stays with her (the owner: "Yes, it counts").
    {
      state: "written off",
      lessons: [
        lesson({ status: "written_off", calledOff: "teacher", ...closed }),
      ],
      known: inUah(120_000, 120_000, 120_000),
      unknown: inUah(120_000, 120_000, 120_000),
    },
    // A free lesson is worth 0, also with no number of people: then its group
    // is not one that makes the figure too low.
    {
      state: "a free lesson, planned",
      lessons: [lesson({ freeFor: source.id }), source],
      known: inUah(0, 0, 0),
      unknown: inUah(0, 0, 0),
    },
    {
      state: "a free lesson, given",
      lessons: [completed({ freeFor: source.id, ...freeClosed }), source],
      known: inUah(0, 0, 0),
      unknown: inUah(0, 0, 0),
    },
    {
      state: "a free lesson, counted as completed",
      lessons: [cancelledLate({ freeFor: source.id, ...freeClosed }), source],
      known: inUah(0, 0, 0),
      unknown: inUah(0, 0, 0),
    },
    {
      state: "a free lesson, written off",
      lessons: [
        lesson({
          status: "written_off",
          freeFor: source.id,
          closedAt: closed.closedAt,
          ...freeClosed,
        }),
        source,
      ],
      known: inUah(0, 0, 0),
      unknown: inUah(0, 0, 0),
    },
    {
      state: "a free lesson, postponed",
      lessons: [lesson({ status: "postponed", freeFor: source.id }), source],
      known: NOTHING,
      unknown: NOTHING,
    },
  ];
  const rules = states.flatMap(({ state, lessons, known, unknown }) =>
    [true, false].flatMap((endPassed) =>
      [true, false].flatMap((inPeriod) =>
        [true, false].map((numberKnown) => ({
          state,
          endPassed,
          inPeriod,
          numberKnown,
          lessons,
          expected: !inPeriod ? NOTHING : numberKnown ? known : unknown,
        })),
      ),
    ),
  );

  it("has every combination", () => {
    expect(rules).toHaveLength(12 * 2 * 2 * 2);
  });

  it.each(rules)(
    "$state, end passed: $endPassed, in the period: $inPeriod, number known: $numberKnown",
    ({ lessons, endPassed, inPeriod, numberKnown, expected }) => {
      // The lesson ends on 13 January 2027 at 17:30 UTC.
      vi.useFakeTimers({
        now: new Date(
          endPassed ? "2027-01-13T17:31:00.000Z" : "2027-01-13T17:29:00.000Z",
        ),
      });
      const group = numberKnown ? groupA : { ...groupA, participants: null };
      const period = inPeriod
        ? WEEK
        : { first: "2027-01-18", last: "2027-01-24" };
      expect(amounts(lessons, { groups: [group], period })).toEqual(expected);
    },
  );

  // The lesson is on 13 January 2027. Without these two, a rule that leaves
  // out the days before today passes until the real date is past that day.
  it.each([
    ["a week after the lesson", "2027-01-20T12:00:00.000Z"],
    ["a week before the lesson", "2027-01-06T12:00:00.000Z"],
  ])("counts a planned lesson the same %s", (_when, now) => {
    vi.useFakeTimers({ now: new Date(now) });
    expect(amounts([lesson()])).toEqual(inUah(0, 0, 200_000));
  });
});

describe("C2 the value of one lesson — decision table testing: given or planned × what changed since", () => {
  it("is 2,000 for a completed lesson of four people at 500", () => {
    const result = applyAction(
      { timeZone: "Europe/Warsaw", groups: [groupA], lessons: [lesson()] },
      id(10),
      { type: "complete" },
      new Date("2027-01-13T18:00:00.000Z"),
    );
    if (!result.ok) throw new Error(result.reason);
    expect(amounts(result.lessons)).toEqual(inUah(200_000, 0, 200_000));
  });

  it("is what was saved for a given lesson, after the price and the people changed", () => {
    const groups = [{ ...groupA, priceMinor: 99_900, participants: 9 }];
    expect(amounts([completed()], { groups })).toEqual(
      inUah(120_000, 0, 120_000),
    );
  });

  it("is the price and the people of today for a planned lesson", () => {
    const groups = [{ ...groupA, priceMinor: 99_900, participants: 9 }];
    expect(amounts([lesson()], { groups })).toEqual(inUah(0, 0, 899_100));
  });

  it("takes the price of the month that a moved lesson is charged in", () => {
    // Moved from December (450) to January (500): 450 × 4.
    const old = lesson({
      localDate: "2026-12-30",
      status: "moved",
      movedTo: id(11),
    });
    const now = lesson({ id: id(11), chargedMonth: "2026-12" });
    expect(amounts([old, now])).toEqual(inUah(0, 0, 180_000));
    const december = periodOf("month", "2026-12-30");
    expect(amounts([old, now], { period: december })).toEqual(NOTHING);
  });

  it("keeps the cents of a given lesson", () => {
    // 333.33 × 3 is 999.99.
    const earned = { priceMinor: 33_333, participants: 3, currency: "UAH" };
    expect(amounts([completed({ earned })])).toEqual(inUah(99_999, 0, 99_999));
  });

  it("keeps the cents of a planned lesson", () => {
    // 123.45 × 4 is 493.80.
    const groups = [{ ...groupA, priceMinor: 12_345 }];
    expect(amounts([lesson()], { groups })).toEqual(inUah(0, 0, 49_380));
  });

  it("names the currency of a lesson that costs nothing", () => {
    const groups = [{ ...groupA, priceMinor: 0 }];
    expect(amounts([lesson()], { groups })).toEqual(inUah(0, 0, 0));
  });
});

describe("C3 currencies are never added — decision table testing: same or other currency × given or planned", () => {
  const inPln: GroupItem = { ...groupB, currency: "PLN" };

  it("adds the lessons of two groups in one currency", () => {
    // Given: 1,200 + 1,200 late. Planned: 500 × 4 and 300 × 2.
    const lessons = [
      completed({ id: id(20), localDate: "2027-01-11" }),
      cancelledLate({ id: id(21), localDate: "2027-01-12", groupId: B }),
      lesson({ id: id(22), localDate: "2027-01-14" }),
      lesson({ id: id(23), localDate: "2027-01-15", groupId: B }),
    ];
    expect(amounts(lessons)).toEqual(inUah(240_000, 120_000, 500_000));
  });

  it("keeps two groups in two currencies apart", () => {
    const lessons = [
      lesson({ id: id(20) }),
      lesson({ id: id(21), groupId: B }),
    ];
    expect(amounts(lessons, { groups: [groupA, inPln] })).toEqual({
      byCurrency: { UAH: sums(0, 0, 200_000), PLN: sums(0, 0, 60_000) },
      groupsWithoutNumber: [],
    });
  });

  it("keeps given lessons in two currencies apart", () => {
    // Completed: 400 × 3 in UAH. Cancelled late: 250 × 2 in PLN.
    const earned = { priceMinor: 25_000, participants: 2, currency: "PLN" };
    const lessons = [
      completed({ id: id(20) }),
      cancelledLate({ id: id(21), groupId: B, earned }),
    ];
    expect(amounts(lessons, { groups: [groupA, inPln] })).toEqual({
      byCurrency: {
        UAH: sums(120_000, 0, 120_000),
        PLN: sums(50_000, 50_000, 50_000),
      },
      groupsWithoutNumber: [],
    });
  });

  it("keeps given lessons in the old currency when the group changes it (Review Focus 5)", () => {
    const groups = [{ ...groupA, currency: "PLN" }];
    const lessons = [
      completed({ id: id(20), localDate: "2027-01-11" }),
      cancelledLate({ id: id(21), localDate: "2027-01-12" }),
      lesson({ id: id(22), localDate: "2027-01-14" }),
    ];
    expect(amounts(lessons, { groups })).toEqual({
      byCurrency: {
        UAH: sums(240_000, 120_000, 240_000),
        PLN: sums(0, 0, 200_000),
      },
      groupsWithoutNumber: [],
    });
  });
});

describe("C4 groups with no number of people are reported — equivalence partitioning", () => {
  const noNumberA: GroupItem = { ...groupA, participants: null };
  const noNumberB: GroupItem = { ...groupB, participants: null };

  it("names a group once, and still adds the others", () => {
    const lessons = [
      lesson({ id: id(20), localDate: "2027-01-11" }),
      lesson({ id: id(21), localDate: "2027-01-14" }),
      lesson({ id: id(22), groupId: B }),
    ];
    expect(amounts(lessons, { groups: [noNumberA, groupB] })).toEqual({
      byCurrency: { UAH: sums(0, 0, 60_000) },
      groupsWithoutNumber: [A],
    });
  });

  it("names them in the order of the groups, not of the lessons", () => {
    const lessons = [
      lesson({ id: id(20), groupId: B }),
      lesson({ id: id(21), localDate: "2027-01-14" }),
    ];
    expect(
      amounts(lessons, { groups: [noNumberA, noNumberB] }).groupsWithoutNumber,
    ).toEqual([A, B]);
  });

  it("does not name a group whose missing number changes nothing here", () => {
    expect(amounts([], { groups: [noNumberA] })).toEqual(NOTHING);
  });

  it("counts a given lesson and reports the planned one of the same group", () => {
    const lessons = [
      completed({ id: id(20), localDate: "2027-01-11" }),
      lesson({ id: id(21), localDate: "2027-01-14" }),
    ];
    expect(amounts(lessons, { groups: [noNumberA] })).toEqual({
      byCurrency: { UAH: sums(120_000, 0, 120_000) },
      groupsWithoutNumber: [A],
    });
  });
});

describe("C5 only the lessons of the groups that are passed count — equivalence partitioning", () => {
  it("leaves out the planned and the given lessons of a group that is not there", () => {
    const lessons = [
      lesson({ id: id(20), localDate: "2027-01-11" }),
      completed({ id: id(21), localDate: "2027-01-12" }),
      lesson({ id: id(22), groupId: B }),
    ];
    expect(amounts(lessons, { groups: [groupB] })).toEqual(inUah(0, 0, 60_000));
  });
});

describe("C6 the ends of a period — boundary value analysis, 3-value", () => {
  it.each<[PeriodKind, string, string, string]>([
    ["day", "2027-01-13", "2027-01-13", "2027-01-13"],
    // A week from Monday to Sunday: both ends, and their neighbours.
    ["week", "2027-01-10", "2027-01-04", "2027-01-10"],
    ["week", "2027-01-11", "2027-01-11", "2027-01-17"],
    ["week", "2027-01-12", "2027-01-11", "2027-01-17"],
    ["week", "2027-01-16", "2027-01-11", "2027-01-17"],
    ["week", "2027-01-17", "2027-01-11", "2027-01-17"],
    ["week", "2027-01-18", "2027-01-18", "2027-01-24"],
    // The turn of the year.
    ["week", "2026-12-31", "2026-12-28", "2027-01-03"],
    ["week", "2027-01-01", "2026-12-28", "2027-01-03"],
    ["month", "2026-12-31", "2026-12-01", "2026-12-31"],
    ["month", "2027-01-01", "2027-01-01", "2027-01-31"],
    ["month", "2027-01-31", "2027-01-01", "2027-01-31"],
    // Months of 28, 29 and 30 days.
    ["month", "2027-02-01", "2027-02-01", "2027-02-28"],
    ["month", "2027-02-28", "2027-02-01", "2027-02-28"],
    ["month", "2028-02-29", "2028-02-01", "2028-02-29"],
    ["month", "2027-04-30", "2027-04-01", "2027-04-30"],
  ])("the %s that holds %s is %s to %s", (kind, on, first, last) => {
    expect(periodOf(kind, on)).toEqual({ first, last });
  });

  const ends: [PeriodKind, string, boolean][] = [
    ["day", "2027-01-12", false],
    ["day", "2027-01-13", true],
    ["day", "2027-01-14", false],
    ["week", "2027-01-10", false],
    ["week", "2027-01-11", true],
    ["week", "2027-01-12", true],
    ["week", "2027-01-16", true],
    ["week", "2027-01-17", true],
    ["week", "2027-01-18", false],
    ["month", "2026-12-31", false],
    ["month", "2027-01-01", true],
    ["month", "2027-01-02", true],
    ["month", "2027-01-30", true],
    ["month", "2027-01-31", true],
    ["month", "2027-02-01", false],
  ];
  it.each(ends)(
    "the %s of 13 January 2027: a given lesson on %s counts: %s",
    (kind, localDate, counts) => {
      expect(
        amounts([completed({ localDate })], { period: periodOf(kind, DAY) }),
      ).toEqual(counts ? inUah(120_000, 0, 120_000) : NOTHING);
    },
  );

  it("starts on the Monday of each day of 2027 and 2028", () => {
    // A fixed number of steps: if `addDays` ever stood still, a loop that waits
    // for the last day would never end.
    const days = Array.from({ length: 731 }, (_, n) =>
      addDays("2027-01-01", n),
    );
    expect(days.at(-1)).toBe("2028-12-31");
    expect(new Set(days).size).toBe(731);
    for (const day of days) {
      const first = addDays(day, 1 - Number(weekdayOn(day)));
      expect(periodOf("week", day)).toEqual({ first, last: addDays(first, 6) });
    }
  });
});

describe("C7 the period of today, in the time zone of the account — boundary value analysis", () => {
  const WARSAW = "Europe/Warsaw";
  const LOS_ANGELES = "America/Los_Angeles";
  const KIRITIMATI = "Pacific/Kiritimati";

  it.each<[string, string, PeriodKind, string, string]>([
    // Midnight in Warsaw at the turn of the year, when UTC is still in 2026.
    ["2026-12-31T22:59:59.999Z", WARSAW, "day", "2026-12-31", "2026-12-31"],
    ["2026-12-31T23:00:00.000Z", WARSAW, "day", "2027-01-01", "2027-01-01"],
    ["2026-12-31T22:59:59.999Z", WARSAW, "month", "2026-12-01", "2026-12-31"],
    ["2026-12-31T23:00:00.000Z", WARSAW, "month", "2027-01-01", "2027-01-31"],
    // Sunday becomes Monday.
    ["2027-01-10T22:59:59.999Z", WARSAW, "week", "2027-01-04", "2027-01-10"],
    ["2027-01-10T23:00:00.000Z", WARSAW, "week", "2027-01-11", "2027-01-17"],
    // Behind UTC: UTC is already in the next period.
    [
      "2027-02-01T07:59:59.999Z",
      LOS_ANGELES,
      "month",
      "2027-01-01",
      "2027-01-31",
    ],
    [
      "2027-02-01T08:00:00.000Z",
      LOS_ANGELES,
      "month",
      "2027-02-01",
      "2027-02-28",
    ],
    // 14 hours ahead of UTC, the most there is.
    [
      "2027-01-10T09:59:59.999Z",
      KIRITIMATI,
      "week",
      "2027-01-04",
      "2027-01-10",
    ],
    [
      "2027-01-10T10:00:00.000Z",
      KIRITIMATI,
      "week",
      "2027-01-11",
      "2027-01-17",
    ],
    // The clocks change on the Sunday of these weeks: 23 hours, then 25.
    ["2027-03-28T21:59:59.999Z", WARSAW, "week", "2027-03-22", "2027-03-28"],
    ["2027-03-28T22:00:00.000Z", WARSAW, "week", "2027-03-29", "2027-04-04"],
    ["2027-10-31T22:59:59.999Z", WARSAW, "week", "2027-10-25", "2027-10-31"],
    ["2027-10-31T23:00:00.000Z", WARSAW, "week", "2027-11-01", "2027-11-07"],
  ])("at %s in %s the %s is %s to %s", (now, zone, kind, first, last) => {
    expect(periodOf(kind, todayIn(new Date(now), zone))).toEqual({
      first,
      last,
    });
  });

  it.each([WARSAW, LOS_ANGELES, KIRITIMATI])(
    "does not depend on a device in %s, in a week and a month with a clock change",
    (zone) => {
      inTimeZone(zone, () => {
        expect(periodOf("week", "2027-03-28")).toEqual({
          first: "2027-03-22",
          last: "2027-03-28",
        });
        expect(periodOf("month", "2027-10-31")).toEqual({
          first: "2027-10-01",
          last: "2027-10-31",
        });
      });
    },
  );

  it("counts a lesson by its own date, also when it was made in another zone", () => {
    // 23:30 on Sunday in Los Angeles is Monday in Warsaw. Nothing is converted.
    const late = completed({
      localDate: "2027-01-17",
      startTime: "23:30",
      timeZone: LOS_ANGELES,
    });
    expect(amounts([late])).toEqual(inUah(120_000, 0, 120_000));
    const next = periodOf("week", "2027-01-18");
    expect(amounts([late], { period: next })).toEqual(NOTHING);
  });
});

describe("C8 the sums — boundary value analysis and metamorphic testing", () => {
  const dearest = { priceMinor: 100_000_000, participants: 500 };

  it("adds amounts above 2.1 billion minor units exactly", () => {
    const groups = [{ ...groupA, ...dearest, months: {} }];
    const earned = { ...dearest, currency: "UAH" };
    // One lesson: 100,000,000 × 500. The month has 15 given and 16 planned.
    expect(amounts([lesson()], { groups })).toEqual(
      inUah(0, 0, 50_000_000_000),
    );
    const lessons = Array.from({ length: 31 }, (_, n) => {
      const day = { id: id(100 + n), localDate: addDays("2027-01-01", n) };
      return n < 15 ? completed({ ...day, earned }) : lesson(day);
    });
    expect(
      amounts(lessons, { groups, period: periodOf("month", DAY) }),
    ).toEqual(inUah(750_000_000_000, 0, 1_550_000_000_000));
  });

  it("gives the days of a month the same total as the month", () => {
    const kinds = [lesson, completed, cancelledLate];
    const lessons = Array.from({ length: 31 }, (_, n) =>
      (kinds[n % 3] ?? lesson)({
        id: id(100 + n),
        localDate: addDays("2027-01-01", n),
        groupId: n % 2 === 0 ? A : B,
      }),
    );
    const total = { givenMinor: 0, givenNotHeldMinor: 0, ifAllGivenMinor: 0 };
    for (const { localDate } of lessons) {
      const day = amounts(lessons, { period: periodOf("day", localDate) });
      total.givenMinor += day.byCurrency["UAH"]?.givenMinor ?? 0;
      total.givenNotHeldMinor += day.byCurrency["UAH"]?.givenNotHeldMinor ?? 0;
      total.ifAllGivenMinor += day.byCurrency["UAH"]?.ifAllGivenMinor ?? 0;
    }
    // 10 completed and 10 late at 1,200; planned: 6 of A at 2,000, 5 of B at 600.
    expect(total).toEqual(sums(2_400_000, 1_200_000, 3_900_000));
    expect(amounts(lessons, { period: periodOf("month", DAY) })).toEqual({
      byCurrency: { UAH: total },
      groupsWithoutNumber: [],
    });
  });
});
