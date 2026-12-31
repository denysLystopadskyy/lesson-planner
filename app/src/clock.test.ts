import { describe, expect, it } from "vitest";

import { momentIn } from "../../shared/planner/clock.ts";

/**
 * A local time as a moment (batch 8.8a, C6). The expected moments are worked
 * out by hand from the offsets of each zone. Warsaw is one hour ahead of UTC
 * in winter and two in summer; in 2027 its clocks change on 28 March (02:00
 * becomes 03:00) and on 31 October (03:00 becomes 02:00).
 */
const moment = (date: string, time: string, zone: string) =>
  momentIn(date, time, zone)?.toISOString() ?? null;

describe("C6 a local time as a moment — equivalence partitioning on the zone", () => {
  it.each([
    ["UTC", "2027-01-12T17:00:00.000Z"],
    ["Europe/Warsaw", "2027-01-12T16:00:00.000Z"],
    ["America/New_York", "2027-01-12T22:00:00.000Z"],
    ["Asia/Kathmandu", "2027-01-12T11:15:00.000Z"],
    ["Pacific/Kiritimati", "2027-01-12T03:00:00.000Z"],
    ["Pacific/Pago_Pago", "2027-01-13T04:00:00.000Z"],
  ])("17:00 in %s", (zone, expected) => {
    expect(moment("2027-01-12", "17:00", zone)).toBe(expected);
  });

  it("a zone that this browser does not know has no moment", () => {
    expect(moment("2027-01-12", "17:00", "Mars/Olympus_Mons")).toBeNull();
  });
});

describe("C6 the two clock changes in Europe/Warsaw — 3-value boundary value analysis", () => {
  it.each([
    ["2027-03-28", "01:59", "2027-03-28T00:59:00.000Z", "the last minute"],
    ["2027-03-28", "02:00", "2027-03-28T01:00:00.000Z", "missing: 03:00"],
    ["2027-03-28", "02:30", "2027-03-28T01:30:00.000Z", "missing: 03:30"],
    ["2027-03-28", "02:59", "2027-03-28T01:59:00.000Z", "missing: 03:59"],
    ["2027-03-28", "03:00", "2027-03-28T01:00:00.000Z", "the first minute"],
  ])("spring, %s %s is %s (%s)", (date, time, expected) => {
    expect(moment(date, time, "Europe/Warsaw")).toBe(expected);
  });

  it.each([
    ["2027-10-31", "01:59", "2027-10-30T23:59:00.000Z", "before"],
    ["2027-10-31", "02:00", "2027-10-31T00:00:00.000Z", "twice: the first"],
    ["2027-10-31", "02:59", "2027-10-31T00:59:00.000Z", "twice: the first"],
    ["2027-10-31", "03:00", "2027-10-31T02:00:00.000Z", "after"],
  ])("autumn, %s %s is %s (%s)", (date, time, expected) => {
    expect(moment(date, time, "Europe/Warsaw")).toBe(expected);
  });
});
