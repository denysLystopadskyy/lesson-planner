import {
  periodOf,
  type Period,
  type PeriodKind,
} from "../../shared/planner/amounts.ts";
import { addDays, daysBetween } from "../../shared/planner/clock.ts";
import { monthBeside } from "./message-month";
import { MONTH_NAMES, monthKeyOf, monthLabel, monthOf } from "./schedule";
import type { DateKey } from "./types";
import { dayLabel } from "./week";

/**
 * The period on the calendar page (batch 10.4): its words, and the way to
 * another one. **The app keeps a view and one date, and nothing else.** The
 * days come from `periodOf`, and never from the calendar library
 * (docs/research/rp18-calendar-library.md, limit 1).
 */

/** A view of the calendar and a day in it. */
export type Shown = { kind: PeriodKind; date: DateKey };

/** "15 Jun": a date without its weekday. */
const dayAndMonth = (date: DateKey): string =>
  dayLabel(date).split(" ").slice(1).join(" ");

const words = ({ kind, date }: Shown, withYear: boolean): string => {
  const year = (day: DateKey): string =>
    withYear ? ` ${day.slice(0, 4)}` : "";
  const { first, last } = periodOf(kind, date);
  switch (kind) {
    case "day":
      return `${dayLabel(first)}${year(first)}`;
    case "month":
      return withYear
        ? monthLabel(monthKeyOf(first))
        : (MONTH_NAMES[monthOf(first).monthIndex] ?? "");
    case "week": {
      if (monthKeyOf(first) === monthKeyOf(last)) {
        return `${String(Number(first.slice(8)))}–${dayAndMonth(last)}${year(last)}`;
      }
      // One year is said once, at the end.
      const firstYear =
        first.slice(0, 4) === last.slice(0, 4) ? "" : year(first);
      return `${dayAndMonth(first)}${firstYear} – ${dayAndMonth(last)}${year(last)}`;
    }
  }
};

/** "15–21 Jun 2026", "Wed 17 Jun 2026" or "June 2026": the title of the page. */
export const periodTitle = (shown: Shown): string => words(shown, true);

/** The same without the year, for the title of the money. */
export const periodName = (shown: Shown): string => words(shown, false);

/** The period before or after, by its first day. */
export const beside = ({ kind, date }: Shown, step: -1 | 1): Shown => {
  const { first } = periodOf(kind, date);
  return {
    kind,
    date:
      kind === "month"
        ? `${monthBeside(monthKeyOf(first), step)}-01`
        : addDays(first, kind === "week" ? 7 * step : step),
  };
};

/**
 * The same days in another view. It is the day of today when the period has it,
 * because that is the day she most often looks for. Else it is the first day.
 */
export const inView = (
  kind: PeriodKind,
  from: Shown,
  today: DateKey,
): Shown => {
  const period = periodOf(from.kind, from.date);
  return { kind, date: holds(period, today) ? today : period.first };
};

export const holds = ({ first, last }: Period, date: DateKey): boolean =>
  first <= date && date <= last;

export const daysOf = ({ first, last }: Period): DateKey[] =>
  Array.from({ length: daysBetween(first, last) + 1 }, (_, at) =>
    addDays(first, at),
  );
