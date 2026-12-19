import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Change, Conflict } from "../../shared/planner/changes.ts";
import type { GroupItem, Planner } from "../../shared/planner/types";
import { createPlannerSync } from "./planner-save-loop";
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
});

const plannerOf = (revision = 1, priceMinor = 10000): Planner => ({
  revision,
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

    h.loop.controls.reload();
    await settle();
    expect(request(1).path).toBe("/api/planner/open");
    request(1).answer(200, plannerOf(6, 30000));
    await settle();
    h.render();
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

    h.loop.controls.reload();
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
