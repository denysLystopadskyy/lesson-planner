import {
  applyAction,
  monthPriceMinor,
  usualTimeOn,
  type Refusal,
} from "../../shared/planner/lesson-life.ts";
import type { Id, TimeKey } from "../../shared/planner/types";
import type { PlannerItems } from "./planner-sync";
import { monthKeyOf } from "./schedule";
import type { DateKey } from "./types";
import { withLessonTime } from "./lesson-times";
import { dayLabel, isRealDate } from "./week";

/**
 * The two steps that the calendar page offers in batch 10.4, add a lesson and
 * change its start time, and the way back from each (the bar with **Undo**).
 * The rules are `applyAction`'s.
 */

/** What the bar can take back: one step on one lesson. */
export type LessonStep =
  /** `monthPriceAdded`: the month had no price before, and got the group's. */
  | { kind: "added"; lessonId: Id; monthPriceAdded: boolean }
  | {
      kind: "time";
      lessonId: Id;
      from: TimeKey | null;
      to: TimeKey | null;
    };

const NOT_A_DAY = "Choose a day from 2000 to 2100.";

const refusalText = (
  reason: Refusal,
  groupName: string,
  date: DateKey,
): string => {
  switch (reason) {
    case "day-taken":
      return `${groupName} has a lesson on ${dayLabel(date)} already. Choose another day.`;
    case "not-a-date":
      return NOT_A_DAY;
    default:
      return "This lesson cannot be added.";
  }
};

/**
 * The planner with one more lesson, at the usual time of its group, or why it
 * is refused. A month with no price of its own gets the group's, as **Done** in
 * the lesson dates gives it: a later price must not change that month.
 */
export const addedLesson = (
  items: PlannerItems,
  { groupId, date, id }: { groupId: Id; date: DateKey; id: Id },
  now: Date,
): { items: PlannerItems; step: LessonStep } | { refused: string } => {
  const group = items.groups.find((entry) => entry.id === groupId);
  if (group === undefined) {
    return { refused: "This group is not there any more." };
  }
  // The years of the lesson dates (DEF-002): the calendar reaches no other.
  if (!isRealDate(date)) return { refused: NOT_A_DAY };
  const result = applyAction(
    items,
    id,
    { type: "add", groupId, on: date, startTime: usualTimeOn(group, date) },
    now,
  );
  if (!result.ok) {
    return { refused: refusalText(result.reason, group.name, date) };
  }
  const month = monthKeyOf(date);
  const monthPriceAdded = group.months[month] === undefined;
  return {
    items: {
      ...items,
      lessons: result.lessons,
      groups: monthPriceAdded
        ? items.groups.map((entry) =>
            entry === group
              ? {
                  ...group,
                  months: {
                    ...group.months,
                    [month]: monthPriceMinor(group, month),
                  },
                }
              : entry,
          )
        : items.groups,
    },
    step: { kind: "added", lessonId: id, monthPriceAdded },
  };
};

/** The planner with another start time for one lesson, or `null`: no change. */
export const changedTime = (
  items: PlannerItems,
  lessonId: Id,
  to: TimeKey | null,
): { items: PlannerItems; step: LessonStep } | null => {
  const from =
    items.lessons.find((lesson) => lesson.id === lessonId)?.startTime ?? null;
  const next = withLessonTime(items, lessonId, to);
  return next === items
    ? null
    : { items: next, step: { kind: "time", lessonId, from, to } };
};

/** The planner without the month price that an added lesson brought. */
const withoutMonthPrice = (
  items: PlannerItems,
  groupId: Id,
  month: string,
): PlannerItems => ({
  ...items,
  groups: items.groups.map((group) =>
    group.id !== groupId
      ? group
      : {
          ...group,
          months: Object.fromEntries(
            Object.entries(group.months).filter(([key]) => key !== month),
          ),
        },
  ),
});

/** The planner before the step, or `null` when there is no way back any more. */
export const undoneStep = (
  items: PlannerItems,
  step: LessonStep,
  now: Date,
): PlannerItems | null => {
  const lesson = items.lessons.find((entry) => entry.id === step.lessonId);
  if (lesson === undefined) return null;
  if (step.kind === "time") {
    return lesson.startTime === step.to
      ? (changedTime(items, lesson.id, step.from)?.items ?? null)
      : null;
  }
  const result = applyAction(items, lesson.id, { type: "remove" }, now);
  if (!result.ok) return null;
  const next = { ...items, lessons: result.lessons };
  const { groupId, chargedMonth } = lesson;
  const isMonthEmpty = !next.lessons.some(
    (entry) => entry.groupId === groupId && entry.chargedMonth === chargedMonth,
  );
  return step.monthPriceAdded && isMonthEmpty
    ? withoutMonthPrice(next, groupId, chargedMonth)
    : next;
};

/** What the bar says, or `null` when its lesson is gone. */
export const stepText = (
  items: PlannerItems,
  step: LessonStep,
): string | null => {
  const lesson = items.lessons.find((entry) => entry.id === step.lessonId);
  const group = items.groups.find((entry) => entry.id === lesson?.groupId);
  if (lesson === undefined || group === undefined) return null;
  const day = dayLabel(lesson.localDate);
  return step.kind === "added"
    ? `${group.name}: lesson added on ${day}, ${lesson.startTime ?? "no time"}.`
    : `${group.name}, ${day}: now ${step.to === null ? "with no time" : `at ${step.to}`}.`;
};
