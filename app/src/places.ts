import type { Id } from "../../shared/planner/types";
import { MAIN, formatRoute, type Route } from "./route";
import type { MonthKey } from "./types";

/**
 * The three places of the app and the way between its pages (batch 10.3), as
 * pure functions: which place an address belongs to, what it shows, and what
 * stays on the screen while something typed would go. `App` keeps the state.
 */

export type Place = "calendar" | "groups" | "account";

const GROUPS: Route = { view: "groups" };
const ACCOUNT: Route = { view: "account" };

/** The place that the bar marks as the current one. */
export const placeOf = (route: Route): Place => {
  switch (route.view) {
    case "main":
    case "week":
    case "day":
    case "month":
    case "lesson":
      return "calendar";
    case "groups":
    case "group":
    case "groupEdit":
    case "groupDetails":
    case "groupDates":
    case "newGroup":
    case "setup":
      return "groups";
    case "account":
    case "accountText":
    case "timeZone":
      return "account";
  }
};

/**
 * Where a page leads when nothing of the app is behind it: she opened the app
 * with a link to that page. Otherwise it leads to where she came from.
 */
export const parentOf = (route: Route): Route => {
  switch (route.view) {
    case "groupEdit":
    case "groupDates":
      return { view: "group", id: route.id };
    case "group":
    case "groupDetails":
    case "newGroup":
    case "setup":
      return GROUPS;
    case "timeZone":
      return ACCOUNT;
    default:
      return MAIN;
  }
};

/**
 * What an address shows. A group that is gone, because it was deleted on
 * another device or replaced by a file, leads to Groups, and so does the round
 * when no group needs details.
 */
export const drawnRoute = (
  address: Route,
  planner: { hasGroup: (id: Id) => boolean; settingUp: boolean },
): Route => {
  switch (address.view) {
    case "group":
    case "groupEdit":
    case "groupDetails":
    case "groupDates":
      return planner.hasGroup(address.id) ? address : GROUPS;
    case "setup":
      return planner.settingUp ? address : GROUPS;
    default:
      return address;
  }
};

/** A page that holds a copy of what it edits: no load may replace it. */
export const isPageThatEdits = (route: Route): boolean =>
  route.view === "groupEdit" ||
  route.view === "groupDetails" ||
  route.view === "groupDates" ||
  route.view === "newGroup" ||
  route.view === "setup";

/** Account has three addresses. The text is on it, and the zone is over it. */
const isSamePage = (a: Route, b: Route): boolean =>
  (placeOf(a) === "account" && placeOf(b) === "account") ||
  formatRoute(a) === formatRoute(b);

/**
 * Which page to show for an address. The browser's Back changes the address
 * before the app can ask, so the page with something typed, `held`, stays with
 * the question. A button of the app asks before it goes.
 */
export const routeToShow = (
  address: Route,
  held: Route | null,
): { route: Route; asksToDiscard: boolean } =>
  held !== null && !isSamePage(address, held)
    ? { route: held, asksToDiscard: true }
    : { route: address, asksToDiscard: false };

/** A payment message under review, and the page that it was opened from. */
export type Review = {
  groupId: Id;
  monthKey: MonthKey;
  /** `calendar`: **Payment messages** of a month (batch 10.4). */
  from: "groups" | "group" | "calendar";
};

export const showsReview = (route: Route, review: Review): boolean => {
  switch (review.from) {
    case "groups":
      return route.view === "groups";
    case "group":
      return route.view === "group" && route.id === review.groupId;
    case "calendar":
      return placeOf(route) === "calendar" && route.view !== "lesson";
  }
};

/** **Edit the text** leads to Account, and the way back shows the message again. */
export const keepsReview = (route: Route, review: Review): boolean =>
  showsReview(route, review) || placeOf(route) === "account";

/**
 * Does the month that she chose on Groups stay? She comes back to it from a
 * group, and from the text of a message. From another place the page opens on
 * the month of the day again.
 */
export const keepsMonth = (route: Route, review: Review | null): boolean =>
  placeOf(route) === "groups" ||
  (review !== null && keepsReview(route, review));
