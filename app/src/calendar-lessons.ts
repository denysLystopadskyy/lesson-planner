import type { PeriodKind } from "../../shared/planner/amounts.ts";
import { isTimeZone } from "../../shared/planner/changes.ts";
import { withSigns } from "../../shared/planner/group-signs.ts";
import type { Id, LessonItem, TimeKey } from "../../shared/planner/types";
import type { PlannerItems } from "./planner-sync";
import type { DateKey } from "./types";

/**
 * What the calendar draws (batch 10.4), for the library and for our own lists
 * on a phone. Every lesson is here, in every state, on its own day: the money
 * counts some lessons that did not take place, and it must fit what she sees.
 */

export type CalendarLesson = {
  id: Id;
  date: DateKey;
  /** The start time, or `null` when the lesson has none. */
  time: TimeKey | null;
  minutes: number;
  status: LessonItem["status"];
  group: { id: Id; name: string; color: number; letters: string };
  /** The word for its state, or `null` for a planned lesson, which needs none. */
  state: string | null;
  /** What a screen reader says: the group, the time and the state. */
  name: string;
};

/**
 * The words of the design system, "Lesson". **No screen can write one of them
 * before batch 8.8b**; a backup file can hold such a lesson today. The words of
 * the actions, "moved to" and "no longer owed" among them, come with 8.8b.
 */
const stateOf = ({ status, stillPaid }: LessonItem): string | null => {
  switch (status) {
    case "planned":
      return null;
    case "completed":
      return "Given";
    case "cancelled":
      return stillPaid ? "Cancelled, still paid" : "Cancelled";
    case "postponed":
      return "Needs a new date";
    case "moved":
      return "Moved";
    case "written_off":
      return "Did not take place";
  }
};

/** Earlier first; a lesson with no time comes after those that have one. */
const byTime = (a: TimeKey | null, b: TimeKey | null): number =>
  a === b ? 0 : a === null ? 1 : b === null ? -1 : a < b ? -1 : 1;

/**
 * The lessons by date, then by time, then by name as the list of groups has it,
 * then by the place of the group. A group in `hidden` is left out.
 */
export const calendarLessons = (
  { groups, lessons }: Pick<PlannerItems, "groups" | "lessons">,
  hidden: ReadonlySet<Id>,
): CalendarLesson[] => {
  // All groups get their signs first, so hiding one changes no other.
  const groupOf = new Map(withSigns(groups).map((group) => [group.id, group]));
  return lessons
    .flatMap((lesson) => {
      const group = groupOf.get(lesson.groupId);
      if (group === undefined || hidden.has(group.id)) return [];
      const state = stateOf(lesson);
      return [
        {
          position: group.position,
          drawn: {
            id: lesson.id,
            date: lesson.localDate,
            time: lesson.startTime,
            minutes: lesson.minutes,
            status: lesson.status,
            group: {
              id: group.id,
              name: group.name,
              color: group.color,
              letters: group.letters,
            },
            state,
            name: `${group.name}, ${lesson.startTime ?? "no time"}, ${(state ?? "planned").toLowerCase()}`,
          },
        },
      ];
    })
    .sort(
      (a, b) =>
        a.drawn.date.localeCompare(b.drawn.date) ||
        byTime(a.drawn.time, b.drawn.time) ||
        a.drawn.group.name.localeCompare(b.drawn.group.name, undefined, {
          numeric: true,
          sensitivity: "base",
        }) ||
        a.position - b.position,
    )
    .map(({ drawn }) => drawn);
};

const DAY_MINUTES = 24 * 60;

const minutesOf = (time: TimeKey): number =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

const pad = (value: number): string => String(value).padStart(2, "0");

/**
 * The end of a lesson for the library, never after its own day. The library
 * draws a lesson that ends after midnight on the next day too, and so in a week
 * whose money does not count it (RP-18, limit 2).
 */
export const endOnItsDay = (time: TimeKey, minutes: number): string => {
  const end = minutesOf(time) + minutes;
  return end >= DAY_MINUTES
    ? "23:59:59"
    : `${pad(Math.floor(end / 60))}:${pad(end % 60)}:00`;
};

/** At least this many hours are drawn (call 5 of the approved demo). */
const MIN_HOURS = { day: 6, week: 9, month: 9 } as const;
/** Free hours stand before the lessons, but not before this one. */
const MORNING = 8;
/** Where the hours start when no lesson has a time. */
const EMPTY_FROM = 9;

/** The whole hours that hold every lesson, and free ones up to the minimum. */
export const hoursToDraw = (
  lessons: readonly Pick<CalendarLesson, "minutes" | "time">[],
  kind: PeriodKind,
): { from: number; to: number } => {
  const least = MIN_HOURS[kind];
  const timed = lessons.flatMap(({ time, minutes }) =>
    time === null
      ? []
      : [{ start: minutesOf(time), end: minutesOf(time) + minutes }],
  );
  if (timed.length === 0) return { from: EMPTY_FROM, to: EMPTY_FROM + least };
  const first = Math.floor(Math.min(...timed.map(({ start }) => start)) / 60);
  const last = Math.min(
    24,
    Math.ceil(Math.max(...timed.map(({ end }) => end)) / 60),
  );
  const from = Math.min(first, Math.max(MORNING, last - least));
  const to = Math.min(24, Math.max(last, from + least));
  return { from: Math.min(from, Math.max(0, to - least)), to };
};

/**
 * The date and the time in the zone of the account, "2026-06-15T14:20:00", for
 * the line of "now". A zone that this browser does not know gives the time of
 * the device, as `todayIn` does.
 */
export const nowIn = (now: Date, timeZone: string): string =>
  new Intl.DateTimeFormat("sv-SE", {
    ...(isTimeZone(timeZone) && { timeZone }),
    dateStyle: "short",
    timeStyle: "medium",
  })
    .format(now)
    .replace(" ", "T");
