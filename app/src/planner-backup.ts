/* eslint-disable @typescript-eslint/no-unused-vars -- the stubs of the Red commit; Green replaces them */
import type { Id } from "../../shared/planner/types";
import type { PlannerItems } from "./planner-sync";

/**
 * Backup files of version 2, and version 1 through the conversion of the
 * move (batch 8.5). Not switched on: only tests import it until batch 8.6.
 */

export const PLANNER_BACKUP_VERSION = 2;

export type PlannerBackupCounts = {
  groups: number;
  lessons: number;
  months: number;
  templateChars: number;
};

export type PlannerBackup = {
  format: string;
  schemaVersion: typeof PLANNER_BACKUP_VERSION;
  exportedAt: string;
  source: { origin: string };
  counts: PlannerBackupCounts;
  fingerprint: string;
  data: PlannerItems;
};

const notYet = (): never => {
  throw new Error("not implemented");
};

export const createPlannerBackup = (
  _data: PlannerItems,
  _exportedAt: Date,
  _origin: string,
): PlannerBackup => notYet();

export const serializePlannerBackup = (_backup: PlannerBackup): string =>
  notYet();

/**
 * Reads a backup file of version 1 or 2 as the items of a planner, or throws
 * with a message for the person holding the file.
 */
export const parsePlannerBackup = (
  _text: string,
  _account: { timeZone: string; newId: () => Id },
): PlannerItems => notYet();
