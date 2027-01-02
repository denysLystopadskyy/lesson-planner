import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { setDb } from "../server/index.ts";
import type { Planner } from "../shared/planner/types.ts";

import { call, mint, stubSignIn } from "./planner-harness.ts";

/**
 * Batch 8.6c, test condition C19: **the move of an account and the column
 * `planners.replaced_revision`.** On 2026-12-31 one real account had moved
 * with the code of batch 8.6b and one had not. So the column can come after
 * an account's move or before it, and the move itself can be done by the code
 * of 8.6b or by this one. Whatever the order, her rows must be the same.
 *
 * `MOVED` is the test oracle: the rows that the bundle of `f7ce230` (batch
 * 8.6b, as deployed) wrote for `DOCUMENT` on 2026-12-31, on PGlite with the
 * migrations 0000 and 0001. They are recorded, not worked out from the code
 * under test. The planner is made up.
 *
 * Component integration tests on PGlite with the real migration files.
 */

type Row = Record<string, unknown>;

const MIGRATIONS = path.join(import.meta.dirname, "..", "db", "migrations");
const files = readdirSync(MIGRATIONS)
  .filter((name) => name.endsWith(".sql"))
  .sort();
const COLUMN = "0002_replaced_revision.sql";
const BEFORE_COLUMN = files.filter((name) => name < COLUMN);
/**
 * The column, and every migration after it: the code of today reads the columns
 * of batch 8.11 too, so it cannot open a planner without them.
 */
const FROM_COLUMN = files.filter((name) => name >= COLUMN);
/** What the later migrations add, and the value that they leave in a row. */
const ADDED_LATER: Row = {
  color: null,
  letters: null,
  called_off: null,
  free_for: null,
  free_written_off: false,
};

const SUB = "5b0c8f6e-3a51-4c52-9d0f-6d1f8a7e2c10";
const STORED = "2026-12-09T10:00:00.000Z";
const AT = "2026-12-31T04:59:13.456Z";
const MONDAY = "19641a3b-2228-44e0-9a40-02f41a74339a";
const OLDER = "67fe4dc9-2e28-4db4-8f2c-e77254fcc814";

const DOCUMENT = {
  data: [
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
  ],
  settings: { defaultCurrency: "PLN" },
  template: "Lessons: {{lessons}}",
};

const groupRow = (
  id: string,
  name: string,
  currency: string,
  position: number,
  priceMinor: number,
): Row => ({
  id,
  name,
  user_id: SUB,
  currency,
  position,
  created_at: AT,
  updated_at: AT,
  price_minor: priceMinor,
  usual_times: {},
  participants: null,
  // 90 since batch 8.7 (owner, 2026-12-31); the old bundle wrote 60.
  usual_minutes: 90,
});

const lessonRow = (id: string, groupId: string, date: string): Row => ({
  id,
  status: "planned",
  minutes: 90,
  user_id: SUB,
  group_id: groupId,
  moved_to: null,
  closed_at: null,
  time_zone: "Europe/Warsaw",
  created_at: AT,
  local_date: date,
  start_time: null,
  still_paid: false,
  updated_at: AT,
  charged_month: date.slice(0, 7),
  earned_currency: null,
  earned_price_minor: null,
  earned_participants: null,
});

const MOVED = {
  planners: [
    {
      locked: false,
      user_id: SUB,
      moved_at: AT,
      revision: 0,
      time_zone: "Europe/Warsaw",
      updated_at: AT,
      confirm_from: null,
    },
  ] as Row[],
  groups: [
    groupRow(MONDAY, "Monday Beginners", "UAH", 0, 1999),
    groupRow(OLDER, "Older Group", "PLN", 1, 15000),
  ],
  group_months: [
    { month: "2026-07", user_id: SUB, group_id: MONDAY, price_minor: 25000 },
    { month: "2026-08", user_id: SUB, group_id: MONDAY, price_minor: 30000 },
  ] as Row[],
  lessons: [
    lessonRow("654631fd-f480-4330-91bd-7ccc7d0798ee", MONDAY, "2026-07-06"),
    lessonRow("485490c0-fefd-449f-9a51-ef7f7e1e3431", OLDER, "2026-07-07"),
    lessonRow("eae8cd04-ff64-4f55-a55c-6272c9095c61", MONDAY, "2026-07-13"),
    lessonRow("5eb272c0-6c18-4e5b-a02c-ba5d091b7c4a", MONDAY, "2026-08-03"),
  ],
};

