import type { DateKey, Id } from "../../shared/planner/types";
import type { GroupDraft } from "./GroupEditor";
import type { PlannerItems } from "./planner-sync";
import type { Group } from "./types";

export const withSavedGroup = (
  _items: PlannerItems,
  _saved: { id: Id; draft: GroupDraft },
  _today: DateKey,
  _newId: () => Id,
): PlannerItems => {
  throw new Error("not implemented");
};

export const itemsOfCsv = (
  _items: PlannerItems,
  _groups: Group[],
  _newId: () => Id,
): PlannerItems => {
  throw new Error("not implemented");
};

export const clearedItems = (_items: PlannerItems): PlannerItems => {
  throw new Error("not implemented");
};
