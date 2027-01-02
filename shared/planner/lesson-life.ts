import { momentIn, todayIn, weekdayOn } from "./clock.ts";
import { isRealDate } from "./convert.ts";
import type {
  CalledOff,
  DateKey,
  GroupItem,
  Id,
  LessonItem,
  LessonStatus,
  MonthKey,
  TimeKey,
} from "./types.ts";

/**
 * The life of a lesson (batch 8.8a, and the cancel rule of batch 8.11): which
 * step is allowed from which state, and what it leaves behind. The rules are
 * "The states of one lesson" and "Undo" of the design of 2027-01-01. The
 * builder's calls are on docs/plan/p8-08a-lesson-rules.md and
 * docs/plan/p8-11-cancel-rule.md.
 *
 * **These rules run in the app only** (the owner, 2026-12-31). The app sends
 * the server lessons, not steps, and "keep mine" after a conflict may replace
 * any state by any other. The server checks the form of what it gets
 * (`changes.ts`).
 *
 * **No screen uses them yet.** The screens are batch 8.8b (issue #173).
 *
 * Everything is a plain function of its arguments: the caller passes the
 * moment, and nothing is changed in place.
 */

/** The caller passes the time: the lesson's own, or the time of a drop. */
export type NewDay = { to: DateKey; startTime: TimeKey | null; newId: Id };

export type LessonAction =
  /** The id of the new lesson is the `lessonId` of `applyAction`. */
  | { type: "add"; groupId: Id; on: DateKey; startTime: TimeKey | null }
  /** The time only: the length belongs to the group (DM-34). */
  | { type: "changeTime"; startTime: TimeKey | null }
  /** "It was given". */
  | { type: "complete" }
  /**
   * The lesson does not take place on its day. `who` takes the decision, `late`
   * is her answer to "less than 24 hours before?", and `newDay` is `null` for
   * "later". "Cancelled" and "rescheduled" are this one step.
   *
   * The participants, late, with this step is "Move it anyway".
   */
  | {
      type: "callOff";
      who: "participants" | "teacher";
      late: boolean;
      newDay: NewDay | null;
    }
  /** The participants called it off late: paid, and not given again. */
  | { type: "countAsCompleted" }
  /** A lesson that waits gets a day. */
  | ({ type: "giveDay" } & NewDay)
  /** "No longer owed", for a lesson that waits. */
  | { type: "writeOff" }
  /**
   * These three are steps on **the lesson that she called off late**: the free
   * lesson has no lesson item until it gets a day (DM-50).
   */
  | ({ type: "giveFreeLessonDay" } & NewDay)
  | { type: "writeOffFreeLesson" }
  | { type: "undoWriteOffFreeLesson" }
  | { type: "remove" }
  | { type: "undo" };

/** Why a step is refused. The words for the screen belong to batch 8.8b. */
export type Refusal =
  | "unknown-lesson"
  | "unknown-group"
  /** The life table has no such step from this state. */
  | "not-from-here"
  /** The group has an active lesson on that day. */
  | "day-taken"
  | "not-a-date"
  | "id-used"
  /** A group with no usual time gets its times first (batch 8.7). */
  | "no-usual-time"
  | "after-today"
  | "no-participants"
  /** A move can be undone only while its new lesson is planned. */
  | "new-lesson-not-planned"
  /** She did not call it off late, or its free lesson is written off. */
  | "no-free-lesson-due"
  /** Its free lesson has a lesson item: she takes that one back first. */
  | "free-lesson-exists";

export type LifePlanner = {
  /** The zone of the account: it says what "today" is. */
  timeZone: string;
  groups: readonly GroupItem[];
  lessons: readonly LessonItem[];
};

export type LifeResult =
  { ok: true; lessons: LessonItem[] } | { ok: false; reason: Refusal };

/** The steps about the free lesson ask `freeLessonRefusal`, not the state. */
type FreeLessonStep =
  "giveFreeLessonDay" | "writeOffFreeLesson" | "undoWriteOffFreeLesson";

