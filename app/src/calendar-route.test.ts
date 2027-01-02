import { describe, expect, it } from "vitest";
import { routeOfShown, shownOf } from "./calendar-route";
import type { Route } from "./route";

/**
 * The address of a period — plan batch 10.4, test condition C17. The period of
 * today is `#/`, so it moves on at midnight (DEF-036) and **Today** there adds no
 * entry to the history (DEF-038).
 */

const TODAY = "2026-06-17";

describe("C17 the address of a period — 2-value boundary value analysis at the ends of the period of today", () => {
  it.each([
    ["day", "2026-06-16", { view: "day", date: "2026-06-16" }],
    ["day", "2026-06-17", { view: "main" }],
    ["day", "2026-06-18", { view: "day", date: "2026-06-18" }],
    ["week", "2026-06-14", { view: "week", monday: "2026-06-08" }],
    ["week", "2026-06-15", { view: "main" }],
    ["week", "2026-06-21", { view: "main" }],
    ["week", "2026-06-22", { view: "week", monday: "2026-06-22" }],
    ["month", "2026-05-31", { view: "month", month: "2026-05" }],
    ["month", "2026-06-01", { view: "main" }],
    ["month", "2026-06-30", { view: "main" }],
    ["month", "2026-07-01", { view: "month", month: "2026-07" }],
  ] as const)("the %s of %s", (kind, date, route) => {
    expect(routeOfShown({ kind, date }, TODAY)).toEqual(route);
  });
});

describe("C17 the period of an address — equivalence partitioning", () => {
  it.each<[Route, ReturnType<typeof shownOf>]>([
    [{ view: "main" }, { kind: "month", date: TODAY }],
    [
      { view: "day", date: "2026-07-02" },
      { kind: "day", date: "2026-07-02" },
    ],
    [
      { view: "week", monday: "2026-07-06" },
      { kind: "week", date: "2026-07-06" },
    ],
    [
      { view: "month", month: "2026-07" },
      { kind: "month", date: "2026-07-01" },
    ],
    [{ view: "groups" }, null],
    [{ view: "lesson", id: "a" }, null],
  ])("%j, with the month as the view used last", (route, shown) => {
    expect(shownOf(route, "month", TODAY)).toEqual(shown);
  });
});
