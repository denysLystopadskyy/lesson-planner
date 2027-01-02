import { fromDocument, refusalsOf } from "../../shared/planner/convert.ts";
import type { DateKey, Id } from "../../shared/planner/types";
import type { GroupDraft } from "./GroupEditor";
import { withGroupTimes, withTimeZone } from "./lesson-times";
import { typedLetters } from "./letters";
import { screenGroupsOf, withScreenGroups } from "./planner-screen";
import type { PlannerItems } from "./planner-sync";
import { cascadeDefaultPrice, monthKeyOf, overridesOf } from "./schedule";
import { FIRST_SETTINGS } from "./settings";
import { timesOfDraft } from "./times-draft";
import type { Group } from "./types";

/**
 * Four edits of the whole planner as pure functions (batch 10.2). Until then
 * they were handlers in `App.tsx`, where only an end-to-end test could reach
 * them. **Each of them says what happens to her defaults**: a saved group and
 * a CSV file change none, and Clear All Data puts them back to the start.
 */

/** The items with her letters for a group; `null` changes nothing (10.4). */
const withLetters = (
  items: PlannerItems,
  id: Id,
  typed: string | null,
): PlannerItems => {
  if (typed === null) return items;
  const letters = typedLetters(typed);
  const group = items.groups.find((entry) => entry.id === id);
  return group === undefined || group.letters === letters
    ? items
    : {
        ...items,
        groups: items.groups.map((entry) =>
          entry === group ? { ...group, letters } : entry,
        ),
      };
};

/**
 * The items after the form of a group was saved. An `id` that the planner does
 * not have is a new group, at the end of the list.
 */
export const withSavedGroup = (
  items: PlannerItems,
  { id, draft }: { id: Id; draft: GroupDraft },
  today: DateKey,
  newId: () => Id,
): PlannerItems => {
  const groups = screenGroupsOf(items);
  const was = groups.find((group) => group.id === id);
  const price = Number(draft.price) || 0;
  const name = draft.name.trim();
  const { currency } = draft;
  // A blank name is "Untitled Group" on a new group and "Untitled" on an
  // existing one. The legacy app differed in this way, and the port kept it.
  const next =
    was === undefined
      ? [
          ...groups,
          {
            id,
            name: name || "Untitled Group",
            price,
            currency,
            dates: [],
            monthlyOverrides: {},
          },
        ]
      : groups.map((group) =>
          group !== was
            ? group
            : {
                ...was,
                name: name || "Untitled",
                price,
                currency,
                // This month and later ones that still had the old price get
                // the new one, as the legacy app did (DEF-008).
                monthlyOverrides: cascadeDefaultPrice(
                  overridesOf(was),
                  was.price,
                  price,
                  monthKeyOf(today),
                ),
              },
        );
  return withLetters(
    withGroupTimes(
      withScreenGroups(items, next, newId),
      [timesOfDraft(id, draft.times)],
      today,
    ),
    id,
    draft.letters,
  );
};

/**
 * The items after a CSV import. The file replaces the groups and the lessons.
 * It holds no defaults, no message text and no time zone, so hers stay. It
 * throws with a message for the person holding the file when the tables cannot
 * hold it.
 */
export const itemsOfCsv = (
  items: PlannerItems,
  groups: Group[],
  newId: () => Id,
): PlannerItems => {
  const reasons = refusalsOf(groups);
  if (reasons.length > 0) {
    throw new Error(`${reasons.join(" ")} Nothing has been changed.`);
  }
  const converted = fromDocument(groups, items.timeZone, newId);
  return { ...items, groups: converted.groups, lessons: converted.lessons };
};

/**
 * The items after Undo the import. A backup replaced everything, so everything
 * goes back. A CSV file replaced the groups and the lessons only, so what she
 * saved since in the defaults, the text and the time zone stays; the lessons
 * come back into the zone of now.
 */
export const undoneImport = (
  now: PlannerItems,
  before: PlannerItems,
  from: "backup" | "csv",
  at: Date,
): PlannerItems =>
  from === "backup"
    ? before
    : withTimeZone(
        {
          ...now,
          timeZone: before.timeZone,
          groups: before.groups,
          lessons: before.lessons,
        },
        now.timeZone,
        at,
      );

/** The items after Clear All Data. Only the time zone stays. */
export const clearedItems = (items: PlannerItems): PlannerItems => ({
  timeZone: items.timeZone,
  groups: [],
  lessons: [],
  settings: FIRST_SETTINGS,
  template: null,
});
