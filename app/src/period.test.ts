import { describe, expect, it } from "vitest";
import { periodOf } from "../../shared/planner/amounts.ts";
import { beside, daysOf, inView, periodName, periodTitle } from "./period";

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

/**
 * The period that the calendar shows, in words and in steps — plan batch 10.4,
 * test conditions C15 and C17. The days themselves are `periodOf`'s (batch
 * 8.9a); the tests of `mondayOf` and `weekTitle` of batch 8.1 live on here.
 */

describe("C15 the title of a period — equivalence partitioning", () => {
  it.each([
    ["day", "2026-06-17", "Wed 17 Jun 2026", "Wed 17 Jun"],
    ["week", "2026-06-17", "15–21 Jun 2026", "15–21 Jun"],
    ["week", "2026-07-01", "29 Jun – 5 Jul 2026", "29 Jun – 5 Jul"],
    ["week", "2027-01-01", "28 Dec 2026 – 3 Jan 2027", "28 Dec – 3 Jan"],
    ["month", "2026-06-17", "June 2026", "June"],
  ] as const)("the %s of %s is %s", (kind, date, title, name) => {
    expect(periodTitle({ kind, date })).toBe(title);
    expect(periodName({ kind, date })).toBe(name);
  });
});

describe("C15 previous and next — boundary value analysis", () => {
  it.each([
    ["day", "2026-06-30", 1, "2026-07-01"],
    ["day", "2026-07-01", -1, "2026-06-30"],
    ["week", "2026-06-21", 1, "2026-06-22"],
    ["week", "2026-06-22", -1, "2026-06-15"],
    ["week", "2026-12-31", 1, "2027-01-04"],
    // A month goes by its first day, so the 31st leads to no day that is not.
    ["month", "2026-01-31", 1, "2026-02-01"],
    ["month", "2026-03-31", -1, "2026-02-01"],
    ["month", "2026-12-15", 1, "2027-01-01"],
    // The days when the clocks change in Warsaw.
    ["day", "2027-03-28", 1, "2027-03-29"],
    ["week", "2026-10-25", 1, "2026-10-26"],
  ] as const)("the %s of %s, %i: %s", (kind, date, step, next) => {
    expect(beside({ kind, date }, step)).toEqual({ kind, date: next });
  });

  it("a hundred steps there and back end on the same period", () => {
    for (const kind of ["day", "week", "month"] as const) {
      const start = { kind, date: "2026-06-17" };
      let shown: ReturnType<typeof beside> = start;
      for (let n = 0; n < 100; n += 1) shown = beside(shown, 1);
      for (let n = 0; n < 100; n += 1) shown = beside(shown, -1);
      expect(periodOf(kind, shown.date)).toEqual(periodOf(kind, start.date));
    }
  });
});

describe("C17 another view of the same days — decision table testing: the day of today in the period or not", () => {
  const TODAY = "2026-06-17";
  it.each([
    ["day", { kind: "week", date: "2026-06-15" }, TODAY],
    ["week", { kind: "month", date: "2026-06-01" }, TODAY],
    ["month", { kind: "week", date: "2026-06-15" }, TODAY],
    ["day", { kind: "week", date: "2026-06-22" }, "2026-06-22"],
    ["day", { kind: "week", date: "2026-06-25" }, "2026-06-22"],
    ["week", { kind: "month", date: "2026-07-10" }, "2026-07-01"],
    ["month", { kind: "week", date: "2026-06-30" }, "2026-06-29"],
  ] as const)("to the %s from %j", (kind, from, date) => {
    expect(inView(kind, from, TODAY)).toEqual({ kind, date });
  });
});

describe("C15 the days of a period — boundary value analysis", () => {
  it.each([
    ["day", "2026-06-17", 1, "2026-06-17", "2026-06-17"],
    ["week", "2027-03-28", 7, "2027-03-22", "2027-03-28"],
    ["month", "2028-02-10", 29, "2028-02-01", "2028-02-29"],
  ] as const)("the %s of %s has %i days", (kind, date, count, first, last) => {
    const days = daysOf(periodOf(kind, date));
    expect(days).toHaveLength(count);
    expect([days[0], days.at(-1)]).toEqual([first, last]);
    expect(new Set(days).size).toBe(count);
  });
});

// From `week.test.ts`: the tests of `mondayOf` and `addDays` of batch 8.1, whose
// work `periodOf` and `beside` do now.
describe("C15 a week across a clock change, on a device in that zone — boundary value analysis", () => {
  it.each([
    ["Europe/Warsaw", "2027-03-28", "2027-03-22", "2027-03-29"],
    ["America/Los_Angeles", "2027-03-14", "2027-03-08", "2027-03-15"],
    ["Europe/Warsaw", "2027-10-31", "2027-10-25", "2027-11-01"],
    ["America/Los_Angeles", "2027-11-07", "2027-11-01", "2027-11-08"],
  ])(
    "in %s the change Sunday %s belongs to the week of %s, and the next day is %s",
    (zone, sunday, monday, nextDay) => {
      inTimeZone(zone, () => {
        expect(periodOf("week", sunday)).toEqual({
          first: monday,
          last: sunday,
        });
        expect(beside({ kind: "day", date: sunday }, 1).date).toBe(nextDay);
        expect(beside({ kind: "week", date: sunday }, 1).date).toBe(nextDay);
        expect(beside({ kind: "week", date: nextDay }, -1).date).toBe(monday);
      });
    },
  );
});
