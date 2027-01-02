import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Change, Conflict } from "../../shared/planner/changes.ts";
import { CLOSED } from "../../shared/planner/messages.ts";
import type {
  GroupItem,
  LessonItem,
  Planner,
} from "../../shared/planner/types";
import { createPlannerSync } from "./planner-save-loop";
import type { PlannerItems } from "./planner-sync";
import {
  initialState,
  isUnsaved,
  plannerReducer,
  type Action,
  type PlannerState,
} from "./store";

/**
 * The save loop of the switched-on app, `createPlannerSync` (batch 8.6b,
 * test condition C21). It replaces the loop of batch 6.2, which saved three
 * documents, and keeps its rules: an edit waits one second, an edit made
 * during a request goes in the same run, a refusal is not repeated on a
 * timer, a failure is, and a `409` waits for her choice.
 *
 * New: it sends the changed items (`POST /api/planner/changes`), a
 * replacement (`PUT /api/planner`) for a restore, an import, an undo and
 * Clear All, and it loads the planner again (`POST /api/planner/open`) when
 * the revision rule of batch 8.5 says so.
 *
 * Component testing, as the old loop's tests: the real loop, the real
 * reducer and the real `planner-api.ts`, with only `fetch` and the clock
 * replaced. **React's render lag is modelled**: a dispatch reduces into
 * `screen` and does not call `observe`; an edit is followed by a render.
 * State transition testing; the technique of each group is in its title.
 */

const T0 = "2026-06-15T09:00:00.000Z";
const T1 = "2026-06-15T09:00:01.000Z";
const T2 = "2026-06-15T09:00:02.000Z";
const G1 = "aaaaaaaa-0000-4000-8000-aaaaaaaaaaa1";

/** It has its sign (batch 10.4), so an edit of something else leaves it alone. */
const groupOf = (priceMinor: number): GroupItem => ({
  id: G1,
  name: "Monday",
  priceMinor,
  currency: "UAH",
  participants: null,
  usualTimes: {},
  usualMinutes: 60,
  position: 0,
  months: {},
  color: 1,
  letters: "MO",
});

const plannerOf = (
  revision = 1,
  priceMinor = 10000,
  replacedRevision = 0,
): Planner => ({
  revision,
  replacedRevision,
  timeZone: { value: "Europe/Warsaw", updatedAt: T0 },
  confirmFrom: null,
  groups: [{ value: groupOf(priceMinor), updatedAt: T0 }],
  lessons: [],
  settings: { value: { defaultCurrency: "UAH" }, updatedAt: T0 },
  template: { value: "Lessons for {{month}}.", updatedAt: T0 },
});

/** A request the loop has sent and the test has not answered yet. */
type Sent = {
  method: string;
  path: string;
  body: unknown;
  answer: (status: number, json: unknown) => void;
  fail: () => void;
};

let sent: Sent[];

const request = (index: number): Sent => {
  const found = sent[index];
  if (found === undefined) {
    throw new Error(
      `request ${String(index)} was never sent; ${String(sent.length)} were`,
    );
  }
  return found;
};

/** The changes of the nth request. */
const changesOf = (index: number): Change[] =>
  (request(index).body as { changes: Change[] }).changes;

/** A saved answer to a changes request: every change saved at `at`. */
const savedAnswer = (
  index: number,
  revision: number,
  at: string,
  written = true,
) => ({
  revision,
  written,
  saved: changesOf(index).map((change) => ({
    kind: change.kind,
    id: change.id,
    updatedAt: "deleted" in change ? null : at,
  })),
});

