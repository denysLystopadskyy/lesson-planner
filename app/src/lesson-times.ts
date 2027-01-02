import { isTimeZone } from "../../shared/planner/changes.ts";
import {
  todayIn,
  type Weekday,
  weekdayOn,
  WEEKDAYS,
} from "../../shared/planner/clock.ts";
import { usualTimeOn } from "../../shared/planner/lesson-life.ts";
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

/** In `shared/` because the rules of a lesson's life use them too. */
export { todayIn, type Weekday, weekdayOn, WEEKDAYS, usualTimeOn };

/** What the group editor sets on one group. */
export type GroupTimes = Pick<
  GroupItem,
  "id" | "participants" | "usualTimes" | "usualMinutes"
>;

/** What a screen that shows the zone must add when `todayIn` cannot use it. */
export const unknownZoneNote = (timeZone: string): string | null =>
  isTimeZone(timeZone)
    ? null
    : "This browser does not know this time zone, so “today” is the date on this device.";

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
