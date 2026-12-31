/**
 * The steps of the group dialog (batch 8.7): one editor with three uses. The
 * table is decision 5 of docs/plan/p8-07-lesson-times.md.
 */

/** How the dialog was opened: on a group, by Add Group, or by the setup. */
export type GroupUse = "open" | "add" | "setup";

export type GroupStep = "summary" | "details" | "calendar" | "editor";

export type GroupAction = "edit" | "schedule" | "done" | "cancel" | "skip";

/** Where an action leads, for each use and step. What is not here cannot happen. */
const STEPS: Record<
  GroupUse,
  Partial<
    Record<
      GroupStep,
      Partial<Record<GroupAction, GroupStep | "closed" | "next group">>
    >
  >
> = {
  open: {
    summary: { edit: "editor", schedule: "calendar" },
    // The months stay on screen under the open editor.
    editor: { done: "summary", cancel: "summary", schedule: "calendar" },
    calendar: { done: "summary", cancel: "summary" },
  },
  add: {
    details: { done: "calendar", cancel: "closed" },
    calendar: { done: "editor", cancel: "closed" },
    editor: { done: "closed", cancel: "closed" },
  },
  setup: {
    editor: { done: "next group", skip: "next group" },
  },
};

/** An action that a step does not have leaves the dialog where it is. */
export const nextStep = (
  use: GroupUse,
  step: GroupStep,
  action: GroupAction,
): GroupStep | "closed" | "next group" => STEPS[use][step]?.[action] ?? step;