/** The life table: the states that each other step is allowed from. */
const ALLOWED_FROM: Record<
  Exclude<LessonAction["type"], "add" | FreeLessonStep>,
  readonly LessonStatus[]
> = {
  changeTime: ["planned"],
  complete: ["planned"],
  callOff: ["planned"],
  countAsCompleted: ["planned"],
  giveDay: ["postponed"],
  writeOff: ["postponed"],
  remove: ["planned"],
  undo: ["completed", "cancelled", "postponed", "moved", "written_off"],
};

/** Nothing saved by a step that closes a lesson. */
const NOT_CLOSED = { stillPaid: false, closedAt: null, earned: null } as const;

/**
 * The lesson planned on its day, with nothing left of any step. The optional
 * fields go: one that says nothing is not there. A free lesson stays free.
 */
const plannedAgain = (lesson: LessonItem): LessonItem => {
  const next: LessonItem = {
    ...lesson,
    status: "planned",
    movedTo: null,
    ...NOT_CLOSED,
  };
  delete next.calledOff;
  delete next.freeWrittenOff;
  return next;
};

/** Is there a lesson item for the free lesson of this one, in any state? */
const hasFreeLesson = (lessons: readonly LessonItem[], id: Id): boolean =>
  lessons.some((entry) => entry.freeFor === id);

/** Why no free lesson waits for a day here, or `null` when one does. */
const freeLessonRefusal = (
  lessons: readonly LessonItem[],
  { id, calledOff, freeWrittenOff }: LessonItem,
): Refusal | null => {
  if (calledOff !== "teacher-late" || freeWrittenOff === true) {
    return "no-free-lesson-due";
  }
  return hasFreeLesson(lessons, id) ? "free-lesson-exists" : null;
};

/**
 * Is the free lesson for this one owed, with no day yet? She called the lesson
 * off late, and the free one is neither written off nor a lesson item.
 */
export const isFreeLessonWaiting = (
  lessons: readonly LessonItem[],
  lesson: LessonItem,
): boolean => freeLessonRefusal(lessons, lesson) === null;

/** The price of a month: its own, or the price of the group. */
export const monthPriceMinor = (
  group: Pick<GroupItem, "months" | "priceMinor">,
  month: MonthKey,
): number => group.months[month] ?? group.priceMinor;

/** The start time a new lesson of the group gets on a date, or none. */
export const usualTimeOn = (
  group: Pick<GroupItem, "usualTimes">,
  date: DateKey,
): TimeKey | null => group.usualTimes[weekdayOn(date)] ?? null;

const refuse = (reason: Refusal): LifeResult => ({ ok: false, reason });

export const isActive = (lesson: LessonItem): boolean =>
  lesson.status === "planned" || lesson.status === "completed";

export const hasUsualTime = (group: GroupItem): boolean =>
  Object.keys(group.usualTimes).length > 0;

/** Does the group have an active lesson on this day, besides `except`? */
export const isDayTaken = (
  lessons: readonly LessonItem[],
  groupId: Id,
  date: DateKey,
  except: Id | null = null,
): boolean =>
  lessons.some(
    (lesson) =>
      lesson.id !== except &&
      lesson.groupId === groupId &&
      lesson.localDate === date &&
      isActive(lesson),
  );

/**
 * A new planned lesson of a group, or why there can be none. It takes the
 * length of the group and the zone of the account, as every new lesson does.
 */
const newLesson = (
  { timeZone, lessons }: LifePlanner,
  group: GroupItem,
  asked: { id: Id; on: DateKey; startTime: TimeKey | null },
): { lesson: LessonItem } | { reason: Refusal } => {
  if (!isRealDate(asked.on)) return { reason: "not-a-date" };
  if (lessons.some((lesson) => lesson.id === asked.id)) {
    return { reason: "id-used" };
  }
  if (isDayTaken(lessons, group.id, asked.on)) return { reason: "day-taken" };
  return {
    lesson: {
      id: asked.id,
      groupId: group.id,
      localDate: asked.on,
      startTime: asked.startTime,
      minutes: group.usualMinutes,
      timeZone,
      status: "planned",
      movedTo: null,
      chargedMonth: asked.on.slice(0, 7),
      ...NOT_CLOSED,
    },
  };
};

