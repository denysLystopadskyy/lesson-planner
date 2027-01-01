import type { Settings } from "../../shared/planner/types";
import { groupsAndLessonsOf } from "./backup";
import { screenGroupsOf } from "./planner-screen";
import type { PlannerItems } from "./planner-sync";
import type { SyncState } from "./store";
import type { Group } from "./types";

/**
 * The words of the questions on the page Account (batch 10.2), as the owner
 * approved them in the demo. They stand here, and not in the dialogs, so that
 * a unit test holds what each question says is lost.
 */

/** The question before a file replaces the planner. */
export type LoadQuestion = {
  title: string;
  /** How much the planner holds now, and how much the file has. */
  now: string;
  file: string;
  lines: string[];
};

/**
 * Was the file saved before the default price and length existed? **Ask it of
 * the settings of the file, never of the stored ones:** an account that never
 * saved its defaults has none of the two either. Every newer file has both.
 */
export const isFromBeforeDefaults = (settings: Settings): boolean =>
  settings.defaultPriceMinor === undefined &&
  settings.defaultMinutes === undefined;

/** "3 groups, 26 lessons" */
export const groupsAndLessons = (items: PlannerItems): string =>
  groupsAndLessonsOf(screenGroupsOf(items));

export const backupQuestion = (
  now: PlannerItems,
  file: PlannerItems,
): LoadQuestion => ({
  title: "Replace your planner with this backup?",
  now: groupsAndLessons(now),
  file: `${groupsAndLessons(file)}, ${file.template === null ? "no" : "a"} message text`,
  lines: [
    "The file replaces all groups, lessons, defaults and the message text.",
    ...(isFromBeforeDefaults(file.settings)
      ? [
          "It is from an older version and has no default price and no default length. They become 0 and 90 minutes.",
        ]
      : []),
  ],
});

export const csvQuestion = (
  now: PlannerItems,
  file: Group[],
): LoadQuestion => ({
  title: "Replace your planner with this CSV file?",
  now: groupsAndLessons(now),
  file: groupsAndLessonsOf(file),
  lines: [
    "The file replaces all groups and lessons. It has no lesson times, no states and no number of people: they will be lost.",
    "Your defaults, your message text and your time zone stay.",
  ],
});

/** A message of the page: what happened, and a line about it or "". */
export type NoticeWords = { strong: string; rest: string };

/**
 * How Clear All Data stands. "Deleted" only after the server took it: offline
 * the screen is empty at once, and her account still has everything.
 */
export const clearWords = (
  done: boolean,
  { problem, conflict }: Pick<SyncState, "problem" | "conflict">,
): NoticeWords => {
  if (done) {
    return {
      strong: "All groups and lessons are deleted.",
      rest: "The message text and the defaults are back to the start.",
    };
  }
  // `SyncNotice` and the conflict dialog say why.
  if (conflict !== null || problem?.kind === "refused") {
    return { strong: "Nothing is deleted in your account.", rest: "" };
  }
  if (problem !== null) {
    return {
      strong: "Not deleted yet.",
      rest: "The app cannot save in your account now, and it keeps trying. Keep this page open until the top says “Saved”.",
    };
  }
  return { strong: "Deleting all groups and lessons…", rest: "" };
};

export const defaultsSavedText = (groups: number): string => {
  if (groups === 0) return "Defaults saved";
  return groups === 1
    ? "Defaults saved. Your 1 group keeps its values."
    : `Defaults saved. Your ${String(groups)} groups keep their values.`;
};
