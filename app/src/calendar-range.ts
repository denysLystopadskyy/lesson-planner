import type { Period } from "../../shared/planner/amounts.ts";
import { todayIn } from "../../shared/planner/clock.ts";

/** The range of a view as the calendar library gives it. */
export type CalendarRange = {
  currentStart: Date;
  /** The first moment after the range: it does not belong to it. */
  currentEnd: Date;
};

/**
 * The days that the calendar library shows, in the time zone of the account
 * (batch 10.4, docs/research/rp18-calendar-library.md).
 *
 * **The title and the money never come from here.** They come from the view and
 * the date that the app keeps, through `periodOf`. This function is for checking
 * that the library shows the same days.
 */
export const periodOfRange = (
  { currentStart, currentEnd }: CalendarRange,
  timeZone: string,
): Period => ({
  first: todayIn(currentStart, timeZone),
  last: todayIn(new Date(currentEnd.getTime() - 1), timeZone),
});
