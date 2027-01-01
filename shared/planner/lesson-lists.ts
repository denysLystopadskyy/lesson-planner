import { amountsOf, type Period, periodOf } from "./amounts.ts";
import { momentIn, todayIn } from "./clock.ts";
import {
  applyAction,
  type LessonAction,
  type LifePlanner,
  type Refusal,
} from "./lesson-life.ts";
import type { DateKey, Id, LessonItem, MonthKey } from "./types.ts";

/**
 * The lists to confirm (batch 8.8b, rules): which lessons wait, what "Mark all
 * as completed" does, which steps one lesson can take, which days "Lesson
 * dates" locks, and what the question before a group is deleted names.
 * docs/plan/p8-08b-lists.md names the source of each rule.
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
  | "cancel"
  | "cancelStillPaid"
  | "postpone"
  | "move"
  | "changeTime"
  | "remove"
  | "undo";

export type GroupDeletion = {
  /** Every lesson item of the group, in any state: all go with it. */
  lessons: number;
  /** Completed. */
  given: number;
  /** Cancelled late: not given, but their money is in "Given". */
  cancelledStillPaid: number;
  /** What "Given" of the past loses, in whole minor units, by currency. */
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
 * earlier ones. A postponed lesson waits for a new date, whenever it was.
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
  };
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
 * `move` says that a day can be chosen, not that every day is free: the day
 * she picks is checked by the step itself. A screen's panel offers no
 * `remove`: that step belongs to "Lesson dates".
 */
export const stepsOf = (
  planner: LifePlanner,
  lessonId: Id,
  now: Date,
): Record<LessonStep, Refusal | null> => {
  const lesson = planner.lessons.find((entry) => entry.id === lessonId);
  const refusal = (action: LessonAction, on = planner): Refusal | null => {
    const result = applyAction(on, lessonId, action, now);
    return result.ok ? null : result.reason;
  };
  return {
    complete: refusal({ type: "complete" }),
    cancel: refusal({ type: "cancel", stillPaid: false }),
    cancelStillPaid: refusal({ type: "cancel", stillPaid: true }),
    postpone: refusal({ type: "postpone" }),
    // Tried on the lesson alone, so that no other lesson can take the day,
    // with another day than its own and an id that no lesson has. The time
    // does not change what the step allows here, so none is sent.
    move: refusal(
      {
        type: "move",
        to: lesson?.localDate === "2000-01-01" ? "2000-01-02" : "2000-01-01",
        startTime: null,
        newId: "",
      },
      { ...planner, lessons: lesson === undefined ? [] : [lesson] },
    ),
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
  // Exactly the completed and the late cancelled lessons have `earned`.
  const counted = own.filter((lesson) => lesson.earned !== null);
  const given = counted.filter((lesson) => lesson.status === "completed");
  return {
    lessons: own.length,
    given: given.length,
    cancelledStillPaid: counted.length - given.length,
    lostByCurrency: givenByCurrency(planner, counted),
  };
};
