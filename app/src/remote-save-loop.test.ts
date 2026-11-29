import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ServerDocuments } from "./documents-api";
import { loadedFromServer, savedAtOf } from "./remote-sync";
import { createRemoteSync } from "./StoreProvider";
import {
  initialState,
  plannerReducer,
  type Action,
  type PlannerState,
} from "./store";
import type { Group } from "./types";

/**
 * The remote save loop, `createRemoteSync` — plan batch 6.2, review fixes.
 *
 * Component testing: the real loop, the real reducer and the real
 * `documents-api.ts`, with only `fetch` and the clock replaced. The e2e specs
 * (`remote-save.spec.ts`) drive the same loop through a browser and a real
 * server, but they cannot hold a request open, answer it late, or stop React
 * from drawing in the middle of a save. This file can.
 *
 * **React's render lag is modelled on purpose.** In the app, an action sent
 * from the loop reaches the reducer at once, but the loop sees the new state
 * only when React has drawn it and run `observe`. The harness does the same:
 * `dispatch` reduces into `screen` and does *not* call `observe`. An edit is
 * followed by a render (the user's keystroke is drawn before the next thing
 * happens); the loop's own actions are not, unless a test calls `render()`.
 * A harness that observed inside `dispatch` would hide the stale-status race.
 * Assertions read `screen.sync`, the reducer's truth, never the loop's copy.
 */

const T0 = "2026-06-15T09:00:00.000Z";
const stamp = (n: number): string => `2026-06-15T09:00:0${String(n)}.000Z`;

const groupOf = (price: number): Group => ({
  name: "Monday",
  price,
  currency: "UAH",
  dates: [],
  monthlyOverrides: {},
});

const serverDocs = (): ServerDocuments => ({
  data: { body: [groupOf(100)], schemaVersion: 1, updatedAt: T0 },
  settings: {
    body: { defaultCurrency: "UAH" },
    schemaVersion: 1,
    updatedAt: T0,
  },
  template: {
    body: "Lessons for {{month}}.",
    schemaVersion: 1,
    updatedAt: T0,
  },
});

const setPrice = (price: number): Action => ({
  type: "groups/commit",
  groups: [groupOf(price)],
});

/** A request the loop has sent and the test has not answered yet. */
type Sent = {
  key: string;
  body: unknown;
  base: string | null;
  answer: (status: number, json: unknown) => void;
  fail: () => void;
};

let sent: Sent[];

/** The nth request, or a clear failure when the loop sent fewer. */
const request = (index: number): Sent => {
  const found = sent[index];
  if (found === undefined) {
    throw new Error(
      `request ${String(index)} was never sent; ${String(sent.length)} were`,
    );
  }
  return found;
};

