import { describe, expect, it } from "vitest";
import type { GroupItem, LessonItem } from "../../shared/planner/types";
import {
  addDays,
  dayLabel,
  isRealDate,
  lessonsInWeek,
  mondayOf,
  weekTitle,
} from "./week";

/**
 * Runs `run` with the machine's time zone changed, then puts it back.
 * The guard fails loudly if the zone did not take effect (see monthNameIn in
 * message.test.ts).
 */
const inTimeZone = <T>(timeZone: string, run: () => T): T => {
  const original = process.env.TZ;
  process.env.TZ = timeZone;
  try {
    expect(
      Intl.DateTimeFormat().resolvedOptions().timeZone,
      "process.env.TZ did not take effect — is Vitest running in a worker thread?",
    ).toBe(timeZone);
    return run();
  } finally {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  }
};

describe("mondayOf — boundary value analysis", () => {
  it.each([
    ["2026-06-14", "2026-06-08"], // the Sunday before
    ["2026-06-15", "2026-06-15"], // a Monday is its own Monday
    ["2026-06-21", "2026-06-15"], // the Sunday of the same week
    ["2026-06-22", "2026-06-22"], // the next Monday
    ["2026-12-31", "2026-12-28"], // the last week of 2026, from 2026
    ["2027-01-03", "2026-12-28"], // the same week, from 2027
    ["2028-02-29", "2028-02-28"], // a leap day
    ["2027-03-28", "2027-03-22"], // the clocks change on this Sunday
  ])("%s belongs to the week of %s", (date, monday) => {
    expect(mondayOf(date)).toBe(monday);
  });
});

describe("mondayOf and addDays across a clock change — boundary value analysis", () => {
  // Each zone changes its clocks on its own Sundays in 2027. In the autumn a
  // local day is 25 hours long, which is what breaks local-time arithmetic.
  it.each([
    ["Europe/Warsaw", "2027-03-28", "2027-03-22", "2027-03-29"],
    ["America/Los_Angeles", "2027-03-14", "2027-03-08", "2027-03-15"],
    ["Europe/Warsaw", "2027-10-31", "2027-10-25", "2027-11-01"],
    ["America/Los_Angeles", "2027-11-07", "2027-11-01", "2027-11-08"],
  ])(
    "in %s the change Sunday %s belongs to the week of %s, and the next day is %s",
    (zone, sunday, monday, nextDay) => {
      inTimeZone(zone, () => {
        expect(mondayOf(sunday)).toBe(monday);
        expect(addDays(sunday, 1)).toBe(nextDay);
        expect(addDays(monday, 6)).toBe(sunday);
        expect(addDays(sunday, -6)).toBe(monday);
      });
    },
  );
});

describe("weekTitle — equivalence partitioning", () => {
  it.each([
    ["2026-06-15", "15–21 Jun 2026"],
    ["2026-06-29", "29 Jun – 5 Jul 2026"],
    ["2026-12-28", "28 Dec 2026 – 3 Jan 2027"],
  ])("the week of %s is called %s", (monday, title) => {
    expect(weekTitle(monday)).toBe(title);
  });
});

