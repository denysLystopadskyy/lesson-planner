import { isTimeZone } from "./changes.ts";
import type { DateKey, TimeKey } from "./types.ts";

/**
 * Dates and moments in a time zone (batch 8.8a). `todayIn` is from batch 8.7
 * and moved here from `app/src/lesson-times.ts`, because the rules in
 * `lesson-life.ts` need it.
 *
 * The caller passes the moment, so nothing here reads the clock.
 */

/**
 * The date in a time zone at a moment: "today" when the moment is now.
 *
 * The server's list of zones and this browser's can differ, and `Intl` throws
 * for a name it does not have. The date is then the one on the device, which
 * is what the planner showed before batch 8.7 (`unknownZoneNote`).
 */
export const todayIn = (now: Date, timeZone: string): DateKey => {
  const parts = new Intl.DateTimeFormat("en-US", {
    ...(isTimeZone(timeZone) && { timeZone }),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((entry) => entry.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
};

/** The moment of a local date and time in a zone, or `null`. */
export const momentIn = (
  _date: DateKey,
  _time: TimeKey,
  _timeZone: string,
): Date | null => {
  throw new Error("not implemented");
};
