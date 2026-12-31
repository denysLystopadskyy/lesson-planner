import type {
  DateKey,
  GroupItem,
  Id,
  LessonItem,
  MonthKey,
  TimeKey,
} from "./types.ts";

export type LessonAction =
  | { type: "add"; groupId: Id; on: DateKey; startTime: TimeKey | null }
  | { type: "changeTime"; startTime: TimeKey | null }
  | { type: "complete" }
  | { type: "cancel"; stillPaid: boolean }
  | { type: "postpone" }
  | { type: "move"; to: DateKey; startTime: TimeKey | null; newId: Id }
  | { type: "remove" }
  | { type: "undo" };

export type Refusal =
  | "unknown-lesson"
  | "unknown-group"
  | "not-from-here"
  | "day-taken"
  | "not-a-date"
  | "id-used"
  | "no-usual-time"
  | "after-today"
  | "no-participants"
  | "new-lesson-not-planned";

export type LifePlanner = {
  timeZone: string;
  groups: readonly GroupItem[];
  lessons: readonly LessonItem[];
};

export type LifeResult =
  { ok: true; lessons: LessonItem[] } | { ok: false; reason: Refusal };

export const monthPriceMinor = (
  _group: Pick<GroupItem, "months" | "priceMinor">,
  _month: MonthKey,
): number => {
  throw new Error("not implemented");
};

export const applyAction = (
  _planner: LifePlanner,
  _lessonId: Id,
  _action: LessonAction,
  _now: Date,
): LifeResult => {
  throw new Error("not implemented");
};

export const isLateCancel = (
  _lesson: Pick<LessonItem, "localDate" | "startTime" | "timeZone">,
  _now: Date,
): boolean | null => {
  throw new Error("not implemented");
};
