import { amountsOf, type Period, periodOf } from "./amounts.ts";
import { momentIn, todayIn } from "./clock.ts";
import {
  applyAction,
  isFreeLessonWaiting,
  type LessonAction,
  type LifePlanner,
  type Refusal,
} from "./lesson-life.ts";
import type { DateKey, Id, LessonItem, MonthKey } from "./types.ts";

/**
 * The lists to confirm (batch 8.8b, rules): which lessons wait, what "Mark all
 * as completed" does, which steps one lesson can take, which days "Lesson
 * dates" locks, what the question before a group is deleted names, and what a
 * group is owed (batch 8.11). docs/plan/p8-08b-lists.md and
 * docs/plan/p8-11-cancel-rule.md name the source of each rule.
 *
 * **No screen uses them yet.** The screens of batch 8.8b stay in issue #173.
 *
 * Everything is a plain function of its arguments: the caller passes the
 * moment, and nothing is changed in place. Nothing is stored (DM-4).
 */

export type LessonLists = {
  /** To confirm, listed one by one. */
  toConfirm: LessonItem[];
  /** The line "N earlier lessons": they wait from before the start. */
  earlier: LessonItem[];
  /** "Needs a new date": postponed. */
  toReschedule: LessonItem[];
  /**
   * The lessons that she called off late and whose free lesson has no day yet.
   * The steps of the free lesson are steps on these. One that waits for a new
   * day itself is in `toReschedule` too: two lessons are owed for it.
   */
  freeWithoutDay: LessonItem[];
};

/**
 * What a group still gets (DM-50): "Owed: 2 lessons, 1 has a day". `lessons` is
 * the sum of the other two.
 */
export type Owed = {
  lessons: number;
  /** Planned on a new day, or a free lesson on its day. */
  withDay: number;
  /** In `toReschedule` and `freeWithoutDay`. */
  withoutDay: number;
};

export type CompleteAll = {
  /** The planner's lessons, with every one that could be completed. */
  lessons: LessonItem[];
  completed: Id[];
  refused: { lessonId: Id; reason: Refusal }[];
  /** What the completed lessons are worth, in whole minor units. */
  sums: Record<string, number>;
};

export type LessonStep =
  | "complete"
  /** With a new day now, or later. */
  | "callOff"
  | "countAsCompleted"
  | "giveDay"
  | "writeOff"
  | "giveFreeLessonDay"
  | "writeOffFreeLesson"
  | "undoWriteOffFreeLesson"
  | "changeTime"
  | "remove"
  | "undo";

export type GroupDeletion = {
  /** Every lesson item of the group, in any state: all go with it. */
  lessons: number;
  /** Completed. */
  given: number;
  /** Counted as completed: not given, but their money is in "Earned". */
  cancelledStillPaid: number;
  /** What the group is still owed, with a day or without. */
  owed: number;
  /**
   * What "Earned" of the past loses, in whole minor units, by currency. The
   * written off lessons are in it, and in no count here.
   */
  lostByCurrency: Record<string, number>;
};

/**
 * The first day of confirming (`confirm_from`): the saved one, and while none
 * is saved, the Monday of this week in the zone of the account. With `null`
 * this is the value that the first start saves.
 */
export const startOfConfirming = (
  confirmFrom: DateKey | null,
  now: Date,
  timeZone: string,
): DateKey => confirmFrom ?? periodOf("week", todayIn(now, timeZone)).first;

const MINUTE_MS = 60 * 1000;

/**
 * Whether the end of a lesson is before now, in the zone **of the lesson**.
 * Its length is time that passes, also when the clocks change. A lesson with
 * no start time ends when its day ends, and so does one whose zone this
 * browser does not know.
 */
export const hasEnded = (
  lesson: Pick<LessonItem, "localDate" | "startTime" | "minutes" | "timeZone">,
  now: Date,
): boolean => {
  const { localDate, startTime, minutes, timeZone } = lesson;
  const start =
    startTime === null ? null : momentIn(localDate, startTime, timeZone);
  return start === null
    ? todayIn(now, timeZone) > localDate
    : start.getTime() + minutes * MINUTE_MS < now.getTime();
};

