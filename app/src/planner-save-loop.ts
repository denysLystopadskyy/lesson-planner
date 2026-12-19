import type { ActionDispatch } from "react";
import type { GetToken } from "./documents-api";
import type { Action, PlannerState } from "./store";

/** Stub (batch 8.6b, Red). */
export const createPlannerSync = (_options: {
  getToken: GetToken;
  dispatch: ActionDispatch<[Action]>;
  revision: number;
  first: PlannerState;
  timeZone: string;
}): {
  observe: (next: PlannerState) => void;
  start: () => void;
  stop: () => void;
  controls: { keepMine: () => void; useSaved: () => void; reload: () => void };
} => {
  throw new Error("not implemented");
};
