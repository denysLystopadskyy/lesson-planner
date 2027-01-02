import { describe, expect, it } from "vitest";
import { MAIN, formatRoute, parseRoute, type Route } from "./route";

/**
 * Reading and writing the hash.
 *
 * ISTQB technique: equivalence partitioning on the hash. A hash is one of the
 * known routes, a known route with a bad parameter, or something nobody wrote
 * on purpose — a stale bookmark, a hand-edited URL, a link that lost its tail.
 * The last partition is the one that matters, because it must show the planner
 * rather than a blank page.
 */

describe("parseRoute — equivalence partitioning", () => {
  it("An empty hash is the main screen", () => {
    expect(parseRoute("")).toEqual(MAIN);
    expect(parseRoute("#")).toEqual(MAIN);
    expect(parseRoute("#/")).toEqual(MAIN);
  });

  // Batch 8.6b: a group is `#/group/<id>`, its id a lower-case UUID (the
  // design, "Links").
  it("A group route carries its id", () => {
    expect(parseRoute("#/group/aaaaaaaa-0000-4000-8000-aaaaaaaaaaa1")).toEqual({
      view: "group",
      id: "aaaaaaaa-0000-4000-8000-aaaaaaaaaaa1",
    });
  });

  it("An old link with a number opens the main page", () => {
    expect(parseRoute("#/group/0")).toEqual(MAIN);
    expect(parseRoute("#/group/12")).toEqual(MAIN);
  });

  it("The add flow is its own route, not index -1", () => {
    // It was `{ index: -1 }` in the component's state before routing. A URL
    // saying "minus one" would be a puzzle in a shared link.
    expect(parseRoute("#/group/new")).toEqual({ view: "newGroup" });
  });

  // Batch 10.2: the message text is on Account. An old bookmark of the template
  // editor opens the page at the text.
  it("The message text has a route on Account, and the old one leads to it", () => {
    expect(parseRoute("#/account/text")).toEqual({ view: "accountText" });
    expect(parseRoute("#/template")).toEqual({ view: "accountText" });
  });

  // Batch 8.7: the first setup and the time zone are dialogs, and a dialog has
  // an address, so that Back closes it.
  it("The first setup and the time zone dialog have a route", () => {
    expect(parseRoute("#/setup")).toEqual({ view: "setup" });
    expect(parseRoute("#/account/time-zone")).toEqual({ view: "timeZone" });
    expect(formatRoute({ view: "setup" })).toBe("#/setup");
    expect(formatRoute({ view: "timeZone" })).toBe("#/account/time-zone");
  });

  it("A lesson route carries its id, and a value that is not a UUID is none", () => {
    const id = "aaaaaaaa-0000-4000-8000-aaaaaaaaaaa1";
    expect(parseRoute(`#/lesson/${id}`)).toEqual({ view: "lesson", id });
    expect(formatRoute({ view: "lesson", id })).toBe(`#/lesson/${id}`);
    expect(parseRoute("#/lesson/1")).toEqual(MAIN);
    expect(parseRoute("#/lesson/")).toEqual(MAIN);
  });

  it("A value that is not a lower-case UUID is not a group route", () => {
    // Each of these falls back to the main screen rather than opening a dialog
    // for a group that cannot exist.
    for (const hash of [
      "#/group/-1",
      "#/group/1.5",
      "#/group/",
      "#/group/one",
      "#/group/aaaaaaaa-0000-4000-8000-aaaaaaaaaaa1/extra",
      "#/group/AAAAAAAA-0000-4000-8000-AAAAAAAAAAA1",
      "#/group/aaaaaaaa-0000-4000-8000-aaaaaaaaaaa",
      "#/group",
    ]) {
      expect(parseRoute(hash), hash).toEqual(MAIN);
    }
  });

  it("An unknown route is the main screen, not an error", () => {
    for (const hash of [
      "#/nope",
      "#/Template",
      "#/GROUP/0",
      "#!/group/0",
      "#anything",
    ]) {
      expect(parseRoute(hash), hash).toEqual(MAIN);
    }
  });

  it("Any well-formed id parses, because only the app knows which groups exist", () => {
    // `parseRoute` deliberately does not check whether the group is there:
    // it has no way to know. The component renders the empty dialog state.
    expect(parseRoute("#/group/ffffffff-ffff-4fff-bfff-ffffffffffff")).toEqual({
      view: "group",
      id: "ffffffff-ffff-4fff-bfff-ffffffffffff",
    });
  });
});

describe("The week route — equivalence partitioning", () => {
  it("reads any day of a week as its Monday", () => {
    const week = { view: "week", monday: "2026-06-15" };
    expect(parseRoute("#/week/2026-06-15")).toEqual(week);
    expect(parseRoute("#/week/2026-06-21")).toEqual(week);
  });

  it("shows the main screen for a date that cannot be", () => {
    for (const hash of [
      "#/week/2026-02-30",
      "#/week/1999-12-31",
      "#/week/today",
      "#/week/",
    ]) {
      expect(parseRoute(hash), hash).toEqual(MAIN);
    }
  });
});

