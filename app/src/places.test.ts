import { describe, expect, it } from "vitest";
import {
  drawnRoute,
  isPageThatEdits,
  keepsMonth,
  keepsReview,
  parentOf,
  placeOf,
  routeToShow,
  showsReview,
  type Review,
} from "./places";
import { MAIN, type Route } from "./route";

/**
 * The three places and the way between the pages — plan batch 10.3. The ids
 * are invented.
 */

const ID = "aaaaaaaa-0000-4000-8000-aaaaaaaaaaa1";
const OTHER = "aaaaaaaa-0000-4000-8000-aaaaaaaaaaa2";

const WEEK: Route = { view: "week", monday: "2026-06-15" };
const LESSON: Route = { view: "lesson", id: ID };
const GROUPS: Route = { view: "groups" };
const GROUP: Route = { view: "group", id: ID };
const EDIT: Route = { view: "groupEdit", id: ID };
const DETAILS: Route = { view: "groupDetails", id: ID };
const DATES: Route = { view: "groupDates", id: ID, month: null };
const JULY: Route = { view: "groupDates", id: ID, month: "2026-07" };
const NEW: Route = { view: "newGroup" };
const SETUP: Route = { view: "setup" };
const ACCOUNT: Route = { view: "account" };
const TEXT: Route = { view: "accountText" };
const ZONE: Route = { view: "timeZone" };

const ALL = [
  MAIN,
  WEEK,
  LESSON,
  GROUPS,
  GROUP,
  EDIT,
  DETAILS,
  DATES,
  JULY,
  NEW,
  SETUP,
  ACCOUNT,
  TEXT,
  ZONE,
];

/** "groupDates aaaa… 2026-07": one name for each address. */
const nameOf = (route: Route): string => Object.values(route).join(" ");

/** For the names of the cases. */
const named = (routes: readonly Route[]) =>
  routes.map((route): [string, Route] => [nameOf(route), route]);

describe("10.3 C4 the place of an address — equivalence partitioning", () => {
  it.each(named([MAIN, WEEK, LESSON]))("%s is Calendar", (_, route) => {
    expect(placeOf(route)).toBe("calendar");
  });
  it.each(named([GROUPS, GROUP, EDIT, DETAILS, DATES, JULY, NEW, SETUP]))(
    "%s is Groups",
    (_, route) => {
      expect(placeOf(route)).toBe("groups");
    },
  );
  it.each(named([ACCOUNT, TEXT, ZONE]))("%s is Account", (_, route) => {
    expect(placeOf(route)).toBe("account");
  });
});

describe("10.3 C6 the page above an address, for a link that was opened first — equivalence partitioning", () => {
  it.each<[string, Route, Route]>([
    ["a group leads to Groups", GROUP, GROUPS],
    ["its editor leads to the group", EDIT, GROUP],
    ["its dates lead to the group", JULY, GROUP],
    ["Enter details leads to Groups", DETAILS, GROUPS],
    ["a new group leads to Groups", NEW, GROUPS],
    ["the round leads to Groups", SETUP, GROUPS],
    ["a lesson leads to Calendar", LESSON, MAIN],
    ["the time zone leads to Account", ZONE, ACCOUNT],
  ])("%s", (_, route, parent) => {
    expect(parentOf(route)).toEqual(parent);
  });

  it.each(named([MAIN, WEEK, GROUPS, ACCOUNT, TEXT]))(
    "%s leads to Calendar",
    (_, route) => {
      expect(parentOf(route)).toEqual(MAIN);
    },
  );
});

describe("10.3 C6 what an address shows — decision table testing", () => {
  const withGroup = { hasGroup: (id: string) => id === ID, settingUp: false };
  const without = { hasGroup: () => false, settingUp: false };

  it.each(named([GROUP, EDIT, DETAILS, DATES, JULY]))(
    "%s is itself while the group is there, and Groups when it is gone",
    (_, route) => {
      expect(drawnRoute(route, withGroup)).toBe(route);
      expect(drawnRoute(route, without)).toEqual(GROUPS);
    },
  );

  it("The round is itself while it is open, and Groups with nothing to do", () => {
    expect(drawnRoute(SETUP, { ...without, settingUp: true })).toBe(SETUP);
    expect(drawnRoute(SETUP, withGroup)).toEqual(GROUPS);
  });

  it.each(named([MAIN, WEEK, LESSON, GROUPS, NEW, ACCOUNT, TEXT, ZONE]))(
    "%s does not depend on the groups",
    (_, route) => {
      expect(drawnRoute(route, without)).toBe(route);
    },
  );
});

