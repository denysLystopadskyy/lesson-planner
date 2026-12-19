// The rehearsal of the move on a Neon branch of production (batch 8.6).
//
// The plan asks for it on the day of the merge: run the move on a copy of her
// real data, compare, then delete the branch. The repository is public, so
// this script prints **no** name, price, message, earning or count of a real
// planner. It prints, for each account, only "equal" or "not equal" and
// hashes. The accounts are numbered; their ids are not printed.
//
//   REHEARSAL_DATABASE_URL='<the branch's connection string>' \
//     npx tsx scripts/rehearse-move.mts --on-a-branch
//
// The connection string never appears in the output. Read it from the Neon
// console of the branch (not of production) and paste it only into the
// command. `--on-a-branch` is the person's statement that it is a branch:
// **the script moves the data it is given** (it runs the server's `open`), and
// on production that is the real move.
//
// For each account with old documents that has not moved:
//
//   1. before: every payment message of every group and month, with the
//      account's own template (or the default), and the shape of the
//      document (groups, dates, month rows) in the normal form of the move;
//   2. the move: the server's `openPlanner`, exactly as the first page load;
//   3. after: the same messages and shape, made from the rows the move wrote;
//   4. the way back: part A of db/runbooks/return-to-documents.sql, then the
//      document it wrote compared with the original; then part B and the move
//      again, compared once more.
//
// It also checks that the old documents were not changed by the move. Each
// line says "equal" or "not equal"; the hashes are SHA-256, the first 16 hex
// digits, of the messages (one hash per account, never one per message).

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { sql, type SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";

import {
  DEFAULT_TEMPLATE,
  generateMonthlyPaymentMessage,
} from "../app/src/message.ts";
import type { Db } from "../server/db.ts";
import { openPlanner } from "../server/planner/open.ts";
import {
  documentDifference,
  toDocument,
  withCurrencies,
} from "../shared/planner/convert.ts";
import { DEFAULT_CURRENCY, type Group } from "../shared/planner/types.ts";

const URL = process.env["REHEARSAL_DATABASE_URL"];
if (URL === undefined || URL === "") {
  console.error(
    "Set REHEARSAL_DATABASE_URL to the branch's connection string.",
  );
  process.exit(2);
}
if (!process.argv.includes("--on-a-branch")) {
  console.error(
    "Refused: add --on-a-branch to say that the database is a Neon branch, not production. The script moves the data.",
  );
  process.exit(2);
}
const ZONE = process.env["REHEARSAL_TIME_ZONE"] ?? "Europe/Warsaw";

const pool = new pg.Pool({ connectionString: URL, max: 2 });
const db = drizzle(pool) as unknown as Db;
const endpoint = new globalThis.URL(URL).hostname.split(".")[0] ?? "?";
console.log(`Endpoint: ${endpoint} (check that it is the branch's)`);

const RUNBOOK = readFileSync(
  new globalThis.URL("../db/runbooks/return-to-documents.sql", import.meta.url),
  "utf8",
);
const part = (name: "A" | "B"): string => {
  const start = RUNBOOK.indexOf(`-- PART ${name}`);
  const next = RUNBOOK.indexOf("-- PART ", start + 1);
  return RUNBOOK.slice(start, next < 0 ? undefined : next);
};

const dialect = new PgDialect();
const rows = async <T,>(query: SQL): Promise<T[]> => {
  const built = dialect.sqlToQuery(query);
  return (await pool.query(built.sql, built.params)).rows as T[];
};

const hash = (value: unknown): string =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 16);

/** Every month a group can be asked about: its month rows and its dates. */
const monthsOf = (group: Group): string[] =>
  [
    ...new Set([
      ...Object.keys(group.monthlyOverrides ?? {}),
      ...group.dates.map((date) => date.slice(0, 7)),
    ]),
  ].sort();

/** Every message of every group and month, in order. */
const messagesOf = (
  data: readonly Group[],
  template: string,
  defaultCurrency: string,
): string[] =>
  data.flatMap((group) =>
    monthsOf(group).map((month) =>
      generateMonthlyPaymentMessage(
        template,
        group.monthlyOverrides ?? {},
        month,
        group.currency ?? defaultCurrency,
      ),
    ),
  );

