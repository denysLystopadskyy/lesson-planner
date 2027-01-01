import type { GroupTimes } from "./lesson-times";
import type { Group, MonthKey, Settings } from "./types";

/** What one row of the page Groups says. */
export type GroupRow = {
  /** What the group still needs, or null. */
  missing: string | null;
  /** "Mon 17:00 · 90 min", or null while something is missing. */
  lesson: string | null;
  /** "4 people", or null while something is missing. */
  people: string | null;
  /** The price of one lesson in this month, with the code first. */
  price: string;
  lessons: number;
  /** What each person pays for the month, or "No lessons yet". */
  total: string;
  /** "each person, 4 lessons", or "in July". */
  about: string;
};

const notYet = (): never => {
  throw new Error("not implemented");
};

export const groupRow: (
  group: Group,
  times: GroupTimes | null,
  settings: Settings,
  month: MonthKey,
) => GroupRow = notYet;
