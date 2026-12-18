/* eslint-disable @typescript-eslint/no-unused-vars -- stubs until the Green commit */
import type { GroupItem, LessonItem, Settings, Versioned } from "./types.ts";

/**
 * The names and checks of saving (batch 8.4), used by the server and, from
 * batch 8.5, by the browser.
 *
 * The types are fixed in the lesson tracking plan, "Names that several batches
 * share". The checks are pure, so both sides run the same ones.
 */

export type ItemKind =
  "group" | "lesson" | "settings" | "template" | "timeZone";

/** One changed item. A template of `null` is a value, not a deletion. */
export type Change = { kind: ItemKind; id: string; base: string | null } & (
  { value: unknown } | { deleted: true }
);

/** The body of `POST /api/planner/changes`. */
export type ChangesRequest = { changes: Change[] };

/** The body of `PUT /api/planner`; the server gives every item a new version. */
export type ReplaceRequest = {
  revision: number;
  timeZone: string;
  groups: GroupItem[];
  lessons: LessonItem[];
  settings: Settings;
  template: string | null;
};

export type ChangesAnswer = {
  revision: number;
  saved: { kind: ItemKind; id: string; updatedAt: string | null }[];
};

export type Conflict = {
  kind: ItemKind;
  id: string;
  reason: "newer" | "deleted" | "day-taken" | "group-deleted";
  current: Versioned<unknown> | null;
};

/** The body of every `409` of the saving routes. */
export type ConflictAnswer = {
  revision: number | null;
  conflicts: Conflict[];
  error?: string;
};

/** 256 KB and 500 items for one `changes` request, 2 MB for a replacement. */
export const CHANGES_MAX_BYTES = 262_144;
export const CHANGES_MAX_ITEMS = 500;
export const REPLACE_MAX_BYTES = 2_097_152;

/** An IANA name such as `Europe/Warsaw` or `UTC`; an offset is refused. */
export const isTimeZone = (_value: unknown): _value is string => {
  throw new Error("not implemented");
};

/** Why this is not a group the tables can hold, or `null`. */
export const groupProblem = (_value: unknown): string | null => {
  throw new Error("not implemented");
};

/** Why this is not a lesson the tables can hold, or `null`. */
export const lessonProblem = (_value: unknown): string | null => {
  throw new Error("not implemented");
};

/** The body of `changes`, or why it was refused. */
export const parseChanges = (
  _body: unknown,
): { request: ChangesRequest } | { error: string } => {
  throw new Error("not implemented");
};

/** The body of `PUT`, or why it was refused. */
export const parseReplace = (
  _body: unknown,
): { request: ReplaceRequest } | { error: string } => {
  throw new Error("not implemented");
};

/** Are two values the same, in a normal form (keys in any order)? */
export const sameValue = (_a: unknown, _b: unknown): boolean => {
  throw new Error("not implemented");
};
