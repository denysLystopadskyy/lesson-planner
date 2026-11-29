import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  DocumentKey,
  GetToken,
  RemoteDocument,
  ServerDocuments,
} from "./documents-api";
import {
  decideStart,
  moveLocalData,
  prepareUpload,
  uploadAndVerify,
  type LocalSnapshot,
  type UploadPlan,
} from "./migration";
import type { WriteResult } from "./storage";
import type { Group } from "./types";

/**
 * Batch 6.3, the move. Test conditions C1 (`decideStart`), C4 (clear only
 * after verify, the component half) and the repaired-upload coverage items.
 *
 * `fetch` is stubbed by a small in-memory server that behaves like the real
 * one in the one way that matters here: **it stores each body as `jsonb`
 * does and hands it back with the keys in another order**. A comparison of
 * serialized text then fails on correct data, which is the defect batch 6.2
 * found, and which these tests keep from coming back.
 */

const group = (overrides: Partial<Group> = {}): Group => ({
  name: "Monday Beginners",
  price: 300,
  currency: "UAH",
  dates: ["2030-03-04", "2030-03-11"],
  monthlyOverrides: {
    "2030-03": { price: 300, dates: ["2030-03-04", "2030-03-11"] },
  },
  ...overrides,
});

const snapshot = (
  groups: Group[],
  template: string | null,
  repairs?: string[],
): LocalSnapshot => ({
  groups:
    repairs === undefined
      ? { ok: true, value: groups }
      : { ok: true, value: groups, repairs },
  settings: { ok: true, value: { defaultCurrency: "UAH" } },
  template,
  isEmpty: groups.length === 0 && template === null,
});

const row = (body: unknown, updatedAt = "2026-11-29T10:00:00.000Z") => ({
  body,
  schemaVersion: 1,
  updatedAt,
});

const serverWith = (
  groups: Group[] | null,
  template: string | null = null,
): ServerDocuments => ({
  data: groups === null ? null : row(groups),
  settings: groups === null ? null : row({ defaultCurrency: "UAH" }),
  template: groups === null ? null : row(template),
});

// ---------------------------------------------------------------------------
// C1 decideStart — decision table
// ---------------------------------------------------------------------------

describe("C1 decideStart — decision table testing", () => {
  const some = [group()];

  it("R1 local empty, server empty → use the server", () => {
    expect(decideStart(snapshot([], null), serverWith(null))).toBe(
      "use-server",
    );
  });

  it("R2 local empty, server holds data → use the server", () => {
    expect(decideStart(snapshot([], null), serverWith(some, "Hi"))).toBe(
      "use-server",
    );
  });

  it("R3 local holds data, server empty → upload", () => {
    expect(decideStart(snapshot(some, "Hi"), serverWith(null))).toBe("upload");
  });

  it("R3 a server with rows but no groups and no template is empty", () => {
    expect(decideStart(snapshot(some, null), serverWith([], null))).toBe(
      "upload",
    );
  });

  it("R4 both hold the same data → clear the local copy", () => {
    expect(decideStart(snapshot(some, "Hi"), serverWith(some, "Hi"))).toBe(
      "clear-local",
    );
  });

  it("R4 'the same' ignores the order of keys, as jsonb does not keep it", () => {
    const reordered = [
      {
        monthlyOverrides: {
          "2030-03": { dates: ["2030-03-04", "2030-03-11"], price: 300 },
        },
        dates: ["2030-03-04", "2030-03-11"],
        currency: "UAH",
        price: 300,
        name: "Monday Beginners",
      },
    ] as Group[];
    expect(decideStart(snapshot(some, "Hi"), serverWith(reordered, "Hi"))).toBe(
      "clear-local",
    );
  });

  it("R5 both hold data and they differ in a group → choose", () => {
    const other = [group({ name: "Thursday Advanced" })];
    expect(decideStart(snapshot(some, "Hi"), serverWith(other, "Hi"))).toBe(
      "choose",
    );
  });

  it("R5 they differ in the template alone → choose", () => {
    expect(decideStart(snapshot(some, "A"), serverWith(some, "B"))).toBe(
      "choose",
    );
  });

  it("R5 they differ in one date alone → choose", () => {
    const other = [group({ dates: ["2030-03-04"] })];
    expect(decideStart(snapshot(some, "Hi"), serverWith(other, "Hi"))).toBe(
      "choose",
    );
  });

  it("unreadable local data is never uploaded or cleared → use the server", () => {
    const unreadable: LocalSnapshot = {
      groups: { ok: false, raw: "{", error: "bad json" },
      settings: { ok: true, value: { defaultCurrency: "UAH" } },
      template: null,
      isEmpty: false,
    };
    expect(decideStart(unreadable, serverWith(some, "Hi"))).toBe("use-server");
    expect(decideStart(unreadable, serverWith(null))).toBe("use-server");
  });
});

