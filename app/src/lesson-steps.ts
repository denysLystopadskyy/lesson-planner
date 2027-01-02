import type { Id, TimeKey } from "../../shared/planner/types";
import type { PlannerItems } from "./planner-sync";
import type { DateKey } from "./types";

/** What the bar can take back: one step on one lesson. */
export type LessonStep =
  | { kind: "added"; lessonId: Id; monthPriceAdded: boolean }
  | {
      kind: "time";
      lessonId: Id;
      from: TimeKey | null;
      to: TimeKey | null;
    };

const todo = (): never => {
  throw new Error("not implemented");
};
export const addedLesson = (
  _items: PlannerItems,
  _asked: { groupId: Id; date: DateKey; id: Id },
  _now: Date,
): { items: PlannerItems; step: LessonStep } | { refused: string } => todo();
export const changedTime = (
  _items: PlannerItems,
  _lessonId: Id,
  _to: TimeKey | null,
): { items: PlannerItems; step: LessonStep } | null => todo();
export const undoneStep = (
  _items: PlannerItems,
  _step: LessonStep,
  _now: Date,
): PlannerItems | null => todo();
export const stepText = (
  _items: PlannerItems,
  _step: LessonStep,
): string | null => todo();
