import type { Id } from "../../shared/planner/types";
import type { MonthKey } from "./types";
import type { Route } from "./route";

/** The three places of the app. */
export type Place = "calendar" | "groups" | "account";

/** A payment message under review, and the page that it was opened from. */
export type Review = {
  groupId: Id;
  monthKey: MonthKey;
  from: "groups" | "group";
};

const notYet = (): never => {
  throw new Error("not implemented");
};

export const placeOf: (route: Route) => Place = notYet;
export const parentOf: (route: Route) => Route = notYet;
export const drawnRoute: (
  address: Route,
  planner: { hasGroup: (id: Id) => boolean; settingUp: boolean },
) => Route = notYet;
export const isPageThatEdits: (route: Route) => boolean = notYet;
export const routeToShow: (
  address: Route,
  held: Route | null,
) => { route: Route; asksToDiscard: boolean } = notYet;
export const showsReview: (route: Route, review: Review) => boolean = notYet;
export const keepsReview: (route: Route, review: Review) => boolean = notYet;
export const keepsMonth: (route: Route, review: Review | null) => boolean =
  notYet;
