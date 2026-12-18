import type { SQL } from "drizzle-orm";

import type { Planner } from "../../shared/planner/types.ts";
import type { DbExecutor } from "../db.ts";

/** Batch 8.3, red commit: the names only. */

export type PlannerReads = Record<
  "planner" | "groups" | "months" | "lessons" | "documents",
  SQL
>;

export type PlannerRows = Record<keyof PlannerReads, Record<string, unknown>[]>;

export const plannerReads = (_userId: string): PlannerReads => {
  throw new Error("not implemented");
};

export const plannerFromRows = (_rows: PlannerRows): Planner => {
  throw new Error("not implemented");
};

export const readPlanner = (
  _db: DbExecutor,
  _userId: string,
): Promise<Planner> => {
  throw new Error("not implemented");
};
