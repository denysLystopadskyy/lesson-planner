import type { GroupItem } from "../../shared/planner/types";
import type { GroupTimes, Weekday } from "./lesson-times";

/** Stub of the Red commit; the tests say what each function must do. */

export type TimesDraft = {
  participants: string;
  minutes: string;
  times: Record<Weekday, string>;
};

export type TimesField = "participants" | "minutes" | Weekday;

export type TimesRefusal = { field: TimesField; text: string };

const missing = (): never => {
  throw new Error("not implemented");
};

export const draftOfTimes: (group: GroupTimes | null) => TimesDraft = missing;

export const timesOfDraft: (id: string, draft: TimesDraft) => GroupTimes =
  missing;

export const timesRefusal: (
  name: string,
  draft: TimesDraft,
  unreadable: TimesField | null,
) => TimesRefusal | null = missing;

export const groupsToSetUp: (groups: readonly GroupItem[]) => number = missing;
