// Proof of the move locks on a real Postgres (batch 8.6, DEF-047).
//
// PGlite runs one transaction at a time, so no unit test can make two of them
// overlap. This script runs the real server code on two connections against a
// local Postgres in Docker, and slows one transaction down in the middle, so
// the other one arrives while it is open. The method is batch 8.4's
// (its lock proof slowed one save the same way).
//
// Run it from the repository root, with a throwaway container:
//
//   docker run --rm -d --name planner-proof -e POSTGRES_PASSWORD=test \
//     -p 55432:5432 postgres:18
//   npx tsx scripts/proofs/move-lock-proof.mts
//   npx tsx scripts/proofs/move-lock-proof.mts --without-locks   # the seeded fault
//   docker stop planner-proof
//
// It refuses any database that is not on localhost: it creates tables and
// test users.
//
// Five scenarios. "A" is slowed by 1.5 s inside its transaction, after it has
// taken its locks and before its first write; "B" starts 300 ms after A.
//
//   S1  two opens of one account at once: the planner is moved once
//   S2  an old save of `data` under way, then an open: the move takes the save
//   S3  an open under way, then an old save of `data`: the save is refused (410)
//   S4  no `data` row; an old first save under way, then an open: the move
//       takes the save
//   S5  no `data` row; an open under way, then an old first save: the save is
//       refused (410)
//   S6  a moved account: the planner's own save of the settings under way,
//       then an old save of the settings: no deadlock; the old one gets 410
//   S7  a moved account: an old save of the settings under way (it holds the
//       move lock and the row), then the planner's own save: no deadlock;
//       the old one gets 410 and the planner's save is saved
//
// `--without-locks` removes `for update`, `for share` and the move lock from
// every statement, to show that the scenarios fail without them;
// `--without=advisory`, `--without=share` or `--without=update` removes one
// kind everywhere (`update` also removes `open`'s lock of the planners row).
// Give each flag as its own argument: in zsh, an unquoted variable that holds
// two flags is one argument, and then nothing is removed.

import { randomUUID } from "node:crypto";
import { sql, type SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

import type { Db } from "../../server/db.ts";
import { saveDocument } from "../../server/documents/store.ts";
import { openPlanner } from "../../server/planner/open.ts";
import { saveChanges } from "../../server/planner/save.ts";
import type { Group } from "../../shared/planner/types.ts";

const URL =
  process.env["PROOF_DATABASE_URL"] ??
  "postgres://postgres:test@localhost:55432/postgres";
if (!/@(localhost|127\.0\.0\.1)(:\d+)?\//.test(URL)) {
  console.error("Refused: the proof runs only against a local database.");
  process.exit(2);
}
// The seeded fault: `--without-locks` removes all three; `--without=advisory`,
// `--without=share` or `--without=update` removes one.
const without = new Set(
  process.argv.includes("--without-locks")
    ? ["advisory", "share", "update"]
    : process.argv
        .filter((arg) => arg.startsWith("--without="))
        .map((arg) => arg.slice("--without=".length)),
);
const WITHOUT_LOCKS = without.size > 0;

const pool = new pg.Pool({ connectionString: URL, max: 6 });
const base = drizzle(pool);
await migrate(base, {
  migrationsFolder: new globalThis.URL("../../db/migrations", import.meta.url)
    .pathname,
});
const dialect = new PgDialect();
const [version] = (await base.execute(sql`show server_version`)).rows as {
  server_version: string;
}[];

const t0 = Date.now();
const lines: string[] = [];
const log = (text: string): void => {
  const line = `${String(Date.now() - t0).padStart(6)} ms  ${text}`;
  lines.push(line);
  console.log(line);
};

/** A parameter written into the statement, for the seeded fault only. */
const literal = (value: unknown): string =>
  value === null
    ? "null"
    : `'${(typeof value === "string" ? value : JSON.stringify(value)).replaceAll("'", "''")}'`;

/** The statement as it runs: unchanged, or without its locks (the fault). */
const shaped = (query: SQL): SQL => {
  if (!WITHOUT_LOCKS) return query;
  const { sql: text, params } = dialect.sqlToQuery(query);
  let unlocked = text;
  if (without.has("advisory")) {
    unlocked = unlocked.replace(
      /select pg_advisory_xact_lock\([^]*?\)\)/,
      "select 1",
    );
  }
  for (const kind of ["share", "update"]) {
    if (without.has(kind)) {
      unlocked = unlocked.replace(new RegExp(`\\s+for ${kind}\\b`, "g"), "");
    }
  }
  return sql.raw(
    unlocked.replace(/\$(\d+)/g, (_, n: string) =>
      literal(params[Number(n) - 1]),
    ),
  );
};

type Executor = { execute: (query: SQL) => Promise<unknown> };

/**
 * The database, as the server code gets it. In the transaction of a slowed
 * caller, the first statement that starts with `pause` waits 1.5 s first.
 */
