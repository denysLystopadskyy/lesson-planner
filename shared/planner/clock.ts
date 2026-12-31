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

const DAY_MS = 24 * 60 * 60 * 1000;

/** How far a zone is ahead of UTC at a moment, in milliseconds. */
const offsetAt = (moment: number, timeZone: string): number => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(new Date(moment));
  const part = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((entry) => entry.type === type)?.value);
  return (
    Date.UTC(
      part("year"),
      part("month") - 1,
      part("day"),
      part("hour"),
      part("minute"),
      part("second"),
    ) - moment
  );
};

/**
 * The moment of a local date and time in a zone, or `null` when this browser
 * does not know the zone.
 *
 * On the two days a year when the clocks change, a time can be there twice or
 * not at all. Twice: the first one. Not at all: as much later as the clocks
 * jumped, so 02:30 is 03:30. This is what `Temporal` calls "compatible";
 * use `Temporal.ZonedDateTime` here when Safari and Node have it (the batch
 * page, "Existing solutions").
 */
export const momentIn = (
  date: DateKey,
  time: TimeKey,
  timeZone: string,
): Date | null => {
  if (!isTimeZone(timeZone)) return null;
  const asUtc = Date.parse(`${date}T${time}:00.000Z`);
  // No zone is more than 14 hours from UTC, so a day before and a day after
  // are on the two sides of a change of the clocks near this time.
  const before = offsetAt(asUtc - DAY_MS, timeZone);
  const after = offsetAt(asUtc + DAY_MS, timeZone);
  const isRight = (offset: number): boolean =>
    offsetAt(asUtc - offset, timeZone) === offset;
  const offset = !isRight(before) && isRight(after) ? after : before;
  return new Date(asUtc - offset);
};