/**
 * Oldest first; on one day the lessons with no start time come first, as the
 * approved calendar draws them. Then the group name, compared as the group
 * list compares names, the position of the group, and the id: a total order.
 */
const listOrder =
  ({ groups }: LifePlanner) =>
  (a: LessonItem, b: LessonItem): number => {
    const first = groups.find((group) => group.id === a.groupId);
    const second = groups.find((group) => group.id === b.groupId);
    return (
      a.localDate.localeCompare(b.localDate) ||
      (a.startTime ?? "").localeCompare(b.startTime ?? "") ||
      (first?.name ?? "").localeCompare(second?.name ?? "", undefined, {
        numeric: true,
        sensitivity: "base",
      }) ||
      (first?.position ?? 0) - (second?.position ?? 0) ||
      a.id.localeCompare(b.id)
    );
  };

/**
 * The lessons that wait, in all weeks. A planned lesson waits to be confirmed
 * once it has ended; its own date says whether it is listed or is one of the
 * earlier ones. A postponed lesson waits for a new date, whenever it was, and so
 * does a free lesson with no day.
 *
 * **Pass every group, also hidden ones.** A lesson whose group is not in
 * `planner.groups` is in no list. The lists do not follow **Show**, unlike the
 * money of `amountsOf`.
 */
export const lessonLists = (
  planner: LifePlanner,
  confirmFrom: DateKey | null,
  now: Date,
): LessonLists => {
  const from = startOfConfirming(confirmFrom, now, planner.timeZone);
  const groups = new Set(planner.groups.map((group) => group.id));
  const known = planner.lessons
    .filter((lesson) => groups.has(lesson.groupId))
    .sort(listOrder(planner));
  const waiting = known.filter(
    (lesson) => lesson.status === "planned" && hasEnded(lesson, now),
  );
  return {
    toConfirm: waiting.filter((lesson) => lesson.localDate >= from),
    earlier: waiting.filter((lesson) => lesson.localDate < from),
    toReschedule: known.filter((lesson) => lesson.status === "postponed"),
    freeWithoutDay: known.filter((lesson) =>
      isFreeLessonWaiting(planner.lessons, lesson),
    ),
  };
};

/**
 * What a group is owed, worked out from its lessons and never stored (DM-50).
 * A lesson is owed from the moment it is called off until it is given, counts as
 * completed or is written off, also when it has a new day.
 */
export const owedOf = (lessons: readonly LessonItem[], groupId: Id): Owed => {
  const own = lessons.filter((lesson) => lesson.groupId === groupId);
  const newDays = new Set(own.map((lesson) => lesson.movedTo));
  const withDay = own.filter(
    ({ id, status, freeFor }) =>
      status === "planned" && (newDays.has(id) || freeFor !== undefined),
  ).length;
  const waiting = own.filter((lesson) => lesson.status === "postponed").length;
  const free = own.filter((lesson) => isFreeLessonWaiting(own, lesson)).length;
  const withoutDay = waiting + free;
  return { lessons: withDay + withoutDay, withDay, withoutDay };
};

const EVERY_DAY: Period = { first: "0001-01-01", last: "9999-12-31" };

/** What "Given" holds of these lessons, by the one rule of the money. */
const givenByCurrency = (
  { groups }: Pick<LifePlanner, "groups">,
  lessons: readonly LessonItem[],
): Record<string, number> =>
  Object.fromEntries(
    Object.entries(amountsOf({ groups, lessons }, EVERY_DAY).byCurrency).map(
      ([currency, amounts]) => [currency, amounts.givenMinor],
    ),
  );

/**
 * "Mark all as completed" for the lessons of a list, one step of the life
 * table each. A lesson that the rules refuse stays as it is and is reported.
 *
 * A screen calls it twice: for the numbers of the question, and again on
 * "yes" with **the same ids**, so that she confirms what she was shown.
 * Pass every group, also hidden ones: else the lesson is `unknown-group`.
 */
