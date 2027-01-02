import { sameValue } from "../../shared/planner/changes.ts";
import type { GroupItem, LessonItem } from "../../shared/planner/types";
import { usualTimeOn, type Weekday, weekdayOn, WEEKDAYS } from "./lesson-times";

/**
 * What else goes back when she chooses "Use the saved version" (batch 8.8a:
 * DEF-052 to DEF-055, DEF-071, DEF-078). The rules and the reasons are on
 * docs/plan/p8-08a-lesson-rules.md, 'Use the saved version on a whole unit'.
 *
 * A conflict names one item, but one edit of hers can change several: a move
 * and its undo change two lessons, a new usual time changes the group and the
 * lessons that follow it, and a schedule change (batch 8.12) gives the lessons
 * and the usual times of a group another weekday. These functions find the rest
 * of such an edit.
 * An unsaved change that is not part of it stays on the screen.
 */

type Lessons = Map<string, LessonItem>;

const byId = (lessons: readonly LessonItem[]): Lessons =>
  new Map(lessons.map((lesson) => [lesson.id, lesson]));

const isActive = (lesson: LessonItem): boolean =>
  lesson.status === "planned" || lesson.status === "completed";

const sameDay = (a: LessonItem, b: LessonItem): boolean =>
  a.groupId === b.groupId && a.localDate === b.localDate;

/**
 * The lessons of the screen after her changes to the `dropped` ones went.
 *
 * Each dropped lesson takes its saved value, or goes when it was never saved.
 * `settle` then looks at everything that touches it, and what no longer fits
 * is dropped or cut in the same way, until all fits. It ends, because a
 * lesson that has its saved value is never changed again, and a new one can
 * only be cut once and then go.
 *
 * `saved` must already hold what the conflicts said the server has.
 */
export const withoutDropped = (
  mine: readonly LessonItem[],
  saved: ReadonlyMap<string, LessonItem>,
  dropped: readonly string[],
): LessonItem[] => {
  const before = byId(mine);
  const screen = byId(mine);
  const toSettle: string[] = [];

  const isSaved = (lesson: LessonItem): boolean =>
    sameValue(lesson, saved.get(lesson.id));

  /** Her change to a lesson goes. */
  const drop = (id: string): void => {
    const value = saved.get(id);
    if (value === undefined) screen.delete(id);
    else screen.set(id, value);
    toSettle.push(id);
  };

  /** Her move of this lesson has no target any more. */
  const cut = (lesson: LessonItem): void => {
    if (isSaved(lesson)) return;
    if (saved.has(lesson.id)) {
      drop(lesson.id);
      return;
    }
    screen.set(lesson.id, { ...lesson, status: "planned", movedTo: null });
    toSettle.push(lesson.id);
  };

  const movesTo = (id: string): LessonItem[] =>
    [...screen.values()].filter((lesson) => lesson.movedTo === id);

  const settle = (id: string): void => {
    const now = screen.get(id);

    // Its saved move needs its target, for itself alone.
    const target = now?.movedTo ?? null;
    if (target !== null) {
      if (!screen.has(target) && saved.has(target)) drop(target);
      for (const other of movesTo(target)) if (other.id !== id) cut(other);
    }

    // A saved lesson that had moved to it is moved again: one lesson, not two.
    if (now !== undefined) {
      for (const source of saved.values()) {
        if (source.movedTo === id && screen.get(source.id)?.movedTo !== id) {
          drop(source.id);
        }
      }
    }

    // The new lesson that her dropped move made goes with it. After "keep
    // mine" on a taken day that is the other device's lesson with her values:
    // it takes its own back.
    const made = screen.get(before.get(id)?.movedTo ?? "");
    if (
      made !== undefined &&
      made.id !== target &&
      !isSaved(made) &&
      movesTo(made.id).length === 0
    ) {
      drop(made.id);
    }

    // A move of hers to a lesson that is gone.
    if (now === undefined) movesTo(id).forEach(cut);

    // One active lesson for each group and day: the saved one stays.
    if (now !== undefined && isActive(now)) {
      for (const other of [...screen.values()]) {
        if (other.id === id || !isActive(other) || !sameDay(other, now)) {
          continue;
        }
        if (!isSaved(now)) {
          drop(id);
          return;
        }
        if (!isSaved(other)) drop(other.id);
      }
    }
  };

  dropped.forEach(drop);
  for (let id = toSettle.shift(); id !== undefined; id = toSettle.shift()) {
    settle(id);
  }
  return [...screen.values()];
};

/**
 * The lessons of a group after her change to the group went (DEF-071).
 *
 * `was` is the group as she had loaded it, `mine` as she changed it, and `now`
 * as the server holds it. A saved lesson goes back when it has the usual time
 * or length that **her change** gave it; a time she set by hand stays. A
 * lesson that was never saved follows the group to `now`, as it does after any
 * other change of a usual value (DM-33).
 *
 * A time set by hand that equals her new usual time goes back too: the two
 * look the same.
 */
