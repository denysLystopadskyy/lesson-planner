import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  DocumentKey,
  GetToken,
  RemoteDocument,
  ServerDocuments,
} from "./documents-api";
import {
  clearIfUnchanged,
  decideStart,
  moveLocalData,
  prepareUpload,
  unreadableKeys,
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

  it("R5 they differ in exactly one date → choose", () => {
    // One date replaced by another: same count of groups, of lessons and of
    // characters, so only a comparison of the dates themselves sees it.
    const other = [group({ dates: ["2030-03-04", "2030-03-12"] })];
    expect(decideStart(snapshot(some, "Hi"), serverWith(other, "Hi"))).toBe(
      "choose",
    );
  });

  it("R5 they differ in the settings alone → choose", () => {
    const local = snapshot(some, "Hi");
    local.settings = { ok: true, value: { defaultCurrency: "PLN" } };
    expect(decideStart(local, serverWith(some, "Hi"))).toBe("choose");
  });

  it("R4 equal only after the loader's repairs → choose, so the repair is named", () => {
    // The app mended something while loading. Clearing now would delete the
    // stored original and say nothing about what was changed (review M7).
    expect(
      decideStart(
        snapshot(some, "Hi", [
          "“Monday Beginners”: the stored price was mended.",
        ]),
        serverWith(some, "Hi"),
      ),
    ).toBe("choose");
  });

  it("R4 equal only after the move's own repairs (a bad date) → choose", () => {
    const withBadDate = [
      group({ dates: ["2030-03-04", "2030-03-11", "soon"] }),
    ];
    expect(
      decideStart(snapshot(withBadDate, "Hi"), serverWith(some, "Hi")),
    ).toBe("choose");
  });

  it("settings that could not be read are left out of the comparison, but she is told: choose", () => {
    // Equal on everything that can be read. A silent clear-local would say
    // nothing about the settings that stay behind (round 4).
    const local = snapshot(some, "Hi");
    local.settings = { ok: false, raw: "{", error: "bad json" };
    expect(decideStart(local, serverWith(some, "Hi"))).toBe("choose");
  });
});

/**
 * Round 4 (owner decision (c) of 2026-11-30): she is told whenever this browser
 * holds planner data that cannot be read, and readable data beside it is
 * offered, never skipped silently.
 *
 * | Groups     | Settings   | Template | Account holds        | Decision |
 * | ---------- | ---------- | -------- | -------------------- | -------- |
 * | unreadable | readable   | none     | anything             | notify   |
 * | unreadable | readable   | "Hi"     | nothing              | upload   |
 * | unreadable | readable   | "Hi"     | another template     | choose   |
 * | unreadable | readable   | "Hi"     | the same template    | choose   |
 * | empty      | unreadable | none     | anything             | notify   |
 * | readable   | unreadable | —        | the same             | choose   |
 * | readable   | unreadable | —        | nothing              | upload   |
 * | unreadable | unreadable | "Hi"     | nothing              | upload   |
 * | unreadable | unreadable | none     | anything             | notify   |
 */
describe("C1 decideStart, unreadable data — decision table testing", () => {
  const unreadableGroups = (template: string | null): LocalSnapshot => ({
    groups: { ok: false, raw: "{", error: "bad json" },
    settings: { ok: true, value: { defaultCurrency: "UAH" } },
    template,
    isEmpty: false,
  });
  const some = [group()];

  it("U1 groups unreadable, nothing else readable → notify, whatever the account holds", () => {
    expect(decideStart(unreadableGroups(null), serverWith(some, "Hi"))).toBe(
      "notify",
    );
    expect(decideStart(unreadableGroups(null), serverWith(null))).toBe(
      "notify",
    );
  });

  it("U2 groups unreadable, a readable template, an empty account → upload (the template is offered)", () => {
    expect(decideStart(unreadableGroups("Hi"), serverWith(null))).toBe(
      "upload",
    );
  });

  it("U3 groups unreadable, a readable template, another template in the account → choose", () => {
    expect(
      decideStart(unreadableGroups("Mine"), serverWith(some, "Theirs")),
    ).toBe("choose");
  });

  it("U4 groups unreadable, the same template in the account → still choose, never a silent clear", () => {
    expect(decideStart(unreadableGroups("Hi"), serverWith(some, "Hi"))).toBe(
      "choose",
    );
  });

  it("U5 groups empty, settings unreadable, no template → notify (not use-server)", () => {
    const local = snapshot([], null);
    local.settings = { ok: false, raw: "{", error: "bad json" };
    expect(decideStart(local, serverWith(some, "Hi"))).toBe("notify");
    expect(decideStart(local, serverWith(null))).toBe("notify");
  });

  it("U7 groups and settings both unreadable, a readable template → the template is offered", () => {
    const local = unreadableGroups("Hi");
    local.settings = { ok: false, raw: "{", error: "bad json" };
    expect(decideStart(local, serverWith(null))).toBe("upload");
    expect(decideStart(local, serverWith(some, "Other"))).toBe("choose");
  });

  it("U8 groups and settings both unreadable, no template → notify, whatever the account holds", () => {
    const local = unreadableGroups(null);
    local.settings = { ok: false, raw: "{", error: "bad json" };
    expect(decideStart(local, serverWith(some, "Hi"))).toBe("notify");
    expect(decideStart(local, serverWith(null))).toBe("notify");
  });

  it("U9 readable groups, settings unreadable, an empty account → upload (the groups move, the settings stay)", () => {
    const local = snapshot(some, "Hi");
    local.settings = { ok: false, raw: "{", error: "bad json" };
    expect(decideStart(local, serverWith(null))).toBe("upload");
  });

  it("U6 nothing is unreadable and nothing is stored → use-server, as before", () => {
    expect(decideStart(snapshot([], null), serverWith(some, "Hi"))).toBe(
      "use-server",
    );
  });
});

