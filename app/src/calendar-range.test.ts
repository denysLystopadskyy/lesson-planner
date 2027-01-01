import { afterEach, describe, expect, it } from "vitest";

import { type PeriodKind, periodOf } from "../../shared/planner/amounts.ts";
import recorded from "./calendar-range.recorded.json";
import { periodOfRange } from "./calendar-range";

/**
 * The days that the calendar library shows, against `periodOf` (batch 10.4, C8).
 *
 * `calendar-range.recorded.json` was not written by hand. It holds what
 * FullCalendar 7.2.0 gave as `currentStart` and `currentEnd` in Chromium on
 * 2027-01-01: three time zones of an account, three views and six dates each,
 * around the changes of the clocks, the end of a year and a leap day. The values
 * were the same with the browser in three other time zones. The library is not
 * in `package.json` yet. When it is, a test must compare the live library too.
 */

type Row = [
  zone: string,
  kind: PeriodKind,
  date: string,
  currentStart: string,
  currentEnd: string,
];
const rows = recorded as Row[];

const shown = (zone: string, currentStart: string, currentEnd: string) =>
  periodOfRange(
    { currentStart: new Date(currentStart), currentEnd: new Date(currentEnd) },
    zone,
  );

describe("C8 the days that the library shows — boundary value analysis: clock changes, month and year ends", () => {
  const original = process.env.TZ;
  afterEach(() => {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  });

  it("has every recorded case", () => {
    expect(rows).toHaveLength(3 * 3 * 6);
  });

  it.each(rows)("%s, %s of %s", (zone, kind, date, start, end) => {
    expect(shown(zone, start, end)).toEqual(periodOf(kind, date));
  });

  it.each(["America/Los_Angeles", "Pacific/Kiritimati"])(
    "gives the same days on a device in %s",
    (device) => {
      process.env.TZ = device;
      for (const [zone, kind, date, start, end] of rows) {
        expect(shown(zone, start, end)).toEqual(periodOf(kind, date));
      }
    },
  );

  // Worked out by hand, so that `periodOf` is not the only oracle.
  it("ends a week on its Sunday, when the clocks change on that Sunday", () => {
    expect(
      shown(
        "Europe/Warsaw",
        "2027-03-21T23:00:00.000Z",
        "2027-03-28T22:00:00.000Z",
      ),
    ).toEqual({ first: "2027-03-22", last: "2027-03-28" });
  });
});