// ---------------------------------------------------------------------------
// The repaired upload — equivalence partitioning
// ---------------------------------------------------------------------------

const plan = (local: LocalSnapshot): UploadPlan => {
  const result = prepareUpload(local);
  if ("error" in result) throw new Error(result.error);
  return result;
};

describe("prepareUpload — equivalence partitioning on the stored value", () => {
  it("a clean value is uploaded as it is, with nothing to report", () => {
    const local = snapshot([group()], "Hi {name}");
    const { data, repairs } = plan(local);
    expect(data.groupLessonPlannerData).toEqual([group()]);
    expect(data.groupLessonPlannerSettings).toEqual({ defaultCurrency: "UAH" });
    expect(data.paymentTemplate).toBe("Hi {name}");
    expect(repairs).toEqual([]);
  });

  it("a value the loader mended is uploaded mended, and the mend is listed", () => {
    // The loader already turned an override with no `dates` into an empty one
    // (DEF-021) and said so. The move sends that, not the raw text.
    const mended = group({
      monthlyOverrides: { "2030-03": { price: 0, dates: [] } },
    });
    const note = "“Monday Beginners”, 2030-03: there was no list of dates.";
    const { data, repairs } = plan(snapshot([mended], null, [note]));
    expect(data.groupLessonPlannerData).toEqual([mended]);
    expect(repairs).toContain(note);
  });

  it("a date that is not YYYY-MM-DD is left out and named, not sent", () => {
    const { data, repairs } = plan(
      snapshot([group({ dates: ["2030-03-04", "next Tuesday"] })], null),
    );
    expect(data.groupLessonPlannerData[0]?.dates).toEqual(["2030-03-04"]);
    expect(repairs.join(" ")).toContain("next Tuesday");
  });

  it("a date with an impossible month is left out and named", () => {
    const { data, repairs } = plan(
      snapshot([group({ dates: ["2030-13-01", "2030-03-04"] })], null),
    );
    expect(data.groupLessonPlannerData[0]?.dates).toEqual(["2030-03-04"]);
    expect(repairs.join(" ")).toContain("2030-13-01");
  });

  it("a bad date inside a month row is left out and named", () => {
    const local = snapshot(
      [
        group({
          monthlyOverrides: {
            "2030-03": { price: 300, dates: ["2030-03-04", "soon"] },
          },
        }),
      ],
      null,
    );
    const { data, repairs } = plan(local);
    expect(
      data.groupLessonPlannerData[0]?.monthlyOverrides?.["2030-03"]?.dates,
    ).toEqual(["2030-03-04"]);
    expect(repairs.join(" ")).toContain("soon");
  });

  it("a month key that is not YYYY-MM is dropped and named", () => {
    const local = snapshot(
      [
        group({
          monthlyOverrides: {
            "2030-03": { price: 300, dates: [] },
            March: { price: 1, dates: [] },
          },
        }),
      ],
      null,
    );
    const { data, repairs } = plan(local);
    expect(
      Object.keys(data.groupLessonPlannerData[0]?.monthlyOverrides ?? {}),
    ).toEqual(["2030-03"]);
    expect(repairs.join(" ")).toContain("March");
  });

  it("U+0000 in a group name is removed and named", () => {
    const { data, repairs } = plan(
      snapshot([group({ name: "Mon\u0000day" })], null),
    );
    expect(data.groupLessonPlannerData[0]?.name).toBe("Monday");
    expect(repairs.length).toBeGreaterThan(0);
  });

  it("U+0000 in the template and the currency is removed and named", () => {
    const local: LocalSnapshot = {
      ...snapshot([group({ currency: "U\u0000AH" })], "Hi\u0000 there"),
    };
    const { data, repairs } = plan(local);
    expect(data.paymentTemplate).toBe("Hi there");
    expect(data.groupLessonPlannerData[0]?.currency).toBe("UAH");
    expect(repairs.length).toBeGreaterThanOrEqual(2);
  });

  it("a name that is only U+0000 leaves no group to send, and says so", () => {
    const { data, repairs } = plan(
      snapshot([group({ name: "\u0000" }), group()], null),
    );
    expect(data.groupLessonPlannerData).toHaveLength(1);
    expect(repairs.join(" ")).toMatch(/no name/);
  });

  it("nothing in what is sent can make the server answer 400", () => {
    const { data } = plan(
      snapshot(
        [group({ name: "A\u0000", dates: ["x", "2030-03-04"] })],
        "T\u0000",
      ),
    );
    expect(JSON.stringify(data)).not.toContain("\\u0000");
  });

  it("unreadable local data cannot be uploaded", () => {
    const unreadable: LocalSnapshot = {
      groups: { ok: false, raw: "{", error: "bad json" },
      settings: { ok: true, value: { defaultCurrency: "UAH" } },
      template: null,
      isEmpty: false,
    };
    expect(prepareUpload(unreadable)).toHaveProperty("error");
  });
});

