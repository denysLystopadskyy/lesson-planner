/* eslint-disable @typescript-eslint/no-unused-vars -- the stubs of the Red commit; Green replaces them */
import type {
  ChangesAnswer,
  ChangesRequest,
  ConflictAnswer,
  ReplaceRequest,
} from "../../shared/planner/changes";
import type { DateKey, Planner } from "../../shared/planner/types";

/**
 * The browser's half of the planner routes (batch 8.5). Not switched on:
 * only tests import it until batch 8.6.
 */

export type SendResult =
  | { kind: "saved"; answer: ChangesAnswer }
  | { kind: "conflict"; answer: ConflictAnswer };

export type ReplaceResult =
  | { kind: "saved"; planner: Planner }
  | { kind: "conflict"; answer: ConflictAnswer };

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

const notYet = (): never => {
  throw new Error("not implemented");
};

export const canonicalTimeZone = (_name: string): string | null => notYet();

export const browserTimeZone = (): string => notYet();

export const openPlanner = (
  _token: string,
  _timeZone: string,
  _confirmFrom?: DateKey,
): Promise<Planner> => Promise.resolve(notYet());

export const sendChanges = (
  _token: string,
  _request: ChangesRequest,
): Promise<SendResult> => Promise.resolve(notYet());

export const replacePlanner = (
  _token: string,
  _request: ReplaceRequest,
): Promise<ReplaceResult> => Promise.resolve(notYet());

export const deletePlanner = (_token: string): Promise<DeletedCounts> =>
  Promise.resolve(notYet());
