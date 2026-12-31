import { describe, expect, it } from "vitest";
import type { GroupItem, LessonItem } from "../../shared/planner/types";
import {
  todayIn,
  usualTimeOn,
  withGroupTimes,
  withLessonTime,
  withTimeZone,
  type GroupTimes,
} from "./lesson-times";
import type { PlannerItems } from "./planner-sync";

/**
 * Participants, usual times, lesson times and the time zone — plan batch 8.7,
 * test conditions C1 to C3 and C6 to C8. The decision tables are on
 * docs/plan/p8-07-lesson-times.md.
 *
 * Every instant is written in UTC, with the time in Warsaw beside it where it
 * matters, and every expected value was worked out by hand.
 */

const WARSAW = "Europe/Warsaw";

/** Runs `run` with the machine in another time zone (see week.test.ts). */
const onAMachineIn = <T>(timeZone: string, run: () => T): T => {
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

describe("C1 today in Warsaw — 3-value boundary value analysis", () => {
  // The clocks go forward on 29 March 2026 and back on 25 October 2026, both
  // at 01:00 UTC. So the first of these days is 23 hours long, the second 25.
  const MIDNIGHTS = [
    [
      "the start of 29 March",
      "2026-03-28T23:00:00.000Z",
      "2026-03-28",
      "2026-03-29",
    ],
    [
      "the end of 29 March",
      "2026-03-29T22:00:00.000Z",
      "2026-03-29",
      "2026-03-30",
    ],
    [
      "the start of 25 October",
      "2026-10-24T22:00:00.000Z",
      "2026-10-24",
      "2026-10-25",
    ],
    [
      "the end of 25 October",
      "2026-10-25T23:00:00.000Z",
      "2026-10-25",
      "2026-10-26",
    ],
    ["the new year", "2026-12-31T23:00:00.000Z", "2026-12-31", "2027-01-01"],
  ] as const;

  const CASES = MIDNIGHTS.flatMap(([name, instant, before, after]) => [
    { title: `1 ms before ${name}`, instant, shift: -1, day: before },
    { title: `at ${name}`, instant, shift: 0, day: after },
    { title: `1 ms after ${name}`, instant, shift: 1, day: after },
  ]);

  it.each(CASES)("$title it is $day", ({ instant, shift, day }) => {
    expect(todayIn(new Date(Date.parse(instant) + shift), WARSAW)).toBe(day);
  });
});

describe("C2 today follows the zone it is given, not the machine — equivalence partitioning", () => {
  it.each([
    [WARSAW, "2026-12-21"],
    ["America/Los_Angeles", "2026-12-20"],
    ["UTC", "2026-12-20"],
  ])("half past eleven on Sunday in UTC is, in %s, %s", (zone, day) => {
    expect(
      onAMachineIn("Asia/Tokyo", () =>
        todayIn(new Date("2026-12-20T23:30:00Z"), zone),
      ),
    ).toBe(day);
  });
});

describe("C32 a stored zone that this browser does not know — equivalence partitioning", () => {
  it.each([
    ["America/Los_Angeles", "2026-12-20"],
    ["Asia/Tokyo", "2026-12-21"],
  ])("today is the date on the device, here in %s", (device, day) => {
    expect(
      onAMachineIn(device, () =>
        todayIn(new Date("2026-12-20T23:30:00Z"), "Europe/Atlantis"),
      ),
    ).toBe(day);
  });
});

const group = (overrides: Partial<GroupItem> = {}): GroupItem => ({
  id: "group-a",
  name: "A",
  priceMinor: 50_000,
  currency: "UAH",
  participants: null,
  usualTimes: { "1": "17:00" },
  usualMinutes: 60,
  position: 0,
  months: {},
  ...overrides,
});

const lesson = (overrides: Partial<LessonItem> = {}): LessonItem => ({
  id: "lesson-1",
  groupId: "group-a",
  localDate: "2026-06-22",
  startTime: null,
  minutes: 60,
  timeZone: WARSAW,
  status: "planned",
  movedTo: null,
  chargedMonth: "2026-06",
  stillPaid: false,
  closedAt: null,
  earned: null,
  ...overrides,
});

const planner = (groups: GroupItem[], lessons: LessonItem[]): PlannerItems => ({
  timeZone: WARSAW,
  groups,
  lessons,
  settings: { defaultCurrency: "UAH" },
  template: null,
});

describe("C3 the usual time of a date — boundary value analysis", () => {
  const times = { "1": "17:00", "7": "09:30" };
  it.each([
    ["a Monday, the first day of the week", times, "2026-06-15", "17:00"],
    ["a Sunday, the last day of the week", times, "2026-06-21", "09:30"],
    ["a Tuesday, which has none", times, "2026-06-16", null],
    ["a Monday of a group with no usual times", {}, "2026-06-15", null],
  ])("%s", (_title, usualTimes, date, time) => {
    expect(usualTimeOn({ usualTimes }, date)).toBe(time);
  });
});

/** Mondays: last week, today and next week. */
const TODAY = "2026-06-15";
const PAST = "2026-06-08";
const LATER = "2026-06-22";

const timesOf = (item: GroupItem, change: Partial<GroupTimes>): GroupTimes => ({
  id: item.id,
  participants: item.participants,
  usualTimes: item.usualTimes,
  usualMinutes: item.usualMinutes,
  ...change,
});

/** One lesson of group A after a change of the group's usual values. */
const after = (
  item: Partial<LessonItem>,
  change: Partial<GroupTimes>,
): LessonItem | undefined =>
  withGroupTimes(
    planner([group()], [lesson(item)]),
    [timesOf(group(), change)],
    TODAY,
  ).lessons[0];

describe("C6 Monday goes from 17:00 to 18:00 — decision table testing", () => {
  const NEW = { usualTimes: { "1": "18:00" } };

  it.each([
    ["no time", null, "past", PAST, null],
    ["no time", null, "today", TODAY, "18:00"],
    ["no time", null, "later", LATER, "18:00"],
    ["the old usual time", "17:00", "past", PAST, "17:00"],
    ["the old usual time", "17:00", "today", TODAY, "18:00"],
    ["the old usual time", "17:00", "later", LATER, "18:00"],
    ["a time set by hand", "19:15", "past", PAST, "19:15"],
    ["a time set by hand", "19:15", "today", TODAY, "19:15"],
    ["a time set by hand", "19:15", "later", LATER, "19:15"],
  ])(
    "a lesson with %s (%s), %s (%s), is then at %s",
    (_time, startTime, _day, localDate, expected) => {
      expect(after({ startTime, localDate }, NEW)?.startTime).toBe(expected);
    },
  );

  it("an emptied usual time empties the lessons that still have it, and no other", () => {
    const items = planner(
      [group()],
      [
        lesson({ id: "usual", startTime: "17:00" }),
        lesson({ id: "hand", startTime: "19:15", localDate: "2026-06-29" }),
      ],
    );
    expect(
      withGroupTimes(
        items,
        [timesOf(group(), { usualTimes: {} })],
        TODAY,
      ).lessons.map((item) => item.startTime),
    ).toEqual([null, "19:15"]);
  });

  it("a weekday whose usual time did not change is left alone, its lessons with no time too", () => {
    expect(
      after(
        { startTime: null, localDate: LATER },
        { usualTimes: { "1": "17:00", "2": "10:00" } },
      )?.startTime,
    ).toBeNull();
  });

  it("a lesson on another weekday is left alone", () => {
    expect(
      after({ startTime: "17:00", localDate: "2026-06-23" }, NEW)?.startTime,
    ).toBe("17:00");
  });

  it("a lesson of another group is left alone", () => {
    const items = planner(
      [group(), group({ id: "group-b", position: 1 })],
      [lesson({ groupId: "group-b", startTime: "17:00" })],
    );
    expect(
      withGroupTimes(items, [timesOf(group(), NEW)], TODAY).lessons,
    ).toEqual(items.lessons);
  });

  it.each(["completed", "cancelled", "postponed", "moved"] as const)(
    "a lesson that is %s is left alone",
    (status) => {
      expect(after({ startTime: "17:00", status }, NEW)?.startTime).toBe(
        "17:00",
      );
    },
  );

  it("the group takes the new values, and nothing else of it changes", () => {
    const next = withGroupTimes(
      planner([group({ months: { "2026-06": 1 } })], []),
      [
        {
          id: "group-a",
          participants: 4,
          usualTimes: { "1": "18:00" },
          usualMinutes: 90,
        },
      ],
      TODAY,
    );
    expect(next.groups).toEqual([
      group({
        months: { "2026-06": 1 },
        participants: 4,
        usualTimes: { "1": "18:00" },
        usualMinutes: 90,
      }),
    ]);
  });

  it("the same values, saved again, give back the same items", () => {
    const items = planner([group()], [lesson()]);
    expect(withGroupTimes(items, [timesOf(group(), {})], TODAY)).toBe(items);
  });
});

describe("C7 the usual length goes from 60 to 90 minutes — decision table testing", () => {
  it.each([
    ["the old length", 60, "past", PAST, 60],
    ["the old length", 60, "today", TODAY, 90],
    ["the old length", 60, "later", LATER, 90],
    ["another length", 45, "past", PAST, 45],
    ["another length", 45, "today", TODAY, 45],
    ["another length", 45, "later", LATER, 45],
  ])(
    "a lesson with %s (%i), %s (%s), then takes %i minutes",
    (_length, minutes, _day, localDate, expected) => {
      expect(after({ minutes, localDate }, { usualMinutes: 90 })?.minutes).toBe(
        expected,
      );
    },
  );

  it("a time set by hand keeps the time and still takes the new length", () => {
    expect(
      after(
        { startTime: "19:15", localDate: LATER },
        { usualTimes: { "1": "18:00" }, usualMinutes: 90 },
      ),
    ).toMatchObject({ startTime: "19:15", minutes: 90 });
  });
});

describe("C21 the start time of one lesson — equivalence partitioning", () => {
  const items = planner(
    [group()],
    [
      lesson({ startTime: "17:00" }),
      lesson({ id: "lesson-2", localDate: "2026-06-29", startTime: "17:00" }),
    ],
  );

  it.each([
    ["another time", "19:15"],
    ["no time", null],
  ])("%s: that lesson changes, in this one value", (_title, startTime) => {
    expect(withLessonTime(items, "lesson-1", startTime)).toEqual({
      ...items,
      lessons: [lesson({ startTime }), items.lessons[1]],
    });
  });

  it("the time it has already gives back the same items", () => {
    expect(withLessonTime(items, "lesson-1", "17:00")).toBe(items);
  });

  it.each(["completed", "cancelled", "postponed", "moved"] as const)(
    "a lesson that is %s keeps its time",
    (status) => {
      const other = planner(
        [group()],
        [lesson({ startTime: "17:00", status })],
      );
      expect(withLessonTime(other, "lesson-1", "19:15")).toBe(other);
    },
  );
});

describe("C8 the time zone goes from Warsaw to another — decision table testing", () => {
  const NOON = new Date("2026-06-15T10:00:00.000Z"); // Mon 12:00 in Warsaw
  const zoneOf = (item: Partial<LessonItem>, zone: string, now = NOON) =>
    withTimeZone(planner([group()], [lesson(item)]), zone, now).lessons[0]
      ?.timeZone;

  it.each([
    ["past", PAST, WARSAW],
    ["today", TODAY, "Europe/Lisbon"],
    ["later", LATER, "Europe/Lisbon"],
  ])("a planned lesson, %s (%s), is then in %s", (_day, localDate, zone) => {
    expect(zoneOf({ localDate }, "Europe/Lisbon")).toBe(zone);
  });

  it.each(["completed", "cancelled", "postponed", "moved"] as const)(
    "a lesson that is %s keeps its zone",
    (status) => {
      expect(zoneOf({ localDate: LATER, status }, "Europe/Lisbon")).toBe(
        WARSAW,
      );
    },
  );

  it("the start time and the date stay as they are", () => {
    const next = withTimeZone(
      planner([group()], [lesson({ startTime: "17:00" })]),
      "Asia/Tokyo",
      NOON,
    );
    expect(next.timeZone).toBe("Asia/Tokyo");
    expect(next.lessons).toEqual([
      lesson({ startTime: "17:00", timeZone: "Asia/Tokyo" }),
    ]);
  });

  it("today is the date in the new zone", () => {
    // Mon 15 June 23:30 in Warsaw is Tue 16 June 06:30 in Tokyo.
    const lateEvening = new Date("2026-06-15T21:30:00.000Z");
    expect(zoneOf({ localDate: TODAY }, "Asia/Tokyo", lateEvening)).toBe(
      WARSAW,
    );
    expect(zoneOf({ localDate: "2026-06-16" }, "Asia/Tokyo", lateEvening)).toBe(
      "Asia/Tokyo",
    );
  });

  it("the same zone gives back the same items", () => {
    const items = planner([group()], [lesson()]);
    expect(withTimeZone(items, WARSAW, NOON)).toBe(items);
  });
});
