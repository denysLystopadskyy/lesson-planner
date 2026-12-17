/**
 * The hash routes, as pure functions.
 *
 * A week is `#/week/<date>`: any day of a week opens that week, and a date
 * that cannot be shows the main screen.
 *
 * Hash routing and not the History API. It was chosen for the GitHub Pages
 * site, which had no server to rewrite paths (retired in batch 4.4). It stays,
 * because her bookmarks and shared links use it, and everything after the `#`
 * never reaches the server.
 *
 * **The group is addressed by its array position, and that is a known
 * weakness.** A group's identity today *is* its index — the stored data has no
 * id field (see .claude/context/storage-data-contract.md). So a link to
 * `#/group/1` points at whatever is second in the array, and a CSV import,
 * which replaces everything, can put a different group there. Deleting a group
 * shifts every link after it. A stable id needed a schema change, and Phase 6
 * dropped it (storage-data-contract.md, 2026-11-15: no group ids), so a link
 * stays reliable within a session and a guess between them.
 */

import { isRealDate, mondayOf } from "./week";
import type { DateKey } from "./types";

export type Route =
  | { view: "main" }
  | { view: "group"; index: number }
  | { view: "newGroup" }
  | { view: "template" }
  | { view: "account" }
  | { view: "week"; monday: DateKey };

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
  if (path === "/template") return { view: "template" };
  if (path === "/account") return { view: "account" };
  if (path === "/group/new") return { view: "newGroup" };

  const week = /^\/week\/(.+)$/.exec(path);
  const date = week?.[1];
  if (date !== undefined && isRealDate(date)) {
    return { view: "week", monday: mondayOf(date) };
  }

  const group = /^\/group\/(\d+)$/.exec(path);
  if (group !== null) {
    const index = Number(group[1]);
    // A negative index cannot be written by the regexp, but a huge one can;
    // whether the group exists is the caller's business, since only it knows
    // how many there are.
    return { view: "group", index };
  }

  return MAIN;
};

/** The hash a route should be written as. */
export const formatRoute = (route: Route): string => {
  switch (route.view) {
    case "group":
      return `#/group/${String(route.index)}`;
    case "newGroup":
      return "#/group/new";
    case "template":
      return "#/template";
    case "account":
      return "#/account";
    case "week":
      return `#/week/${route.monday}`;
    case "main":
      return "#/";
  }
};
