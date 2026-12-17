import type { DateKey, Group } from "./types";

export type WeekLesson = {
  date: DateKey;
  groupName: string;
  groupIndex: number;
};

export const addDays = (_date: DateKey, _days: number): DateKey => {
  throw new Error("not implemented");
};
export const mondayOf = (_date: DateKey): DateKey => {
  throw new Error("not implemented");
};
export const dateKeyOf = (_now: Date): DateKey => {
  throw new Error("not implemented");
};
export const isRealDate = (_text: string): boolean => {
  throw new Error("not implemented");
};
export const weekTitle = (_monday: DateKey): string => {
  throw new Error("not implemented");
};
export const dayLabel = (_date: DateKey): string => {
  throw new Error("not implemented");
};
export const lessonsInWeek = (
  _groups: Group[],
  _monday: DateKey,
): WeekLesson[] => {
  throw new Error("not implemented");
};
