import { generateKeyPairSync, randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import fc from "fast-check";
import { SignJWT } from "jose";
import pg from "pg";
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

import { createApp, resetJwksCache, setDb } from "../server/index.ts";
import {
  plannerFromRows,
  plannerReads,
  readPlanner,
  type PlannerReads,
  type PlannerRows,
} from "../server/planner/store.ts";
import { toDocument, withCurrencies } from "../shared/planner/convert.ts";
import type { Group, Planner } from "../shared/planner/types.ts";

import { normal, plannerArb } from "./planner-arbitraries.ts";

/**
 * `POST /api/planner/open` (batch 8.3, test conditions C2 on PGlite, C9 to C14).
 *
 * Component integration tests, as `api/documents.test.ts`: the Hono app made by
 * `createApp({ planner: true })`, a real PGlite database with the real
 * migrations, and real EdDSA tokens signed here with `jose`.
 *
 * **C12 puts faults into the conversion, not into the database.** The module
 * `shared/planner/convert.ts` is replaced by itself, unchanged, unless a test
 * names a fault in `fault.kind`. The fault changes what the move writes, so
 * only the read-back comparison can catch it.
 *
 * **What PGlite cannot show (C11).** PGlite runs one transaction at a time, so
 * two `open` calls queue. The test proves that the second call moves nothing;
 * it cannot prove the row lock. The batch page says so.
 */

const fault = vi.hoisted(() => ({
  kind: null as
    | null
    | "lost date"
    | "price off by one"
    | "month without price"
    | "breaks a database rule",
}));

vi.mock("../shared/planner/convert.ts", async (importOriginal) => {
  const real =
    await importOriginal<typeof import("../shared/planner/convert.ts")>();
  return {
    ...real,
    fromDocument: (...args: Parameters<typeof real.fromDocument>) => {
      const rows = real.fromDocument(...args);
      const [group] = rows.groups;
      if (fault.kind === "lost date") rows.lessons.shift();
      if (fault.kind === "price off by one" && group) group.priceMinor += 1;
      if (fault.kind === "breaks a database rule" && group) {
        group.priceMinor = -1;
      }
      if (fault.kind === "month without price" && group) {
        group.months = Object.fromEntries(
          Object.entries(group.months).slice(1),
        );
      }
      return rows;
    },
  };
});

const BASE_URL = "https://auth.example.test/neondb/auth";
const ORIGIN = "https://auth.example.test";
const KID = "planner-test-key";
const HER = "her@example.test";

const own = generateKeyPairSync("ed25519");
const jwks = {
  keys: [{ ...own.publicKey.export({ format: "jwk" }), kid: KID }],
};

const mint = (sub: string, email = HER): Promise<string> =>
  new SignJWT({ email })
    .setProtectedHeader({ alg: "EdDSA", kid: KID })
    .setSubject(sub)
    .setIssuer(ORIGIN)
    .setAudience(ORIGIN)
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + 15 * 60)
    .sign(own.privateKey);

const planner = createApp({ planner: true });

