import type { Conflict } from "../../shared/planner/changes.ts";
import type { GroupItem, LessonItem } from "../../shared/planner/types";
import type { PlannerItems } from "./planner-sync";

/**
 * The sentences of the conflict dialog (batch 8.6b): one for each conflict
 * of a `409`, by its reason (the design, "Two devices"). A group is named by
 * its name on screen, or as the server holds it; a lesson by its group and
 * day.
 */

const quoted = (name: string): string => `“${name}”`;

/** A group's name: on screen, or as the server holds it, or a description. */
const groupName = (
  items: PlannerItems,
  id: string,
  stored?: GroupItem,
): string => {
  const name =
    items.groups.find((group) => group.id === id)?.name ?? stored?.name;
  return name === undefined ? "a group" : `the group ${quoted(name)}`;
};

/** A lesson: its group and day, on screen or as the server holds it. */
const lessonName = (
  items: PlannerItems,
  id: string,
  stored?: LessonItem,
): string => {
  const lesson = items.lessons.find((item) => item.id === id) ?? stored;
  return lesson === undefined
    ? "a lesson"
    : `the lesson of ${groupName(items, lesson.groupId)} on ${lesson.localDate}`;
};

/** What a conflict is about, in words. */
const subject = (items: PlannerItems, conflict: Conflict): string => {
  switch (conflict.kind) {
    case "group":
      return groupName(
        items,
        conflict.id,
        conflict.current?.value as GroupItem | undefined,
      );
    case "lesson":
      return lessonName(
        items,
        conflict.id,
        conflict.reason === "day-taken"
          ? undefined
          : (conflict.current?.value as LessonItem | undefined),
      );
    case "settings":
      return "the default currency";
    case "template":
      return "the payment template";
    case "timeZone":
      return "the time zone";
  }
};

/** One line per conflict: what the other device did. */
export const conflictLine = (
  items: PlannerItems,
  conflict: Conflict,
): string => {
  const what = subject(items, conflict);
  switch (conflict.reason) {
    case "newer":
      return `${capital(what)} was changed on another device.`;
    case "deleted":
      return `${capital(what)} was deleted on another device.`;
    case "day-taken": {
      const lesson = items.lessons.find((item) => item.id === conflict.id);
      const day = lesson === undefined ? "the same day" : lesson.localDate;
      const group =
        lesson === undefined ? "the group" : groupName(items, lesson.groupId);
      return `Another device added a lesson to ${group} on ${day}.`;
    }
    case "group-deleted": {
      const lesson = items.lessons.find((item) => item.id === conflict.id);
      const group =
        lesson === undefined
          ? "A group"
          : capital(groupName(items, lesson.groupId));
      return `${group} was deleted on another device, and this screen has a lesson in it.`;
    }
    case "lessons-changed":
      return `You deleted ${groupName(items, conflict.id, conflict.current.value)}, but another device added or changed its lessons.`;
  }
};

const capital = (text: string): string =>
  text.charAt(0).toUpperCase() + text.slice(1);
