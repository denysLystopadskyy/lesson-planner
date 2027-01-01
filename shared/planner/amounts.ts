import type { LifePlanner } from "./lesson-life.ts";
import type { DateKey, Id } from "./types.ts";

export type PeriodKind = "day" | "week" | "month";

export type Period = { first: DateKey; last: DateKey };

export type Amounts = {
  givenMinor: number;
  givenNotHeldMinor: number;
  ifAllGivenMinor: number;
};

export type PeriodAmounts = {
  byCurrency: Record<string, Amounts>;
  groupsWithoutNumber: Id[];
};

export const periodOf: (kind: PeriodKind, on: DateKey) => Period = () => {
  throw new Error("not implemented");
};

export const amountsOf: (
  planner: Pick<LifePlanner, "groups" | "lessons">,
  period: Period,
) => PeriodAmounts = () => {
  throw new Error("not implemented");
};
