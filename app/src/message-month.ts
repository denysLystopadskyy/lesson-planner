import type { DateKey, MonthKey } from "./types";

const notYet = (): never => {
  throw new Error("not implemented");
};

export const openingMonth: (today: DateKey) => MonthKey = notYet;
export const monthBeside: (month: MonthKey, step: -1 | 1) => MonthKey = notYet;
export const monthNote: (month: MonthKey, today: DateKey) => string = notYet;
