/**
 * The steps of the group dialog (batch 8.7): one editor with three uses. The
 * table is decision 5 of docs/plan/p8-07-lesson-times.md.
 */

/** How the dialog was opened: on a group, by Add Group, or by the setup. */
export type GroupUse = "open" | "add" | "setup";

export type GroupStep = "summary" | "details" | "calendar" | "editor";

export type GroupAction = "edit" | "schedule" | "done" | "cancel" | "skip";

/** Stub of the Red commit. */
export const nextStep = (
  _use: GroupUse,
  _step: GroupStep,
  _action: GroupAction,
): GroupStep | "closed" | "next group" => "summary";
