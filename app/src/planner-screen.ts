import type { Group, Id } from "../../shared/planner/types";
import type { PlannerItems } from "./planner-sync";

/** A group as the screens show it: the old shape, with its group's id. */
export type ScreenGroup = Group & { id: Id };

/** Stub (batch 8.6b, Red). */
export const screenGroupsOf = (
  _items: Pick<PlannerItems, "groups" | "lessons">,
): ScreenGroup[] => {
  throw new Error("not implemented");
};

/** Stub (batch 8.6b, Red). */
export const withScreenGroups = (
  _items: PlannerItems,
  _groups: readonly ScreenGroup[],
  _newId: () => Id,
): PlannerItems => {
  throw new Error("not implemented");
};