describe("formatRoute — equivalence partitioning", () => {
  it("Writes each route as the hash that parses back to it", () => {
    const routes: Route[] = [
      MAIN,
      { view: "newGroup" },
      { view: "account" },
      { view: "accountText" },
      { view: "group", id: "aaaaaaaa-0000-4000-8000-aaaaaaaaaaa1" },
      { view: "week", monday: "2026-06-15" },
    ];
    for (const route of routes) {
      // The round trip is the property worth asserting: a route written into
      // the URL bar has to come back as itself when the page is reloaded.
      expect(parseRoute(formatRoute(route)), formatRoute(route)).toEqual(route);
    }
  });

  /**
   * The account view is a route so it has a URL, the Back button closes it, and
   * a deep link works — the same reasons the dialogs became routes in 2b.9.
   *
   * The fall-through cases below it are the point of this test, not the hit:
   * an unknown hash must still be the planner. A stale bookmark to a route that
   * no longer exists should show her groups, never a blank page.
   */
  it("Reads the account view, and is not fooled by something near it", () => {
    expect(parseRoute("#/account")).toEqual({ view: "account" });
    expect(parseRoute("#/account/")).toEqual(MAIN);
    expect(parseRoute("#/account/text/")).toEqual(MAIN);
    expect(parseRoute("#/accounts")).toEqual(MAIN);
    expect(parseRoute("#/account/settings")).toEqual(MAIN);
  });

  it("Writes the main screen as a slash, not an empty hash", () => {
    // `location.hash = ""` leaves the previous hash in place in some browsers,
    // so the main route needs a path of its own.
    expect(formatRoute(MAIN)).toBe("#/");
  });
});

/**
 * Batch 10.3, C4: Groups is a place, and the pages that change a group have
 * addresses of their own.
 */
const GROUP_ID = "aaaaaaaa-0000-4000-8000-aaaaaaaaaaa1";
describe("10.3 C4 the addresses of Groups — equivalence partitioning", () => {
  it.each<[string, Route]>([
    ["#/groups", { view: "groups" }],
    [`#/group/${GROUP_ID}`, { view: "group", id: GROUP_ID }],
    [`#/group/${GROUP_ID}/edit`, { view: "groupEdit", id: GROUP_ID }],
    [`#/group/${GROUP_ID}/details`, { view: "groupDetails", id: GROUP_ID }],
    [
      `#/group/${GROUP_ID}/dates`,
      { view: "groupDates", id: GROUP_ID, month: null },
    ],
    [
      `#/group/${GROUP_ID}/dates/2026-07`,
      { view: "groupDates", id: GROUP_ID, month: "2026-07" },
    ],
  ])("%s is read, and written back the same", (hash, route) => {
    expect(parseRoute(hash)).toEqual(route);
    expect(formatRoute(route)).toBe(hash);
  });

  it.each([
    "#/groups/",
    "#/group/3/edit",
    `#/group/${GROUP_ID}/`,
    `#/group/${GROUP_ID}/delete`,
    `#/group/${GROUP_ID}/edit/2026-07`,
    `#/group/${GROUP_ID}/dates/`,
    `#/group/${GROUP_ID}/dates/2026-7`,
    `#/group/${GROUP_ID}/dates/2026-07/x`,
    `#/lesson/${GROUP_ID}/x`,
  ])("%s is the main page", (hash) => {
    expect(parseRoute(hash)).toEqual(MAIN);
  });
});

describe("10.3 C4 the month in the address of the dates — boundary value analysis", () => {
  it.each([
    ["1999-12", false],
    ["2000-01", true],
    ["2026-00", false],
    ["2026-01", true],
    ["2026-12", true],
    ["2026-13", false],
    ["2100-12", true],
    ["2101-01", false],
  ])("%s is a month: %s", (month, valid) => {
    expect(parseRoute(`#/group/${GROUP_ID}/dates/${month}`)).toEqual(
      valid ? { view: "groupDates", id: GROUP_ID, month } : MAIN,
    );
  });
});

describe("10.4 The day route and the month route — equivalence partitioning", () => {
  it.each([
    ["#/day/2026-06-17", { view: "day", date: "2026-06-17" }],
    ["#/month/2026-06", { view: "month", month: "2026-06" }],
  ])("reads %s, and writes it back", (hash, route) => {
    expect(parseRoute(hash)).toEqual(route);
    expect(formatRoute(route as Route)).toBe(hash);
  });

  it.each([
    "#/day/2026-02-30",
    "#/day/1999-12-31",
    "#/day/",
    "#/month/2026-13",
    "#/month/2026-06-15",
    "#/month/1999-12",
    "#/year/2026",
  ])("%s is the main page", (hash) => {
    expect(parseRoute(hash)).toEqual({ view: "main" });
  });
});