export const completeAll = (
  planner: LifePlanner,
  lessonIds: readonly Id[],
  now: Date,
): CompleteAll => {
  let lessons = [...planner.lessons];
  const completed: Id[] = [];
  const refused: CompleteAll["refused"] = [];
  for (const lessonId of lessonIds) {
    const result = applyAction(
      { ...planner, lessons },
      lessonId,
      { type: "complete" },
      now,
    );
    if (result.ok) {
      lessons = result.lessons;
      completed.push(lessonId);
    } else {
      refused.push({ lessonId, reason: result.reason });
    }
  }
  const done = new Set(completed);
  const sums = givenByCurrency(
    planner,
    lessons.filter((lesson) => done.has(lesson.id)),
  );
  return { lessons, completed, refused, sums };
};

/**
 * For each step, why the rules refuse it now, or `null` when they allow it.
 * `applyAction` answers, so the life table is in one place.
 *
 * `callOff`, `giveDay` and `giveFreeLessonDay` say that a day can be chosen, not
 * that every day is free: the day she picks is checked by the step itself. A
 * screen's panel offers no `remove`: that step belongs to "Lesson dates".
 */
export const stepsOf = (
  planner: LifePlanner,
  lessonId: Id,
  now: Date,
): Record<LessonStep, Refusal | null> => {
  const refusal = (action: LessonAction, on = planner): Refusal | null => {
    const result = applyAction(on, lessonId, action, now);
    return result.ok ? null : result.reason;
  };
  // A new day is tried with the lesson and its free lesson alone, so that no
  // other lesson can take the day, and with an id that no lesson has. Both steps
  // start from a lesson that is off its day, so its own day is free. The time
  // does not change what the steps allow here, so none is sent.
  const alone = {
    ...planner,
    lessons: planner.lessons.filter(
      (entry) => entry.id === lessonId || entry.freeFor === lessonId,
    ),
  };
  const someDay = { to: "2000-01-01", startTime: null, newId: "" };
  return {
    complete: refusal({ type: "complete" }),
    callOff: refusal({
      type: "callOff",
      who: "teacher",
      late: false,
      newDay: null,
    }),
    countAsCompleted: refusal({ type: "countAsCompleted" }),
    giveDay: refusal(
      { type: "giveDay", ...someDay },
      {
        ...planner,
        lessons: planner.lessons.filter((entry) => entry.id === lessonId),
      },
    ),
    writeOff: refusal({ type: "writeOff" }),
    giveFreeLessonDay: refusal(
      { type: "giveFreeLessonDay", ...someDay },
      alone,
    ),
    writeOffFreeLesson: refusal({ type: "writeOffFreeLesson" }),
    undoWriteOffFreeLesson: refusal({ type: "undoWriteOffFreeLesson" }),
    changeTime: refusal({ type: "changeTime", startTime: null }),
    remove: refusal({ type: "remove" }),
    undo: refusal({ type: "undo" }),
  };
};

/**
 * The days of a month that "Lesson dates" cannot untick, because the lesson of
 * the day was given. It is the one state of a ticked day (planned or
 * completed) that the life table does not remove.
 */
export const lockedDays = (
  lessons: readonly LessonItem[],
  groupId: Id,
  month: MonthKey,
): DateKey[] =>
  lessons
    .filter(
      (lesson) =>
        lesson.groupId === groupId &&
        lesson.status === "completed" &&
        lesson.localDate.startsWith(`${month}-`),
    )
    .map((lesson) => lesson.localDate)
    .sort();

/**
 * What the question before a group is deleted can name. The group has given
 * lessons when `given` is not 0.
 *
 * The group must be in `planner.groups`, also when it is hidden. Without it
 * the counts are right and `lostByCurrency` is empty.
 */
export const groupDeletionOf = (
  planner: Pick<LifePlanner, "groups" | "lessons">,
  groupId: Id,
): GroupDeletion => {
  const own = planner.lessons.filter((lesson) => lesson.groupId === groupId);
  // Exactly these have `earned`: given, counted as completed, written off.
  const counted = own.filter((lesson) => lesson.earned !== null);
  const inState = (status: LessonItem["status"]): number =>
    counted.filter((lesson) => lesson.status === status).length;
  return {
    lessons: own.length,
    given: inState("completed"),
    cancelledStillPaid: inState("cancelled"),
    owed: owedOf(own, groupId).lessons,
    lostByCurrency: givenByCurrency(planner, counted),
  };
};
