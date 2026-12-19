import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { createPgliteDb } from "@lesson-planner/db/testing";

import { setDb } from "../server/index.ts";
import type { Group } from "../shared/planner/types.ts";

import {
  call,
  countsOf,
  mint,
  open,
  put,
  rowsIn,
  send,
  stubSignIn,
} from "./planner-harness.ts";

/**
 * The old documents routes after the move (batch 8.6, test condition C1;
 * design, "Outdated open tabs").
 *
 * For an account whose planner has moved (`planners.moved_at` is set), every
 * old route answers `410` with a message to reload: reading, saving any of the
 * three documents, and deleting. Nothing is read, written or deleted. For an
 * account that has not moved, or that the return runbook took back, the old
 * routes work as before.
 *
 * State transition testing of the account: not moved → moved (the first
 * `open`) → returned (the runbook clears `moved_at` and sets `locked`).
 * Component integration tests on PGlite with the real migrations, through the
 * Hono app with `planner: true`, as `api/planner-open.test.ts`.
 */

let db: Awaited<ReturnType<typeof createPgliteDb>>;
const rows = (query: ReturnType<typeof sql>) => rowsIn(db, query);

beforeAll(async () => {
  db = await createPgliteDb();
});

beforeEach(() => {
  setDb(db);
  stubSignIn();
});

afterEach(() => {
  setDb(null);
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const GROUPS: Group[] = [
  {
    name: "Tuesday Group",
    price: 250,
    currency: "UAH",
    dates: ["2027-01-12", "2027-01-19"],
    monthlyOverrides: {
      "2027-01": { price: 250, dates: ["2027-01-12", "2027-01-19"] },
    },
  },
];

/** One old save, as an old tab sends it. */
const putDocument = (
  token: string,
  key: string,
  body: unknown,
  baseUpdatedAt: string | null,
): Promise<Response> =>
  call("PUT", `/api/documents/${key}`, token, {
    body,
    schemaVersion: 1,
    baseUpdatedAt,
  });

const stampOf = async (response: Response): Promise<string> => {
  expect(response.status).toBe(200);
  return ((await response.json()) as { updatedAt: string }).updatedAt;
};

/** A user with the three old documents, not moved. */
const oldUser = async () => {
  const sub = randomUUID();
  const token = await mint(sub);
  const stamps = {
    data: await stampOf(await putDocument(token, "data", GROUPS, null)),
    settings: await stampOf(
      await putDocument(token, "settings", { defaultCurrency: "UAH" }, null),
    ),
    template: await stampOf(
      await putDocument(token, "template", "Pay {{total}}", null),
    ),
  };
  return { sub, token, stamps };
};

/** Every document row and version of one user, as the database holds them. */
const storedOf = (sub: string) =>
  rows(
    sql`select key, body::text as body, updated_at::text as at
        from documents where user_id = ${sub}
        union all
        select 'version:' || key, body::text, saved_at::text
        from document_versions where user_id = ${sub}
        order by 1, 3`,
  );

const moved = async (token: string): Promise<void> => {
  expect((await open(token)).status).toBe(200);
};

/** What the return runbook does to the planner row (its last step). */
const returned = (sub: string) =>
  db.execute(
    sql`update planners set moved_at = null, locked = true
        where user_id = ${sub}`,
  );

const RELOAD = /reload/i;

describe("C1 the old routes follow the account's state — state transition testing", () => {
  it("not moved: GET, PUT and DELETE work as before", async () => {
    const { sub, token, stamps } = await oldUser();

    const read = await call("GET", "/api/documents", token);
    expect(read.status).toBe(200);
    const saved = await putDocument(token, "data", [], stamps.data);
    expect(saved.status).toBe(200);
    const deleted = await call("DELETE", "/api/documents", token);
    expect(deleted.status).toBe(200);
    expect(await countsOf(db, sub)).toMatchObject({
      documents: 0,
      versions: 0,
    });
  });

  it("moved: GET answers 410 with a message to reload", async () => {
    const { token } = await oldUser();
    await moved(token);

    const response = await call("GET", "/api/documents", token);

    expect(response.status).toBe(410);
    expect(((await response.json()) as { error: string }).error).toMatch(
      RELOAD,
    );
  });

  it.each(["data", "settings", "template"] as const)(
    "moved: PUT of %s answers 410 and writes nothing",
    async (key) => {
      const { sub, token, stamps } = await oldUser();
      await moved(token);
      const before = await storedOf(sub);
      const body =
        key === "data"
          ? []
          : key === "settings"
            ? { defaultCurrency: "PLN" }
            : "x";

      const response = await putDocument(token, key, body, stamps[key]);

      expect(response.status).toBe(410);
      expect(((await response.json()) as { error: string }).error).toMatch(
        RELOAD,
      );
      expect(await storedOf(sub)).toEqual(before);
    },
  );

  it("moved: a first PUT with no base (no row yet) answers 410 and writes nothing", async () => {
    const sub = randomUUID();
    const token = await mint(sub);
    await moved(token);

    const response = await putDocument(token, "template", "late", null);

    expect(response.status).toBe(410);
    expect(await countsOf(db, sub)).toMatchObject({
      documents: 0,
      versions: 0,
    });
  });

  it("moved: DELETE answers 410 and deletes nothing", async () => {
    const { sub, token } = await oldUser();
    await moved(token);
    const before = await countsOf(db, sub);

    const response = await call("DELETE", "/api/documents", token);

    expect(response.status).toBe(410);
    expect(await countsOf(db, sub)).toEqual(before);
  });

  it("moved with no data row: the old routes answer 410 too", async () => {
    const sub = randomUUID();
    const token = await mint(sub);
    await moved(token);

    expect((await call("GET", "/api/documents", token)).status).toBe(410);
    expect((await putDocument(token, "data", GROUPS, null)).status).toBe(410);
    expect(await countsOf(db, sub)).toMatchObject({ documents: 0 });
  });

  it("returned by the runbook: the old routes work again", async () => {
    const { sub, token, stamps } = await oldUser();
    await moved(token);
    await returned(sub);

    expect((await call("GET", "/api/documents", token)).status).toBe(200);
    expect((await putDocument(token, "data", [], stamps.data)).status).toBe(
      200,
    );
  });

  it("another user's move changes nothing for this user", async () => {
    const mover = await oldUser();
    await moved(mover.token);
    const other = await oldUser();

    expect((await call("GET", "/api/documents", other.token)).status).toBe(200);
    expect(
      (await putDocument(other.token, "data", [], other.stamps.data)).status,
    ).toBe(200);
  });

  it("moved: the planner's own save of the settings and the template still works", async () => {
    const { sub, token, stamps } = await oldUser();
    await moved(token);

    const response = await send(token, [
      put("settings", { defaultCurrency: "PLN" }, stamps.settings),
      put("template", "Pay {{total}} now", stamps.template),
    ]);

    expect(response.status).toBe(200);
    const [settings] = await rows(
      sql`select body->>'defaultCurrency' as currency
          from documents where user_id = ${sub} and key = 'settings'`,
    );
    expect(settings?.["currency"]).toBe("PLN");
  });
});
