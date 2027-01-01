import type { Id, LessonItem, MonthKey } from "./types.ts";

export type MonthCounts = {
  given: number;
  cancelledInTime: number;
  cancelledLate: number;
  rescheduled: number;
  waiting: number;
};

export const countsOf: (
  lessons: readonly LessonItem[],
  groupId: Id,
  month: MonthKey,
) => MonthCounts = () => {
  throw new Error("not implemented");
};
