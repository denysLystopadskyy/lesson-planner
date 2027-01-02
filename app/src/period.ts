import type { Period, PeriodKind } from "../../shared/planner/amounts.ts";
import type { DateKey } from "./types";

/** A view of the calendar and a day in it. Title, money and lists come from it. */
export type Shown = { kind: PeriodKind; date: DateKey };

const todo = (): never => {
  throw new Error("not implemented");
};
export const periodTitle = (_shown: Shown): string => todo();
export const periodName = (_shown: Shown): string => todo();
export const beside = (_shown: Shown, _step: -1 | 1): Shown => todo();
export const inView = (
  _kind: PeriodKind,
  _from: Shown,
  _today: DateKey,
): Shown => todo();
export const daysOf = (_period: Period): DateKey[] => todo();
