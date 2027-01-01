import type { Settings } from "../../shared/planner/types";
import type { FullSettings } from "./settings";

export type DefaultsDraft = {
  price: string;
  currency: string;
  minutes: string;
};

export type DefaultsRefusal = { price: string | null; minutes: string | null };

export const draftOfDefaults = (_settings: Settings): DefaultsDraft => {
  throw new Error("not implemented");
};

export const defaultsRefusal = (_draft: DefaultsDraft): DefaultsRefusal => {
  throw new Error("not implemented");
};

export const settingsOfDraft = (_draft: DefaultsDraft): FullSettings => {
  throw new Error("not implemented");
};