beforeEach(() => {
  sent = [];
  vi.useFakeTimers();
  // The app tests run in `node`: there is no `window`. The loop only needs its
  // two listeners (`online`, `beforeunload`).
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal(
    "fetch",
    (url: string, init: RequestInit) =>
      new Promise<Response>((resolve, reject) => {
        const payload = JSON.parse(init.body as string) as {
          body: unknown;
          baseUpdatedAt: string | null;
        };
        sent.push({
          key: url.split("/").pop() ?? "",
          body: payload.body,
          base: payload.baseUpdatedAt,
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

/** Lets every promise the loop is waiting on run, without moving the clock. */
const settle = () => vi.advanceTimersByTimeAsync(0);

const advance = (ms: number) => vi.advanceTimersByTimeAsync(ms);

const startLoop = (docs: ServerDocuments = serverDocs()) => {
  let screen: PlannerState = initialState(
    loadedFromServer(docs),
    savedAtOf(docs),
  );
  const loop = createRemoteSync(
    () => Promise.resolve("token"),
    (action: Action) => {
      screen = plannerReducer(screen, action);
    },
    docs,
    screen,
  );
  loop.start();
  // The groups as the loader shaped them. A body built by hand can list its
  // keys in another order, and the loop compares serialized text.
  const loadedGroups = screen.groups;

  /** What React does: draw the newest state until nothing changes it again. */
  const render = () => {
    for (let drawn = null; drawn !== screen;) {
      drawn = screen;
      loop.observe(screen);
    }
  };

  return {
    get screen() {
      return screen;
    },
    render,
    /** An edit that puts the screen back exactly as it was loaded. */
    undo: (): Action => ({ type: "groups/commit", groups: loadedGroups }),
    /** The reducer takes an action, and React has not drawn it yet. */
    reduce: (action: Action): PlannerState => {
      screen = plannerReducer(screen, action);
      return screen;
    },
    /** What React's effect does: hand the loop one drawn state. */
    observe: (drawn: PlannerState) => {
      loop.observe(drawn);
    },
    /** The teacher edits; React draws it. */
    edit: (action: Action) => {
      screen = plannerReducer(screen, action);
      render();
    },
  };
};

describe("createRemoteSync — state transition testing: an edit during a request, the render lag, nothing pending", () => {
  it("an edit made while a PUT is in flight is saved by a second PUT", async () => {
    const h = startLoop();
    h.edit(setPrice(110));
    await advance(1000);
    expect(sent).toHaveLength(1);
    expect(request(0).key).toBe("data");
    expect(request(0).base).toBe(T0);

    h.edit(setPrice(120)); // the first PUT has not been answered
    request(0).answer(200, { updatedAt: stamp(1) });
    await settle();

    // A second PUT carries the newer edit, on top of the first one's stamp.
    expect(sent).toHaveLength(2);
    expect(request(1)).toMatchObject({
      key: "data",
      base: stamp(1),
      body: [groupOf(120)],
    });
    expect(h.screen.sync.status).toBe("saving");

    request(1).answer(200, { updatedAt: stamp(2) });
    await settle();
    expect(h.screen.sync).toMatchObject({
      status: "saved",
      savedAt: stamp(2),
    });
  });

  it("a retry that starts before React has drawn the failure still ends at saved", async () => {
    const h = startLoop();
    h.edit(setPrice(110));
    await advance(1000);
    request(0).fail();
    await settle();
    // The reducer says retrying. The loop has not been told: React has not
    // drawn that state, so the loop still sees `saving`.
    expect(h.screen.sync.status).toBe("retrying");

    window.dispatchEvent(new Event("online"));
    await settle();
    request(1).answer(200, { updatedAt: stamp(1) });
    await settle();

    // Before the fix the retry skipped `remote/saving`, so the reducer, still
    // at `retrying`, ignored `remote/saved` and the indicator stayed stuck.
    expect(h.screen.sync).toMatchObject({
      status: "saved",
      savedAt: stamp(1),
      problem: null,
    });
  });

  it("an edit drawn after the reducer has already moved to saved still shows saving", async () => {
    const h = startLoop();
    h.edit(setPrice(110));
    await advance(1000);

    // The next edit reaches the reducer, and React has drawn it, but its
    // effect has not run yet.
    const drawn = h.reduce(setPrice(120));
    request(0).answer(200, { updatedAt: stamp(1) });
    await settle();
    expect(h.screen.sync.status).toBe("saved");

    // Now the effect runs, with the state from before `saved`: an unsent edit
    // and the status `saving`. The loop must not trust that status.
    h.observe(drawn);

    expect(h.screen.sync.status).toBe("saving");
  });

  it("an edit undone while its PUT is in flight, and the PUT fails: the retry settles at saved", async () => {
    const h = startLoop();
    h.edit(setPrice(110));
    await advance(1000);
    h.edit(h.undo()); // a request is out, so schedule() leaves this to flush()

    request(0).fail();
    await settle();
    h.render();
    expect(h.screen.sync.status).toBe("retrying");

    await advance(1000); // the retry finds nothing left to send

    expect(sent).toHaveLength(1);
    expect(h.screen.sync).toMatchObject({
      status: "saved",
      savedAt: T0,
      problem: null,
    });
  });

  it("a refused save whose edit is undone settles at saved, with no timer left", async () => {
    const h = startLoop();
    h.edit(setPrice(110));
    await advance(1000);
    request(0).answer(400, { error: "the body is not a list" });
    await settle();
    h.render();
    // A refusal sets no retry timer, so nothing will flush again by itself.
    expect(h.screen.sync).toMatchObject({
      status: "retrying",
      problem: { kind: "refused" },
    });

    h.edit(h.undo()); // back to what the server holds

    expect(h.screen.sync).toMatchObject({
      status: "saved",
      savedAt: T0,
      problem: null,
    });
    await advance(120000);
    expect(sent).toHaveLength(1);
  });

  it("an edit undone before the timer fires settles at saved, not saving", async () => {
    const h = startLoop();
    h.edit(setPrice(110));
    expect(h.screen.sync.status).toBe("saving");
    h.edit(h.undo()); // back to what the server holds

    await advance(1000);

    expect(sent).toHaveLength(0);
    expect(h.screen.sync).toMatchObject({
      status: "saved",
      savedAt: T0,
      problem: null,
    });
  });

  it("a failed save whose edit is undone settles at saved when the retry runs", async () => {
    const h = startLoop();
    h.edit(setPrice(110));
    await advance(1000);
    request(0).answer(500, { error: "boom" });
    await settle();
    h.render();
    expect(h.screen.sync).toMatchObject({
      status: "retrying",
      problem: { kind: "network" },
    });

    h.edit(h.undo()); // back to what the server holds
    await advance(1000); // the retry timer

    expect(sent).toHaveLength(1);
    expect(h.screen.sync).toMatchObject({
      status: "saved",
      savedAt: T0,
      problem: null,
    });
  });
});

describe("createRemoteSync — equivalence partitioning of a 409 body: equal to what was sent, or not", () => {
  const conflicting = (price: number, at: string) => ({
    document: { body: [groupOf(price)], schemaVersion: 1, updatedAt: at },
  });

  it("equal to what was sent: saved, no dialog, and the server's stamp is the next base", async () => {
    const h = startLoop();
    h.edit(setPrice(110));
    await advance(1000);

    // The server already holds exactly this body (an earlier answer was lost).
    request(0).answer(409, conflicting(110, stamp(5)));
    await settle();
    h.render();

    expect(h.screen.sync).toMatchObject({
      status: "saved",
      savedAt: stamp(5),
      conflict: null,
    });
    expect(sent).toHaveLength(1);

    h.edit(setPrice(120));
    await advance(1000);
    expect(request(1).base).toBe(stamp(5));
  });

  it("equal to what was sent, but with the keys in the order Postgres jsonb returns them: still saved, no dialog", async () => {
    const h = startLoop();
    h.edit(setPrice(110));
    await advance(1000);

    // Sent as {name, price, currency, dates, monthlyOverrides}. jsonb answers
    // with the shorter keys first, then byte order.
    request(0).answer(409, {
      document: {
        body: [
          {
            name: "Monday",
            dates: [],
            price: 110,
            currency: "UAH",
            monthlyOverrides: {},
          },
        ],
        schemaVersion: 1,
        updatedAt: stamp(5),
      },
    });
    await settle();
    h.render();

    expect(h.screen.sync).toMatchObject({
      status: "saved",
      savedAt: stamp(5),
      conflict: null,
    });
    expect(sent).toHaveLength(1);
  });

  it("equal to what was sent, with a newer edit made meanwhile: that edit is sent next, no dialog", async () => {
    const h = startLoop();
    h.edit(setPrice(110));
    await advance(1000);
    h.edit(setPrice(120)); // in flight

    request(0).answer(409, conflicting(110, stamp(5)));
    await settle();

    expect(h.screen.sync.status).toBe("saving");
    expect(request(1)).toMatchObject({
      key: "data",
      base: stamp(5),
      body: [groupOf(120)],
    });
    request(1).answer(200, { updatedAt: stamp(6) });
    await settle();
    expect(h.screen.sync).toMatchObject({ status: "saved", savedAt: stamp(6) });
  });

  it("a different body: the conflict shows, the screen keeps its edit, nothing more is sent", async () => {
    const h = startLoop();
    h.edit(setPrice(110));
    await advance(1000);

    request(0).answer(409, conflicting(90, stamp(5)));
    await settle();
    await advance(60000);

    expect(h.screen.sync.status).toBe("conflict");
    expect(h.screen.sync.conflict?.key).toBe("data");
    expect(h.screen.groups).toEqual([groupOf(110)]);
    expect(sent).toHaveLength(1);
  });

  it("the row is gone (document null): the conflict shows", async () => {
    const h = startLoop();
    h.edit(setPrice(110));
    await advance(1000);

    request(0).answer(409, { document: null });
    await settle();

    expect(h.screen.sync.status).toBe("conflict");
  });

  it("a 409 after a newer local edit still shows the conflict, and the newer edit stays on screen", async () => {
    const h = startLoop();
    h.edit(setPrice(110));
    await advance(1000);
    h.edit(setPrice(120)); // made while the PUT was out

    request(0).answer(409, conflicting(90, stamp(5)));
    await settle();
    await advance(60000);

    expect(h.screen.sync.status).toBe("conflict");
    expect(h.screen.groups).toEqual([groupOf(120)]);
    expect(sent).toHaveLength(1);
  });
});

describe("createRemoteSync — error guessing: a partial failure, a refusal", () => {
  it("data saved and template failed: only the template is retried", async () => {
    const h = startLoop();
    h.edit(setPrice(110));
    h.edit({ type: "template/save", template: "New for {{month}}." });
    await advance(1000);

    expect(request(0).key).toBe("data");
    request(0).answer(200, { updatedAt: stamp(1) });
    await settle();
    expect(request(1)).toMatchObject({ key: "template", base: T0 });
    request(1).answer(500, { error: "boom" });
    await settle();
    h.render();
    expect(h.screen.sync.status).toBe("retrying");

    await advance(1000); // the first retry delay

    expect(sent).toHaveLength(3);
    expect(request(2)).toMatchObject({
      key: "template",
      base: T0,
      body: "New for {{month}}.",
    });
    request(2).answer(200, { updatedAt: stamp(2) });
    await settle();
    expect(h.screen.sync).toMatchObject({ status: "saved", savedAt: stamp(2) });
    expect(sent).toHaveLength(3); // the data document was not sent again
  });

  it("a 400 is not retried on a timer, and the next edit sends it again", async () => {
    const h = startLoop();
    h.edit(setPrice(110));
    await advance(1000);

    request(0).answer(400, { error: "the body is not a list" });
    await settle();
    h.render();
    expect(h.screen.sync).toMatchObject({
      status: "retrying",
      problem: { kind: "refused", message: "the body is not a list" },
    });

    await advance(120000);
    expect(sent).toHaveLength(1);

    h.edit(setPrice(115));
    await advance(1000);
    expect(sent).toHaveLength(2);
    expect(request(1).body).toEqual([groupOf(115)]);
  });
});
