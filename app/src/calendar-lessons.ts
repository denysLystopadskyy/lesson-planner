import type { PeriodKind } from "../../shared/planner/amounts.ts";
import type { Id, LessonItem, TimeKey } from "../../shared/planner/types";
import type { PlannerItems } from "./planner-sync";
import type { DateKey } from "./types";

export type CalendarLesson = {
  id: Id;
  date: DateKey;
  time: TimeKey | null;
  minutes: number;
  status: LessonItem["status"];
  group: { id: Id; name: string; color: number; letters: string };
  state: string | null;
  name: string;
};

const todo = (): never => {
  throw new Error("not implemented");
};
export const calendarLessons = (
  _items: Pick<PlannerItems, "groups" | "lessons">,
  _hidden: ReadonlySet<Id>,
): CalendarLesson[] => todo();
export const endOnItsDay = (_time: TimeKey, _minutes: number): string => todo();
export const hoursToDraw = (
  _lessons: readonly Pick<CalendarLesson, "minutes" | "time">[],
  _kind: PeriodKind,
): { from: number; to: number } => todo();
