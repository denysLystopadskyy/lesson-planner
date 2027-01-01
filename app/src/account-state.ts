import type { Settings } from "../../shared/planner/types";
import type { DefaultsDraft } from "./defaults-draft";
import type { Route } from "./route";

/** Stubs of batch 10.2, part B. */
export type AccountState = {
  defaults: DefaultsDraft | null;
  text: string | null;
  defaultsSaved: boolean;
  textSaved: boolean;
  notice: "cleared" | "older backup" | null;
};

export const NOTHING_TYPED: AccountState = {
  defaults: null,
  text: null,
  defaultsSaved: false,
  textSaved: false,
  notice: null,
};

type Stored = { settings: Settings; template: string | null };

const todo = (): never => {
  throw new Error("not implemented");
};

export const shownDefaults = (
  _state: AccountState,
  _stored: Stored,
): DefaultsDraft => todo();
export const shownText = (_state: AccountState, _stored: Stored): string =>
  todo();
export const withTypedDefaults = (
  _state: AccountState,
  _next: DefaultsDraft,
  _stored: Stored,
): AccountState => todo();
export const withTypedText = (
  _state: AccountState,
  _next: string,
  _stored: Stored,
): AccountState => todo();
export const afterDefaultsSaved = (_state: AccountState): AccountState =>
  todo();
export const afterTextSaved = (_state: AccountState): AccountState => todo();
export const hasTyped = (_state: AccountState): boolean => todo();
export const isOnAccount = (_route: Route): boolean => todo();
export const routeToShow = (
  _address: Route,
  _typed: boolean,
): { route: Route; asksToDiscard: boolean } => todo();
