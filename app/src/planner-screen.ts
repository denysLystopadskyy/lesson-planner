import { toDocument } from "../../shared/planner/convert.ts";
import {
  DEFAULT_USUAL_MINUTES,
  type Group,
  type GroupItem,
  type Id,
  type LessonItem,
} from "../../shared/planner/types.ts";
import { usualTimeOn } from "./lesson-times";
import type { PlannerItems } from "./planner-sync";

/**
 * The screens of the switched-on app (batch 8.6b).
 *
 * The store holds the planner's items, with ids (`PlannerItems`). The screens
 * and the modules they use (`schedule.ts`, `message.ts`, `csv.ts`) keep the
 * old group shape, `Group`, which is what the payment message has always
 * been made from. Each group on screen carries its group's id, so an edit
 * reaches the right group, and a link can name it (`#/group/<id>`).
 *
 * Two pure functions join the two pictures:
 *
 * - `screenGroupsOf` shows the items as groups: `toDocument`, the same
 *   conversion the move compares with, so every payment message is the one
 *   the move proved equal (batch 8.6a, C4);
 * - `withScreenGroups` takes an edited list back into the items. **A lesson
 *   is matched by its group and day.** A day that stays keeps its lesson,
 *   unchanged; a day that is added is a new lesson with a new id and the
 *   group's usual time of that weekday (batch 8.7); a day that goes deletes
 *   its lesson, with a time she set by hand. So no edit gives a kept lesson another day, and
 *   none writes `movedTo` (the condition that DEF-050 to DEF-055 rest on).
 *
 * The month rows of the screen give the month prices; their dates are not
 * stored, because they are the month's dates of the group (`refusalsOf`
 * refuses a document where they are not).
 */

/** A group as the screens show it: the old shape, with its group's id. */
export type ScreenGroup = Group & { id: Id };

/** A lesson the old document can show: planned or completed. */
const isHeld = (lesson: LessonItem): boolean =>
  lesson.status === "planned" || lesson.status === "completed";

/** A price in minor units: 19.99 is 1999, as the move writes it. */
const toMinor = (price: number): number => Math.round(price * 100);

/** The items as the screen's groups, in their order, each with its id. */
export const screenGroupsOf = (
  items: Pick<PlannerItems, "groups" | "lessons">,
): ScreenGroup[] => {
  // By position, then by id: two devices that add a group at the same time
  // give both one position, and every read must show them in one order.
  const ordered = [...items.groups].sort(
    (a, b) =>
      a.position - b.position || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  return toDocument(ordered, items.lessons).map((group, index) => ({
    ...group,
    id: ordered[index]?.id ?? "",
  }));
};

/** One group of the screen as an item, on top of what the item held. */
const groupItemOf = (
  group: ScreenGroup,
  position: number,
  was: GroupItem | undefined,
  defaultCurrency: string,
): GroupItem => ({
  id: group.id,
  name: group.name,
  priceMinor: toMinor(group.price),
  currency: group.currency ?? defaultCurrency,
  participants: was?.participants ?? null,
  usualTimes: was?.usualTimes ?? {},
  usualMinutes: was?.usualMinutes ?? DEFAULT_USUAL_MINUTES,
  position,
  months: Object.fromEntries(
    Object.entries(group.monthlyOverrides ?? {}).map(([month, row]) => [
      month,
      toMinor(row.price),
    ]),
  ),
  ...(was?.color === undefined ? {} : { color: was.color }),
  ...(was?.letters === undefined ? {} : { letters: was.letters }),
});

/**
 * The items after an edit of the screen. Groups take the screen's values and
 * order; what the screen does not show (participants, usual times, the sign)
 * stays.
 * Lessons are matched by group and day, as the file comment says; a lesson
 * the old document cannot show (cancelled, postponed, moved) is kept as it
 * is. An item that did not change stays the same object, and an unchanged
 * screen gives back the same items (final review of 8.6b, finding 5).
 *
 * A group keeps its position while the screen's order allows it; only a
 * group that must move gets the next number. So deleting a group changes no
 * other group, and another device's edit of those groups is no conflict
 * (finding 4).
 */
export const withScreenGroups = (
  items: PlannerItems,
  groups: readonly ScreenGroup[],
  newId: () => Id,
): PlannerItems => {
  const wasGroup = new Map(items.groups.map((group) => [group.id, group]));
  let last = -1;
  const nextGroups = groups.map((group) => {
    const was = wasGroup.get(group.id);
    const position =
      was !== undefined && was.position > last ? was.position : last + 1;
    last = position;
    const next = groupItemOf(
      group,
      position,
      was,
      items.settings.defaultCurrency,
    );
    return was !== undefined && sameGroup(was, next) ? was : next;
  });
  const lessons: LessonItem[] = [];
  for (const group of groups) {
    const item = nextGroups.find((next) => next.id === group.id);
    if (item === undefined) continue;
    const own = items.lessons.filter((lesson) => lesson.groupId === group.id);
    const wanted = new Set(group.dates);
    for (const lesson of own) {
      if (!isHeld(lesson) || wanted.has(lesson.localDate)) lessons.push(lesson);
    }
    const held = new Set(own.filter(isHeld).map((lesson) => lesson.localDate));
    for (const date of [...wanted].sort()) {
      if (held.has(date)) continue;
      lessons.push({
        id: newId(),
        groupId: group.id,
        localDate: date,
        // The usual time of its weekday (batch 8.7), also for a past date.
        startTime: usualTimeOn(item, date),
        minutes: item.usualMinutes,
        timeZone: items.timeZone,
        status: "planned",
        movedTo: null,
        chargedMonth: date.slice(0, 7),
        stillPaid: false,
        closedAt: null,
        earned: null,
      });
    }
  }
  return sameItems(items.groups, nextGroups) &&
    sameItems(items.lessons, lessons)
    ? items
    : { ...items, groups: nextGroups, lessons };
};

/** Equal records, whatever the order of their keys. */
const sameRecord = (
  a: Readonly<Record<string, unknown>>,
  b: Readonly<Record<string, unknown>>,
): boolean => {
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => Object.hasOwn(b, key) && a[key] === b[key])
  );
};

/**
 * Equal groups, field by field. Not by `JSON.stringify`: a group read from
 * the server may hold its keys, or its months, in another order.
 */
const sameGroup = (a: GroupItem, b: GroupItem): boolean =>
  a.id === b.id &&
  a.name === b.name &&
  a.priceMinor === b.priceMinor &&
  a.currency === b.currency &&
  a.participants === b.participants &&
  sameRecord(a.usualTimes, b.usualTimes) &&
  a.usualMinutes === b.usualMinutes &&
  a.position === b.position &&
  sameRecord(a.months, b.months) &&
  a.color === b.color &&
  a.letters === b.letters;

/** The same objects, in any order. */
const sameItems = <T>(was: readonly T[], next: readonly T[]): boolean => {
  if (was.length !== next.length) return false;
  const kept = new Set(was);
  return next.every((item) => kept.has(item));
};