const open = async (
  token: string | null,
  body: unknown = { timeZone: "Europe/Warsaw" },
): Promise<Response> => {
  const headers = new Headers({ "content-type": "application/json" });
  if (token !== null) headers.set("authorization", `Bearer ${token}`);
  return planner.request("/api/planner/open", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
};

let db: Awaited<ReturnType<typeof createPgliteDb>>;

type Row = Record<string, unknown>;
const rows = async (query: ReturnType<typeof sql>): Promise<Row[]> =>
  ((await db.execute(query)) as { rows: Row[] }).rows;

/** Stores a document straight in the table, as an older app could have. */
const store = async (sub: string, key: string, body: unknown) => {
  await db.execute(
    sql`insert into documents (user_id, key, body, schema_version, updated_at)
        values (${sub}, ${key}, ${JSON.stringify(body)}::jsonb, 1,
                date_trunc('milliseconds', clock_timestamp()))
        on conflict (user_id, key) do update set body = excluded.body`,
  );
};

const counts = async (sub: string) => {
  const [row] = await rows(
    sql`select
          (select count(*) from planners where user_id = ${sub})::int as planners,
          (select count(*) from groups where user_id = ${sub})::int as groups,
          (select count(*) from group_months where user_id = ${sub})::int as months,
          (select count(*) from lessons where user_id = ${sub})::int as lessons`,
  );
  return row;
};

const NOTHING = { planners: 0, groups: 0, months: 0, lessons: 0 };

/** The old document, made back from what `open` answered. */
const documentOf = (answer: Planner): Group[] =>
  toDocument(
    answer.groups.map((group) => group.value),
    answer.lessons.map((lesson) => lesson.value),
  );

const GROUPS: Group[] = [
  {
    name: "Monday Beginners",
    price: 19.99,
    currency: "UAH",
    dates: ["2026-07-13", "2026-07-06", "2026-08-03"],
    monthlyOverrides: {
      "2026-07": { price: 250, dates: ["2026-07-06", "2026-07-13"] },
      "2026-08": { price: 300, dates: ["2026-08-03"] },
    },
  },
  { name: "Older Group", price: 150, dates: ["2026-07-07"] },
];

beforeAll(async () => {
  db = await createPgliteDb();
});

beforeEach(() => {
  fault.kind = null;
  resetJwksCache();
  setDb(db);
  vi.stubEnv("NEON_AUTH_BASE_URL", BASE_URL);
  vi.stubEnv("ALLOWED_EMAILS", HER);
  vi.stubGlobal("fetch", (input: string | URL | Request) => {
    const url = input instanceof Request ? input.url : String(input);
    return Promise.resolve(
      url === `${BASE_URL}/.well-known/jwks.json`
        ? new Response(JSON.stringify(jwks), {
            status: 200,
            headers: { "content-type": "application/json" },
          })
        : new Response("not found", { status: 404 }),
    );
  });
});

afterEach(() => {
  setDb(null);
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("C9 open moves the old document once — state transition testing", () => {
  it("no planner → moved: the answer holds every group, date and price", async () => {
    const sub = randomUUID();
    await store(sub, "data", GROUPS);
    await store(sub, "settings", { defaultCurrency: "PLN" });
    await store(sub, "template", "Lessons: {{lessons}}");

    const response = await open(await mint(sub));
    expect(response.status).toBe(200);
    const answer = (await response.json()) as Planner;

    expect(normal(documentOf(answer))).toEqual(
      normal(withCurrencies(GROUPS, "PLN")),
    );
    expect(answer.revision).toBe(0);
    expect(answer.timeZone.value).toBe("Europe/Warsaw");
    expect(answer.confirmFrom).toBeNull();
    expect(answer.settings?.value).toEqual({ defaultCurrency: "PLN" });
    expect(answer.template?.value).toBe("Lessons: {{lessons}}");
    expect(answer.groups.map((group) => group.value.position)).toEqual([0, 1]);
    expect(
      answer.lessons.every((lesson) => lesson.value.status === "planned"),
    ).toBe(true);
    expect(await counts(sub)).toEqual({
      planners: 1,
      groups: 2,
      months: 2,
      lessons: 4,
    });
    const [state] = await rows(
      sql`select moved_at is not null as moved from planners where user_id = ${sub}`,
    );
    expect(state?.["moved"]).toBe(true);
  });

  it("no planner and no document → moved: an empty planner", async () => {
    const sub = randomUUID();

    const response = await open(await mint(sub));
    expect(response.status).toBe(200);
    const answer = (await response.json()) as Planner;

    expect(answer.groups).toEqual([]);
    expect(answer.lessons).toEqual([]);
    expect(answer.settings).toBeNull();
    expect(answer.template).toBeNull();
    expect(await counts(sub)).toEqual({ ...NOTHING, planners: 1 });
  });

  it("moved → moved: a second open reads and moves nothing, also after the document changed", async () => {
    const sub = randomUUID();
    const token = await mint(sub);
    await store(sub, "data", GROUPS);
    const opened = await open(token);
    expect(opened.status).toBe(200);
    const first = (await opened.json()) as Planner;

    await store(sub, "data", [{ name: "Later", price: 1, dates: [] }]);
    const response = await open(token, { timeZone: "America/New_York" });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(first);
    expect(await counts(sub)).toEqual({
      planners: 1,
      groups: 2,
      months: 2,
      lessons: 4,
    });
  });

  it("locked → 503, and nothing changes", async () => {
    const sub = randomUUID();
    const token = await mint(sub);
    expect((await open(token)).status).toBe(200);
    await db.execute(
      sql`update planners set locked = true where user_id = ${sub}`,
    );

    const response = await open(token);

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: "The planner is closed for a few minutes.",
    });
  });
});

describe("C10 open checks the caller and the body — equivalence partitioning", () => {
  it("no token: 401", async () => {
    expect((await open(null)).status).toBe(401);
  });

  it("a user who is not on the allowlist: 403, and nothing is written", async () => {
    const sub = randomUUID();

    expect((await open(await mint(sub, "stranger@example.test"))).status).toBe(
      403,
    );
    expect(await counts(sub)).toEqual(NOTHING);
  });

  it.each([
    ["not JSON", "{"],
    ["no time zone", {}],
    ["an unknown time zone", { timeZone: "Mars/Olympus" }],
    ["an offset", { timeZone: "+01:00" }],
    [
      "a confirmFrom that is not a date",
      { timeZone: "UTC", confirmFrom: "2026-02-30" },
    ],
  ])("%s: 400, and nothing is written", async (_title, body) => {
    const sub = randomUUID();

    expect((await open(await mint(sub), body)).status).toBe(400);
    expect(await counts(sub)).toEqual(NOTHING);
  });

  it("confirmFrom is saved when the planner has none, and kept when it has one", async () => {
    const sub = randomUUID();
    const token = await mint(sub);

    const opened = await open(token, {
      timeZone: "UTC",
      confirmFrom: "2026-12-14",
    });
    expect(opened.status).toBe(200);
    const first = (await opened.json()) as Planner;
    const second = (await (
      await open(token, { timeZone: "UTC", confirmFrom: "2026-12-21" })
    ).json()) as Planner;

    expect(first.confirmFrom).toBe("2026-12-14");
    expect(second.confirmFrom).toBe("2026-12-14");
  });
});

describe("C11 two open calls at the same time move once — error guessing", () => {
  it("gives one planner, one set of rows and two equal answers", async () => {
    const sub = randomUUID();
    const token = await mint(sub);
    await store(sub, "data", GROUPS);

    const [first, second] = await Promise.all([open(token), open(token)]);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(await second.json()).toEqual(await first.json());
    expect(await counts(sub)).toEqual({
      planners: 1,
      groups: 2,
      months: 2,
      lessons: 4,
    });
  });
});

describe("C12 a failed comparison leaves no row — fault injection", () => {
  it.each(["lost date", "price off by one", "month without price"] as const)(
    "%s: 422, and no row in any table",
    async (kind) => {
      const sub = randomUUID();
      await store(sub, "data", GROUPS);
      fault.kind = kind;

      const response = await open(await mint(sub));

      expect(response.status).toBe(422);
      expect(await response.json()).toMatchObject({
        error:
          "Your planner could not be opened in the new version. Nothing was changed.",
      });
      expect(await counts(sub)).toEqual(NOTHING);
    },
  );
});

describe("C19 a database rule that refuses the move is a 422, never a 500 — fault injection", () => {
  it("a group price below 0 reaches the database: 422, and no row in any table", async () => {
    const sub = randomUUID();
    await store(sub, "data", GROUPS);
    fault.kind = "breaks a database rule";

    const response = await open(await mint(sub));

    expect(response.status).toBe(422);
    expect(
      ((await response.json()) as { reasons: string[] }).reasons.join(" "),
    ).toMatch(/groups_price_minor_check/);
    expect(await counts(sub)).toEqual(NOTHING);
  });
});

describe("C13 a refused document leaves no row and the documents unchanged — equivalence partitioning", () => {
  it.each([
    [
      "a refusal of the conversion",
      [{ name: "Bad", price: 1, dates: ["2026-02-30"] }],
      /2026-02-30/,
    ],
    ["a body the shape check refuses", { not: "a list" }, /shape/],
  ])("%s: 422 with the reason", async (_title, body, reason) => {
    const sub = randomUUID();
    await store(sub, "data", body);
    const [before] = await rows(
      sql`select body::text as body, updated_at::text as at from documents where user_id = ${sub}`,
    );

    const response = await open(await mint(sub));
    expect(response.status).toBe(422);
    const answer = (await response.json()) as { reasons: string[] };

    expect(answer.reasons.join(" ")).toMatch(reason);
    expect(await counts(sub)).toEqual(NOTHING);
    const [after] = await rows(
      sql`select body::text as body, updated_at::text as at from documents where user_id = ${sub}`,
    );
    expect(after).toEqual(before);
  });
});

describe("C2 the round trip through open on random planners — metamorphic testing with random testing", () => {
  it("MR1 on PGlite: the document made back from the answer equals x", async () => {
    await fc.assert(
      fc.asyncProperty(plannerArb, async (data) => {
        const sub = randomUUID();
        await store(sub, "data", data);

        const response = await open(await mint(sub));

        expect(response.status).toBe(200);
        expect(normal(documentOf((await response.json()) as Planner))).toEqual(
          normal(withCurrencies(data, "UAH")),
        );
      }),
      { seed: 20261218, numRuns: 10 },
    );
  });
});

describe("C14 every column reads the same through pg and through PGlite (DM-17) — equivalence partitioning on column types", () => {
  /** The type ids `pg` turns into a string, a number or a boolean. */
  const PLAIN_TYPES = new Map([
    [16, "bool"],
    [23, "int4"],
    [25, "text"],
    [2950, "uuid"],
  ]);

  it("gives equal rows and an equal planner, with every field filled", async () => {
    const sub = randomUUID();
    const token = await mint(sub);
    await store(sub, "data", GROUPS);
    await store(sub, "settings", { defaultCurrency: "PLN" });
    await store(sub, "template", null);
    const opened = await open(token, {
      timeZone: "Europe/Warsaw",
      confirmFrom: "2026-12-14",
    });
    expect(opened.status).toBe(200);
    // Fill every column that the move leaves empty.
    await db.execute(
      sql`update groups set participants = 4, usual_times = '{"1":"17:00"}'
          where user_id = ${sub}`,
    );
    await db.execute(
      sql`update lessons set status = 'completed', start_time = '17:00',
            closed_at = now(), earned_price_minor = 25000,
            earned_participants = 4, earned_currency = 'UAH'
          where user_id = ${sub} and local_date = '2026-07-06'`,
    );
    await db.execute(
      sql`update lessons set status = 'moved',
            moved_to = (select id from lessons where user_id = ${sub}
                        and local_date = '2026-07-06')
          where user_id = ${sub} and local_date = '2026-07-13'`,
    );
    await db.execute(
      sql`update lessons set status = 'cancelled', still_paid = true,
            closed_at = now(), earned_price_minor = 1,
            earned_participants = 1, earned_currency = 'PLN'
          where user_id = ${sub} and local_date = '2026-08-03'`,
    );
    // Batch 8.11: the columns of the cancel rule. The moved lesson is called
    // off late by her, and the cancelled one is the free lesson for it.
    await db.execute(
      sql`update lessons set called_off = 'teacher-late', free_written_off = true
          where user_id = ${sub} and local_date = '2026-07-13'`,
    );
    await db.execute(
      sql`update lessons set earned_price_minor = 0,
            free_for = (select id from lessons where user_id = ${sub}
                        and local_date = '2026-07-13')
          where user_id = ${sub} and local_date = '2026-08-03'`,
    );

    const client = db.$client;
    const types = await client.query<{ oid: number }>(
      "select oid::int as oid from pg_type",
    );
    const asText = Object.fromEntries(
      types.rows.map(({ oid }) => [oid, (value: string) => value]),
    );
    const dialect = new PgDialect();
    const reads = plannerReads(sub);
    const viaPg = {} as PlannerRows;
    const viaPglite = {} as PlannerRows;

    for (const key of Object.keys(reads) as (keyof PlannerReads)[]) {
      const query = dialect.sqlToQuery(reads[key]);
      const raw = await client.query<Row>(query.sql, query.params, {
        parsers: asText,
      });
      for (const field of raw.fields) {
        expect(PLAIN_TYPES.has(field.dataTypeID), `${key}.${field.name}`).toBe(
          true,
        );
      }
      viaPg[key] = raw.rows.map((row) =>
        Object.fromEntries(
          raw.fields.map(({ name, dataTypeID }) => {
            const text = row[name];
            if (text === null || text === undefined) return [name, null];
            if (typeof text !== "string") {
              throw new Error(`${key}.${name} did not come back as text`);
            }
            const parse = pg.types.getTypeParser(dataTypeID, "text") as (
              value: string,
            ) => unknown;
            return [name, parse(text)];
          }),
        ),
      );
      viaPglite[key] = await rows(reads[key]);
      expect(viaPg[key], key).toEqual(viaPglite[key]);
      expect(viaPg[key].length, key).toBeGreaterThan(0);
    }

    const answer = plannerFromRows(viaPg);
    expect(answer).toEqual(await readPlanner(db, sub));
    const completed = answer.lessons.find(
      (lesson) => lesson.value.status === "completed",
    );
    expect(completed?.value).toMatchObject({
      localDate: "2026-07-06",
      startTime: "17:00",
      earned: { priceMinor: 25000, participants: 4, currency: "UAH" },
    });
    expect(completed?.value.closedAt).toMatch(
      /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/,
    );
    const moved = answer.lessons.find(({ value }) => value.status === "moved");
    expect(moved?.value).toMatchObject({
      calledOff: "teacher-late",
      freeWrittenOff: true,
    });
    expect(
      answer.lessons.find(({ value }) => value.status === "cancelled")?.value,
    ).toMatchObject({ freeFor: moved?.value.id });
    expect(answer.confirmFrom).toBe("2026-12-14");
    expect(answer.groups[0]?.value.usualTimes).toEqual({ "1": "17:00" });
  });
});
