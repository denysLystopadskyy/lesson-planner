import {
  addDays,
  daysBetween,
  todayIn,
  type Weekday,
  weekdayOn,
} from "./clock.ts";
import { isRealDate } from "./convert.ts";
import {
  applyAction,
  hasUsualTime,
  isDayTaken,
  isLateCancel,
  type LessonAction,
  type LifePlanner,
  type Refusal,
  usualTimeOn,
} from "./lesson-life.ts";
import type { DateKey, GroupItem, Id, LessonItem, TimeKey } from "./types.ts";

/**
 * This lesson, or this and all later ones (batch 8.12): a new weekday, a new
 * time, and Remove. The rules are "Part 1" of the design of 2027-01-02. The
 * builder's calls are on docs/plan/p8-12-later-lessons.md.
 *
 * **No screen uses them yet.** The screens are batch 8.13 (issue #200).
 *
 * "Later lessons" are worked out and never stored (DM-52). A schedule change
 * gives the same lesson a new day, and a lesson that is called off gives the
 * group a new lesson (DM-51).
 *
 * Everything is a plain function of its arguments: the caller passes the
 * moment, and nothing is changed in place. So **Undo** is the planner of before.
 */

/** Her answer to "who wanted the new day?", for a picked lesson that is late. */
export type LateAnswer =
  /** "I did": called off by her, late. 1 free lesson is owed. */
  | "teacher"
  /** The participants, and the lesson counts as completed on its old day. */
  | "count-as-completed"
  /** The participants, and it is held on the new day. No free lesson. */
  | "move-anyway"
  /** Agreed 24 hours before or earlier: it changes like the others. */
  | "agreed-in-time";

export type NewSchedule = {
  /** The new day of the picked lesson. Its own day means: only a new time. */
  to: DateKey;
  /** The start time of the picked lesson after the change. */
  startTime: TimeKey | null;
  /** `null` when the picked lesson is not late. */
  late: LateAnswer | null;
  /** The id of the lesson that a late move makes. */
  newId: Id;
};

/** One lesson; this and the later ones of its weekday; or of every weekday. */
export type RemoveScope = "lesson" | "weekday" | "group";

/** Why a step is refused. The words for the screen belong to batch 8.13. */
export type LaterRefusal =
  | Refusal
  /** A called-off lesson points to it, or it is a free lesson. */
  | "placed-by-hand"
  | "past-day"
  /** No later lesson is planned, and the weekday is no usual day. */
  | "nothing-later"
  | "no-change"
  | "more-than-6-days"
  | "before-today"
  /** The group already meets on the new weekday. */
  | "already-a-usual-day"
  /** "All later" cannot take a start time away. */
  | "needs-a-time"
  /** The picked lesson is late, or may be late: she must say who. */
  | "late-answer-missing"
  /** It is not late, or only the time changes: nobody is asked. */
  | "late-answer-not-needed"
  /** Remove never takes a late lesson: she cancels it. */
  | "late"
  /** Today or tomorrow with no start time: the app cannot know. */
  | "maybe-late"
  | "nothing-to-remove";

export type Slot = { localDate: DateKey; startTime: TimeKey | null };

export type WhyItStays =
  | "given"
  /** It waits, was moved, was counted as completed, or is no longer owed. */
  | "called-off"
  | "placed-by-hand"
  /** The group has an active lesson on its new day. */
  | "day-taken"
  /** Only the time changes, and this one has a time of its own. */
  | "own-time"
  /** Only the time changes, and this one starts then already. */
  | "has-this-time"
  | "late"
  | "maybe-late";

/** What happens to one lesson, for the list that she sees before the step. */
export type LessonLine = { lessonId: Id; from: Slot } & (
  | { what: "moves"; to: Slot }
  | { what: "gets-new-time"; to: Slot }
  /** The late picked lesson. `newId` is the lesson on the new day. */
  | { what: "is-called-off"; to: Slot; newId: Id }
  | { what: "is-counted-as-completed" }
  | { what: "goes" }
  | { what: "stays"; why: WhyItStays }
);

export type LaterResult =
  | {
      ok: true;
      /** All groups and all lessons after the step: one edit. */
      groups: GroupItem[];
      lessons: LessonItem[];
      lines: LessonLine[];
    }
  | { ok: false; reason: LaterRefusal };