const add = (
  planner: LifePlanner,
  id: Id,
  action: Extract<LessonAction, { type: "add" }>,
): LifeResult => {
  const group = planner.groups.find((item) => item.id === action.groupId);
  if (group === undefined) return refuse("unknown-group");
  if (action.startTime !== null && !hasUsualTime(group)) {
    return refuse("no-usual-time");
  }
  const made = newLesson(planner, group, { id, ...action });
  if ("reason" in made) return refuse(made.reason);
  return { ok: true, lessons: [...planner.lessons, made.lesson] };
};

/**
 * The new lesson that takes the place of `from`, or why there can be none. The
 * month that `from` was first planned for stays (DM-35), so a new day changes
 * the cost of no month.
 */
const lessonOnNewDay = (
  planner: LifePlanner,
  group: GroupItem,
  from: LessonItem,
  { to, startTime, newId }: NewDay,
): { lesson: LessonItem } | { reason: Refusal } => {
  // A time of its own that the lesson has already may go with it.
  if (
    startTime !== null &&
    startTime !== from.startTime &&
    !hasUsualTime(group)
  ) {
    return { reason: "no-usual-time" };
  }
  const made = newLesson(planner, group, { id: newId, on: to, startTime });
  if ("reason" in made) return made;
  return { lesson: { ...made.lesson, chargedMonth: from.chargedMonth } };
};

/** The step back from any state but planned (the table "Undo"). */
const undo = (
  lessons: readonly LessonItem[],
  lesson: LessonItem,
): LifeResult => {
  const withLesson = (
    next: LessonItem,
    gone: Id | null = null,
  ): LifeResult => ({
    ok: true,
    lessons: lessons
      .map((entry) => (entry === lesson ? next : entry))
      .filter((entry) => entry.id !== gone),
  });
  // "No longer owed" goes, and nothing else: it waits for a day again.
  if (lesson.status === "written_off") {
    return withLesson({ ...lesson, status: "postponed", ...NOT_CLOSED });
  }
  const target = lessons.find((entry) => entry.id === lesson.movedTo);
  if (lesson.status === "moved" && target?.status !== "planned") {
    return refuse("new-lesson-not-planned");
  }
  // The free lesson would lose its reason without a word.
  if (hasFreeLesson(lessons, lesson.id)) return refuse("free-lesson-exists");
  const { groupId, localDate } = lesson;
  const gone = target?.id ?? null;
  if (!isActive(lesson) && isDayTaken(lessons, groupId, localDate, gone)) {
    return refuse("day-taken");
  }
  return withLesson(plannedAgain(lesson), gone);
};

/**
 * The planner's lessons after one step on one lesson, or why the step is
 * refused. A step that the life table does not list is always refused.
 */
