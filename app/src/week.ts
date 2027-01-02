import type { GroupItem, LessonItem } from "../../shared/planner/types";
import type { DateKey } from "./types";

/**
 * A date in words, and whether a date or a lesson can be used. Dates are
 * "YYYY-MM-DD" keys. The days of a period are `periodOf`'s, and its words are
 * in `period.ts`.
 *
 * All calculation uses `Date.UTC` and whole days. UTC has no clock changes,
 * so a day can never be skipped or repeated. Nothing here reads a clock:
 * "today" is `todayIn` in `lesson-times.ts`, in the zone of the account.
 */

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const monthName = (month: number): string => MONTHS[month - 1] ?? "";

const pad = (n: number): string => String(n).padStart(2, "0");

const parts = (date: DateKey): [number, number, number] => {
  const [y = 0, m = 0, d = 0] = date.split("-").map(Number);
  return [y, m, d];
};

const toUtc = (date: DateKey): Date => {
  const [y, m, d] = parts(date);
  return new Date(Date.UTC(y, m - 1, d));
};

const keyOfUtc = (utc: Date): DateKey =>
  `${String(utc.getUTCFullYear())}-${pad(utc.getUTCMonth() + 1)}-${pad(utc.getUTCDate())}`;

/** True for the exact shape YYYY-MM-DD, a real date, in the years 2000 to 2100. */
export const isRealDate = (text: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const [y] = parts(text);
  return y >= 2000 && y <= 2100 && keyOfUtc(toUtc(text)) === text;
};

/** For example "Mon 15 Jun". */
export const dayLabel = (date: DateKey): string => {
  const [, m, d] = parts(date);
  return `${WEEKDAYS[toUtc(date).getUTCDay()] ?? ""} ${String(d)} ${monthName(m)}`;
};

/**
 * Whether she can change the time of this one lesson: it is planned, and its
 * group has a usual time. A group with none gets its times in the group editor
 * first (batch 8.7, the approved design), so the calendar never invites her to
 * start with a single lesson.
 */
export const canChangeTime = (
  lesson: Pick<LessonItem, "status">,
  group: Pick<GroupItem, "usualTimes"> | undefined,
): boolean =>
  lesson.status === "planned" &&
  group !== undefined &&
  Object.keys(group.usualTimes).length > 0;