export type LaterLessons =
  { ok: true; lessons: LessonItem[] } | { ok: false; reason: LaterRefusal };

/** More is not a new weekday: then only the picked lesson can move. */
const MAX_DAYS = 6;

const refuse = (reason: LaterRefusal): { ok: false; reason: LaterRefusal } => ({
  ok: false,
  reason,
});

/** A new day of a called-off lesson, or a free lesson. */
const isPlacedByHand = (
  lessons: readonly LessonItem[],
  lesson: LessonItem,
): boolean =>
  lesson.freeFor !== undefined ||
  lessons.some((entry) => entry.movedTo === lesson.id);

/** Can a planned lesson of a group be picked? All three functions ask this. */
const pickedOf = (
  { groups, lessons }: LifePlanner,
  pickedId: Id,
):
  | { ok: true; picked: LessonItem; group: GroupItem }
  | { ok: false; reason: LaterRefusal } => {
  const picked = lessons.find((lesson) => lesson.id === pickedId);
  if (picked === undefined) return refuse("unknown-lesson");
  const group = groups.find((entry) => entry.id === picked.groupId);
  if (group === undefined) return refuse("unknown-group");
  if (picked.status !== "planned") return refuse("not-from-here");
  if (isPlacedByHand(lessons, picked)) return refuse("placed-by-hand");
  return { ok: true, picked, group };
};

const byDay = (a: LessonItem, b: LessonItem): number =>
  a.localDate.localeCompare(b.localDate);

/**
 * The later lessons of the picked one (DM-52): the same group and weekday, on a
 * later day, planned, and not placed by hand. Or why the choice "this and all
 * later" is not there. It is there without a later lesson when the weekday is a
 * usual day: then it changes the picked lesson and the usual day.
 */
export const laterLessonsOf = (
  planner: LifePlanner,
  pickedId: Id,
  now: Date,
): LaterLessons => {
  const found = pickedOf(planner, pickedId);
  if (!found.ok) return found;
  const { picked, group } = found;
  if (picked.localDate < todayIn(now, planner.timeZone)) {
    return refuse("past-day");
  }
  const weekday = weekdayOn(picked.localDate);
  const lessons = planner.lessons
    .filter(
      (lesson) =>
        lesson.groupId === picked.groupId &&
        lesson.localDate > picked.localDate &&
        weekdayOn(lesson.localDate) === weekday &&
        lesson.status === "planned" &&
        !isPlacedByHand(planner.lessons, lesson),
    )
    .sort(byDay);
  return lessons.length === 0 && group.usualTimes[weekday] === undefined
    ? refuse("nothing-later")
    : { ok: true, lessons };
};

/**
 * Does a planned lesson start in less than 24 hours, or has it begun? "maybe":
 * it is today or tomorrow, and the app cannot know the hour. Today is the day in
 * the zone of the account.
 */
const lateness = (
  { timeZone }: LifePlanner,
  lesson: LessonItem,
  now: Date,
): "late" | "maybe-late" | null => {
  const isLate = isLateCancel(lesson, now);
  if (isLate !== null) return isLate ? "late" : null;
  const today = todayIn(now, timeZone);
  if (lesson.localDate < today) return "late";
  return lesson.localDate <= addDays(today, 1) ? "maybe-late" : null;
};

const slotOf = ({ localDate, startTime }: LessonItem): Slot => ({
  localDate,
  startTime,
});

const stays = (lesson: LessonItem, why: WhyItStays): LessonLine => ({
  lessonId: lesson.id,
  from: slotOf(lesson),
  what: "stays",
  why,
});

/** Why a lesson is never changed by a step on all later ones, or `null`. */
const fixedBy = (
  lessons: readonly LessonItem[],
  lesson: LessonItem,
): WhyItStays | null => {
  if (lesson.status === "completed") return "given";
  if (lesson.status !== "planned") return "called-off";
  return isPlacedByHand(lessons, lesson) ? "placed-by-hand" : null;
};

