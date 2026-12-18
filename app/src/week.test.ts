import { describe, expect, it } from "vitest";
import type { Group } from "./types";
import {
  addDays,
  dateKeyOf,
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
  const group = (name: string, dates: string[]): Group => ({
    name,
    price: 100,
    currency: "UAH",
    dates,
    monthlyOverrides: {},
  });

  it("takes Monday to Sunday and nothing beside them", () => {
    const dates = ["2026-06-14", "2026-06-15", "2026-06-21", "2026-06-22"];
    expect(
      lessonsInWeek([group("A", dates)], "2026-06-15").map((l) => l.date),
    ).toEqual(["2026-06-15", "2026-06-21"]);
  });

  it("sorts by date, then by name, as the group list does", () => {
    const groups = [
      group("Group 10", ["2026-06-16"]),
      group("Group 2", ["2026-06-16", "2026-06-15"]),
    ];
    expect(lessonsInWeek(groups, "2026-06-15")).toEqual([
      { date: "2026-06-15", groupName: "Group 2", groupIndex: 1 },
      { date: "2026-06-16", groupName: "Group 2", groupIndex: 1 },
      { date: "2026-06-16", groupName: "Group 10", groupIndex: 0 },
    ]);
  });

  it("keeps two groups with the same name apart", () => {
    const groups = [group("A", ["2026-06-15"]), group("A", ["2026-06-15"])];
    expect(
      lessonsInWeek(groups, "2026-06-15").map((l) => l.groupIndex),
    ).toEqual([0, 1]);
  });

  it("is empty without groups", () => {
    expect(lessonsInWeek([], "2026-06-15")).toEqual([]);
  });
});

describe("dateKeyOf — boundary value analysis", () => {
  it.each([
    ["UTC", "2026-12-20"],
    ["Europe/Warsaw", "2026-12-21"],
    ["America/Los_Angeles", "2026-12-20"],
  ])("half past eleven on Sunday in UTC, read in %s, is %s", (zone, key) => {
    expect(
      inTimeZone(zone, () => dateKeyOf(new Date("2026-12-20T23:30:00Z"))),
    ).toBe(key);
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
