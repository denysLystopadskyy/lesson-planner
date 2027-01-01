import type { PeriodKind } from "../../shared/planner/amounts.ts";

export const CALENDAR_VIEW_KEY = "lessonCalendarView";

export const lastView = (
  _storage: () => Pick<Storage, "getItem">,
): PeriodKind => {
  throw new Error("not implemented");
};

export const keepView = (
  _storage: () => Pick<Storage, "setItem">,
  _view: PeriodKind,
): void => {
  throw new Error("not implemented");
};