/** The picked lesson, and every lesson of the group from its day on. */
const fromPicked = (
  { lessons }: LifePlanner,
  picked: LessonItem,
  weekdayOnly: boolean,
): LessonItem[] => [
  picked,
  ...lessons
    .filter(
      (lesson) =>
        lesson !== picked &&
        lesson.groupId === picked.groupId &&
        lesson.localDate >= picked.localDate &&
        (!weekdayOnly ||
          weekdayOn(lesson.localDate) === weekdayOn(picked.localDate)),
    )
    .sort(byDay),
];

const withoutUsualDay = (group: GroupItem, weekday: Weekday): GroupItem => ({
  ...group,
  usualTimes: Object.fromEntries(
    Object.entries(group.usualTimes).filter(([day]) => day !== weekday),
  ),
});

/**
 * The usual times after a schedule change. The usual time goes with the day. A
 * weekday that is no usual day stays none, and so does the new one.
 */
const movedUsualTimes = (
  group: GroupItem,
  from: DateKey,
  to: DateKey,
  newTime: TimeKey | null,
): GroupItem => {
  const usual = usualTimeOn(group, from);
  if (usual === null) return group;
  return {
    ...group,
    usualTimes: {
      ...withoutUsualDay(group, weekdayOn(from)).usualTimes,
      [weekdayOn(to)]: newTime ?? usual,
    },
  };
};

/** The step of the cancel rule for her answer about a late lesson. */
const stepFor = (
  late: Exclude<LateAnswer, "agreed-in-time">,
  { to, startTime, newId }: NewSchedule,
): LessonAction =>
  late === "count-as-completed"
    ? { type: "countAsCompleted" }
    : {
        type: "callOff",
        who: late === "teacher" ? "teacher" : "participants",
        late: true,
        newDay: { to, startTime, newId },
      };

/**
 * This lesson and all later ones get another weekday, another time, or both.
 *
 * - **The same lessons, on new days** (DM-51). Each one keeps its id and its
 *   charged month, so no payment message changes, and nothing is owed.
 * - **The later ones follow her change, and not her values.** They move by the
 *   same number of days. Only a lesson with the usual time, or with none, takes a
 *   new time. She changed the time when `startTime` is not the one that the
 *   picked lesson has.
 * - **A late picked lesson follows the cancel rule,** with her answer. Without an
 *   answer the step is refused, and never taken as "in time".
 *
 * Never use `withGroupTimes` for this: it changes the lessons from today on,
 * also those before the picked one.
 */
