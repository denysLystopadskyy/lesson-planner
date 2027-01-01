import type { Settings } from "../../shared/planner/types";
import { draftOfDefaults, type DefaultsDraft } from "./defaults-draft";
import { DEFAULT_TEMPLATE } from "./message";
import type { Route } from "./route";

/**
 * What the page Account holds while she is on it (batch 10.2): what she typed
 * and did not save, and what the page tells her.
 *
 * **An untouched form is `null` and shows the stored value.** It is never a
 * copy, so a load from another device reaches it, and it cannot save an old
 * text (DEF-064). Only a typed form is a copy. `App` counts that as an open
 * editor, and then no load replaces the planner under it.
 *
 * It is `App`'s state and not the page's, so that the render that shows a
 * loaded planner also drops what was typed on the old one.
 */
export type AccountState = {
  defaults: DefaultsDraft | null;
  text: string | null;
  /** The last thing she did in this form was to save it. */
  defaultsSaved: boolean;
  textSaved: boolean;
  /**
   * The message at the top of the page, or above the defaults. "clearing"
   * until the server has answered Clear All Data, and "cleared" after it.
   */
  notice: "clearing" | "cleared" | "older backup" | null;
};

export const NOTHING_TYPED: AccountState = {
  defaults: null,
  text: null,
  defaultsSaved: false,
  textSaved: false,
  notice: null,
};

/** What the planner holds now for the two forms. */
type Stored = { settings: Settings; template: string | null };

export const shownDefaults = (
  state: AccountState,
  stored: Stored,
): DefaultsDraft => state.defaults ?? draftOfDefaults(stored.settings);

export const shownText = (state: AccountState, stored: Stored): string =>
  state.text ?? stored.template ?? DEFAULT_TEMPLATE;

/** A value typed back to the stored one is an untouched form again. */
export const withTypedDefaults = (
  state: AccountState,
  next: DefaultsDraft,
  stored: Stored,
): AccountState => {
  const was = draftOfDefaults(stored.settings);
  const same =
    next.price === was.price &&
    next.currency === was.currency &&
    next.minutes === was.minutes;
  return { ...state, defaults: same ? null : next, defaultsSaved: false };
};

export const withTypedText = (
  state: AccountState,
  next: string,
  stored: Stored,
): AccountState => ({
  ...state,
  text: next === shownText(NOTHING_TYPED, stored) ? null : next,
  textSaved: false,
});

export const afterDefaultsSaved = (state: AccountState): AccountState => ({
  ...state,
  defaults: null,
  defaultsSaved: true,
  notice: null,
});

/** The message about an older backup is about the defaults, so it stays. */
export const afterTextSaved = (state: AccountState): AccountState => ({
  ...state,
  text: null,
  textSaved: true,
  notice: state.notice === "older backup" ? state.notice : null,
});

/**
 * Clear All Data is done when the server has taken it, and then it stays done:
 * an edit that she makes later can be unsaved without taking it back.
 */
export const withClearAnswered = (
  state: AccountState,
  unsaved: boolean,
): AccountState =>
  state.notice === "clearing" && !unsaved
    ? { ...state, notice: "cleared" }
    : state;

/**
 * After Undo the import. What she typed stays. The undo of a backup also takes
 * back what she saved since, so nothing beside the two buttons says "saved".
 */
export const afterUndo = (
  state: AccountState,
  from: "backup" | "csv",
): AccountState => ({
  ...state,
  notice: null,
  ...(from === "backup" ? { defaultsSaved: false, textSaved: false } : {}),
});

export const hasTyped = (state: AccountState): boolean =>
  state.defaults !== null || state.text !== null;

/** Is this address on the page? The time zone is a dialog over it. */
export const isOnAccount = (route: Route): boolean =>
  route.view === "account" ||
  route.view === "accountText" ||
  route.view === "timeZone";

const ACCOUNT: Route = { view: "account" };

/**
 * Which page to show for an address. The browser's Back changes the address
 * before the app can ask, so the page stays, with the question, while
 * something typed would go. A button of the app asks before it goes.
 */
export const routeToShow = (
  address: Route,
  typed: boolean,
): { route: Route; asksToDiscard: boolean } =>
  typed && !isOnAccount(address)
    ? { route: ACCOUNT, asksToDiscard: true }
    : { route: address, asksToDiscard: false };