// ---------------------------------------------------------------------------
// C4 uploadAndVerify — error guessing and fault seeding
// ---------------------------------------------------------------------------

/** Keys in a different order, as `jsonb` hands them back. */
const jsonbOrder = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(jsonbOrder);
  if (typeof value !== "object" || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([key, inner]) => [key, jsonbOrder(inner)]),
  );
};

type Faults = {
  /** The PUT of this key answers 500. */
  failPut?: DocumentKey;
  /** The PUT of this key answers 409. */
  conflictPut?: DocumentKey;
  /** The read-back changes this document's body. */
  alterReadBack?: Partial<Record<DocumentKey, (body: unknown) => unknown>>;
  /** The read-back has no row for this key. */
  dropReadBack?: DocumentKey;
  /** The server answers no request at all. */
  offline?: boolean;
};

type Call = { method: string; key: DocumentKey | null; body?: unknown };

const startServer = (initial: ServerDocuments, faults: Faults = {}) => {
  const rows: ServerDocuments = { ...initial };
  const calls: Call[] = [];
  let clock = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init?: RequestInit) => {
      if (faults.offline) return Promise.reject(new TypeError("offline"));
      const method = init?.method ?? "GET";
      if (method === "GET") {
        calls.push({ method, key: null });
        const documents: ServerDocuments = { ...rows };
        for (const key of ["data", "settings", "template"] as const) {
          const document = rows[key];
          const alter = faults.alterReadBack?.[key];
          if (document !== null && alter !== undefined) {
            documents[key] = { ...document, body: alter(document.body) };
          }
          if (faults.dropReadBack === key) documents[key] = null;
        }
        return Promise.resolve(Response.json({ documents }));
      }
      const key = url.split("/").pop() as DocumentKey;
      const sent = JSON.parse(init?.body as string) as {
        body: unknown;
        baseUpdatedAt: string | null;
      };
      calls.push({ method, key, body: sent.body });
      if (faults.failPut === key) {
        return Promise.resolve(
          Response.json({ error: "database down" }, { status: 500 }),
        );
      }
      if (faults.conflictPut === key) {
        return Promise.resolve(
          Response.json({ document: rows[key] }, { status: 409 }),
        );
      }
      const current: RemoteDocument | null = rows[key];
      if ((current?.updatedAt ?? null) !== sent.baseUpdatedAt) {
        return Promise.resolve(
          Response.json({ document: current }, { status: 409 }),
        );
      }
      clock += 1;
      const updatedAt = `2026-11-29T11:00:00.${String(clock).padStart(3, "0")}Z`;
      rows[key] = row(jsonbOrder(sent.body), updatedAt);
      return Promise.resolve(Response.json({ updatedAt }));
    }),
  );
  return { rows, calls };
};

const token: GetToken = () => Promise.resolve("t1");

afterEach(() => {
  vi.unstubAllGlobals();
});

const local = () =>
  snapshot(
    [group(), group({ name: "Thursday Advanced" })],
    "Hello {groupName}",
  );

