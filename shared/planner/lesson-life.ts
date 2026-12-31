import { momentIn, todayIn } from "./clock.ts";
import { isRealDate } from "./convert.ts";
import type {
  DateKey,
  GroupItem,
  Id,
  LessonItem,
  LessonStatus,
  MonthKey,
  TimeKey,
} from "./types.ts";

/**
 * The life of a lesson (batch 8.8a): which step is allowed from which state,
 * and what it leaves behind. The rules are the table "The life of a lesson" of
 * the design of 2026-12-17. The builder's calls are on
 * docs/plan/p8-08a-lesson-rules.md.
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

export type LessonAction =
  /** The id of the new lesson is the `lessonId` of `applyAction`. */
  | { type: "add"; groupId: Id; on: DateKey; startTime: TimeKey | null }
  /** The time only: the length belongs to the group (DM-34). */
  | { type: "changeTime"; startTime: TimeKey | null }
  | { type: "complete" }
  /** The participants cancel. `stillPaid` is her answer to "late?". */
  | { type: "cancel"; stillPaid: boolean }
  /** The teacher cancels: the lesson waits for a new date. */
  | { type: "postpone" }
  /** The caller passes the time: the lesson's own, or the time of a drop. */
  | { type: "move"; to: DateKey; startTime: TimeKey | null; newId: Id }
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
  | "new-lesson-not-planned";

export type LifePlanner = {
  /** The zone of the account: it says what "today" is. */
  timeZone: string;
  groups: readonly GroupItem[];
  lessons: readonly LessonItem[];
};

export type LifeResult =
  { ok: true; lessons: LessonItem[] } | { ok: false; reason: Refusal };

/** The life table: the states that each step is allowed from. */
const ALLOWED_FROM: Record<
  Exclude<LessonAction["type"], "add">,
  readonly LessonStatus[]
> = {
  changeTime: ["planned"],
  complete: ["planned"],
  cancel: ["planned"],
  postpone: ["planned"],
  move: ["planned", "postponed"],
  remove: ["planned"],
  undo: ["completed", "cancelled", "postponed", "moved"],
};

/** What a lesson has only after a step; `planned` has none of it. */
const NOTHING_CLOSED = {
  movedTo: null,
  stillPaid: false,
  closedAt: null,
  earned: null,
} as const;

/** The price of a month: its own, or the price of the group. */
export const monthPriceMinor = (
  group: Pick<GroupItem, "months" | "priceMinor">,
  month: MonthKey,
): number => group.months[month] ?? group.priceMinor;

const refuse = (reason: Refusal): LifeResult => ({ ok: false, reason });

const isActive = (lesson: LessonItem): boolean =>
  lesson.status === "planned" || lesson.status === "completed";

const hasUsualTime = (group: GroupItem): boolean =>
  Object.keys(group.usualTimes).length > 0;

/** Does the group have an active lesson on this day, besides `except`? */
const isDayTaken = (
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
      chargedMonth: asked.on.slice(0, 7),
      ...NOTHING_CLOSED,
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
  if (!ALLOWED_FROM[action.type].includes(lesson.status)) {
    return refuse("not-from-here");
  }

  const changed = (change: Partial<LessonItem>): LessonItem[] =>
    lessons.map((entry) =>
      entry === lesson ? { ...entry, ...change } : entry,
    );
  const done = (change: Partial<LessonItem>): LifeResult => ({
    ok: true,
    lessons: changed(change),
  });
  /** The lesson counts as earned: its amount is saved now (DM-5). */
  const close = (change: Partial<LessonItem>): LifeResult =>
    group.participants === null
      ? refuse("no-participants")
      : done({
          ...change,
          closedAt: now.toISOString(),
          earned: {
            priceMinor: monthPriceMinor(group, lesson.chargedMonth),
            participants: group.participants,
            currency: group.currency,
          },
        });

  switch (action.type) {
    case "changeTime":
      return hasUsualTime(group)
        ? done({ startTime: action.startTime })
        : refuse("no-usual-time");
    case "complete":
      return lesson.localDate > todayIn(now, planner.timeZone)
        ? refuse("after-today")
        : close({ status: "completed" });
    case "cancel":
      return action.stillPaid
        ? close({ status: "cancelled", stillPaid: true })
        : done({ status: "cancelled" });
    case "postpone":
      return done({ status: "postponed" });
    case "move": {
      // A time of its own that the lesson has already may go with it.
      if (
        action.startTime !== null &&
        action.startTime !== lesson.startTime &&
        !hasUsualTime(group)
      ) {
        return refuse("no-usual-time");
      }
      const made = newLesson(planner, group, {
        id: action.newId,
        on: action.to,
        startTime: action.startTime,
      });
      if ("reason" in made) return refuse(made.reason);
      return {
        ok: true,
        lessons: [
          ...changed({ status: "moved", movedTo: action.newId }),
          // The month it was first planned for pays for it, once.
          { ...made.lesson, chargedMonth: lesson.chargedMonth },
        ],
      };
    }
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
    case "undo": {
      const target = lessons.find((entry) => entry.id === lesson.movedTo);
      if (lesson.status === "moved" && target?.status !== "planned") {
        return refuse("new-lesson-not-planned");
      }
      const { groupId, localDate } = lesson;
      const goes = target?.id ?? null;
      if (!isActive(lesson) && isDayTaken(lessons, groupId, localDate, goes)) {
        return refuse("day-taken");
      }
      return {
        ok: true,
        lessons: changed({ status: "planned", ...NOTHING_CLOSED }).filter(
          (entry) => entry.id !== goes,
        ),
      };
    }
  }
};

const LATE_MS = 24 * 60 * 60 * 1000;

/**
 * The answer that the app proposes to "Less than 24 hours before the
 * lesson?", or `null` when it cannot say (no start time, or a zone that this
 * browser does not know): then she chooses. She can change it in any case,
 * because she may enter a cancellation later than it happened; what counts is
 * the `stillPaid` she sends.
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