const database = (name: string, pause: string | null): Db => {
  const run = (tx: Executor): Executor => {
    let paused = false;
    let first = true;
    return {
      execute: async (query: SQL) => {
        const text = dialect.sqlToQuery(query).sql.trim();
        if (pause !== null && !paused && text.startsWith(pause)) {
          paused = true;
          log(`${name} holds its locks; waits 1.5 s before "${pause}"`);
          await tx.execute(sql`select pg_sleep(1.5)`);
        }
        const result = await tx.execute(shaped(query));
        if (first) {
          first = false;
          log(`${name} passed its first statement`);
        }
        return result;
      },
    };
  };
  return {
    execute: (query: SQL) => base.execute(shaped(query)),
    transaction: (body: (tx: Executor) => Promise<unknown>) =>
      base.transaction((tx) => body(run(tx))),
  } as unknown as Db;
};

const GROUPS: Group[] = [
  {
    name: "Before",
    price: 250,
    currency: "UAH",
    dates: ["2027-01-12", "2027-01-19"],
    monthlyOverrides: {
      "2027-01": { price: 250, dates: ["2027-01-12", "2027-01-19"] },
    },
  },
];
const SAVED: Group[] = [{ ...GROUPS[0]!, name: "Saved during the move" }];

const stampOf = async (user: string): Promise<string | null> => {
  const [row] = (
    await base.execute(
      sql`select to_char(updated_at at time zone 'UTC',
            'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as at
          from documents where user_id = ${user} and key = 'data'`,
    )
  ).rows as { at: string }[];
  return row?.at ?? null;
};

const facts = async (user: string) => {
  const [row] = (
    await base.execute(
      sql`select
            (select string_agg(name, ',' order by position) from groups
              where user_id = ${user}) as group_names,
            (select count(*)::int from groups where user_id = ${user}) as groups,
            (select count(*)::int from lessons where user_id = ${user}) as lessons,
            (select body->0->>'name' from documents
              where user_id = ${user} and key = 'data') as document_name,
            (select moved_at is not null from planners
              where user_id = ${user}) as moved`,
    )
  ).rows as {
    group_names: string | null;
    groups: number;
    lessons: number;
    document_name: string | null;
    moved: boolean | null;
  }[];
  return row!;
};

const open = (db: Db, user: string) =>
  openPlanner(db, user, { timeZone: "Europe/Warsaw" });

type Outcome = {
  scenario: string;
  expected: string;
  seen: string;
  ok: boolean;
};
const outcomes: Outcome[] = [];

const scenario = async (
  name: string,
  expected: string,
  body: () => Promise<{ seen: string; ok: boolean }>,
): Promise<void> => {
  log(`--- ${name}`);
  const { seen, ok } = await body();
  log(`${name}: ${seen} → ${ok ? "as expected" : "NOT as expected"}`);
  outcomes.push({ scenario: name, expected, seen, ok });
};

const later = <T,>(run: () => Promise<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    setTimeout(() => {
      run().then(resolve, reject);
    }, 300);
  });

const describeSave = (outcome: Awaited<ReturnType<typeof saveDocument>>) =>
  outcome.saved ? "saved" : "gone" in outcome ? "410" : "not saved";

await scenario(
  "S1 two opens at once",
  "both 200; one group, two lessons",
  async () => {
    const user = randomUUID();
    await saveDocument(base as unknown as Db, user, "data", GROUPS, null);
    const [a, b] = await Promise.all([
      open(database("A open", "insert into groups"), user),
      later(() => open(database("B open", null), user)),
    ]);
    const f = await facts(user);
    return {
      seen: `${String(a.status)} and ${String(b.status)}; ${String(f.groups)} group(s), ${String(f.lessons)} lesson(s)`,
      ok:
        a.status === 200 &&
        b.status === 200 &&
        f.groups === 1 &&
        f.lessons === 2,
    };
  },
);

await scenario(
  "S2 a save under way, then an open",
  "the save is saved, and the move holds it",
  async () => {
    const user = randomUUID();
    await saveDocument(base as unknown as Db, user, "data", GROUPS, null);
    const stamp = await stampOf(user);
    const [save, moved] = await Promise.all([
      saveDocument(
        database("A save", "insert into document_versions"),
        user,
        "data",
        SAVED,
        stamp,
      ),
      later(() => open(database("B open", null), user)),
    ]);
    const f = await facts(user);
    return {
      seen: `save ${describeSave(save)}, open ${String(moved.status)}; tables hold "${String(f.group_names)}"`,
      ok:
        save.saved && moved.status === 200 && f.group_names === SAVED[0]!.name,
    };
  },
);

await scenario(
  "S3 an open under way, then a save",
  "the save is refused with 410; document and tables as before",
  async () => {
    const user = randomUUID();
    await saveDocument(base as unknown as Db, user, "data", GROUPS, null);
    const stamp = await stampOf(user);
    const [moved, save] = await Promise.all([
      open(database("A open", "insert into groups"), user),
      later(() =>
        saveDocument(database("B save", null), user, "data", SAVED, stamp),
      ),
    ]);
    const f = await facts(user);
    return {
      seen: `open ${String(moved.status)}, save ${describeSave(save)}; document "${String(f.document_name)}", tables "${String(f.group_names)}"`,
      ok:
        moved.status === 200 &&
        !save.saved &&
        "gone" in save &&
        f.document_name === GROUPS[0]!.name &&
        f.group_names === GROUPS[0]!.name,
    };
  },
);

