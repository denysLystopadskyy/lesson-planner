import { describe, expect, it } from "vitest";
import type { RemoteDocument, ServerDocuments } from "./documents-api";
import { loadedFromServer, retryDelayMs } from "./remote-sync";
import type { Group } from "./types";

/**
 * What is left of the pure half of remote mode — plan batch 6.2, test
 * condition C1, and the reading of the old documents. Batch 8.6b removed
 * `changedKeys` (C2), `documentsOf`, `savedAtOf`, `sameBody` and `reconcile`
 * with the old save loop; their tests went with them (the 8.6b page lists
 * the titles).
 *
 * Risk R4 is high (testing.md §1.8), so the retry delays get 3-value boundary
 * value analysis.
 */

const groupOf = (name: string, price = 100): Group => ({
  name,
  price,
  currency: "UAH",
  dates: ["2026-06-01"],
  monthlyOverrides: {},
});

const docOf = (body: unknown, updatedAt = "2026-06-15T10:00:00.000Z") =>
  ({ body, schemaVersion: 1, updatedAt }) satisfies RemoteDocument;

const emptyServer: ServerDocuments = {
  data: null,
  settings: null,
  template: null,
};

describe("C1 retryDelayMs — 3-value boundary value analysis", () => {
  // The schedule: 1 s, 2 s, 5 s, 10 s, then 30 s for every later attempt.
  // Boundaries: the first attempt (0) and the step to the cap (3 → 4).
  it.each([
    [0, 1000],
    [1, 2000],
    [2, 5000],
    [3, 10000],
    [4, 30000],
    [5, 30000],
    [100, 30000],
  ])("attempt %i waits %i ms", (attempt, delay) => {
    expect(retryDelayMs(attempt)).toBe(delay);
  });

  it("A value below the first boundary is treated as the first attempt", () => {
    expect(retryDelayMs(-1)).toBe(1000);
  });
});

describe("loadedFromServer — equivalence partitioning on the server's answer", () => {
  it("An empty account loads as an empty planner with defaults", () => {
    const loaded = loadedFromServer(emptyServer);

    expect(loaded.groups).toEqual({ ok: true, value: [] });
    expect(loaded.settings).toEqual({
      ok: true,
      value: { defaultCurrency: "UAH" },
    });
    expect(loaded.template).toBeNull();
  });

  it("Stored bodies load as they are", () => {
    const loaded = loadedFromServer({
      data: docOf([groupOf("Monday")]),
      settings: docOf({ defaultCurrency: "PLN" }),
      template: docOf("Lessons for {{month}}"),
    });

    expect(loaded.groups).toEqual({ ok: true, value: [groupOf("Monday")] });
    expect(loaded.settings).toEqual({
      ok: true,
      value: { defaultCurrency: "PLN" },
    });
    expect(loaded.template).toBe("Lessons for {{month}}");
  });

  it("A template row holding null means the default template", () => {
    expect(
      loadedFromServer({ ...emptyServer, template: docOf(null) }).template,
    ).toBeNull();
  });

  it("A data body that is not a list is an error, not an empty planner", () => {
    const loaded = loadedFromServer({ ...emptyServer, data: docOf({}) });

    expect(loaded.groups.ok).toBe(false);
  });

  it("A mended group reports the repair, as the local loader does", () => {
    const loaded = loadedFromServer({
      ...emptyServer,
      data: docOf([{ name: "Monday", price: "x", dates: [] }]),
    });

    expect(loaded.groups.ok && loaded.groups.repairs?.length).toBe(1);
  });
});

/**
 * `sameBody` and `reconcile` — review fix R1 of batch 6.2.
 *
 * The server stores a body as `jsonb` and answers a 409 with it. Postgres does
 * not keep the order of object keys: shorter keys come first, then byte order.
 * So a body that went out as `{name, price, currency, dates}` comes back as
 * `{name, dates, price, currency}`: the same data in another order. Comparing
 * the serialized text made the equal-body shortcut miss every real answer.
 *
 * ISTQB technique: equivalence partitioning on how two bodies can differ.
 */
