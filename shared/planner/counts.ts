import type { Id, LessonItem, MonthKey } from "./types.ts";

/**
 * The counts of a month for a group (batch 8.9b, rules): "Counts for
 * statistics" in the design of 2026-12-31. The page is
 * docs/plan/p8-09b-counts.md.
 *
 * **No screen uses them yet.** The screens of batch 8.9b stay in issue #180.
 *
 * The counts are calculated when they are shown and never stored (DM-4).
 * Nothing here depends on the time now or on a time zone: the caller brings the
 * month.
 */

export type MonthCounts = {
  /** Completed. A late cancellation is not in it, unlike the money "Given". */
  given: number;
  cancelledInTime: number;
  /** Cancelled late by the participants, so still paid. */
  cancelledLate: number;
  /**
   * Moved, also when it was postponed first. Then the date chosen for the new
   * lesson can be the old one.
   */
  rescheduled: number;
  /** Postponed, and still without a new date. */
  waiting: number;
};

/** The count that a lesson is in; `null` for a planned one, which is in none. */
const countOf = ({
  status,
  stillPaid,
}: Pick<LessonItem, "status" | "stillPaid">): keyof MonthCounts | null => {
  switch (status) {
    case "planned":
      return null;
    case "completed":
      return "given";
    case "cancelled":
      return stillPaid ? "cancelledLate" : "cancelledInTime";
    case "postponed":
      return "waiting";
    case "moved":
      return "rescheduled";
  }
};

/**
 * The counts of the lessons of a group that are charged in a month, on any day.
 * It is the month of the payment message (DM-35), so the two fit.
 */
export const countsOf = (
  lessons: readonly LessonItem[],
  groupId: Id,
  month: MonthKey,
): MonthCounts => {
  const counts: MonthCounts = {
    given: 0,
    cancelledInTime: 0,
    cancelledLate: 0,
    rescheduled: 0,
    waiting: 0,
  };
  for (const lesson of lessons) {
    if (lesson.groupId !== groupId || lesson.chargedMonth !== month) continue;
    const count = countOf(lesson);
    if (count !== null) counts[count] += 1;
  }
  return counts;
};