const ORDER = {
  planners: "user_id",
  groups: "position",
  group_months: "month",
  lessons: "local_date",
  row_history: "1",
  documents: "key",
  document_versions: "1",
} as const;
type Table = keyof typeof ORDER;
type Tables = Record<Table, Row[]>;

const apply = async (pg: PGlite, names: string[]) => {
  for (const name of names) {
    const text = readFileSync(path.join(MIGRATIONS, name), "utf8");
    await pg.exec(text.replaceAll("--> statement-breakpoint", ""));
  }
};

/** Her documents, stored before the column exists. */
const storeDocuments = async (pg: PGlite) => {
  for (const [key, body] of Object.entries(DOCUMENT)) {
    await pg.query(
      `insert into documents (user_id, key, body, schema_version, updated_at)
       values ($1, $2, $3::jsonb, 1, $4)`,
      [SUB, key, JSON.stringify(body), STORED],
    );
  }
};

/**
 * Writes `MOVED`. Each insert names only the columns the old code knew, as
 * its own statements did.
 */
const moveWithOldCode = async (pg: PGlite) => {
  for (const [table, rows] of Object.entries(MOVED)) {
    const columns = Object.keys(rows[0] ?? {}).join(", ");
    await pg.query(
      `insert into ${table} (${columns})
       select ${columns} from jsonb_populate_recordset(null::${table}, $1::jsonb)`,
      [JSON.stringify(rows)],
    );
  }
};

/** The row as batch 8.6c knew it: a later column must be empty. */
const withoutLater = (row: Row): Row =>
  Object.fromEntries(
    Object.entries(row).filter(([key, value]) => {
      if (!(key in ADDED_LATER)) return true;
      expect([key, value]).toEqual([key, ADDED_LATER[key]]);
      return false;
    }),
  );

/** Every row of every table, as Postgres writes it, with moments in UTC. */
const tablesOf = async (pg: PGlite): Promise<Tables> => {
  await pg.exec("set time zone 'UTC'");
  const read = async (table: Table): Promise<[Table, Row[]]> => [
    table,
    (
      await pg.query<{ row: Row }>(
        `select to_jsonb(t) as row from ${table} t order by ${ORDER[table]}`,
      )
    ).rows.map(({ row }) => withoutLater(row)),
  ];
  const all: [Table, Row[]][] = [];
  for (const table of Object.keys(ORDER) as Table[])
    all.push(await read(table));
  return Object.fromEntries(all) as Tables;
};

const MOMENTS = ["created_at", "updated_at", "moved_at"];

/** Two moves make different ids and moments: a row without them. */
const alike = (tables: Pick<Tables, keyof typeof MOVED>) => {
  const names = new Map(tables.groups.map((g) => [g["id"], g["name"]]));
  const plain = (row: Row): Row =>
    Object.fromEntries(
      Object.entries(row)
        .filter(([key]) => key !== "id" && key !== "replaced_revision")
        .map(([key, value]) => {
          if (key === "group_id") return [key, names.get(value)];
          return [key, MOMENTS.includes(key) ? typeof value : value];
        }),
    );
  return {
    planners: tables.planners.map(plain),
    groups: tables.groups.map(plain),
    group_months: tables.group_months.map(plain),
    lessons: tables.lessons.map(plain),
  };
};

const numberIn = (tables: Tables): unknown =>
  tables.planners[0]?.["replaced_revision"];

