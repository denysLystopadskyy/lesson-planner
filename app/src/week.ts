import type { DateKey, Group } from "./types";

/**
 * Week arithmetic for the week schedule.
 *
 * A week runs from Monday to Sunday. Dates are "YYYY-MM-DD" keys.
 *
 * All calculation uses `Date.UTC` and whole days. UTC has no clock changes,
 * so a day can never be skipped or repeated. Only `dateKeyOf` reads local
 * time, because "today" is the date on the teacher's own clock.
 */

export type WeekLesson = {
  date: DateKey;
  groupName: string;
  groupIndex: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;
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

export const addDays = (date: DateKey, days: number): DateKey =>
  keyOfUtc(new Date(toUtc(date).getTime() + days * DAY_MS));

export const mondayOf = (date: DateKey): DateKey => {
  const sinceMonday = (toUtc(date).getUTCDay() + 6) % 7;
  return addDays(date, -sinceMonday);
};

/** The local date of the browser. */
export const dateKeyOf = (now: Date): DateKey =>
  `${String(now.getFullYear())}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

/** True for the exact shape YYYY-MM-DD, a real date, in the years 2000 to 2100. */
export const isRealDate = (text: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const [y] = parts(text);
  return y >= 2000 && y <= 2100 && keyOfUtc(toUtc(text)) === text;
};

export const weekTitle = (monday: DateKey): string => {
  const [y1, m1, d1] = parts(monday);
  const [y2, m2, d2] = parts(addDays(monday, 6));
  const month1 = monthName(m1);
  const month2 = monthName(m2);
  if (y1 !== y2)
    return `${String(d1)} ${month1} ${String(y1)} – ${String(d2)} ${month2} ${String(y2)}`;
  if (m1 !== m2)
    return `${String(d1)} ${month1} – ${String(d2)} ${month2} ${String(y2)}`;
  return `${String(d1)}–${String(d2)} ${month2} ${String(y2)}`;
};

/** For example "Mon 15 Jun". */
export const dayLabel = (date: DateKey): string => {
  const [, m, d] = parts(date);
  return `${WEEKDAYS[toUtc(date).getUTCDay()] ?? ""} ${String(d)} ${monthName(m)}`;
};

/** The lessons from Monday to Sunday, by date, then by name as the group list does. */
export const lessonsInWeek = (
  groups: Group[],
  monday: DateKey,
): WeekLesson[] => {
  const sunday = addDays(monday, 6);
  const lessons: WeekLesson[] = [];
  groups.forEach((group, groupIndex) => {
    for (const date of group.dates) {
      if (date >= monday && date <= sunday) {
        lessons.push({ date, groupName: group.name, groupIndex });
      }
    }
  });
  return lessons.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.groupName.localeCompare(b.groupName, undefined, {
        numeric: true,
        sensitivity: "base",
      }) ||
      a.groupIndex - b.groupIndex,
  );
};
