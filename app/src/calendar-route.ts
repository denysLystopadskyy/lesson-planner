import { periodOf, type PeriodKind } from "../../shared/planner/amounts.ts";
import { holds, type Shown } from "./period";
import { MAIN, type Route } from "./route";
import { monthKeyOf } from "./schedule";
import type { DateKey } from "./types";

/**
 * The address of a period, and the period of an address (batch 10.4).
 *
 * **The period that has today in it is the main page, `#/`.** So it moves on at
 * midnight, however she came to it (DEF-036), and **Today** there adds no entry
 * to the history (DEF-038). `#/` shows the view that she used last.
 */

/** The address of a day, a week or a month, or `null` for any other page. */
export const shownOf = (
  route: Route,
  view: PeriodKind,
  today: DateKey,
): Shown | null => {
  switch (route.view) {
    case "main":
      return { kind: view, date: today };
    case "day":
      return { kind: "day", date: route.date };
    case "week":
      return { kind: "week", date: route.monday };
    case "month":
      return { kind: "month", date: `${route.month}-01` };
    default:
      return null;
  }
};

export const routeOfShown = ({ kind, date }: Shown, today: DateKey): Route => {
  const period = periodOf(kind, date);
  if (holds(period, today)) return MAIN;
  switch (kind) {
    case "day":
      return { view: "day", date };
    case "week":
      return { view: "week", monday: period.first };
    case "month":
      return { view: "month", month: monthKeyOf(date) };
  }
};