/** `open` of this batch's code, on this database. */
const openOn = async (pg: PGlite): Promise<Planner> => {
  setDb(drizzle(pg));
  const response = await call("POST", "/api/planner/open", await mint(SUB), {
    timeZone: "America/New_York",
  });
  expect(response.status).toBe(200);
  return (await response.json()) as Planner;
};

beforeEach(() => {
  stubSignIn();
});

afterEach(() => {
  vi.restoreAllMocks();
  setDb(null);
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("C19 the move and the column, in every order — state transition testing", () => {
  it("moved by the code of 8.6b, then the column: every row stays, the number is 0, and open moves nothing", async () => {
    const pg = new PGlite();
    await apply(pg, BEFORE_COLUMN);
    await storeDocuments(pg);
    await moveWithOldCode(pg);
    const before = await tablesOf(pg);

    await apply(pg, FROM_COLUMN);

    const [planner] = before.planners;
    const migrated = {
      ...before,
      planners: [{ ...planner, replaced_revision: 0 }],
    };
    expect(await tablesOf(pg)).toEqual(migrated);
    const opened = await openOn(pg);
    expect(opened.replacedRevision).toBe(0);
    expect(opened.revision).toBe(0);
    expect(opened.groups.map((group) => group.value.id)).toEqual([
      MONDAY,
      OLDER,
    ]);
    expect(await tablesOf(pg)).toEqual(migrated);
  });

  it("the column, then moved by the code of 8.6b: the number is 0, and open moves nothing", async () => {
    const pg = new PGlite();
    await apply(pg, BEFORE_COLUMN);
    await storeDocuments(pg);
    await apply(pg, FROM_COLUMN);
    await moveWithOldCode(pg);
    const before = await tablesOf(pg);
    expect(numberIn(before)).toBe(0);

    const opened = await openOn(pg);

    expect(opened.replacedRevision).toBe(0);
    expect(await tablesOf(pg)).toEqual(before);
  });

  it("the column, then moved by this code: the rows the code of 8.6b writes, and a number of its own", async () => {
    const pg = new PGlite();
    await apply(pg, BEFORE_COLUMN);
    await storeDocuments(pg);
    await apply(pg, FROM_COLUMN);
    const { documents } = await tablesOf(pg);

    setDb(drizzle(pg));
    const response = await call("POST", "/api/planner/open", await mint(SUB), {
      timeZone: "Europe/Warsaw",
    });
    expect(response.status).toBe(200);
    const opened = (await response.json()) as Planner;

    const after = await tablesOf(pg);
    expect(alike(after)).toEqual(alike({ ...after, ...MOVED }));
    expect(after.documents).toEqual(documents);
    expect(after.document_versions).toEqual([]);
    expect(after.row_history).toEqual([]);
    // A random start from 1 to 2^30, and the move adds one.
    const number = numberIn(after);
    expect(number).toBeGreaterThanOrEqual(2);
    expect(number).toBeLessThanOrEqual(2 ** 30 + 1);
    expect(opened.replacedRevision).toBe(number);
    // The next open moves nothing and keeps the number.
    expect(await openOn(pg)).toEqual(opened);
    expect(await tablesOf(pg)).toEqual(after);
  });
});

describe("C19 the move by this code without its column — error guessing", () => {
  // The state of an account that has not moved when the code is deployed
  // before the migration. C15 (`planner-replaced.test.ts`) has a moved one.
  it("this code without the column: 500 and no row is written, and with the column the move works", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const pg = new PGlite();
    await apply(pg, BEFORE_COLUMN);
    await storeDocuments(pg);
    const before = await tablesOf(pg);

    setDb(drizzle(pg));
    const token = await mint(SUB);
    const body = { timeZone: "Europe/Warsaw" };
    const refused = await call("POST", "/api/planner/open", token, body);

    expect(refused.status).toBe(500);
    expect(await tablesOf(pg)).toEqual(before);
    await apply(pg, FROM_COLUMN);
    const opened = await call("POST", "/api/planner/open", token, body);
    expect(opened.status).toBe(200);
    const after = await tablesOf(pg);
    expect(alike(after)).toEqual(alike({ ...after, ...MOVED }));
  });
});