export const withoutFollowed = (
  lessons: readonly LessonItem[],
  saved: ReadonlyMap<string, LessonItem>,
  was: GroupItem,
  mine: GroupItem,
  now: GroupItem,
): LessonItem[] =>
  lessons.map((lesson) => {
    if (lesson.groupId !== now.id) return lesson;
    const on = lesson.localDate;
    const stored = saved.get(lesson.id);
    const hasMyTime = lesson.startTime === usualTimeOn(mine, on);
    const hasMyLength = lesson.minutes === mine.usualMinutes;
    if (stored === undefined) {
      return {
        ...lesson,
        startTime: hasMyTime ? usualTimeOn(now, on) : lesson.startTime,
        minutes: hasMyLength ? now.usualMinutes : lesson.minutes,
      };
    }
    const timeChanged = usualTimeOn(was, on) !== usualTimeOn(mine, on);
    const lengthChanged = was.usualMinutes !== mine.usualMinutes;
    return {
      ...lesson,
      startTime: hasMyTime && timeChanged ? stored.startTime : lesson.startTime,
      minutes: hasMyLength && lengthChanged ? stored.minutes : lesson.minutes,
    };
  });

/** What her unsaved schedule changes of one group did (batch 8.12). */
export type ScheduleChange = {
  /** The saved lessons that leave their day by it. */
  lessons: string[];
  /** The new lesson that a late first lesson was moved to. */
  targets: string[];
  /** The old and the new weekdays. */
  weekdays: Weekday[];
};

/**
 * Her unsaved schedule changes of a group: `was` is the group as she had loaded
 * it, and `mine` as she changed it.
 *
 * **Only a schedule change gives a saved lesson another day** (DM-51), so a
 * lesson that has one is part of it. A late first lesson is moved instead: it is
 * part of it when its new lesson was never saved and it goes from and to the
 * same weekdays as the others, or as the usual time. Any other move is an edit
 * of its own.
 *
 * Two halves leave no trace and are not found (DEF-100): a lesson that was never
 * saved, and a late first lesson that she counted as completed.
 */
export const scheduleChangeOf = (
  lessons: readonly LessonItem[],
  saved: ReadonlyMap<string, LessonItem>,
  was: GroupItem,
  mine: GroupItem,
): ScheduleChange => {
  const screen = byId(lessons);
  const kept: string[] = [];
  const late: { id: string; target: string; pair: [Weekday, Weekday] }[] = [];
  const pairs: [Weekday, Weekday][] = WEEKDAYS.filter(
    (day) => was.usualTimes[day] !== undefined && !mine.usualTimes[day],
  ).flatMap((from) =>
    WEEKDAYS.filter(
      (day) => was.usualTimes[day] === undefined && mine.usualTimes[day],
    ).map((to): [Weekday, Weekday] => [from, to]),
  );
  for (const lesson of lessons) {
    const stored = saved.get(lesson.id);
    if (stored === undefined || lesson.groupId !== mine.id) continue;
    const from = weekdayOn(stored.localDate);
    if (lesson.localDate !== stored.localDate) {
      kept.push(lesson.id);
      pairs.push([from, weekdayOn(lesson.localDate)]);
      continue;
    }
    const target = screen.get(lesson.movedTo ?? "");
    if (
      stored.status === "planned" &&
      target !== undefined &&
      !saved.has(target.id)
    ) {
      const pair: [Weekday, Weekday] = [from, weekdayOn(target.localDate)];
      late.push({ id: lesson.id, target: target.id, pair });
    }
  }
  const found = late.filter(({ pair }) =>
    pairs.some(([from, to]) => from === pair[0] && to === pair[1]),
  );
  return {
    lessons: [...kept, ...found.map(({ id }) => id)],
    targets: found.map(({ target }) => target),
    weekdays: [...new Set(pairs.flat())],
  };
};

/** Her group with the usual times of these weekdays as they were loaded. */
export const withUsualTimesOf = (
  mine: GroupItem,
  was: GroupItem,
  weekdays: readonly Weekday[],
): GroupItem => ({
  ...mine,
  usualTimes: Object.fromEntries(
    WEEKDAYS.flatMap((day) => {
      const time = (weekdays.includes(day) ? was : mine).usualTimes[day];
      return time === undefined ? [] : [[day, time]];
    }),
  ),
});

/**
 * The lessons after her change of the account's time zone went (DEF-071). A
 * lesson gets a zone only from the account, so a saved one takes back its own
 * and a new one takes the saved zone. No two zone names are compared.
 */
export const withoutZone = (
  lessons: readonly LessonItem[],
  saved: ReadonlyMap<string, LessonItem>,
  timeZone: string,
): LessonItem[] =>
  lessons.map((lesson) => ({
    ...lesson,
    timeZone: saved.get(lesson.id)?.timeZone ?? timeZone,
  }));
