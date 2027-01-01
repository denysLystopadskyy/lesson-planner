import type { Settings } from "../../shared/planner/types";

/** Settings with every value there. */
export type FullSettings = Required<Settings>;

export const FIRST_SETTINGS: FullSettings = {
  defaultCurrency: "",
  defaultPriceMinor: -1,
  defaultMinutes: -1,
};

export const fullSettings = (_settings: Settings): FullSettings => {
  throw new Error("not implemented");
};