export const changeSchedule = (
  planner: LifePlanner,
  pickedId: Id,
  change: NewSchedule,
  now: Date,
): LaterResult => {
  const later = laterLessonsOf(planner, pickedId, now);
  if (!later.ok) return later;
  const found = pickedOf(planner, pickedId);
  if (!found.ok) return found;
  const { picked, group } = found;
  const { to, startTime, late } = change;

  if (!isRealDate(to)) return refuse("not-a-date");
  const days = daysBetween(picked.localDate, to);
  if (Math.abs(days) > MAX_DAYS) return refuse("more-than-6-days");
  if (to < todayIn(now, planner.timeZone)) return refuse("before-today");
  const timeChanges = startTime !== picked.startTime;
  if (days === 0 && !timeChanges) return refuse("no-change");
  if (days !== 0 && usualTimeOn(group, to) !== null) {
    return refuse("already-a-usual-day");
  }
  if (timeChanges && startTime === null) return refuse("needs-a-time");
  if (timeChanges && !hasUsualTime(group)) return refuse("no-usual-time");

  const isAsked = days !== 0 && lateness(planner, picked, now) !== null;
  if (isAsked && late === null) return refuse("late-answer-missing");
  if (!isAsked && late !== null) return refuse("late-answer-not-needed");

  const usual = usualTimeOn(group, picked.localDate);
  const isLater = new Set(later.lessons.map((lesson) => lesson.id));
  const isTaken = (lesson: LessonItem, on: DateKey): boolean =>
    isDayTaken(planner.lessons, group.id, on, lesson.id);

  /** What happens to a lesson that is not the picked one. */
  const lineFor = (lesson: LessonItem): LessonLine => {
    const from = slotOf(lesson);
    const fixed = isLater.has(lesson.id)
      ? null
      : fixedBy(planner.lessons, lesson);
    if (fixed !== null) return stays(lesson, fixed);
    const follows =
      timeChanges && (lesson.startTime === null || lesson.startTime === usual);
    const next: Slot = {
      localDate: addDays(lesson.localDate, days),
      startTime: follows ? startTime : lesson.startTime,
    };
    if (days !== 0) {
      return isTaken(lesson, next.localDate)
        ? stays(lesson, "day-taken")
        : { lessonId: lesson.id, from, what: "moves", to: next };
    }
    if (lesson.startTime === startTime) return stays(lesson, "has-this-time");
    return follows
      ? { lessonId: lesson.id, from, what: "gets-new-time", to: next }
      : stays(lesson, "own-time");
  };

  const base = { lessonId: picked.id, from: slotOf(picked) };
  const target: Slot = { localDate: to, startTime };
  let lessons = planner.lessons;
  let first: LessonLine;
  if (late !== null && late !== "agreed-in-time") {
    const result = applyAction(planner, picked.id, stepFor(late, change), now);
    if (!result.ok) return result;
    lessons = result.lessons;
    first =
      late === "count-as-completed"
        ? { ...base, what: "is-counted-as-completed" }
        : { ...base, what: "is-called-off", to: target, newId: change.newId };
  } else {
    if (isTaken(picked, to)) return refuse("day-taken");
    first = {
      ...base,
      what: days === 0 ? "gets-new-time" : "moves",
      to: target,
    };
  }

  const [, ...others] = fromPicked(planner, picked, true);
  const lines = [first, ...others.map(lineFor)];
  const next = new Map(
    lines.flatMap((line) =>
      line.what === "moves" || line.what === "gets-new-time"
        ? [[line.lessonId, line.to]]
        : [],
    ),
  );
  const nextGroup = movedUsualTimes(
    group,
    picked.localDate,
    to,
    timeChanges ? startTime : null,
  );
  return {
    ok: true,
    groups: planner.groups.map((entry) =>
      entry === group ? nextGroup : entry,
    ),
    lessons: lessons.map((lesson) => {
      const slot = next.get(lesson.id);
      return slot === undefined ? lesson : { ...lesson, ...slot };
    }),
    lines,
  };
};

/**
 * Takes planned lessons out of the plan: the picked one, or also the later ones
 * of its weekday, or every later one of the group. This is planning, so their
 * months cost less, and nothing is owed.
 *
 * **It never takes a late lesson, whatever she chose and whatever its weekday:**
 * else a late cancel could be hidden as planning. Nor one that is placed by hand:
 * it is owed. With "weekday" the usual day goes too, also when the picked lesson
 * stays because it is late.
 */
export const removeLater = (
  planner: LifePlanner,
  pickedId: Id,
  scope: RemoveScope,
  now: Date,
): LaterResult => {
  const found = pickedOf(planner, pickedId);
  if (!found.ok) return found;
  const { picked, group } = found;
  if (scope === "lesson") {
    const why = lateness(planner, picked, now);
    if (why !== null) return refuse(why);
  } else {
    const later = laterLessonsOf(planner, pickedId, now);
    // "All of the group" needs no later lesson of the same weekday.
    if (!later.ok && !(scope === "group" && later.reason === "nothing-later")) {
      return later;
    }
  }

  const reached =
    scope === "lesson"
      ? [picked]
      : fromPicked(planner, picked, scope === "weekday");
  const lines = reached.map((lesson): LessonLine => {
    const why =
      fixedBy(planner.lessons, lesson) ?? lateness(planner, lesson, now);
    return why === null
      ? { lessonId: lesson.id, from: slotOf(lesson), what: "goes" }
      : stays(lesson, why);
  });
  const gone = new Set(
    lines.filter(({ what }) => what === "goes").map((line) => line.lessonId),
  );
  const weekday = weekdayOn(picked.localDate);
  const usualDayGoes =
    scope === "weekday" && group.usualTimes[weekday] !== undefined;
  if (gone.size === 0 && !usualDayGoes) return refuse("nothing-to-remove");

  return {
    ok: true,
    groups: planner.groups.map((entry) =>
      entry === group && usualDayGoes ? withoutUsualDay(group, weekday) : entry,
    ),
    lessons: planner.lessons.filter((lesson) => !gone.has(lesson.id)),
    lines,
  };
};
