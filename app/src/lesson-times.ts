import { isTimeZone } from "../../shared/planner/changes.ts";
import type {
  DateKey,
  GroupItem,
  LessonItem,
  TimeKey,
} from "../../shared/planner/types";
import type { PlannerItems } from "./planner-sync";

/**
 * Participants, usual times, lesson times and the time zone (batch 8.7). The
 * decision tables are on docs/plan/p8-07-lesson-times.md.
 *
 * The caller passes the moment and the zone, so nothing here reads the clock.
 * The zone of the machine is read in one case only: `todayIn`, when the
 * browser does not know the zone that it is given.
 *
 * **A local time is never turned into a moment here.** A lesson keeps its
 * date, its start time and its zone as she typed them (DM-15); only a moment
 * is turned into a date, by `Intl`. Whether a lesson has ended is a question
 * of batch 8.9.
 */

/** "1" is Monday, as in `GroupItem.usualTimes`. */
export type Weekday = keyof GroupItem["usualTimes"];

export const WEEKDAYS: readonly Weekday[] = ["1", "2", "3", "4", "5", "6", "7"];

/** What the group editor sets on one group. */
export type GroupTimes = Pick<
  GroupItem,
  "id" | "participants" | "usualTimes" | "usualMinutes"
>;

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

/** What a screen that shows the zone must add when `todayIn` cannot use it. */
export const unknownZoneNote = (timeZone: string): string | null =>
  isTimeZone(timeZone)
    ? null
    : "This browser does not know this time zone, so “today” is the date on this device.";

/** The weekday of a date. `Date.UTC` has no clock changes. */
export const weekdayOn = (date: DateKey): Weekday => {
  const [year = 0, month = 0, day = 0] = date.split("-").map(Number);
  const sinceMonday =
    (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7;
  return WEEKDAYS[sinceMonday] ?? "1";
};

/** The start time a new lesson of the group gets on a date, or none. */
export const usualTimeOn = (
  group: Pick<GroupItem, "usualTimes">,
  date: DateKey,
): TimeKey | null => group.usualTimes[weekdayOn(date)] ?? null;

const sameUsualTimes = (a: GroupTimes, b: GroupTimes): boolean =>
  WEEKDAYS.every((day) => a.usualTimes[day] === b.usualTimes[day]);

/**
 * A planned lesson from today on after its group's usual values changed: it
 * follows a value that it still has, and keeps one that she set by hand (the
 * rule of `cascadeDefaultPrice`). The time and the length are decided one by
 * one. A lesson with no time follows only when the usual time of its weekday
 * changed.
 */
const followed = (
  lesson: LessonItem,
  was: GroupTimes,
  now: GroupTimes,
): LessonItem => {
  const oldTime = usualTimeOn(was, lesson.localDate);
  const newTime = usualTimeOn(now, lesson.localDate);
  const timeFollows =
    oldTime !== newTime &&
    (lesson.startTime === null || lesson.startTime === oldTime);
  const startTime = timeFollows ? newTime : lesson.startTime;
  const minutes =
    lesson.minutes === was.usualMinutes ? now.usualMinutes : lesson.minutes;
  return startTime === lesson.startTime && minutes === lesson.minutes
    ? lesson
    : { ...lesson, startTime, minutes };
};

/**
 * The planner after the participants, usual times and usual lengths of some
 * groups were saved, with the lessons that follow them. The same items come
 * back when nothing changed, so a Save with no change is no edit.
 */
export const withGroupTimes = (
  items: PlannerItems,
  changed: readonly GroupTimes[],
  today: DateKey,
): PlannerItems => {
  const wanted = new Map(changed.map((times) => [times.id, times]));
  const changes = new Map<string, { was: GroupItem; now: GroupItem }>();
  const groups = items.groups.map((group) => {
    const times = wanted.get(group.id);
    if (
      times === undefined ||
      (times.participants === group.participants &&
        times.usualMinutes === group.usualMinutes &&
        sameUsualTimes(times, group))
    ) {
      return group;
    }
    const now: GroupItem = {
      ...group,
      participants: times.participants,
      usualTimes: times.usualTimes,
      usualMinutes: times.usualMinutes,
    };
    changes.set(group.id, { was: group, now });
    return now;
  });
  if (changes.size === 0) return items;
  const lessons = items.lessons.map((lesson) => {
    const change = changes.get(lesson.groupId);
    return change === undefined ||
      lesson.status !== "planned" ||
      lesson.localDate < today
      ? lesson
      : followed(lesson, change.was, change.now);
  });
  return { ...items, groups, lessons };
};

/**
 * The planner after one planned lesson got another start time, or none. Its
 * length stays: that belongs to the group (the owner, 2026-12-31). A later
 * change of the usual time leaves a time that differs from the old usual one.
 * A lesson with no time gets the new usual time, also when she emptied it
 * herself: the app cannot tell the two apart (`followed`). The same items come
 * back when nothing changed.
 */
export const withLessonTime = (
  items: PlannerItems,
  id: string,
  startTime: TimeKey | null,
): PlannerItems => {
  const lesson = items.lessons.find((entry) => entry.id === id);
  if (lesson?.status !== "planned" || lesson.startTime === startTime) {
    return items;
  }
  return {
    ...items,
    lessons: items.lessons.map((entry) =>
      entry === lesson ? { ...entry, startTime } : entry,
    ),
  };
};

/**
 * The planner in another time zone: its planned lessons from today on go with
 * it, and every other lesson keeps its zone (the design, "Time zone"). Today
 * is the date in the new zone, because that is now the zone of the account.
 * No start time changes: 17:00 stays 17:00.
 */
export const withTimeZone = (
  items: PlannerItems,
  timeZone: string,
  now: Date,
): PlannerItems => {
  if (timeZone === items.timeZone) return items;
  const today = todayIn(now, timeZone);
  return {
    ...items,
    timeZone,
    lessons: items.lessons.map((lesson) =>
      lesson.status === "planned" && lesson.localDate >= today
        ? { ...lesson, timeZone }
        : lesson,
    ),
  };
};
