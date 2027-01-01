import type { LifePlanner, Refusal } from "./lesson-life.ts";
import type { DateKey, Id, LessonItem, MonthKey } from "./types.ts";

/** Stubs: the tests of this commit fail on them. */
const notImplemented = (): never => {
  throw new Error("not implemented");
};

export type LessonLists = {
  toConfirm: LessonItem[];
  earlier: LessonItem[];
  toReschedule: LessonItem[];
};

export type CompleteAll = {
  lessons: LessonItem[];
  completed: Id[];
  refused: { lessonId: Id; reason: Refusal }[];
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
  lessons: number;
  given: number;
  cancelledStillPaid: number;
  lostByCurrency: Record<string, number>;
};

export const startOfConfirming: (
  confirmFrom: DateKey | null,
  now: Date,
  timeZone: string,
) => DateKey = notImplemented;

export const hasEnded: (
  lesson: Pick<LessonItem, "localDate" | "startTime" | "minutes" | "timeZone">,
  now: Date,
) => boolean = notImplemented;

export const lessonLists: (
  planner: LifePlanner,
  confirmFrom: DateKey | null,
  now: Date,
) => LessonLists = notImplemented;

export const completeAll: (
  planner: LifePlanner,
  lessonIds: readonly Id[],
  now: Date,
) => CompleteAll = notImplemented;

export const stepsOf: (
  planner: LifePlanner,
  lessonId: Id,
  now: Date,
) => Record<LessonStep, Refusal | null> = notImplemented;

export const lockedDays: (
  lessons: readonly LessonItem[],
  groupId: Id,
  month: MonthKey,
) => DateKey[] = notImplemented;

export const groupDeletionOf: (
  planner: Pick<LifePlanner, "groups" | "lessons">,
  groupId: Id,
) => GroupDeletion = notImplemented;
