/* eslint-disable @typescript-eslint/no-unused-vars -- stubs until the Green commit */
import type {
  ChangesAnswer,
  ChangesRequest,
  ConflictAnswer,
  ReplaceRequest,
} from "../../shared/planner/changes.ts";
import type { Planner } from "../../shared/planner/types.ts";
import type { Db } from "../db.ts";

/**
 * Saving the planner (batch 8.4): changes, a replacement, and deleting it all.
 * The design is on docs/plan/p8-04-saving-routes.md.
 */

export const NOT_OPEN = "Open the planner first.";
export const RELOAD = "The planner was saved on another device. Reload it.";

export type SaveOutcome =
  | { status: 200; answer: ChangesAnswer }
  | { status: 400; error: string }
  | { status: 409; answer: ConflictAnswer }
  | { status: 503 };

export type ReplaceOutcome =
  | { status: 200; planner: Planner }
  | { status: 400; error: string }
  | { status: 409; answer: ConflictAnswer }
  | { status: 503 };

export type DeletedCounts = Record<
  | "history"
  | "lessons"
  | "months"
  | "groups"
  | "planners"
  | "versions"
  | "documents",
  number
>;

export const saveChanges = (
  _db: Db,
  _userId: string,
  _request: ChangesRequest,
  _now: Date,
): Promise<SaveOutcome> => Promise.reject(new Error("not implemented"));

export const replacePlanner = (
  _db: Db,
  _userId: string,
  _request: ReplaceRequest,
  _now: Date,
): Promise<ReplaceOutcome> => Promise.reject(new Error("not implemented"));

export const deletePlanner = (
  _db: Db,
  _userId: string,
): Promise<DeletedCounts> => Promise.reject(new Error("not implemented"));
