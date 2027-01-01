import type { PeriodKind } from "../../shared/planner/amounts.ts";

/**
 * The view that she used last in this browser: day, week or month (batch 10.4).
 * It is a choice of this browser and holds nothing of the planner, so it is not
 * in the account. The name starts like none of the keys that held a planner
 * until batch 7.5.
 *
 * The storage comes as a function, because a browser that blocks it throws when
 * `window.localStorage` is read. The view is then the week, and nothing is said:
 * it costs her one click.
 */
export const CALENDAR_VIEW_KEY = "lessonCalendarView";

const VIEWS: readonly PeriodKind[] = ["day", "week", "month"];

export const lastView = (
  storage: () => Pick<Storage, "getItem">,
): PeriodKind => {
  try {
    const stored = storage().getItem(CALENDAR_VIEW_KEY);
    return VIEWS.find((view) => view === stored) ?? "week";
  } catch {
    return "week";
  }
};

export const keepView = (
  storage: () => Pick<Storage, "setItem">,
  view: PeriodKind,
): void => {
  try {
    storage().setItem(CALENDAR_VIEW_KEY, view);
  } catch {
    // Blocked or full: the calendar opens in the week next time.
  }
};
