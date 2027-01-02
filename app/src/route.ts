/**
 * The hash routes, as pure functions.
 *
 * A week is `#/week/<date>`: any day of a week opens that week, and a date
 * that cannot be shows the main screen. Since batch 10.4 a day is `#/day/<date>`
 * and a month is `#/month/<YYYY-MM>`.
 *
 * Hash routing and not the History API. It was chosen for the GitHub Pages
 * site, which had no server to rewrite paths (retired in batch 4.4). It stays,
 * because her bookmarks and shared links use it, and everything after the `#`
 * never reaches the server.
 *
 * **A group is addressed by its id** (batch 8.6b; the design, "Links"). Until
 * the switch the stored data had no ids, and a link named the group's place
 * in the list, which an import or a deletion could change. Since the move
 * every group has a stable id, so a link stays right across sessions and
 * devices. An old link with a number opens the main page.
 */

import { periodOf } from "../../shared/planner/amounts.ts";
import { isRealDate } from "./week";
import type { DateKey, MonthKey } from "./types";

export type Route =
  | { view: "main" }
  /** The list of groups, with a payment message in each row (batch 10.3). */
  | { view: "groups" }
  | { view: "group"; id: string }
  /** The pages that change a group (batch 10.3). Each has an address, so that
   * the browser's Back leads to the page before it. */
  | { view: "groupEdit"; id: string }
  /** People and times alone: **Enter details** on Groups. */
  | { view: "groupDetails"; id: string }
  /** The lesson dates, at a month or at the current one. */
  | { view: "groupDates"; id: string; month: MonthKey | null }
  | { view: "newGroup" }
  | { view: "account" }
  /** Account, at the text of the payment message (batch 10.2). */
  | { view: "accountText" }
  /** The time zone dialog, over the account page (batch 8.7). */
  | { view: "timeZone" }
  /** The groups that still need details, one after another (batch 8.7). */
  | { view: "setup" }
  /** The start time of one lesson (batch 8.7). */
  | { view: "lesson"; id: string }
  | { view: "week"; monday: DateKey }
  | { view: "day"; date: DateKey }
  | { view: "month"; month: MonthKey };

export const MAIN: Route = { view: "main" };

/**
 * Reads a route out of a location hash.
 *
 * Anything unrecognised is the main screen rather than an error: a hand-edited
 * URL, a stale bookmark and an empty hash should all show the planner instead
 * of a blank page.
 */
export const parseRoute = (hash: string): Route => {
  const path = hash.replace(/^#/, "");
  if (path === "/account") return { view: "account" };
  // The second is the address of the template editor, which batch 10.2 took
  // away: an old bookmark still leads to the text.
  if (path === "/account/text" || path === "/template") {
    return { view: "accountText" };
  }
  if (path === "/account/time-zone") return { view: "timeZone" };
  if (path === "/groups") return { view: "groups" };
  if (path === "/setup") return { view: "setup" };
  if (path === "/group/new") return { view: "newGroup" };

  const period = /^\/(day|week|month)\/(.+)$/.exec(path);
  const at = period?.[2] ?? "";
  if (period?.[1] === "week" && isRealDate(at)) {
    return { view: "week", monday: periodOf("week", at).first };
  }
  if (period?.[1] === "day" && isRealDate(at)) return { view: "day", date: at };
  // Any day of the month will do: a month is real when its first day is.
  if (period?.[1] === "month" && isRealDate(`${at}-01`)) {
    return { view: "month", month: at };
  }

  // A lower-case UUID, as the app makes them (DM-7). Whether the group or the
  // lesson exists is the caller's business, since only it knows which do. An
  // old link with a number falls through to the main screen (the design,
  // "Links").
  const item =
    /^\/(group|lesson)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/(.+))?$/.exec(
      path,
    );
  const id = item?.[2];
  if (id === undefined) return MAIN;
  const page = item?.[3];
  if (item?.[1] === "lesson") {
    return page === undefined ? { view: "lesson", id } : MAIN;
  }
  if (page === undefined) return { view: "group", id };
  if (page === "edit") return { view: "groupEdit", id };
  if (page === "details") return { view: "groupDetails", id };
  if (page === "dates") return { view: "groupDates", id, month: null };
  const month = /^dates\/(\d{4}-\d{2})$/.exec(page)?.[1];
  if (month !== undefined && isRealDate(`${month}-01`)) {
    return { view: "groupDates", id, month };
  }

  return MAIN;
};

/** The hash a route should be written as. */
export const formatRoute = (route: Route): string => {
  switch (route.view) {
    case "group":
      return `#/group/${route.id}`;
    case "groups":
      return "#/groups";
    case "groupEdit":
      return `#/group/${route.id}/edit`;
    case "groupDetails":
      return `#/group/${route.id}/details`;
    case "groupDates":
      return `#/group/${route.id}/dates${route.month === null ? "" : `/${route.month}`}`;
    case "lesson":
      return `#/lesson/${route.id}`;
    case "newGroup":
      return "#/group/new";
    case "account":
      return "#/account";
    case "accountText":
      return "#/account/text";
    case "timeZone":
      return "#/account/time-zone";
    case "setup":
      return "#/setup";
    case "week":
      return `#/week/${route.monday}`;
    case "day":
      return `#/day/${route.date}`;
    case "month":
      return `#/month/${route.month}`;
    case "main":
      return "#/";
  }
};