describe("10.3 C8 the pages that edit, where a load must wait — equivalence partitioning", () => {
  it("They are the editor, the details, the dates, a new group and the round", () => {
    expect(ALL.filter(isPageThatEdits)).toEqual([
      EDIT,
      DETAILS,
      DATES,
      JULY,
      NEW,
      SETUP,
    ]);
  });
});

describe("10.3 C7 the page that stays while something typed would go — decision table testing", () => {
  it.each(named(ALL))("Nothing typed: %s shows itself", (_, address) => {
    expect(routeToShow(address, null)).toEqual({
      route: address,
      asksToDiscard: false,
    });
  });

  it.each(named([EDIT, DETAILS, DATES, NEW, SETUP, ACCOUNT, GROUPS]))(
    "Typed on %s: every other page asks, and the page stays",
    (name, held) => {
      for (const address of ALL.filter((one) => nameOf(one) !== name)) {
        // Account and its text are one page, and the zone is a dialog over it.
        if (held === ACCOUNT && placeOf(address) === "account") continue;
        const shown = routeToShow(address, held);
        expect(shown.route, nameOf(address)).toBe(held);
        expect(shown.asksToDiscard, nameOf(address)).toBe(true);
      }
    },
  );

  it("Typed, and the same page again: no question", () => {
    expect(routeToShow({ ...EDIT }, EDIT)).toEqual({
      route: EDIT,
      asksToDiscard: false,
    });
    for (const address of [ACCOUNT, TEXT, ZONE]) {
      expect(routeToShow(address, ACCOUNT)).toEqual({
        route: address,
        asksToDiscard: false,
      });
    }
  });

  it("The dates of another month, or of another group, are another page", () => {
    expect(routeToShow(DATES, JULY).asksToDiscard).toBe(true);
    expect(
      routeToShow({ view: "groupEdit", id: OTHER }, EDIT).asksToDiscard,
    ).toBe(true);
  });
});

describe("10.3 C9 the payment message under review — decision table testing", () => {
  const fromRow: Review = { groupId: ID, monthKey: "2026-06", from: "groups" };
  const fromGroup: Review = { ...fromRow, from: "group" };

  it("It shows only over the page that it was opened from", () => {
    expect(ALL.filter((route) => showsReview(route, fromRow))).toEqual([
      GROUPS,
    ]);
    expect(ALL.filter((route) => showsReview(route, fromGroup))).toEqual([
      GROUP,
    ]);
    expect(showsReview({ view: "group", id: OTHER }, fromGroup)).toBe(false);
  });

  // Batch 10.4: **Payment messages** of a month.
  it("Opened from the calendar, it shows on the calendar only, and not beside a lesson", () => {
    const fromCalendar: Review = { ...fromRow, from: "calendar" };
    const shows = ALL.filter((route) => showsReview(route, fromCalendar));
    expect(shows).toContainEqual(WEEK);
    expect(shows).not.toContainEqual(LESSON);
    expect(shows.map((route) => placeOf(route))).toEqual(
      shows.map(() => "calendar"),
    );
  });

  // "Edit the text" goes to Account, and the way back shows the message again.
  it("It is kept on Account too, and nowhere else", () => {
    expect(ALL.filter((route) => keepsReview(route, fromRow))).toEqual([
      GROUPS,
      ACCOUNT,
      TEXT,
      ZONE,
    ]);
    expect(ALL.filter((route) => keepsReview(route, fromGroup))).toEqual([
      GROUP,
      ACCOUNT,
      TEXT,
      ZONE,
    ]);
  });
});

describe("10.3 C9 the month that she chose on Groups — state transition testing", () => {
  const review: Review = { groupId: ID, monthKey: "2026-06", from: "groups" };

  it("It stays on every page of the place Groups", () => {
    expect(ALL.filter((route) => keepsMonth(route, null))).toEqual([
      GROUPS,
      GROUP,
      EDIT,
      DETAILS,
      DATES,
      JULY,
      NEW,
      SETUP,
    ]);
  });

  it("It also stays while she edits the text of a message under review", () => {
    expect(keepsMonth(TEXT, review)).toBe(true);
    expect(keepsMonth(ACCOUNT, review)).toBe(true);
    expect(keepsMonth(ACCOUNT, null)).toBe(false);
    // Calendar ends it, also with a message that is still remembered.
    expect(keepsMonth(MAIN, review)).toBe(false);
  });
});