describe("lessonsInWeek — boundary value analysis", () => {
  const group = (id: string, name: string, position = 0): GroupItem => ({
    id,
    name,
    priceMinor: 10_000,
    currency: "UAH",
    participants: null,
    usualTimes: {},
    usualMinutes: 60,
    position,
    months: {},
  });

  const lesson = (
    groupId: string,
    localDate: string,
    startTime: string | null = null,
    status: LessonItem["status"] = "planned",
  ): LessonItem => ({
    id: `${groupId}/${localDate}`,
    groupId,
    localDate,
    startTime,
    minutes: 60,
    timeZone: "Europe/Warsaw",
    status,
    movedTo: null,
    chargedMonth: localDate.slice(0, 7),
    stillPaid: false,
    closedAt: null,
    earned: null,
  });

  const MONDAY = "2026-06-15";

  it("takes Monday to Sunday and nothing beside them", () => {
    const lessons = [
      "2026-06-14",
      "2026-06-15",
      "2026-06-21",
      "2026-06-22",
    ].map((date) => lesson("a", date));
    expect(
      lessonsInWeek({ groups: [group("a", "A")], lessons }, MONDAY).map(
        (row) => row.date,
      ),
    ).toEqual(["2026-06-15", "2026-06-21"]);
  });

  // Batch 8.7, C17: the time comes between the date and the name.
  it("sorts by date, then by time with no time last, then by name", () => {
    const groups = [
      group("a", "Group 10"),
      group("b", "Group 2", 1),
      group("c", "Early", 2),
      group("d", "Late", 3),
    ];
    const lessons = [
      lesson("a", "2026-06-16"),
      lesson("b", "2026-06-16"),
      lesson("d", "2026-06-16", "18:30"),
      lesson("c", "2026-06-16", "09:05"),
      lesson("d", "2026-06-15"),
    ];
    expect(
      lessonsInWeek({ groups, lessons }, MONDAY).map(
        ({ date, time, groupName }) => [date, time, groupName],
      ),
    ).toEqual([
      ["2026-06-15", null, "Late"],
      ["2026-06-16", "09:05", "Early"],
      ["2026-06-16", "18:30", "Late"],
      ["2026-06-16", null, "Group 2"],
      ["2026-06-16", null, "Group 10"],
    ]);
  });

  it("keeps two groups with the same name apart, in the order of the list", () => {
    const groups = [group("b", "A", 1), group("a", "A", 0)];
    const lessons = [lesson("b", MONDAY), lesson("a", MONDAY)];
    expect(
      lessonsInWeek({ groups, lessons }, MONDAY).map((row) => row.id),
    ).toEqual([`a/${MONDAY}`, `b/${MONDAY}`]);
  });

  it("shows planned and completed lessons only, as the group cards count them", () => {
    const statuses = [
      "planned",
      "completed",
      "cancelled",
      "postponed",
      "moved",
    ] as const;
    const lessons = statuses.map((status, index) =>
      lesson("a", `2026-06-${String(15 + index)}`, null, status),
    );
    expect(
      lessonsInWeek({ groups: [group("a", "A")], lessons }, MONDAY).map(
        (row) => row.date,
      ),
    ).toEqual(["2026-06-15", "2026-06-16"]);
  });

  // Batch 8.7, C28, decision table testing. A group with no usual time gets
  // its times in the group editor first (the approved design, call 1).
  it("says which time she can change: planned, in a group with a usual time", () => {
    const groups = [
      { ...group("a", "A"), usualTimes: { "3": "17:00" } },
      group("b", "B"),
    ];
    const lessons = [
      lesson("a", "2026-06-15"),
      lesson("a", "2026-06-16", null, "completed"),
      lesson("b", "2026-06-17", "17:00"),
      lesson("b", "2026-06-18", null, "completed"),
    ];
    expect(
      lessonsInWeek({ groups, lessons }, MONDAY).map(
        (row) => row.canChangeTime,
      ),
    ).toEqual([true, false, false, false]);
  });

  it("is empty without groups", () => {
    expect(lessonsInWeek({ groups: [], lessons: [] }, MONDAY)).toEqual([]);
  });
});

// Extra to the brief: these functions are consumed by later tasks and would
// otherwise have no test at all.
describe("isRealDate — boundary value analysis", () => {
  it.each([
    ["2026-06-15", true],
    ["2000-01-01", true],
    ["2100-12-31", true],
    ["1999-12-31", false], // one day below the year range
    ["2101-01-01", false], // one day above the year range
    ["2026-02-30", false], // not a calendar date
    ["2028-02-29", true], // a leap day
    ["2027-02-29", false],
    ["2026-6-15", false], // wrong shape
    ["today", false],
    ["", false],
  ])("%s is real: %s", (text, expected) => {
    expect(isRealDate(text)).toBe(expected);
  });
});

describe("addDays and dayLabel — equivalence partitioning", () => {
  it.each([
    ["2026-06-15", 7, "2026-06-22"],
    ["2026-06-15", -7, "2026-06-08"],
    ["2026-12-28", 6, "2027-01-03"],
  ])("%s plus %i days is %s", (date, days, expected) => {
    expect(addDays(date, days)).toBe(expected);
  });

  it("labels a day in English", () => {
    expect(dayLabel("2026-06-15")).toBe("Mon 15 Jun");
  });
});