export const applyAction = (
  planner: LifePlanner,
  lessonId: Id,
  action: LessonAction,
  now: Date,
): LifeResult => {
  if (action.type === "add") return add(planner, lessonId, action);

  const { lessons } = planner;
  const lesson = lessons.find((entry) => entry.id === lessonId);
  if (lesson === undefined) return refuse("unknown-lesson");
  const group = planner.groups.find((entry) => entry.id === lesson.groupId);
  if (group === undefined) return refuse("unknown-group");

  const changed = (change: Partial<LessonItem>): LessonItem[] =>
    lessons.map((entry) =>
      entry === lesson ? { ...entry, ...change } : entry,
    );
  const done = (change: Partial<LessonItem>): LifeResult => ({
    ok: true,
    lessons: changed(change),
  });
  /**
   * The lesson counts as earned: its amount is saved now (DM-5), with the
   * number of people of now. A free lesson is worth 0 (DM-49).
   */
  const close = (change: Partial<LessonItem>): LifeResult =>
    group.participants === null
      ? refuse("no-participants")
      : done({
          ...change,
          closedAt: now.toISOString(),
          earned: {
            priceMinor:
              lesson.freeFor === undefined
                ? monthPriceMinor(group, lesson.chargedMonth)
                : 0,
            participants: group.participants,
            currency: group.currency,
          },
        });
  /** The lesson goes to a new day: it is moved, and a new one is planned. */
  const moveTo = (day: NewDay, change: Partial<LessonItem>): LifeResult => {
    const made = lessonOnNewDay(planner, group, lesson, day);
    if ("reason" in made) return refuse(made.reason);
    const { freeFor } = lesson;
    return {
      ok: true,
      lessons: [
        ...changed({ ...change, status: "moved", movedTo: day.newId }),
        // A free lesson stays free on every day.
        { ...made.lesson, ...(freeFor === undefined ? {} : { freeFor }) },
      ],
    };
  };

  switch (action.type) {
    case "giveFreeLessonDay": {
      const reason = freeLessonRefusal(lessons, lesson);
      if (reason !== null) return refuse(reason);
      const made = lessonOnNewDay(planner, group, lesson, action);
      return "reason" in made
        ? refuse(made.reason)
        : {
            ok: true,
            lessons: [...lessons, { ...made.lesson, freeFor: lesson.id }],
          };
    }
    case "writeOffFreeLesson": {
      const reason = freeLessonRefusal(lessons, lesson);
      return reason === null ? done({ freeWrittenOff: true }) : refuse(reason);
    }
    case "undoWriteOffFreeLesson": {
      if (lesson.freeWrittenOff !== true) return refuse("not-from-here");
      const next = { ...lesson };
      delete next.freeWrittenOff;
      return {
        ok: true,
        lessons: lessons.map((entry) => (entry === lesson ? next : entry)),
      };
    }
  }
  if (!ALLOWED_FROM[action.type].includes(lesson.status)) {
    return refuse("not-from-here");
  }

  switch (action.type) {
    case "changeTime":
      return hasUsualTime(group)
        ? done({ startTime: action.startTime })
        : refuse("no-usual-time");
    case "complete":
      return lesson.localDate > todayIn(now, planner.timeZone)
        ? refuse("after-today")
        : close({ status: "completed" });
    case "callOff": {
      const calledOff: CalledOff = action.late
        ? `${action.who}-late`
        : action.who;
      return action.newDay === null
        ? done({ status: "postponed", calledOff })
        : moveTo(action.newDay, { calledOff });
    }
    case "countAsCompleted":
      return close({
        status: "cancelled",
        stillPaid: true,
        calledOff: "participants-late",
      });
    case "giveDay":
      return moveTo(action, {});
    case "writeOff":
      return close({ status: "written_off" });
    case "remove":
      // A lesson that had moved here still has to take place.
      return {
        ok: true,
        lessons: lessons
          .filter((entry) => entry !== lesson)
          .map((entry) =>
            entry.movedTo === lesson.id
              ? { ...entry, status: "postponed", movedTo: null }
              : entry,
          ),
      };
    case "undo":
      return undo(lessons, lesson);
  }
};

const LATE_MS = 24 * 60 * 60 * 1000;

/**
 * The answer that the app proposes to "Less than 24 hours before the
 * lesson?", or `null` when it cannot say (no start time, or a zone that this
 * browser does not know): then she chooses. She can change it in any case,
 * because she may enter a cancellation later than it happened; what counts is
 * the `late` that she sends. For a move, it is the start of the **old** day.
 *
 * Exactly 24 hours before is not late. The hours are hours that pass, so
 * after a change of the clocks they end one hour earlier or later on the
 * clock. A lesson that has begun is late.
 */
export const isLateCancel = (
  lesson: Pick<LessonItem, "localDate" | "startTime" | "timeZone">,
  now: Date,
): boolean | null => {
  if (lesson.startTime === null) return null;
  const start = momentIn(lesson.localDate, lesson.startTime, lesson.timeZone);
  return start === null ? null : start.getTime() - now.getTime() < LATE_MS;
};
