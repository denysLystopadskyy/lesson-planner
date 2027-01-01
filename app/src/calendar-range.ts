import type { Period } from "../../shared/planner/amounts.ts";

export type CalendarRange = { currentStart: Date; currentEnd: Date };

export const periodOfRange = (
  _range: CalendarRange,
  _timeZone: string,
): Period => {
  throw new Error("not implemented");
};