beforeEach(() => {
  sent = [];
  vi.useFakeTimers({ now: new Date(T0) });
  const target = new EventTarget();
  vi.stubGlobal("window", target);
  vi.stubGlobal(
    "document",
    Object.assign(new EventTarget(), {
      visibilityState: "visible",
    }),
  );
  vi.stubGlobal(
    "fetch",
    (url: string, init: RequestInit) =>
      new Promise<Response>((resolve, reject) => {
        sent.push({
          method: init.method ?? "GET",
          path: url,
          body:
            typeof init.body === "string"
              ? (JSON.parse(init.body) as unknown)
              : null,
          answer: (status, json) => {
            resolve(new Response(JSON.stringify(json), { status }));
          },
          fail: () => {
            reject(new TypeError("offline"));
          },
        });
      }),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const settle = () => vi.advanceTimersByTimeAsync(0);
const advance = (ms: number) => vi.advanceTimersByTimeAsync(ms);

const startLoop = (planner: Planner = plannerOf()) => {
  let screen: PlannerState = initialState(planner);
  const loop = createPlannerSync({
    getToken: () => Promise.resolve("token"),
    dispatch: (action: Action) => {
      screen = plannerReducer(screen, action);
    },
    revision: planner.revision,
    first: screen,
    timeZone: "Europe/Warsaw",
  });
  loop.start();

  const render = () => {
    for (let drawn = null; drawn !== screen;) {
      drawn = screen;
      loop.observe(screen);
    }
  };

  /** The teacher changes the group's price; React draws it. */
  const setPrice = (priceMinor: number) => {
    screen = plannerReducer(screen, {
      type: "items/edit",
      items: { ...screen.items, groups: [groupOf(priceMinor)] },
    });
    render();
  };

  return {
    get screen() {
      return screen;
    },
    loop,
    render,
    setPrice,
    /** An action reaches the reducer, and React has not drawn it yet. */
    reduce: (action: Action) => {
      screen = plannerReducer(screen, action);
    },
    /** Any edit of the items; React draws it. */
    edit: (items: PlannerState["items"]) => {
      screen = plannerReducer(screen, { type: "items/edit", items });
      render();
    },
    replace: (groups: GroupItem[]) => {
      screen = plannerReducer(screen, {
        type: "items/replace",
        items: { ...screen.items, groups, lessons: [] },
      });
      render();
    },
  };
};

describe("C21 an edit is sent as changes — state transition testing", () => {
  it("an edit waits one second, then one request carries the changed group on its version", async () => {
    const h = startLoop();
    h.setPrice(11000);
    expect(h.screen.sync.status).toBe("saving");
    await advance(999);
    expect(sent).toHaveLength(0);
    await advance(1);

    expect(request(0)).toMatchObject({
      method: "POST",
      path: "/api/planner/changes",
    });
    expect(changesOf(0)).toEqual([
      { kind: "group", id: G1, base: T0, value: groupOf(11000) },
    ]);
    request(0).answer(200, savedAnswer(0, 2, T1));
    await settle();
    h.render();

    expect(h.screen.sync).toMatchObject({ status: "saved", savedAt: T1 });
    expect(isUnsaved(h.screen)).toBe(false);
  });

  it("an edit made while a request is out is sent by a second request, on the new version", async () => {
    const h = startLoop();
    h.setPrice(11000);
    await advance(1000);
    h.setPrice(12000); // the first request has not been answered
    request(0).answer(200, savedAnswer(0, 2, T1));
    await settle();

    expect(changesOf(1)).toEqual([
      { kind: "group", id: G1, base: T1, value: groupOf(12000) },
    ]);
    request(1).answer(200, savedAnswer(1, 3, T2));
    await settle();
    h.render();
    expect(h.screen.sync).toMatchObject({ status: "saved", savedAt: T2 });
    expect(sent).toHaveLength(2);
  });

  it("an edit undone before the timer fires settles at saved, and nothing is sent", async () => {
    const h = startLoop();
    h.setPrice(11000);
    h.setPrice(10000);
    await advance(5000);

    expect(sent).toHaveLength(0);
    expect(h.screen.sync.status).toBe("saved");
  });
});

describe("C21 a failed save — equivalence partitioning of the answer", () => {
  it.each([
    [400, "The value is not a planner."],
    [413, "The request is too large."],
  ])(
    "a %i is shown as refused, not repeated on a timer, and the next edit sends again",
    async (status, error) => {
      const h = startLoop();
      h.setPrice(11000);
      await advance(1000);
      request(0).answer(status, { error });
      await settle();
      h.render();

      expect(h.screen.sync).toMatchObject({
        status: "retrying",
        problem: { kind: "refused", message: error },
      });
      await advance(60_000);
      expect(sent).toHaveLength(1);

      h.setPrice(11500);
      await advance(1000);
      expect(sent).toHaveLength(2);
    },
  );

  it("no answer is retried after one second, and the retry saves", async () => {
    const h = startLoop();
    h.setPrice(11000);
    await advance(1000);
    request(0).fail();
    await settle();
    h.render();
    expect(h.screen.sync).toMatchObject({
      status: "retrying",
      problem: { kind: "network" },
    });

    await advance(1000);
    request(1).answer(200, savedAnswer(1, 2, T1));
    await settle();
    h.render();
    expect(h.screen.sync).toMatchObject({ status: "saved", problem: null });
  });

  it("a 409 with no conflicts (a rule of the database) is refused with its reason, not a dialog", async () => {
    const h = startLoop();
    h.setPrice(11000);
    await advance(1000);
    request(0).answer(409, {
      revision: 1,
      conflicts: [],
      error: "A rule of the database refused the change.",
    });
    await settle();
    h.render();

    expect(h.screen.sync).toMatchObject({
      status: "retrying",
      conflict: null,
      problem: {
        kind: "refused",
        message: "A rule of the database refused the change.",
      },
    });
  });
});

describe("C21 a conflict — decision table of her choice", () => {
  const newer = (priceMinor: number): Conflict => ({
    kind: "group",
    id: G1,
    reason: "newer",
    current: { value: groupOf(priceMinor), updatedAt: T2 },
  });

  const conflicted = async () => {
    const h = startLoop();
    h.setPrice(11000);
    await advance(1000);
    request(0).answer(409, { revision: 2, conflicts: [newer(13000)] });
    await settle();
    h.render();
    return h;
  };

  it("a 409 with conflicts opens the dialog, keeps her edit, and sends nothing more", async () => {
    const h = await conflicted();

    expect(h.screen.sync).toMatchObject({
      status: "conflict",
      conflict: { kind: "items", conflicts: [newer(13000)] },
    });
    expect(h.screen.items.groups[0]?.priceMinor).toBe(11000);
    h.setPrice(11500);
    await advance(60_000);
    expect(sent).toHaveLength(1);
  });

  it("keep mine: her value is sent again on the stored version", async () => {
    const h = await conflicted();
    h.loop.controls.keepMine();
    h.render();
    await advance(1000);

    expect(changesOf(1)).toEqual([
      { kind: "group", id: G1, base: T2, value: groupOf(11000) },
    ]);
  });

  it("use the saved one: the screen takes the stored value and nothing is sent", async () => {
    const h = await conflicted();
    h.loop.controls.useSaved();
    h.render();
    await advance(60_000);

    expect(h.screen.items.groups[0]?.priceMinor).toBe(13000);
    expect(h.screen.sync).toMatchObject({ status: "saved", conflict: null });
    expect(isUnsaved(h.screen)).toBe(false);
    // The tab was behind after the conflict, and nothing is unsent: it loads.
    expect(sent.slice(1).map((sent) => sent.path)).toEqual([
      "/api/planner/open",
    ]);
  });
});

describe("10.4 C13 another device only gave the group its sign — state transition testing", () => {
  it("nothing is asked: her edit goes again on the new version, and then the planner is loaded", async () => {
    const planner = plannerOf();
    const { color, letters, ...unsigned } = groupOf(10000);
    planner.groups = [{ value: unsigned, updatedAt: T0 }];
    const h = startLoop(planner);
    h.setPrice(11000);
    await advance(1000);
    request(0).answer(409, {
      revision: 2,
      conflicts: [
        {
          kind: "group",
          id: G1,
          reason: "newer",
          current: { value: { ...unsigned, color, letters }, updatedAt: T2 },
        },
      ],
    });
    await settle();
    h.render();

    expect(h.screen.sync.conflict).toBeNull();
    expect(changesOf(1)).toEqual([
      { kind: "group", id: G1, base: T2, value: groupOf(11000) },
    ]);
    request(1).answer(200, savedAnswer(1, 3, T2));
    await settle();
    h.render();
    expect(request(2).path).toBe("/api/planner/open");
  });
});

describe("10.4 C13 this tab worked out another sign than the one that is stored — decision table testing", () => {
  const unsigned = groupOf(10000);
  delete unsigned.color;
  delete unsigned.letters;
  /** Her edit goes out, and the server holds a first sign of another device. */
  const meets = async (edit: GroupItem) => {
    const planner = plannerOf();
    planner.groups = [{ value: unsigned, updatedAt: T0 }];
    const h = startLoop(planner);
    h.edit({ ...h.screen.items, groups: [edit] });
    await advance(1000);
    request(0).answer(409, {
      revision: 2,
      conflicts: [
        {
          kind: "group",
          id: G1,
          reason: "newer",
          current: {
            value: { ...unsigned, color: 5, letters: "M2" },
            updatedAt: T2,
          },
        },
      ],
    });
    await settle();
    h.render();
    return h;
  };

  it("the stored sign stays, on the server and on her screen (DM-46)", async () => {
    const h = await meets({ ...unsigned, priceMinor: 11000 });
    const kept = { ...unsigned, priceMinor: 11000, color: 5, letters: "M2" };
    expect(changesOf(1)).toEqual([
      { kind: "group", id: G1, base: T2, value: kept },
    ]);
    expect(h.screen.items.groups).toEqual([kept]);
  });

  it("letters that she typed in this edit are hers, and the stored colour stays", async () => {
    const h = await meets({ ...unsigned, letters: "MG" });
    const kept = { ...unsigned, color: 5, letters: "MG" };
    expect(changesOf(1)).toEqual([
      { kind: "group", id: G1, base: T2, value: kept },
    ]);
    expect(h.screen.items.groups).toEqual([kept]);
  });
});

/**
 * The first edit gives every group its sign, also the groups that she did not
 * touch. Such a group goes out with the edit, and it must not stand against a
 * real change of another device (review 1 of the screens, finding F1).
 */
describe("10.4 C35 only a sign is new here, and another device changed the group — decision table testing", () => {
  const G2 = "aaaaaaaa-0000-4000-8000-aaaaaaaaaaa2";
  const noSign = (value: GroupItem): GroupItem => {
    const bare = { ...value };
    delete bare.color;
    delete bare.letters;
    return bare;
  };
  const alpha = noSign(groupOf(10000));
  const beta = noSign({ ...groupOf(20000), id: G2, name: "Bet", position: 1 });
  const signedBeta = { ...beta, priceMinor: 21000, color: 2, letters: "BE" };
  const lessonOf = (groupId: string, localDate: string): LessonItem => ({
    id: `bbbbbbbb-0000-4000-8000-0000${localDate.replaceAll("-", "")}`,
    groupId,
    localDate,
    startTime: null,
    minutes: 60,
    timeZone: "Europe/Warsaw",
    status: "planned",
    movedTo: null,
    chargedMonth: localDate.slice(0, 7),
    stillPaid: false,
    closedAt: null,
    earned: null,
  });
  const alphasLesson = lessonOf(G1, "2026-06-15");
  const newer = (value: GroupItem): Conflict => ({
    kind: "group",
    id: value.id,
    reason: "newer",
    current: { value, updatedAt: T2 },
  });
  const deleted: Conflict = {
    kind: "group",
    id: G1,
    reason: "deleted",
    current: null,
  };

  /** She changes the price of Beta; `more` is what else she does. */
  const meets = async (
    conflicts: Conflict[],
    more: (items: PlannerItems) => PlannerItems = (items) => items,
    meanwhile: (items: PlannerItems) => PlannerItems | null = () => null,
  ) => {
    const planner = plannerOf();
    planner.groups = [alpha, beta].map((value) => ({ value, updatedAt: T0 }));
    planner.lessons = [{ value: alphasLesson, updatedAt: T0 }];
    const h = startLoop(planner);
    h.edit(
      more({
        ...h.screen.items,
        groups: [alpha, { ...beta, priceMinor: 21000 }],
      }),
    );
    await advance(1000);
    const next = meanwhile(h.screen.items);
    if (next !== null) h.reduce({ type: "items/edit", items: next });
    request(0).answer(409, { revision: 2, conflicts });
    await settle();
    h.render();
    return h;
  };

  it.each([
    [
      "a new price, and its sign",
      { ...alpha, priceMinor: 99900, color: 1, letters: "MO" },
      [] as Change[],
    ],
    [
      "a new price, from a tab that knows no signs",
      { ...alpha, priceMinor: 99900 },
      [
        {
          kind: "group",
          id: G1,
          base: T2,
          value: { ...alpha, priceMinor: 99900, color: 1, letters: "MO" },
        },
      ] as Change[],
    ],
  ])(
    "%s: no question, their change stays, and hers goes out",
    async (_, theirs, alsoSent) => {
      const h = await meets([newer(theirs)]);
      expect(h.screen.sync.conflict).toBeNull();
      expect(h.screen.items.groups).toEqual([
        { ...theirs, color: 1, letters: "MO" },
        signedBeta,
      ]);
      expect(changesOf(1)).toEqual([
        ...alsoSent,
        { kind: "group", id: G2, base: T0, value: signedBeta },
      ]);
    },
  );

  it("they deleted it: no question, it goes from her screen with its lessons, and hers goes out", async () => {
    const h = await meets([deleted]);
    expect(h.screen.sync.conflict).toBeNull();
    expect(h.screen.items.groups).toEqual([signedBeta]);
    expect(h.screen.items.lessons).toEqual([]);
    expect(changesOf(1)).toEqual([
      { kind: "group", id: G2, base: T0, value: signedBeta },
    ]);
  });

  it("they deleted it, and she added a lesson to it here: the question stays", async () => {
    const h = await meets([deleted], (items) => ({
      ...items,
      lessons: [...items.lessons, lessonOf(G1, "2026-06-22")],
    }));
    expect(h.screen.sync.conflict).toEqual({
      kind: "items",
      conflicts: [deleted],
    });
  });

  it("she changed it too: the question stays", async () => {
    const real = newer({
      ...alpha,
      priceMinor: 99900,
      color: 1,
      letters: "MO",
    });
    const h = await meets([real], (items) => ({
      ...items,
      groups: items.groups.map((group) =>
        group.id === G1 ? { ...group, priceMinor: 5000 } : group,
      ),
    }));
    expect(h.screen.sync.conflict).toEqual({
      kind: "items",
      conflicts: [real],
    });
  });

  it("she typed letters of her own for it, and they deleted it: the question stays", async () => {
    const h = await meets([deleted], (items) => ({
      ...items,
      groups: items.groups.map((group) =>
        group.id === G1 ? { ...group, color: 1, letters: "ZQ" } : group,
      ),
    }));
    expect(h.screen.sync.conflict).toEqual({
      kind: "items",
      conflicts: [deleted],
    });
  });

  it("she gives it another name while the answer is on its way: her name and their price both stay", async () => {
    const theirs = { ...alpha, priceMinor: 99900, color: 1, letters: "MO" };
    const h = await meets([newer(theirs)], undefined, (items) => ({
      ...items,
      groups: items.groups.map((group) =>
        group.id === G1 ? { ...group, name: "Mondays" } : group,
      ),
    }));
    expect(h.screen.sync.conflict).toBeNull();
    expect(h.screen.items.groups[0]).toEqual({ ...theirs, name: "Mondays" });
  });

  it("she deletes a group, and they gave it one more lesson: the question stays, and nothing is sent again", async () => {
    const real: Conflict = {
      kind: "group",
      id: G1,
      reason: "lessons-changed",
      current: {
        value: { ...alpha, color: 1, letters: "MO" },
        updatedAt: T2,
      },
      lessons: [{ value: lessonOf(G1, "2026-06-22"), updatedAt: T2 }],
    };
    const h = await meets([real], (items) => ({
      ...items,
      groups: items.groups.filter(({ id }) => id !== G1),
      lessons: [],
    }));
    expect(h.screen.sync.conflict).toEqual({
      kind: "items",
      conflicts: [real],
    });
    await advance(60_000);
    expect(sent).toHaveLength(1);
  });
});

describe("C21 the revision rule in the loop — state transition testing", () => {
  it("an answer that jumps (another device saved), nothing unsent: the planner is loaded and shown", async () => {
    const h = startLoop(plannerOf(1));
    h.setPrice(11000);
    await advance(1000);
    request(0).answer(200, savedAnswer(0, 5, T1));
    await settle();

    expect(request(1)).toMatchObject({
      method: "POST",
      path: "/api/planner/open",
      body: { timeZone: "Europe/Warsaw" },
    });
    request(1).answer(200, plannerOf(5, 14000));
    await settle();
    h.render();
    expect(h.screen.items.groups[0]?.priceMinor).toBe(14000);
    expect(isUnsaved(h.screen)).toBe(false);
  });

  it("an answer that fits loads nothing", async () => {
    const h = startLoop(plannerOf(1));
    h.setPrice(11000);
    await advance(1000);
    request(0).answer(200, savedAnswer(0, 2, T1));
    await settle();
    await advance(60_000);

    expect(sent).toHaveLength(1);
  });

  it("a retry after a lost answer writes nothing at base + 1, and loads once", async () => {
    const h = startLoop(plannerOf(1));
    h.setPrice(11000);
    await advance(1000);
    request(0).fail(); // the server saved it, the answer was lost
    await settle();
    await advance(1000);
    request(1).answer(200, savedAnswer(1, 2, T1, false));
    await settle();

    expect(request(2).path).toBe("/api/planner/open");
    request(2).answer(200, plannerOf(2, 11000));
    await settle();
    await advance(60_000);
    expect(sent).toHaveLength(3);
  });

  it("a load answered after a new edit leaves the edit on screen, and the edit is sent", async () => {
    const h = startLoop(plannerOf(1));
    h.setPrice(11000);
    await advance(1000);
    request(0).answer(200, savedAnswer(0, 5, T1));
    await settle();
    h.setPrice(12000); // while the load is out
    request(1).answer(200, plannerOf(5, 14000));
    await settle();
    h.render();

    expect(h.screen.items.groups[0]?.priceMinor).toBe(12000);
    await advance(1000);
    expect(request(2).path).toBe("/api/planner/changes");
  });

  it("visible again after more than a minute, nothing unsent: the planner is loaded", async () => {
    const h = startLoop(plannerOf(1));
    Object.assign(document, { visibilityState: "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
    await advance(60_001);
    Object.assign(document, { visibilityState: "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
    await settle();

    expect(request(0).path).toBe("/api/planner/open");
    request(0).answer(200, plannerOf(1));
    await settle();
    h.render();
    expect(sent).toHaveLength(1);
  });

  it("visible again after exactly a minute: nothing is loaded", async () => {
    startLoop(plannerOf(1));
    Object.assign(document, { visibilityState: "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
    await advance(60_000);
    Object.assign(document, { visibilityState: "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
    await settle();

    expect(sent).toHaveLength(0);
  });
});

describe("C21 a replacement — state transition testing", () => {
  it("is sent as PUT on the revision of the last load, and the later edit as changes", async () => {
    const h = startLoop(plannerOf(4));
    h.replace([groupOf(20000)]);
    await advance(1000);

    expect(request(0)).toMatchObject({ method: "PUT", path: "/api/planner" });
    expect(request(0).body).toMatchObject({
      revision: 4,
      groups: [groupOf(20000)],
      lessons: [],
    });
    h.setPrice(21000); // while the PUT is out
    request(0).answer(200, plannerOf(5, 20000));
    await settle();

    expect(request(1).path).toBe("/api/planner/changes");
    expect(changesOf(1)).toEqual([
      { kind: "group", id: G1, base: T0, value: groupOf(21000) },
    ]);
  });

  it("an old revision (409): nothing is replaced, and Reload shows the saved planner", async () => {
    const h = startLoop(plannerOf(4));
    h.replace([]);
    await advance(1000);
    request(0).answer(409, {
      revision: 6,
      conflicts: [],
      error: "The planner changed since it was loaded.",
    });
    await settle();
    h.render();
    expect(h.screen.sync).toMatchObject({
      status: "conflict",
      conflict: { kind: "replaced" },
    });

    const done = h.loop.controls.reload();
    await settle();
    expect(request(1).path).toBe("/api/planner/open");
    request(1).answer(200, plannerOf(6, 30000));
    await settle();
    h.render();
    expect(await done).toBeNull(); // loaded: no problem to show
    expect(h.screen.items.groups[0]?.priceMinor).toBe(30000);
    expect(h.screen.sync).toMatchObject({ status: "saved", conflict: null });
    expect(isUnsaved(h.screen)).toBe(false);
  });
});

describe("C21 Reload after a refused replacement — state transition testing", () => {
  it("shows the saved planner even when an edit was made while it loaded", async () => {
    const h = startLoop(plannerOf(4));
    h.replace([]);
    await advance(1000);
    request(0).answer(409, { revision: 6, conflicts: [] });
    await settle();
    h.render();

    void h.loop.controls.reload();
    await settle();
    h.setPrice(99_900); // while the load is out
    request(1).answer(200, plannerOf(6, 30000));
    await settle();
    h.render();

    // She asked to see the saved planner: the load is not dropped.
    expect(h.screen.items.groups[0]?.priceMinor).toBe(30000);
    expect(h.screen.sync.conflict).toBeNull();
  });
});

describe("C21 the warning before the page closes — equivalence partitioning", () => {
  const closing = () => {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  };

  it("warns while an edit is unsent, and not once it is saved", async () => {
    const h = startLoop();
    expect(closing()).toBe(false);
    h.setPrice(11000);
    expect(closing()).toBe(true);
    await advance(1000);
    request(0).answer(200, savedAnswer(0, 2, T1));
    await settle();
    h.render();
    expect(closing()).toBe(false);
  });
});

/**
 * The cases of the loop of batch 6.2 that the new loop keeps, ported when
 * the old loop went (batch 8.6b, the comparison of test titles): React's
 * render lag, an edit undone at each point of a save, and a save that fails
 * half way.
 */
describe("C21 kept from the loop of batch 6.2 — state transition testing", () => {
  it("a retry that starts before React has drawn the failure still ends at saved", async () => {
    const h = startLoop();
    h.setPrice(11000);
    await advance(1000);
    request(0).fail();
    await settle();
    // The reducer says retrying; the loop has not seen that state yet.
    expect(h.screen.sync.status).toBe("retrying");

    window.dispatchEvent(new Event("online"));
    await settle();
    request(1).answer(200, savedAnswer(1, 2, T1));
    await settle();

    expect(h.screen.sync).toMatchObject({
      status: "saved",
      savedAt: T1,
      problem: null,
    });
  });

  it("an edit drawn after the reducer has already moved to saved still shows saving", async () => {
    const h = startLoop();
    h.setPrice(11000);
    await advance(1000);

    // The next edit reaches the reducer, React has drawn it, and its effect
    // has not run yet.
    const drawn = plannerReducer(h.screen, {
      type: "items/edit",
      items: { ...h.screen.items, groups: [groupOf(12000)] },
    });
    request(0).answer(200, savedAnswer(0, 2, T1));
    await settle();
    h.loop.observe(drawn);

    expect(isUnsaved(drawn)).toBe(true);
    expect(h.screen.sync.status).toBe("saving");
  });

  it("an edit undone while its request is out, and the request fails: the retry settles at saved", async () => {
    const h = startLoop();
    h.setPrice(11000);
    await advance(1000);
    h.setPrice(10000); // a request is out, so this is left to the loop

    request(0).fail();
    await settle();
    h.render();
    expect(h.screen.sync.status).toBe("retrying");

    await advance(1000); // the retry finds nothing left to send

    expect(sent).toHaveLength(1);
    expect(h.screen.sync).toMatchObject({ status: "saved", problem: null });
  });

  it("a refused save whose edit is undone settles at saved, with no timer left", async () => {
    const h = startLoop();
    h.setPrice(11000);
    await advance(1000);
    request(0).answer(400, { error: "The value is not a planner." });
    await settle();
    h.render();
    expect(h.screen.sync).toMatchObject({
      status: "retrying",
      problem: { kind: "refused" },
    });

    h.setPrice(10000); // back to what the server holds

    expect(h.screen.sync).toMatchObject({ status: "saved", problem: null });
    await advance(120_000);
    expect(sent).toHaveLength(1);
  });

  it("a failed save whose edit is undone settles at saved when the retry runs", async () => {
    const h = startLoop();
    h.setPrice(11000);
    await advance(1000);
    request(0).answer(500, { error: "boom" });
    await settle();
    h.render();
    expect(h.screen.sync).toMatchObject({
      status: "retrying",
      problem: { kind: "network" },
    });

    h.setPrice(10000);
    await advance(1000);

    expect(sent).toHaveLength(1);
    expect(h.screen.sync).toMatchObject({ status: "saved", problem: null });
  });

  it("a save split in two, the first saved and the second failed: only the second is sent again", async () => {
    const h = startLoop();
    const day = (n: number) =>
      new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10);
    const lessons = Array.from({ length: 600 }, (_, n) => ({
      id: `aaaaaaaa-0000-4000-8000-${String(n).padStart(3, "0")}aaaaaaaaa`,
      groupId: G1,
      localDate: day(n),
      startTime: null,
      minutes: 60,
      timeZone: "Europe/Warsaw",
      status: "planned" as const,
      movedTo: null,
      chargedMonth: day(n).slice(0, 7),
      stillPaid: false,
      closedAt: null,
      earned: null,
    }));
    h.edit({ ...h.screen.items, lessons });
    await advance(1000);

    expect(changesOf(0)).toHaveLength(500);
    request(0).answer(200, savedAnswer(0, 2, T1));
    await settle();
    expect(changesOf(1)).toHaveLength(100);
    const second = changesOf(1).map((change) => change.id);
    request(1).answer(500, { error: "boom" });
    await settle();

    await advance(1000); // the first retry delay

    expect(changesOf(2).map((change) => change.id)).toEqual(second);
  });
});

/**
 * The second cycle (final review of batch 8.6b): findings 1, 2, 3, 6 and 8.
 */
describe("C21 an editor open during a load — state transition testing", () => {
  // Finding 1: an editor copies the group when it opens. A load while it is
  // open would let Done write that old copy over the loaded data on a fresh
  // version, with no conflict. So the load waits for the editor to close.
  it("while an editor is open, a load waits, and runs when it closes", async () => {
    const h = startLoop(plannerOf(1));
    h.loop.controls.setEditing(true);
    h.setPrice(11000);
    await advance(1000);
    request(0).answer(200, savedAnswer(0, 5, T1)); // another device saved
    await settle();
    await advance(60_000);
    expect(sent).toHaveLength(1);

    h.loop.controls.setEditing(false);
    await settle();
    expect(request(1).path).toBe("/api/planner/open");
  });

  it("an edit made in an editor opened before the other device's save is sent on the old version", async () => {
    const h = startLoop(plannerOf(1));
    h.loop.controls.setEditing(true);
    // The other device changed the group (version T2) and saved; this tab's
    // save of the template shows the jump.
    h.edit({ ...h.screen.items, template: "Mine" });
    await advance(1000);
    request(0).answer(200, savedAnswer(0, 5, T1));
    await settle();

    h.setPrice(11000); // Done in the editor that was open all along
    await advance(1000);

    expect(changesOf(1)).toEqual([
      { kind: "group", id: G1, base: T0, value: groupOf(11000) },
    ]);
  });
});

describe("C21 an editor that opens or closes around a load — state transition testing", () => {
  // Scoped review 1, finding 1: the load was already out when the editor
  // opened. Its answer must not reach the screen under the editor.
  it("an editor opened while a load is out keeps that load off the screen, and loads again when it closes", async () => {
    const h = startLoop(plannerOf(1));
    h.setPrice(11000);
    await advance(1000);
    request(0).answer(200, savedAnswer(0, 5, T1)); // another device saved
    await settle();
    expect(request(1).path).toBe("/api/planner/open");

    h.loop.controls.setEditing(true);
    request(1).answer(200, plannerOf(5, 14000));
    await settle();
    h.render();
    expect(h.screen.items.groups[0]?.priceMinor).toBe(11000);

    h.loop.controls.setEditing(false);
    await settle();
    expect(request(2).path).toBe("/api/planner/open");
  });

  // Scoped review 1, finding 6: Done and the close of the editor arrive in
  // one render, and App's effect runs before the provider's. The edit is
  // sent first, with no load that is thrown away.
  it("an editor's Done and its close in one render send the edit before any load", async () => {
    const h = startLoop(plannerOf(1));
    h.loop.controls.setEditing(true);
    h.edit({ ...h.screen.items, template: "Mine" });
    await advance(1000);
    request(0).answer(200, savedAnswer(0, 5, T1)); // another device saved
    await settle();
    h.render();

    h.reduce({
      type: "items/edit",
      items: { ...h.screen.items, groups: [groupOf(11000)] },
    }); // Done, not drawn yet
    h.loop.controls.setEditing(false); // App's effect
    h.render(); // the provider's effect: observe
    await advance(1000); // the edit's wait

    expect(request(1).path).toBe("/api/planner/changes");
    // Scoped review 2: the other device's save is loaded after hers.
    request(1).answer(200, savedAnswer(1, 6, T1));
    await settle();
    expect(sent.map((one) => one.path)).toEqual([
      "/api/planner/changes",
      "/api/planner/changes",
      "/api/planner/open",
    ]);
  });
});

describe("C21 a Reload refused for the session — equivalence partitioning", () => {
  // Scoped review 2, finding 4: the dialog must not say "check the
  // connection" when the session has ended.
  it("a Reload that meets a 401 answers sign-in", async () => {
    const h = startLoop(plannerOf(4));
    h.replace([]);
    await advance(1000);
    request(0).answer(409, { revision: 6, conflicts: [] });
    await settle();
    h.render();

    const first = h.loop.controls.reload();
    await settle();
    request(1).answer(401, { error: "no token" });
    await settle();
    sent[2]?.answer(401, { error: "no token" }); // the retry with a new token
    await settle();

    expect(await first).toEqual({ kind: "sign-in" });
    expect(h.screen.sync.conflict).toEqual({ kind: "replaced" });
  });
});

describe("C21 an undo after a lost answer — state transition testing", () => {
  // Scoped review 2, finding 5: the server wrote her edit, but its answer
  // was lost. She undoes the edit before the retry. The tab then loads and
  // shows what the server holds, her edit, rather than a screen that
  // differs from the server without a word.
  it("shows what the server holds", async () => {
    const h = startLoop(plannerOf(1));
    h.setPrice(11000);
    await advance(1000);
    request(0).fail(); // written, but the answer was lost
    await settle();
    h.render();
    Object.assign(document, { visibilityState: "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
    await advance(60_001);
    request(1).fail();
    await settle();
    h.render();
    Object.assign(document, { visibilityState: "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
    await settle();

    h.setPrice(10000); // her undo
    await settle();
    request(2).answer(200, plannerOf(2, 11000)); // the server holds the edit
    await settle();
    h.render();

    expect(h.screen.items.groups[0]?.priceMinor).toBe(11000);
    expect(isUnsaved(h.screen)).toBe(false);
  });
});

describe("C21 an edit undone while the tab is behind — state transition testing", () => {
  // Scoped review 1, finding 5: while an editor was open, an answer showed
  // that another device saved; she then made an edit and undid it. Nothing
  // is unsent, so the load runs as soon as the editor closes.
  it("an undone edit does not keep the tab from loading when the editor closes", async () => {
    const h = startLoop(plannerOf(1));
    h.loop.controls.setEditing(true);
    h.edit({ ...h.screen.items, template: "Mine" });
    await advance(1000);
    request(0).answer(200, savedAnswer(0, 5, T1)); // another device saved
    await settle();
    h.render();

    h.setPrice(11000);
    h.setPrice(10000); // undone: the server holds this
    h.loop.controls.setEditing(false);
    await settle();

    expect(sent.map((one) => one.path)).toEqual([
      "/api/planner/changes",
      "/api/planner/open",
    ]);
  });
});

describe("C21 an edit undone while the tab is stale — state transition testing", () => {
  // Scoped review 1, finding 5, with no editor: the tab came back after more
  // than a minute while an edit could not be sent; she then undid it.
  it("an undone edit lets the tab load at once", async () => {
    const h = startLoop(plannerOf(1));
    h.setPrice(11000);
    await advance(1000);
    request(0).fail(); // offline: the edit stays unsent
    await settle();
    h.render();
    Object.assign(document, { visibilityState: "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
    await advance(60_001);
    request(1).fail(); // the retry fails too
    await settle();
    h.render();
    Object.assign(document, { visibilityState: "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
    await settle();

    h.setPrice(10000); // undone: the server holds this
    await settle();

    expect(sent.map((one) => one.path)).toEqual([
      "/api/planner/changes",
      "/api/planner/changes", // the retry after 1 s, out while hidden
      "/api/planner/open",
    ]);
  });
});

describe("C21 a load and an edit in one render — state transition testing", () => {
  // Finding 2: the load answers after an edit reached the reducer but before
  // React drew it. The edit stays, and it is sent.
  it("an edit dispatched before the load's answer, and not drawn yet, stays and is sent", async () => {
    const h = startLoop(plannerOf(1));
    h.setPrice(11000);
    await advance(1000);
    request(0).answer(200, savedAnswer(0, 5, T1));
    await settle();
    expect(request(1).path).toBe("/api/planner/open");

    h.reduce({
      type: "items/edit",
      items: { ...h.screen.items, groups: [groupOf(12000)] },
    }); // dispatched, not drawn
    request(1).answer(200, plannerOf(5, 14000));
    await settle();
    h.render();

    expect(h.screen.items.groups[0]?.priceMinor).toBe(12000);
    await advance(1000);
    expect(request(2).path).toBe("/api/planner/changes");
  });

  // Finding 3: a render that holds both the loop's load and her edit still
  // sends the edit.
  it("a load drawn together with an edit made after it still sends the edit", async () => {
    const h = startLoop(plannerOf(1));
    Object.assign(document, { visibilityState: "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
    await advance(60_001);
    Object.assign(document, { visibilityState: "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
    await settle();
    request(0).answer(200, plannerOf(1)); // nothing changed elsewhere
    await settle(); // the load reached the reducer, not drawn yet
    h.reduce({
      type: "items/edit",
      items: { ...h.screen.items, template: "After the load" },
    });
    h.render();
    await advance(1000);

    expect(request(1).path).toBe("/api/planner/changes");
    expect(changesOf(1)).toEqual([
      {
        kind: "template",
        id: "template",
        base: T0,
        value: "After the load",
      },
    ]);
  });
});

describe("C21 a Reload whose load fails — state transition testing", () => {
  // Finding 6.
  it("keeps the dialog, sends nothing, and Reload works again", async () => {
    const h = startLoop(plannerOf(4));
    h.replace([]);
    await advance(1000);
    request(0).answer(409, { revision: 6, conflicts: [] });
    await settle();
    h.render();

    const first = h.loop.controls.reload();
    await settle();
    request(1).fail();
    await settle();
    h.render();
    await advance(60_000);

    expect(await first).toEqual({ kind: "network" }); // the dialog says why
    expect(sent).toHaveLength(2);
    expect(h.screen.sync.conflict).toEqual({ kind: "replaced" });

    void h.loop.controls.reload();
    await settle();
    expect(request(2).path).toBe("/api/planner/open");
  });
});

describe("C21 a locked planner — equivalence partitioning of the answer", () => {
  // Finding 8: after the way back the planner is locked (503). The tab says
  // so, keeps the edit and tries again later.
  it("a 503 says the planner is closed, keeps the edit and is retried", async () => {
    const h = startLoop();
    h.setPrice(11000);
    await advance(1000);
    request(0).answer(503, { error: CLOSED });
    await settle();
    h.render();

    expect(h.screen.sync).toMatchObject({
      status: "retrying",
      problem: { kind: "closed" },
    });
    await advance(1000);
    expect(request(1).path).toBe("/api/planner/changes");
  });

  // Scoped review 1, finding 2: the platform answers 503 too, for an
  // ordinary outage. Only the lock's own words mean "closed".
  it("a 503 without the lock's words is a network fault", async () => {
    const h = startLoop();
    h.setPrice(11000);
    await advance(1000);
    request(0).answer(503, { error: "Service Unavailable" });
    await settle();
    h.render();

    expect(h.screen.sync).toMatchObject({
      status: "retrying",
      problem: { kind: "network" },
    });
  });
});

/**
 * Batch 8.6c, test condition C2 (DEF-062): a load brings another device's
 * changes when the planner's revision in its answer is above what this tab
 * knows from its own saves, or when its number (`replacedRevision`) is
 * another: then it is a different planner, whose revision counts from 0
 * again and says nothing. Decision table:
 *
 * | Revision in the answer | The number | From elsewhere           |
 * | ---------------------- | ---------- | ------------------------ |
 * | higher                 | the same   | yes: another device saved |
 * | the same               | the same   | no: nothing is new        |
 * | lower                  | another    | yes                      |
 * | the same               | another    | yes                      |
 * | higher                 | another    | yes, counted once        |
 *
 * "Lower, the same" cannot happen: in one planner the revision only rises.
 */
describe("C2 a load from another device — decision table testing", () => {
  it("a load after another device saved is marked as from elsewhere", async () => {
    const h = startLoop(plannerOf(1));
    h.setPrice(11000);
    await advance(1000);
    request(0).answer(200, savedAnswer(0, 5, T1)); // another device saved
    await settle();
    request(1).answer(200, plannerOf(5, 11000));
    await settle();
    h.render();

    expect(h.screen.elsewhere).toBe(1);
  });

  it("a load after a minute hidden, with nothing new, is not", async () => {
    const h = startLoop(plannerOf(1));
    Object.assign(document, { visibilityState: "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
    await advance(60_001);
    Object.assign(document, { visibilityState: "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
    await settle();
    expect(request(0).path).toBe("/api/planner/open");
    request(0).answer(200, plannerOf(1)); // the same revision: nothing new
    await settle();
    h.render();

    expect(h.screen.elsewhere).toBe(0);
  });

  // Independent review of 8.6c, finding 1: everything was deleted on another
  // device and a new planner was started, and this tab loads it by itself.
  it.each([
    ["lower", 0],
    ["the same", 6],
    ["higher", 9],
  ])(
    "after her import, a load of another planner whose revision is %s is from elsewhere",
    async (_, revision) => {
      const h = startLoop(plannerOf(5, 10000, 40));
      h.replace([groupOf(20000)]); // the import
      await advance(1000);
      request(0).answer(200, plannerOf(6, 20000, 41));
      await settle();
      h.render();
      expect(h.screen.elsewhere).toBe(0);

      Object.assign(document, { visibilityState: "hidden" });
      document.dispatchEvent(new Event("visibilitychange"));
      await advance(60_001);
      Object.assign(document, { visibilityState: "visible" });
      document.dispatchEvent(new Event("visibilitychange"));
      await settle();
      request(1).answer(200, plannerOf(revision, 30000, 7));
      await settle();
      h.render();

      expect(h.screen.items.groups[0]?.priceMinor).toBe(30000);
      expect(h.screen.elsewhere).toBe(1);
    },
  );
});

/**
 * DEF-059 (batch 8.6c, C9): another device replaced the whole planner. The
 * tab says in every request which replacement its planner is from, and a
 * `409` that says "replaced" leaves only Reload: nothing it holds can be
 * kept, because every item may have a new id.
 *
 * The value is adopted only with the planner it belongs to (a drawn load, or
 * the tab's own replacement). With a newer value beside older ids the server
 * could not tell, and a group would be saved twice again.
 */
describe("C9 which replacement the tab says it knows — state transition testing", () => {
  const knownIn = (index: number) =>
    (request(index).body as { replacedRevision?: unknown }).replacedRevision;

  it("the first load's value goes with an edit", async () => {
    const h = startLoop(plannerOf(5, 10000, 4));
    h.setPrice(11000);
    await advance(1000);

    expect(knownIn(0)).toBe(4);
  });

  it("a load drawn on screen brings its value", async () => {
    const h = startLoop(plannerOf(5, 10000, 4));
    h.setPrice(11000);
    await advance(1000);
    request(0).answer(200, savedAnswer(0, 9, T1)); // another device saved
    await settle();
    request(1).answer(200, plannerOf(9, 11000, 8));
    await settle();
    h.render();

    h.setPrice(12000);
    await advance(1000);
    expect(knownIn(2)).toBe(8);
  });

  it("a load that an edit overtook does not: the edit still says the old value", async () => {
    const h = startLoop(plannerOf(5, 10000, 4));
    h.setPrice(11000);
    await advance(1000);
    request(0).answer(200, savedAnswer(0, 9, T1));
    await settle();
    // Her edit reaches the reducer before the load's answer, and React has
    // not drawn it: the reducer ignores the load, the loop cannot see why.
    h.reduce({
      type: "items/edit",
      items: { ...h.screen.items, groups: [groupOf(12000)] },
    });
    request(1).answer(200, plannerOf(9, 30000, 8));
    await settle();
    h.render();
    await advance(1000);

    expect(changesOf(2)).toEqual([
      { kind: "group", id: G1, base: T1, value: groupOf(12000) },
    ]);
    expect(knownIn(2)).toBe(4);
  });

  it("a replacement says the value too", async () => {
    const h = startLoop(plannerOf(5, 10000, 4));
    h.replace([groupOf(20000)]);
    await advance(1000);

    expect(request(0).method).toBe("PUT");
    expect(knownIn(0)).toBe(4);
  });

  it("the tab's own replacement brings its value", async () => {
    const h = startLoop(plannerOf(4));
    h.replace([groupOf(20000)]);
    await advance(1000);
    request(0).answer(200, plannerOf(5, 20000, 5));
    await settle();
    h.render();

    h.setPrice(21000);
    await advance(1000);
    expect(knownIn(1)).toBe(5);
  });
});

describe("C9 the planner was replaced on another device — state transition testing", () => {
  const REPLACED = {
    revision: 7,
    conflicts: [],
    replaced: true,
    error: "Your planner was replaced on another device. Reload the page.",
  };

  const refused = async () => {
    const h = startLoop(plannerOf(5, 10000, 0));
    h.setPrice(11000);
    await advance(1000);
    request(0).answer(409, REPLACED);
    await settle();
    h.render();
    return h;
  };

  it("the save stops with a dialog of its own, and later edits send nothing", async () => {
    const h = await refused();

    expect(h.screen.sync).toMatchObject({
      status: "conflict",
      conflict: { kind: "replaced-elsewhere" },
    });
    h.setPrice(12000);
    await advance(60_000);
    window.dispatchEvent(new Event("online"));
    await settle();
    expect(sent).toHaveLength(1);
  });

  it("keep mine and use the saved one do nothing: neither is offered", async () => {
    const h = await refused();
    h.loop.controls.keepMine();
    h.loop.controls.useSaved();
    await advance(60_000);

    expect(sent).toHaveLength(1);
    expect(h.screen.sync.status).toBe("conflict");
  });

  it("Reload shows the replaced planner, keeps nothing to send, and ends an Undo", async () => {
    const h = await refused();

    const done = h.loop.controls.reload();
    await settle();
    expect(sent.map((one) => one.path)).toEqual([
      "/api/planner/changes",
      "/api/planner/open",
    ]);
    request(1).answer(200, plannerOf(7, 30000, 7));
    await settle();
    h.render();

    expect(await done).toBeNull();
    expect(h.screen.items.groups[0]?.priceMinor).toBe(30000);
    expect(h.screen.sync).toMatchObject({ status: "saved", conflict: null });
    expect(isUnsaved(h.screen)).toBe(false);
    expect(h.screen.elsewhere).toBe(1);
    await advance(60_000);
    expect(sent).toHaveLength(2);
    // and the next edit is one of the planner she now sees.
    h.setPrice(31000);
    await advance(1000);
    expect(request(2).body).toMatchObject({ replacedRevision: 7 });
  });

  it("Reload ends an Undo also when the planner started new, with a lower revision", async () => {
    const h = await refused();

    const done = h.loop.controls.reload();
    await settle();
    request(1).answer(200, plannerOf(0, 30000, 7));
    await settle();
    h.render();

    expect(await done).toBeNull();
    expect(h.screen.items.groups[0]?.priceMinor).toBe(30000);
    expect(h.screen.elsewhere).toBe(1);
  });

  it("a Reload whose load fails keeps the dialog, and a second one works", async () => {
    const h = await refused();
    const first = h.loop.controls.reload();
    await settle();
    request(1).fail();
    expect(await first).toEqual({ kind: "network" });
    h.render();
    expect(h.screen.sync.conflict).toEqual({ kind: "replaced-elsewhere" });

    void h.loop.controls.reload();
    await settle();
    request(2).answer(200, plannerOf(7, 30000, 7));
    await settle();
    h.render();
    expect(h.screen.sync.conflict).toBeNull();
  });

  it("a conflict of items open during the replacement: Keep this screen meets it, and saves nothing", async () => {
    const h = startLoop(plannerOf(5, 10000, 0));
    h.setPrice(11000);
    await advance(1000);
    request(0).answer(409, {
      revision: 6,
      conflicts: [
        {
          kind: "group",
          id: G1,
          reason: "newer",
          current: { value: groupOf(13000), updatedAt: T2 },
        },
      ],
    });
    await settle();
    h.render();

    h.loop.controls.keepMine();
    h.render();
    await settle();
    expect(request(1).body).toMatchObject({ replacedRevision: 0 });
    request(1).answer(409, REPLACED);
    await settle();
    h.render();

    expect(h.screen.sync.conflict).toEqual({ kind: "replaced-elsewhere" });
  });
});

/**
 * Known defects of the save loop, recorded in the round after the reviews
 * (batch 8.6b) and not fixed there. Each test holds the wanted result and is
 * skipped, as the registry asks: a test never asserts a defect as expected.
 */
describe("Known defects of the replacement, pinned — error guessing", () => {
  // DEF-060: after a replacement's answer, `flush` goes on to send changes
  // without asking again whether a newer replacement is wanted. An Undo made
  // while the import is out is then sent as item changes, perhaps in more
  // than one request.
  it.skip("DEF-060: an Undo made while the import is out is sent as one replacement", async () => {
    const h = startLoop(plannerOf(4));
    h.replace([groupOf(20000)]); // the import
    await advance(1000);
    expect(request(0).method).toBe("PUT");
    h.replace([groupOf(10000)]); // her Undo, while the import is out
    request(0).answer(200, plannerOf(5, 20000));
    await settle();
    h.render();
    await advance(1000);

    expect(request(1).method).toBe("PUT");
  });

  // DEF-061: every `409` of `PUT` is read as "another device saved". A rule
  // of the database is a refusal with its reason, as it is for changes.
  it.skip("DEF-061: a replacement refused by a rule of the database shows that rule, not a reload", async () => {
    const h = startLoop(plannerOf(4));
    h.replace([]);
    await advance(1000);
    request(0).answer(409, {
      revision: 4,
      conflicts: [],
      error: "A rule of the database refused the change: x.",
    });
    await settle();
    h.render();

    expect(h.screen.sync).toMatchObject({
      conflict: null,
      problem: {
        kind: "refused",
        message: "A rule of the database refused the change: x.",
      },
    });
  });

  // DEF-069: her own save is answered while the tab is "behind" (it was
  // hidden, and an editor holds the load off), so the tab does not take the
  // save's revision as its own. The load that follows then looks like another
  // device's, and the Undo of her import ends too early. Nothing is lost.
  it.skip("DEF-069: her own save while a load waits for the editor does not end the Undo of her import", async () => {
    const h = startLoop(plannerOf(4));
    h.replace([groupOf(20000)]); // the import
    await advance(1000);
    request(0).answer(200, plannerOf(5, 20000, 1));
    await settle();
    h.render();

    h.loop.controls.setEditing(true);
    Object.assign(document, { visibilityState: "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
    await advance(60_001);
    Object.assign(document, { visibilityState: "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
    h.setPrice(21000); // Done
    h.loop.controls.setEditing(false);
    await advance(1000);
    request(1).answer(200, savedAnswer(1, 6, T1)); // only her save
    await settle();
    request(2).answer(200, plannerOf(6, 21000, 1));
    await settle();
    h.render();

    expect(sent.map((one) => one.path)).toEqual([
      "/api/planner",
      "/api/planner/changes",
      "/api/planner/open",
    ]);
    expect(h.screen.elsewhere).toBe(0);
  });
});

describe("Known defects of the save indicator, pinned — error guessing", () => {
  // DEF-070 (issue #169): a save that only removes something gives no new
  // version, so "Saved hh:mm" keeps the time of an older save. The wanted
  // result is not decided yet; this pins the simplest rule of the issue: the
  // time moves with every save that the server confirmed.
  it.skip("DEF-070: a save that only removes something moves the time of the last save", async () => {
    const h = startLoop();
    expect(h.screen.sync.savedAt).toBe(T0);
    h.edit({ ...h.screen.items, groups: [], lessons: [] });
    await advance(1000);
    expect(changesOf(0)).toMatchObject([{ kind: "group", deleted: true }]);
    request(0).answer(200, savedAnswer(0, 2, T1));
    await settle();
    h.render();

    expect(h.screen.sync.status).toBe("saved");
    expect(h.screen.sync.savedAt).not.toBe(T0);
  });
});
