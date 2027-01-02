import {
  daysInMonth,
  isoDate,
  isSupportedYear,
  monthKeyOf,
  monthOf,
} from "./schedule";
import type { DateKey, MonthKey } from "./types";

/**
 * The month of the page Groups (batch 10.3): one month for all rows, for the
 * payment messages.
 *
 * `today` is the date in the time zone of the account (`todayIn`). Nothing
 * here reads a clock.
 */

/** She sends a message before its month starts, so the end of a month is for the next one. */
const LAST_DAYS = 10;

const firstDayOf = (month: MonthKey): DateKey => `${month}-01`;

/** The month before or after. It stays in the years that the calendar knows. */
export const monthBeside = (month: MonthKey, step: -1 | 1): MonthKey => {
  const { year, monthIndex } = monthOf(firstDayOf(month));
  const months = year * 12 + monthIndex + step;
  const nextYear = Math.floor(months / 12);
  return isSupportedYear(nextYear)
    ? monthKeyOf(isoDate(nextYear, months % 12, 1))
    : month;
};

/** The current month, and in its last ten days the next one. */
export const openingMonth = (today: DateKey): MonthKey => {
  const { year, monthIndex } = monthOf(today);
  const day = Number(today.slice(8));
  const month = monthKeyOf(today);
  return day > daysInMonth(year, monthIndex) - LAST_DAYS
    ? monthBeside(month, 1)
    : month;
};

/** The small words under the month, so that she sees when it is not this one. */
export const monthNote = (month: MonthKey, today: DateKey): string => {
  const current = monthKeyOf(today);
  if (month === current) return "this month";
  if (month === monthBeside(current, 1)) return "next month";
  if (month === monthBeside(current, -1)) return "last month";
  return "";
};
