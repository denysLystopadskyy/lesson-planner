import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError, isRetryable } from "./documents-api";
import {
  browserTimeZone,
  canonicalTimeZone,
  deletePlanner,
  openPlanner,
  replacePlanner,
  sendChanges,
} from "./planner-api";

/**
 * The browser's half of the planner routes (batch 8.5), test conditions C8
 * and C9. `fetch` is stubbed: this is component testing of the mapping from
 * HTTP answers to results. The same functions talk to the real server in
 * `api/planner-sync.test.ts` (C11).
 */

type Call = { url: string; init: RequestInit | undefined };

const stubFetch = (...answers: (Response | Error)[]): { calls: Call[] } => {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init?: RequestInit) => {
      calls.push({ url, init });
      const answer = answers.shift();
      if (answer === undefined) throw new Error("no answer left in the stub");
      return answer instanceof Error
        ? Promise.reject(answer)
        : Promise.resolve(answer);
    }),
  );
  return { calls };
};

/** The JSON body a call sent. */
const bodyOf = (call: Call | undefined): unknown =>
  JSON.parse(call?.init?.body as string);

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

const failureOf = async (promise: Promise<unknown>): Promise<ApiError> => {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error("expected the call to throw");
};

const PLANNER = {
  revision: 1,
  replacedRevision: 0,
  timeZone: { value: "Europe/Warsaw", updatedAt: "2026-12-19T10:00:00.000Z" },
  confirmFrom: null,
  groups: [],
  lessons: [],
  settings: null,
  template: null,
};
const CONFLICT = {
  revision: 4,
  conflicts: [
    {
      kind: "group",
      id: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d",
      reason: "deleted",
      current: null,
    },
  ],
};
const REPLACE = {
  revision: 1,
  timeZone: "Europe/Warsaw",
  groups: [],
  lessons: [],
  settings: { defaultCurrency: "UAH" },
  template: null,
};
const COUNTS = {
  history: 1,
  lessons: 2,
  months: 3,
  groups: 4,
  planners: 1,
  versions: 5,
  documents: 3,
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("C8 each status of each route means one thing — equivalence partitioning", () => {
  it("open: 200 is the planner, sent with the token, the time zone and no confirmFrom", async () => {
    const { calls } = stubFetch(json(200, PLANNER));
    await expect(openPlanner("t1", "Europe/Warsaw")).resolves.toEqual(PLANNER);
    expect(calls[0]?.url).toBe("/api/planner/open");
    expect(calls[0]?.init?.method).toBe("POST");
    expect(new Headers(calls[0]?.init?.headers).get("authorization")).toBe(
      "Bearer t1",
    );
    expect(bodyOf(calls[0])).toEqual({
      timeZone: "Europe/Warsaw",
    });
  });

  it("open: a confirmFrom is sent when given", async () => {
    const { calls } = stubFetch(json(200, PLANNER));
    await openPlanner("t1", "Europe/Warsaw", "2026-12-14");
    expect(bodyOf(calls[0])).toEqual({
      timeZone: "Europe/Warsaw",
      confirmFrom: "2026-12-14",
    });
  });

  it.each([
    [401, "not signed in"],
    [422, "Your planner could not be opened in the new version."],
    [503, "closed"],
  ])(
    "open: %i is an ApiError with the server's reason",
    async (status, error) => {
      stubFetch(json(status, { error }));
      const failure = await failureOf(openPlanner("t1", "UTC"));
      expect([failure.status, failure.message]).toEqual([status, error]);
    },
  );

  it("open: no answer at all is an ApiError 0, which a retry can help", async () => {
    stubFetch(new TypeError("Failed to fetch"));
    const failure = await failureOf(openPlanner("t1", "UTC"));
    expect(failure.status).toBe(0);
    expect(isRetryable(failure)).toBe(true);
  });

  it("changes: 200 is saved, with the server's answer", async () => {
    const answer = { revision: 2, saved: [] };
    const { calls } = stubFetch(json(200, answer));
    await expect(sendChanges("t1", { changes: [] })).resolves.toEqual({
      kind: "saved",
      answer,
    });
    expect(calls[0]?.url).toBe("/api/planner/changes");
    expect(calls[0]?.init?.method).toBe("POST");
    expect(bodyOf(calls[0])).toEqual({ changes: [] });
  });

  it("changes: 409 is a conflict, with the server's answer", async () => {
    stubFetch(json(409, CONFLICT));
    await expect(sendChanges("t1", { changes: [] })).resolves.toEqual({
      kind: "conflict",
      answer: CONFLICT,
    });
  });

  it.each([
    [400, false],
    [413, false],
    [401, false],
    [500, true],
    [503, true],
  ])(
    "changes: %i is an ApiError (retryable: %s)",
    async (status, retryable) => {
      stubFetch(json(status, { error: "x" }));
      const failure = await failureOf(sendChanges("t1", { changes: [] }));
      expect([failure.status, isRetryable(failure)]).toEqual([
        status,
        retryable,
      ]);
    },
  );

  it("changes: an answer that is not JSON keeps its status", async () => {
    stubFetch(new Response("<html>Bad gateway</html>", { status: 502 }));
    const failure = await failureOf(sendChanges("t1", { changes: [] }));
    expect([failure.status, failure.message]).toEqual([
      502,
      "the server answered 502",
    ]);
  });

  it("replace: 200 is the planner; sent as PUT to /api/planner", async () => {
    const { calls } = stubFetch(json(200, PLANNER));
    await expect(replacePlanner("t1", REPLACE)).resolves.toEqual({
      kind: "saved",
      planner: PLANNER,
    });
    expect([calls[0]?.url, calls[0]?.init?.method]).toEqual([
      "/api/planner",
      "PUT",
    ]);
    expect(bodyOf(calls[0])).toEqual(REPLACE);
  });

  it("replace: 409 is a conflict (an old revision)", async () => {
    const answer = { revision: 5, conflicts: [], error: "Reload it." };
    stubFetch(json(409, answer));
    await expect(replacePlanner("t1", REPLACE)).resolves.toEqual({
      kind: "conflict",
      answer,
    });
  });

  it("replace: 400 is an ApiError", async () => {
    stubFetch(json(400, { error: "bad" }));
    expect((await failureOf(replacePlanner("t1", REPLACE))).status).toBe(400);
  });

  it("delete: 200 with the seven counts", async () => {
    const { calls } = stubFetch(json(200, { deleted: COUNTS }));
    await expect(deletePlanner("t1")).resolves.toEqual(COUNTS);
    expect([calls[0]?.url, calls[0]?.init?.method]).toEqual([
      "/api/planner",
      "DELETE",
    ]);
  });

  it("delete: a 200 without the counts is an ApiError, never a claimed deletion", async () => {
    stubFetch(json(200, { deleted: { documents: 1 } }));
    expect((await failureOf(deletePlanner("t1"))).status).toBe(200);
  });

  it("delete: 500 is an ApiError", async () => {
    stubFetch(json(500, { error: "x" }));
    expect((await failureOf(deletePlanner("t1"))).status).toBe(500);
  });
});

describe("C9 the canonical time zone (DEF-048, the browser's half) — equivalence partitioning", () => {
  it.each([
    ["Europe/Warsaw", "Europe/Warsaw"],
    ["europe/warsaw", "Europe/Warsaw"],
    ["UTC", "UTC"],
    // Intl's own canonical name for this zone is the shorter, older one.
    ["America/Argentina/Buenos_Aires", "America/Buenos_Aires"],
  ])("%s is %s", (name, canonical) => {
    expect(canonicalTimeZone(name)).toBe(canonical);
  });

  it.each([["Mars/Olympus"], [""], ["+01:00"]])(
    "%j is not a time zone: null",
    (name) => {
      expect(canonicalTimeZone(name)).toBeNull();
    },
  );

  it("the browser's zone is sent by its canonical name", () => {
    vi.spyOn(
      Intl.DateTimeFormat.prototype,
      "resolvedOptions",
    ).mockReturnValueOnce({
      ...new Intl.DateTimeFormat().resolvedOptions(),
      timeZone: "europe/warsaw",
    });
    expect(browserTimeZone()).toBe("Europe/Warsaw");
  });

  it("a browser zone Intl does not know becomes UTC", () => {
    vi.spyOn(
      Intl.DateTimeFormat.prototype,
      "resolvedOptions",
    ).mockReturnValueOnce({
      ...new Intl.DateTimeFormat().resolvedOptions(),
      timeZone: "Mars/Olympus",
    });
    expect(browserTimeZone()).toBe("UTC");
  });
});
