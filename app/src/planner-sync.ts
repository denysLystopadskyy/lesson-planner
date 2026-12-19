/* eslint-disable @typescript-eslint/no-unused-vars -- the stubs of the Red commit; Green replaces them */
import type {
  Change,
  ChangesAnswer,
  ChangesRequest,
  Conflict,
  ConflictAnswer,
  ReplaceRequest,
} from "../../shared/planner/changes";
import type {
  GroupItem,
  LessonItem,
  Planner,
  Settings,
  Versioned,
} from "../../shared/planner/types";

/**
 * The pure half of saving the planner (batch 8.5). Not switched on: only
 * tests import it until batch 8.6.
 */

/** What the screen holds. */
export type PlannerItems = {
  timeZone: string;
  groups: GroupItem[];
  lessons: LessonItem[];
  settings: Settings;
  template: string | null;
};

/** The last version of each item that the server gave. */
export type SavedView = {
  timeZone: Versioned<string>;
  groups: Versioned<GroupItem>[];
  lessons: Versioned<LessonItem>[];
  settings: Versioned<Settings> | null;
  template: Versioned<string | null> | null;
};

export type RequestLimits = { maxItems: number; maxBytes: number };

export type Choice = "mine" | "saved";

export type SyncPhase = "current" | "behind" | "behind-with-edits";

export type RevisionState = { phase: SyncPhase; base: number; seen: number };

export type RevisionEvent =
  | { type: "loaded"; revision: number }
  | { type: "answered"; revision: number; unsaved: boolean }
  | { type: "conflicted"; revision: number | null }
  | { type: "visible"; hiddenMs: number; unsaved: boolean }
  | { type: "edited" }
  | { type: "sent" };

/** A tab hidden longer than this loads the planner again (the design). */
export const STALE_AFTER_MS = 60_000;

const notYet = (): never => {
  throw new Error("not implemented");
};

export const viewOf = (_planner: Planner): SavedView => notYet();
export const itemsOf = (_view: SavedView): PlannerItems => notYet();
export const changesOf = (_items: PlannerItems, _view: SavedView): Change[] =>
  notYet();
export const hasUnsaved = (_items: PlannerItems, _view: SavedView): boolean =>
  notYet();
export const bytesOf = (_request: ChangesRequest): number => notYet();
export const requestsOf = (
  _changes: Change[],
  _view: SavedView,
  _limits?: RequestLimits,
): ChangesRequest[] => notYet();
export const afterSave = (
  _view: SavedView,
  _sent: Change[],
  _answer: ChangesAnswer,
): SavedView => notYet();
export const needsDialog = (_answer: ConflictAnswer): boolean => notYet();
export const resolve = (
  _items: PlannerItems,
  _view: SavedView,
  _conflicts: Conflict[],
  _choice: Choice,
): { items: PlannerItems; view: SavedView } => notYet();
export const replaceRequestOf = (
  _items: PlannerItems,
  _revision: number,
): ReplaceRequest => notYet();
export const startRevision = (_revision: number): RevisionState => notYet();
export const nextRevision = (
  _state: RevisionState,
  _event: RevisionEvent,
): RevisionState => notYet();
export const mustLoad = (_state: RevisionState): boolean => notYet();
