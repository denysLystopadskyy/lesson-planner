import { describe, expect, it } from "vitest";
import { monthBeside, monthNote, openingMonth } from "./message-month";

/**
 * The month of the page Groups — plan batch 10.3, test conditions C1 to C3.
 *
 * She sends a message before its month starts, so the page opens on the next
 * month in the last ten days of a month.
 */
describe("The month that Groups opens on — boundary value analysis, 3-value", () => {
  it.each([
    // 28 days: the last ten are 19 to 28
    ["2026-02-01", "2026-02"],
    ["2026-02-18", "2026-02"],
    ["2026-02-19", "2026-03"],
    ["2026-02-20", "2026-03"],
    ["2026-02-28", "2026-03"],
    // 29 days: 20 to 29
    ["2028-02-19", "2028-02"],
    ["2028-02-20", "2028-03"],
    ["2028-02-21", "2028-03"],
    ["2028-02-29", "2028-03"],
    // 30 days: 21 to 30
    ["2026-06-20", "2026-06"],
    ["2026-06-21", "2026-07"],
    ["2026-06-22", "2026-07"],
    ["2026-06-30", "2026-07"],
    // 31 days: 22 to 31
    ["2026-07-21", "2026-07"],
    ["2026-07-22", "2026-08"],
    ["2026-07-23", "2026-08"],
    ["2026-07-31", "2026-08"],
    // The next month is in the next year
    ["2026-12-21", "2026-12"],
    ["2026-12-22", "2027-01"],
    ["2026-12-31", "2027-01"],
    ["2027-01-01", "2027-01"],
  ])("on %s it opens on %s", (today, month) => {
    expect(openingMonth(today)).toBe(month);
  });
});

describe("The arrows beside the month — boundary value analysis", () => {
  it.each([
    ["2026-06", 1, "2026-07"],
    ["2026-06", -1, "2026-05"],
    ["2026-12", 1, "2027-01"],
    ["2027-01", -1, "2026-12"],
    // The calendar editor knows the years 2000 to 2100, so a month outside
    // them could never get a lesson: the arrow stays where it is.
    ["2100-11", 1, "2100-12"],
    ["2100-12", 1, "2100-12"],
    ["2000-02", -1, "2000-01"],
    ["2000-01", -1, "2000-01"],
  ] as const)("from %s, step %i, it goes to %s", (month, step, next) => {
    expect(monthBeside(month, step)).toBe(next);
  });
});

describe("The small words under the month — equivalence partitioning", () => {
  it.each([
    ["2026-06", "2026-06-15", "this month"],
    ["2026-07", "2026-06-21", "next month"],
    ["2026-05", "2026-06-15", "last month"],
    ["2027-01", "2026-12-31", "next month"],
    ["2026-12", "2027-01-01", "last month"],
    ["2026-08", "2026-06-15", ""],
    ["2026-04", "2026-06-15", ""],
    // The same month of another year
    ["2027-06", "2026-06-15", ""],
  ])("%s, seen on %s, says %j", (month, today, words) => {
    expect(monthNote(month, today)).toBe(words);
  });
});