describe("C4 uploadAndVerify — error guessing and fault seeding", () => {
  it("sends all three documents, reads them back, and says ok", async () => {
    const server = startServer(serverWith(null));
    const result = await uploadAndVerify(local(), token, serverWith(null));
    expect(result.ok).toBe(true);
    const puts = server.calls.filter((call) => call.method === "PUT");
    expect(puts.map((call) => call.key)).toEqual([
      "data",
      "settings",
      "template",
    ]);
    // …and the read-back is a GET after the last PUT.
    expect(server.calls.at(-1)?.method).toBe("GET");
    expect(server.rows.data?.body).toHaveLength(2);
  });

  it("a server that stores keys in another order is not a mismatch", async () => {
    // The raw-string compare fault: `jsonb` reorders keys, the data is the same.
    startServer(serverWith(null));
    const result = await uploadAndVerify(local(), token, serverWith(null));
    expect(result).toMatchObject({ ok: true });
  });

  it("uploads null as the template when there is none", async () => {
    const server = startServer(serverWith(null));
    const result = await uploadAndVerify(
      snapshot([group()], null),
      token,
      serverWith(null),
    );
    expect(result.ok).toBe(true);
    expect(server.rows.template?.body).toBeNull();
  });

  it("sends the repaired data, not the raw text", async () => {
    const server = startServer(serverWith(null));
    const result = await uploadAndVerify(
      snapshot([group({ dates: ["2030-03-04", "soon"] })], null),
      token,
      serverWith(null),
    );
    expect(result.ok).toBe(true);
    const data = server.rows.data?.body as Group[];
    expect(data[0]?.dates).toEqual(["2030-03-04"]);
  });

  it("replaces what the account holds when the caller chose to, using the stamps it was shown", async () => {
    const shown = serverWith([group({ name: "Old" })], "Old");
    const server = startServer(shown);
    const result = await uploadAndVerify(local(), token, shown);
    expect(result.ok).toBe(true);
    expect((server.rows.data?.body as Group[]).map((g) => g.name)).toEqual([
      "Monday Beginners",
      "Thursday Advanced",
    ]);
  });

  it("the account changed after the dialog was shown → not ok, and nothing is overwritten", async () => {
    // Another device saved between the decision and the click. The stamps she
    // was shown are stale, so the server answers 409 and the move stops.
    const other = [group({ name: "Saved Elsewhere" })];
    const server = startServer(serverWith(other, "Elsewhere"));
    const result = await uploadAndVerify(local(), token, serverWith(null));
    expect(result.ok).toBe(false);
    expect((server.rows.data?.body as Group[]).map((g) => g.name)).toEqual([
      "Saved Elsewhere",
    ]);
    expect(server.rows.template?.body).toBe("Elsewhere");
  });

  it("a retry after a half-finished move completes: a 409 on the body just sent is a save", async () => {
    // The first try put the data and the settings up and failed on the
    // template. The retry names the same stamps (the dialog was not reopened),
    // so the data and the settings answer 409 with exactly what was sent.
    const faults: Faults = { failPut: "template" };
    const server = startServer(serverWith(null), faults);
    const shown = serverWith(null);
    expect((await uploadAndVerify(local(), token, shown)).ok).toBe(false);
    expect(server.rows.data).not.toBeNull();

    faults.failPut = undefined;
    const retry = await uploadAndVerify(local(), token, shown);
    expect(retry.ok).toBe(true);
    expect(server.rows.template?.body).toBe("Hello {groupName}");
  });

  it("the data PUT fails → not ok, the error says why", async () => {
    startServer(serverWith(null), { failPut: "data" });
    const result = await uploadAndVerify(local(), token, serverWith(null));
    expect(result).toMatchObject({ ok: false });
    expect(result.ok ? "" : result.error).toContain("database down");
  });

  it("the template PUT fails after the data PUT → not ok", async () => {
    const server = startServer(serverWith(null), { failPut: "template" });
    const result = await uploadAndVerify(local(), token, serverWith(null));
    expect(result.ok).toBe(false);
    // The data did go up. That is why the caller must not clear anything.
    expect(server.rows.data).not.toBeNull();
  });

  it("a conflict while sending → not ok", async () => {
    startServer(serverWith(null), { conflictPut: "settings" });
    const result = await uploadAndVerify(local(), token, serverWith(null));
    expect(result.ok).toBe(false);
  });

  it("no answer at all → not ok", async () => {
    startServer(serverWith(null), { offline: true });
    const result = await uploadAndVerify(local(), token, serverWith(null));
    expect(result.ok).toBe(false);
  });

  it("not signed in → not ok", async () => {
    startServer(serverWith(null));
    const result = await uploadAndVerify(
      local(),
      () => Promise.resolve(null),
      serverWith(null),
    );
    expect(result.ok).toBe(false);
  });

  it("the read-back has one group fewer → not ok", async () => {
    startServer(serverWith(null), {
      alterReadBack: { data: (body) => (body as unknown[]).slice(1) },
    });
    const result = await uploadAndVerify(local(), token, serverWith(null));
    expect(result.ok).toBe(false);
  });

  it("the read-back has the same number of groups and one changed date → not ok", async () => {
    // Catches "compare only the group count".
    startServer(serverWith(null), {
      alterReadBack: {
        data: (body) =>
          (body as Group[]).map((item, index) =>
            index === 0 ? { ...item, dates: ["2030-03-04"] } : item,
          ),
      },
    });
    const result = await uploadAndVerify(local(), token, serverWith(null));
    expect(result.ok).toBe(false);
  });

  it("the read-back has a different template → not ok", async () => {
    // Catches "skip the template in the read-back".
    startServer(serverWith(null), {
      alterReadBack: { template: () => "something else" },
    });
    const result = await uploadAndVerify(local(), token, serverWith(null));
    expect(result.ok).toBe(false);
  });

  it("the read-back has a different default currency → not ok", async () => {
    startServer(serverWith(null), {
      alterReadBack: { settings: () => ({ defaultCurrency: "PLN" }) },
    });
    const result = await uploadAndVerify(local(), token, serverWith(null));
    expect(result.ok).toBe(false);
  });

  it("the read-back has no row for a key → not ok", async () => {
    startServer(serverWith(null), { dropReadBack: "template" });
    const result = await uploadAndVerify(local(), token, serverWith(null));
    expect(result.ok).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// C4 moveLocalData — the clean-up runs only after the read-back matched
// ---------------------------------------------------------------------------

describe("C4 moveLocalData — clear only after verify (R8)", () => {
  /** A `clear` that records when it ran, among the requests the server saw. */
  const watchedClear = (server: { calls: Call[] }) => {
    const clear = vi.fn((): WriteResult => {
      server.calls.push({ method: "CLEAR", key: null });
      return { ok: true };
    });
    return clear;
  };

  it("clears once, and only after the read-back", async () => {
    const server = startServer(serverWith(null));
    const clear = watchedClear(server);
    const result = await moveLocalData(local(), token, serverWith(null), clear);
    expect(result).toMatchObject({ ok: true, cleared: true });
    expect(clear).toHaveBeenCalledTimes(1);
    const order = server.calls.map((call) => call.method);
    expect(order).toEqual(["GET", "PUT", "PUT", "PUT", "GET", "CLEAR"]);
  });

  it.each<[string, Faults]>([
    ["the data PUT fails", { failPut: "data" }],
    ["the template PUT fails", { failPut: "template" }],
    ["a PUT meets a conflict", { conflictPut: "settings" }],
    ["the server does not answer", { offline: true }],
    [
      "the read-back differs in one date",
      {
        alterReadBack: {
          data: (body) =>
            (body as Group[]).map((item) => ({ ...item, dates: [] })),
        },
      },
    ],
    [
      "the read-back differs in the template",
      { alterReadBack: { template: () => null } },
    ],
  ])("%s → nothing is cleared", async (_name, faults) => {
    const server = startServer(serverWith(null), faults);
    const clear = watchedClear(server);
    const result = await moveLocalData(local(), token, serverWith(null), clear);
    expect(result.ok).toBe(false);
    expect(clear).not.toHaveBeenCalled();
  });

  it("the account changed after the dialog was shown → nothing is cleared", async () => {
    const server = startServer(serverWith([group({ name: "Elsewhere" })], "E"));
    const clear = watchedClear(server);
    const result = await moveLocalData(local(), token, serverWith(null), clear);
    expect(result.ok).toBe(false);
    expect(clear).not.toHaveBeenCalled();
  });

  it("a clean-up that fails after a verified upload is reported, not hidden", async () => {
    startServer(serverWith(null));
    const clear = vi.fn((): WriteResult => ({
      ok: false,
      error: "storage is locked",
    }));
    const result = await moveLocalData(local(), token, serverWith(null), clear);
    expect(result).toMatchObject({
      ok: true,
      cleared: false,
      clearError: "storage is locked",
    });
  });
});