const documentsOf = async (user: string) => {
  const found = await rows<{ key: string; body: string | null }>(
    sql`select key, body::text as body from documents where user_id = ${user}`,
  );
  const body = (key: string): unknown => {
    const text = found.find((row) => row.key === key)?.body;
    return text == null ? null : (JSON.parse(text) as unknown);
  };
  const settings = body("settings") as { defaultCurrency?: string } | null;
  return {
    data: (body("data") ?? []) as Group[],
    defaultCurrency: settings?.defaultCurrency ?? DEFAULT_CURRENCY,
    template: (body("template") as string | null) ?? DEFAULT_TEMPLATE,
    raw: hash(found.map((row) => [row.key, row.body])),
  };
};

const equal = (same: boolean): string => (same ? "equal" : "NOT EQUAL");

const accounts = await rows<{ user_id: string }>(
  sql`select distinct d.user_id from documents d
      where d.key = 'data'
        and not exists (select 1 from planners p
                        where p.user_id = d.user_id and p.moved_at is not null)
      order by d.user_id`,
);
console.log(`Accounts to move: ${String(accounts.length)}`);

let allEqual = true;
for (const [index, { user_id: user }] of accounts.entries()) {
  const label = `Account ${String(index + 1)}`;
  const before = await documentsOf(user);
  const original = withCurrencies(before.data, before.defaultCurrency);
  const messagesBefore = messagesOf(
    before.data,
    before.template,
    before.defaultCurrency,
  );

  const opened = await openPlanner(db, user, { timeZone: ZONE });
  if (opened.status !== 200) {
    console.log(`${label}: the move answered ${String(opened.status)}`);
    allEqual = false;
    continue;
  }
  const moved = toDocument(
    opened.planner.groups.map((item) => item.value),
    opened.planner.lessons.map((item) => item.value),
  );
  const messagesAfter = messagesOf(moved, before.template, "none");
  const untouched = (await documentsOf(user)).raw === before.raw;
  const shapeEqual = documentDifference(original, moved) === null;
  const messagesEqual = hash(messagesBefore) === hash(messagesAfter);

  // The way back, then the move again.
  await pool.query(part("A").replaceAll("{{SUB}}", user));
  const returned = (await documentsOf(user)).data;
  const backEqual = documentDifference(original, returned) === null;
  const backMessages =
    hash(messagesOf(returned, before.template, "none")) ===
    hash(messagesBefore);
  await pool.query(part("B").replaceAll("{{SUB}}", user));
  const again = await openPlanner(db, user, { timeZone: ZONE });
  const againDocument =
    again.status === 200
      ? toDocument(
          again.planner.groups.map((item) => item.value),
          again.planner.lessons.map((item) => item.value),
        )
      : [];
  const againEqual =
    again.status === 200 &&
    documentDifference(original, againDocument) === null;
  const againMessages =
    hash(messagesOf(againDocument, before.template, "none")) ===
    hash(messagesBefore);

  const results = [
    shapeEqual,
    messagesEqual,
    untouched,
    backEqual,
    backMessages,
    againEqual,
    againMessages,
  ];
  allEqual &&= results.every(Boolean);
  console.log(
    [
      `${label}:`,
      `  groups, dates and month rows after the move: ${equal(shapeEqual)}`,
      `  payment messages after the move: ${equal(messagesEqual)} (before ${hash(messagesBefore)}, after ${hash(messagesAfter)})`,
      `  old documents unchanged by the move: ${equal(untouched)}`,
      `  document after the way back: ${equal(backEqual)}; its messages: ${equal(backMessages)}`,
      `  after part B and the move again: ${equal(againEqual)}; its messages: ${equal(againMessages)}`,
    ].join("\n"),
  );
}

await pool.end();
console.log(allEqual ? "Result: all equal" : "Result: NOT all equal");
process.exit(allEqual ? 0 : 1);
