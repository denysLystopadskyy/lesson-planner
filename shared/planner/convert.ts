import type { Group, GroupItem, Id, LessonItem } from "./types.ts";

/** Batch 8.3, red commit: the names only. */

export const withCurrencies = (
  _data: Group[],
  _defaultCurrency: string,
): Group[] => {
  throw new Error("not implemented");
};

export const refusalsOf = (_data: Group[]): string[] => {
  throw new Error("not implemented");
};

export const fromDocument = (
  _data: Group[],
  _timeZone: string,
  _newId: () => Id,
): { groups: GroupItem[]; lessons: LessonItem[] } => {
  throw new Error("not implemented");
};

export const toDocument = (
  _groups: GroupItem[],
  _lessons: LessonItem[],
): Group[] => {
  throw new Error("not implemented");
};

export const documentDifference = (
  _original: Group[],
  _rebuilt: Group[],
): string | null => {
  throw new Error("not implemented");
};