await scenario(
  "S4 no data row: a first save under way, then an open",
  "the save is saved, and the move holds it",
  async () => {
    const user = randomUUID();
    const [save, moved] = await Promise.all([
      saveDocument(
        database("A save", "insert into documents"),
        user,
        "data",
        SAVED,
        null,
      ),
      later(() => open(database("B open", null), user)),
    ]);
    const f = await facts(user);
    return {
      seen: `save ${describeSave(save)}, open ${String(moved.status)}; tables hold "${String(f.group_names)}"`,
      ok:
        save.saved && moved.status === 200 && f.group_names === SAVED[0]!.name,
    };
  },
);

await scenario(
  "S5 no data row: an open under way, then a first save",
  "the save is refused with 410; no document, no groups",
  async () => {
    const user = randomUUID();
    const [moved, save] = await Promise.all([
      open(database("A open", "insert into groups"), user),
      later(() =>
        saveDocument(database("B save", null), user, "data", SAVED, null),
      ),
    ]);
    const f = await facts(user);
    return {
      seen: `open ${String(moved.status)}, save ${describeSave(save)}; document "${String(f.document_name)}", ${String(f.groups)} group(s)`,
      ok:
        moved.status === 200 &&
        !save.saved &&
        "gone" in save &&
        f.document_name === null &&
        f.groups === 0,
    };
  },
);

/** A moved account with a settings document, and that document's version. */
const movedWithSettings = async () => {
  const user = randomUUID();
  await saveDocument(base as unknown as Db, user, "data", GROUPS, null);
  await saveDocument(
    base as unknown as Db,
    user,
    "settings",
    { defaultCurrency: "UAH" },
    null,
  );
  await open(base as unknown as Db, user);
  const [row] = (
    await base.execute(
      sql`select to_char(updated_at at time zone 'UTC',
            'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as at
          from documents where user_id = ${user} and key = 'settings'`,
    )
  ).rows as { at: string }[];
  return { user, version: row!.at };
};

const currencyOf = async (user: string): Promise<string | null> => {
  const [row] = (
    await base.execute(
      sql`select body->>'defaultCurrency' as currency from documents
          where user_id = ${user} and key = 'settings'`,
    )
  ).rows as { currency: string | null }[];
  return row?.currency ?? null;
};

const settingsChange = (version: string, currency: string) => ({
  changes: [
    {
      kind: "settings" as const,
      id: "settings",
      base: version,
      value: { defaultCurrency: currency },
    },
  ],
});

await scenario(
  "S6 a moved account: the planner's save, then an old save",
  "no deadlock; planner 200, old 410; the planner's value stays",
  async () => {
    const { user, version } = await movedWithSettings();
    const [planner, old] = await Promise.all([
      saveChanges(
        database("A planner save", "insert into document_versions"),
        user,
        settingsChange(version, "PLN"),
        new Date(),
      ),
      later(() =>
        saveDocument(
          database("B old save", null),
          user,
          "settings",
          { defaultCurrency: "EUR" },
          version,
        ),
      ),
    ]);
    const currency = await currencyOf(user);
    return {
      seen: `planner ${String(planner.status)}, old ${describeSave(old)}; stored ${String(currency)}`,
      ok:
        planner.status === 200 &&
        !old.saved &&
        "gone" in old &&
        currency === "PLN",
    };
  },
);

await scenario(
  "S7 a moved account: an old save, then the planner's save",
  "no deadlock; old 410, planner 200; the planner's value stays",
  async () => {
    const { user, version } = await movedWithSettings();
    const [old, planner] = await Promise.all([
      saveDocument(
        database("A old save", "select moved_at"),
        user,
        "settings",
        { defaultCurrency: "EUR" },
        version,
      ),
      later(() =>
        saveChanges(
          database("B planner save", null),
          user,
          settingsChange(version, "PLN"),
          new Date(),
        ),
      ),
    ]);
    const currency = await currencyOf(user);
    return {
      seen: `old ${describeSave(old)}, planner ${String(planner.status)}; stored ${String(currency)}`,
      ok:
        planner.status === 200 &&
        !old.saved &&
        "gone" in old &&
        currency === "PLN",
    };
  },
);

await pool.end();

console.log(
  `\nPostgres ${String(version?.server_version)}, ${WITHOUT_LOCKS ? `WITHOUT ${[...without].join(", ")} (seeded fault)` : "with the locks"}:\n`,
);
console.log("| Scenario | Expected | Seen | Result |");
console.log("| -------- | -------- | ---- | ------ |");
for (const outcome of outcomes) {
  console.log(
    `| ${outcome.scenario} | ${outcome.expected} | ${outcome.seen} | ${outcome.ok ? "as expected" : "not as expected"} |`,
  );
}
process.exit(outcomes.every((outcome) => outcome.ok) ? 0 : 1);
