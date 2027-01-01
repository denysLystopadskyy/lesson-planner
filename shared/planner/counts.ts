import type { CalledOff, Id, LessonItem, MonthKey } from "./types.ts";

/**
 * The counts of a month for a group (batch 8.9b, rules; replaced in batch 8.11):
 * "The counts of a month" in the design of 2027-01-01. The pages are
 * docs/plan/p8-09b-counts.md and docs/plan/p8-11-cancel-rule.md.
 *
 * **No screen uses them yet.** The screens of batch 8.9b stay in issue #180.
 *
 * The counts are calculated when they are shown and never stored (DM-4).
 * Nothing here depends on the time now or on a time zone: the caller brings the
 * month.
 */

/**
 * Where the paid lessons of the month are. Each one is in exactly one count, and
 * the sum is the number in the payment message.
 */
export type PaidCounts = {
  planned: number;
  given: number;
  /** The participants called it off late, and she counts it as completed. */
  countedAsCompleted: number;
  /** Called off, and still without a new day. */
  waiting: number;
  /** "No longer owed". */
  writtenOff: number;
};

export type MonthCounts = {
  paid: PaidCounts;
  /**
   * What happened: each time that a lesson was called off, by who and when. It
   * counts also when the lesson got a day later, and also for a free lesson. So
   * a lesson that was called off twice counts twice. One from before the rule
   * names nobody, and is in none of the four.
   */
  calledOff: Record<CalledOff, number>;
  /** Free lessons that were given or used up. They are in no `paid` count. */
  free: number;
};

/**
 * The count that a paid lesson is in, or `null`. A moved lesson is where its new
 * lesson is; "cancelled, not paid" from before the rule is not paid.
 */
const placeOf = ({
  status,
  stillPaid,
}: Pick<LessonItem, "status" | "stillPaid">): keyof PaidCounts | null => {
  switch (status) {
    case "planned":
      return "planned";
    case "completed":
      return "given";
    case "cancelled":
      return stillPaid ? "countedAsCompleted" : null;
    case "postponed":
      return "waiting";
    case "written_off":
      return "writtenOff";
    case "moved":
      return null;
  }
};

/**
 * The counts of the lessons of a group that are charged in a month, on any day.
 * It is the month of the payment message (DM-35), so the two fit. A free lesson
 * has the month of the lesson that she called off.
 */
export const countsOf = (
  lessons: readonly LessonItem[],
  groupId: Id,
  month: MonthKey,
): MonthCounts => {
  const counts: MonthCounts = {
    paid: {
      planned: 0,
      given: 0,
      countedAsCompleted: 0,
      waiting: 0,
      writtenOff: 0,
    },
    calledOff: {
      participants: 0,
      "participants-late": 0,
      teacher: 0,
      "teacher-late": 0,
    },
    free: 0,
  };
  for (const lesson of lessons) {
    if (lesson.groupId !== groupId || lesson.chargedMonth !== month) continue;
    if (lesson.calledOff !== undefined) counts.calledOff[lesson.calledOff] += 1;
    const place = placeOf(lesson);
    if (lesson.freeFor === undefined) {
      if (place !== null) counts.paid[place] += 1;
    } else if (place === "given" || place === "countedAsCompleted") {
      counts.free += 1;
    }
  }
  return counts;
};
