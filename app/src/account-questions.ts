import type { Settings } from "../../shared/planner/types";
import type { PlannerItems } from "./planner-sync";
import type { Group } from "./types";

/** Stubs of batch 10.2, part B. */
export type LoadQuestion = {
  title: string;
  now: string;
  file: string;
  lines: string[];
};

const todo = (): never => {
  throw new Error("not implemented");
};

export const isFromBeforeDefaults = (_settings: Settings): boolean => todo();
export const groupsAndLessons = (_items: PlannerItems): string => todo();
export const backupQuestion = (
  _now: PlannerItems,
  _file: PlannerItems,
): LoadQuestion => todo();
export const csvQuestion = (_now: PlannerItems, _file: Group[]): LoadQuestion =>
  todo();
export const defaultsSavedText = (_groups: number): string => todo();
