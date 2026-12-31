import type { DateKey, GroupItem, TimeKey } from "../../shared/planner/types";
import type { PlannerItems } from "./planner-sync";

/** Stub of the Red commit; the tests say what each function must do. */

/** "1" is Monday, as in `GroupItem.usualTimes`. */
export type Weekday = keyof GroupItem["usualTimes"];

/** What the setup form and the group form set on one group. */
export type GroupTimes = Pick<
  GroupItem,
  "id" | "participants" | "usualTimes" | "usualMinutes"
>;

const missing = (): never => {
  throw new Error("not implemented");
};

export const todayIn: (now: Date, timeZone: string) => DateKey = missing;

export const usualTimeOn: (
  group: Pick<GroupItem, "usualTimes">,
  date: DateKey,
) => TimeKey | null = missing;

export const withGroupTimes: (
  items: PlannerItems,
  changed: readonly GroupTimes[],
  today: DateKey,
) => PlannerItems = missing;

export const withTimeZone: (
  items: PlannerItems,
  timeZone: string,
  now: Date,
) => PlannerItems = missing;
