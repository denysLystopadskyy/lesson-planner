import type {
  GroupItem,
  Id,
  LessonItem,
  TimeKey,
} from "../../shared/planner/types";
import type { PlannerItems } from "./planner-sync";
import type { DateKey } from "./types";

/**
 * Week arithmetic for the week schedule.
 *
 * A week runs from Monday to Sunday. Dates are "YYYY-MM-DD" keys.
 *
 * All calculation uses `Date.UTC` and whole days. UTC has no clock changes,
 * so a day can never be skipped or repeated. Nothing here reads a clock:
 * "today" is `todayIn` in `lesson-times.ts`, in the zone of the account.
 */

export type WeekLesson = {
  id: Id;
  date: DateKey;
  /** The start time, or `null` when the lesson has none. */
  time: TimeKey | null;
  groupName: string;
  /** Its time is a button (`canChangeTime`). */
  canChangeTime: boolean;
  /** The place of its group in the list. */
  position: number;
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

/** A lesson the week shows: planned or completed, as the group cards count. */
const isShown = (lesson: LessonItem): boolean =>
  lesson.status === "planned" || lesson.status === "completed";

/**
 * Whether she can change the time of this one lesson: it is planned, and its
 * group has a usual time. A group with none gets its times in the group editor
 * first (batch 8.7, the approved design), so the week never invites her to
 * start with a single lesson.
 */
export const canChangeTime = (
  lesson: Pick<LessonItem, "status">,
  group: Pick<GroupItem, "usualTimes"> | undefined,
): boolean =>
  lesson.status === "planned" &&
  group !== undefined &&
  Object.keys(group.usualTimes).length > 0;

/** Earlier first; a lesson with no time comes after those that have one. */
const byTime = (a: TimeKey | null, b: TimeKey | null): number =>
  a === b ? 0 : a === null ? 1 : b === null ? -1 : a < b ? -1 : 1;

/**
 * The lessons from Monday to Sunday: by date, then by time, then by name as
 * the group list does, then in the order of the groups.
 */
export const lessonsInWeek = (
  { groups, lessons }: Pick<PlannerItems, "groups" | "lessons">,
  monday: DateKey,
): WeekLesson[] => {
  const sunday = addDays(monday, 6);
  const groupOf = new Map(groups.map((group) => [group.id, group]));
  return lessons
    .filter(
      (lesson) =>
        isShown(lesson) &&
        lesson.localDate >= monday &&
        lesson.localDate <= sunday,
    )
    .map((lesson) => {
      const group = groupOf.get(lesson.groupId);
      return {
        id: lesson.id,
        date: lesson.localDate,
        time: lesson.startTime,
        canChangeTime: canChangeTime(lesson, group),
        groupName: group?.name ?? "",
        position: group?.position ?? 0,
      };
    })
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        byTime(a.time, b.time) ||
        a.groupName.localeCompare(b.groupName, undefined, {
          numeric: true,
          sensitivity: "base",
        }) ||
        a.position - b.position,
    );
};
