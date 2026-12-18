import { readFileSync } from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";

import { createPgliteDb } from "@lesson-planner/db/testing";

import { groupLimitBreaks, settingsLimitBreaks } from "../shared/limits.ts";

/**
 * The release-day count of batch 8.2: `db/runbooks/count-limit-breaks.sql`,
 * run on production before the merge. This test runs **that file** against
 * PGlite with the real migration, so the query has been run by a database
 * before anyone trusts its zeros, and it counts what the app's own rules call
 * a break.
 */

const QUERY = readFileSync(
  path.join(
    import.meta.dirname,
    "..",
    "db",
    "runbooks",
    "count-limit-breaks.sql",
  ),
  "utf8",
);

const GROUPS = [
  { name: "Ok", price: 19.99, currency: "UAH", dates: ["2026-06-01"] },
  { name: "Low", price: -0.01, dates: [] },
  { name: "High", price: 1_000_000.01, currency: "pln", dates: [] },
  {
    name: "Rows",
    price: 0,
    dates: ["2026-06-01", "2026-06-01", "2026-06-08", "2026-06-08"],
    monthlyOverrides: {
      "2026-06": { price: 19.999, dates: ["2026-06-01", "2026-06-01"] },
      "2026-02": { price: 1_000_000, dates: ["2026-02-30"] },
    },
  },
];

const SETTINGS = { defaultCurrency: "zł" };

let db: Awaited<ReturnType<typeof createPgliteDb>>;

beforeAll(async () => {
  db = await createPgliteDb();
  await db.execute(sql`
    insert into documents (user_id, key, body, schema_version, updated_at) values
      ('count-a', 'data', ${JSON.stringify(GROUPS)}::jsonb, 1, now()),
      ('count-a', 'settings', ${JSON.stringify(SETTINGS)}::jsonb, 1, now()),
      ('count-b', 'data', '[]'::jsonb, 1, now()),
      ('count-b', 'settings', '{"defaultCurrency":"UAH"}'::jsonb, 1, now()),
      ('count-b', 'template', 'null'::jsonb, 1, now())`);
});

const counts = async (): Promise<Record<string, number>> => {
  const result = (await db.execute(sql.raw(QUERY))) as unknown as {
    rows: { kind: string; breaks: number | string }[];
  };
  return Object.fromEntries(
    result.rows.map((row) => [row.kind, Number(row.breaks)]),
  );
};

describe("count-limit-breaks.sql — equivalence partitioning", () => {
  it("counts each kind of break, and nothing that is allowed", async () => {
    expect(await counts()).toEqual({
      "group price": 2,
      "month price": 1,
      currency: 1,
      "default currency": 1,
      "repeated date": 3,
      "date that does not exist": 1,
    });
  });

  it("counts what the app's rules count", async () => {
    const found = [
      ...groupLimitBreaks(GROUPS),
      ...settingsLimitBreaks(SETTINGS),
    ];
    const of = (kind: string) => found.filter((b) => b.kind === kind).length;
    const byQuery = await counts();

    expect(byQuery["group price"]).toBe(of("price"));
    expect(byQuery["month price"]).toBe(of("month price"));
    expect(byQuery["currency"]).toBe(of("currency"));
    expect(byQuery["default currency"]).toBe(of("default currency"));
    expect(byQuery["repeated date"]).toBe(of("date"));
  });
});
