import { describe, expect, it } from "vitest";
import { addDays } from "../../shared/planner/clock.ts";
import { dayLabel, isRealDate } from "./week";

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
