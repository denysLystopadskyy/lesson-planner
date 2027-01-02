import type { Id } from "../../shared/planner/types";
import type { Shown } from "./period";
import type { PlannerItems } from "./planner-sync";

export type MoneyOfPeriod = {
  title: string;
  amounts: string[];
  withoutNumber: { text: string; groups: Id[] } | null;
};

export const moneyOfPeriod = (
  _items: Pick<PlannerItems, "groups" | "lessons" | "settings">,
  _hidden: ReadonlySet<Id>,
  _shown: Shown,
): MoneyOfPeriod => {
  throw new Error("not implemented");
};