// ---------------------------------------------------------------------------
// The repaired upload — equivalence partitioning
// ---------------------------------------------------------------------------

const plan = (local: LocalSnapshot): UploadPlan => prepareUpload(local);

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

  it("unreadable settings are not uploaded as defaults: the key is skipped and named", () => {
    const local = snapshot([group()], "Hi");
    local.settings = { ok: false, raw: "{nope", error: "bad json" };
    const result = plan(local);
    expect(result.skipped).toEqual(["settings"]);
    // Said once, in the dialog's own line about unreadable data, and not again
    // in the list of repairs.
    expect(result.repairs.join(" ")).not.toMatch(/stay in this browser/i);
  });

  it("groups that cannot be read are skipped and named, and the template still goes", () => {
    const unreadable: LocalSnapshot = {
      groups: { ok: false, raw: "{", error: "bad json" },
      settings: { ok: true, value: { defaultCurrency: "UAH" } },
      template: "Hi",
      isEmpty: false,
    };
    const result = plan(unreadable);
    expect(result.skipped).toEqual(["data"]);
    expect(result.data.paymentTemplate).toBe("Hi");
    expect(result.data.groupLessonPlannerData).toEqual([]);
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

  it("unreadable settings are not sent, and the account's settings are not touched", async () => {
    const shown = serverWith([group({ name: "Old" })], "Old");
    const server = startServer(shown);
    const local = snapshot([group()], "Hi");
    local.settings = { ok: false, raw: "{nope", error: "bad json" };
    const result = await uploadAndVerify(local, token, shown);
    expect(result.ok).toBe(true);
    const puts = server.calls.filter((call) => call.method === "PUT");
    expect(puts.map((call) => call.key)).toEqual(["data", "template"]);
    expect(server.rows.settings?.body).toEqual({ defaultCurrency: "UAH" });
  });

  it("groups that cannot be read are not sent, and the account's groups are not touched", async () => {
    const shown = serverWith([group({ name: "Theirs" })], "Old");
    const server = startServer(shown);
    const mine = snapshot([], "Mine");
    mine.groups = { ok: false, raw: "{", error: "bad json" };
    const result = await uploadAndVerify(mine, token, shown);
    expect(result.ok).toBe(true);
    const puts = server.calls.filter((call) => call.method === "PUT");
    expect(puts.map((call) => call.key)).toEqual(["settings", "template"]);
    expect((server.rows.data?.body as Group[]).map((g) => g.name)).toEqual([
      "Theirs",
    ]);
    expect(server.rows.template?.body).toBe("Mine");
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
            index === 0
              ? { ...item, dates: ["2030-03-04", "2030-03-12"] }
              : item,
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
    const clear = vi.fn<(keep: DocumentKey[]) => WriteResult>(() => {
      server.calls.push({ method: "CLEAR", key: null });
      return { ok: true };
    });
    return clear;
  };

  it("clears once, and only after the read-back", async () => {
    const server = startServer(serverWith(null));
    const clear = watchedClear(server);
    const result = await moveLocalData(
      local(),
      token,
      serverWith(null),
      clear,
      () => local(),
    );
    expect(result).toMatchObject({ ok: true, cleared: true });
    expect(clear).toHaveBeenCalledTimes(1);
    const order = server.calls.map((call) => call.method);
    expect(order).toEqual(["PUT", "PUT", "PUT", "GET", "CLEAR"]);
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
            (body as Group[]).map((item, index) =>
              index === 0
                ? { ...item, dates: ["2030-03-04", "2030-03-12"] }
                : item,
            ),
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
    const result = await moveLocalData(
      local(),
      token,
      serverWith(null),
      clear,
      () => local(),
    );
    expect(result.ok).toBe(false);
    expect(clear).not.toHaveBeenCalled();
  });

  it("tells the clean-up which keys it must not touch (settings that could not be read)", async () => {
    const server = startServer(serverWith(null));
    const clear = watchedClear(server);
    const mine = snapshot([group()], "Hi");
    mine.settings = { ok: false, raw: "{nope", error: "bad json" };
    const result = await moveLocalData(
      mine,
      token,
      serverWith(null),
      clear,
      () => mine,
    );
    expect(result).toMatchObject({ ok: true, cleared: true });
    expect(clear).toHaveBeenCalledWith(["settings"]);
  });

  it("this browser changed after the dialog was shown (a second tab) → verified, not cleared, and says why", async () => {
    const server = startServer(serverWith(null));
    const clear = watchedClear(server);
    const changed = snapshot(
      [group(), group({ name: "Added In Tab Two" })],
      "Hi",
    );
    const result = await moveLocalData(
      local(),
      token,
      serverWith(null),
      clear,
      () => changed,
    );
    expect(result).toMatchObject({ ok: true, cleared: false });
    expect(result.ok ? result.clearError : "").toMatch(/changed/i);
    expect(clear).not.toHaveBeenCalled();
  });

  it("the account changed after the dialog was shown → nothing is cleared", async () => {
    const server = startServer(serverWith([group({ name: "Elsewhere" })], "E"));
    const clear = watchedClear(server);
    const result = await moveLocalData(
      local(),
      token,
      serverWith(null),
      clear,
      () => local(),
    );
    expect(result.ok).toBe(false);
    expect(clear).not.toHaveBeenCalled();
  });

  it("a clean-up that fails after a verified upload is reported, not hidden", async () => {
    startServer(serverWith(null));
    const clear = vi.fn((): WriteResult => ({
      ok: false,
      error: "storage is locked",
    }));
    const result = await moveLocalData(
      local(),
      token,
      serverWith(null),
      clear,
      () => local(),
    );
    expect(result).toMatchObject({
      ok: true,
      cleared: false,
      clearError: expect.stringContaining("storage is locked") as string,
    });
  });
});

// ---------------------------------------------------------------------------
// Review fixes: which keys are unreadable, and clearing only what was shown
// ---------------------------------------------------------------------------

describe("unreadableKeys — equivalence partitioning on what could not be read", () => {
  it("nothing unreadable → none", () => {
    expect(unreadableKeys(snapshot([group()], "Hi"))).toEqual([]);
  });

  it("unreadable groups → data", () => {
    const mine = snapshot([], null);
    mine.groups = { ok: false, raw: "{", error: "bad json" };
    expect(unreadableKeys(mine)).toEqual(["data"]);
  });

  it("unreadable settings → settings", () => {
    const mine = snapshot([group()], null);
    mine.settings = { ok: false, raw: "{", error: "bad json" };
    expect(unreadableKeys(mine)).toEqual(["settings"]);
  });

  it("both → data and settings", () => {
    const mine = snapshot([], null);
    mine.groups = { ok: false, raw: "{", error: "bad json" };
    mine.settings = { ok: false, raw: "{", error: "bad json" };
    expect(unreadableKeys(mine)).toEqual(["data", "settings"]);
  });
});

describe("clearIfUnchanged — decision table on what the dialog showed", () => {
  const ok = (): WriteResult => ({ ok: true });

  it("unchanged → clears, and passes the keys to keep", () => {
    const clear = vi.fn(ok);
    const shown = snapshot([group()], "Hi");
    shown.settings = { ok: false, raw: "{", error: "bad json" };
    const result = clearIfUnchanged(shown, () => shown, clear);
    expect(result).toEqual({ cleared: true });
    expect(clear).toHaveBeenCalledWith(["settings"]);
  });

  it("a group added since → not cleared, with a reason", () => {
    const clear = vi.fn(ok);
    const result = clearIfUnchanged(
      snapshot([group()], "Hi"),
      () => snapshot([group(), group({ name: "New" })], "Hi"),
      clear,
    );
    expect(result).toMatchObject({ cleared: false });
    expect(clear).not.toHaveBeenCalled();
  });

  it("the template changed since → not cleared", () => {
    const clear = vi.fn(ok);
    const result = clearIfUnchanged(
      snapshot([group()], "Hi"),
      () => snapshot([group()], "Hi!"),
      clear,
    );
    expect(result.cleared).toBe(false);
    expect(clear).not.toHaveBeenCalled();
  });

  it("one date changed since → not cleared", () => {
    const clear = vi.fn(ok);
    const result = clearIfUnchanged(
      snapshot([group()], "Hi"),
      () => snapshot([group({ dates: ["2030-03-04", "2030-03-12"] })], "Hi"),
      clear,
    );
    expect(result.cleared).toBe(false);
    expect(clear).not.toHaveBeenCalled();
  });

  it("now unreadable → not cleared", () => {
    const clear = vi.fn(ok);
    const now = snapshot([group()], "Hi");
    now.groups = { ok: false, raw: "{", error: "bad json" };
    const result = clearIfUnchanged(
      snapshot([group()], "Hi"),
      () => now,
      clear,
    );
    expect(result.cleared).toBe(false);
    expect(clear).not.toHaveBeenCalled();
  });

  it("a refused clean-up is reported as not cleared, with the browser's words", () => {
    const shown = snapshot([group()], "Hi");
    const result = clearIfUnchanged(
      shown,
      () => shown,
      () => ({
        ok: false,
        error: "storage is locked",
      }),
    );
    expect(result).toEqual({
      cleared: false,
      reason: expect.stringContaining("storage is locked") as string,
    });
  });
});
