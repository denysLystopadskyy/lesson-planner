import { readFileSync } from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";

import { createPgliteDb } from "@lesson-planner/db/testing";

/**
 * The developer SQL runbook for restoring one document from one
 * `document_versions` row (plan batch 6.5, test condition C6, drill C1).
 *
 * The runbook is a file, `db/runbooks/restore-document-version.sql`, and
 * backend.md points at it. This test runs **that file** against PGlite with the
 * real migration applied, so the text a maintainer pastes into Neon has been
 * run by a database before it is trusted with her data. It does not replace the
 * drill: the drill runs the same file on a Neon branch with test data, by the
 * orchestrator with the owner's yes.
 *
 * Technique: state transition testing. The restore must (1) put the old body
 * back, (2) keep the damaged body as a version, (3) move `updated_at` forward
 * so an open browser meets a conflict and not a silent overwrite, and (4)
 * touch no other key and no other user.
 */

const RUNBOOK = readFileSync(
  path.join(
    import.meta.dirname,
    "..",
    "db",
    "runbooks",
    "restore-document-version.sql",
  ),
  "utf8",
);

let db: Awaited<ReturnType<typeof createPgliteDb>>;
type Row = Record<string, unknown>;
const rows = async (query: ReturnType<typeof sql>): Promise<Row[]> =>
  ((await db.execute(query)) as { rows: Row[] }).rows;

const fill = (sub: string, key: string, versionId: number): string =>
  RUNBOOK.replaceAll("{{SUB}}", sub)
    .replaceAll("{{KEY}}", key)
    .replaceAll("{{VERSION_ID}}", String(versionId));

const SUB = "runbook-user-a";
const OTHER = "runbook-user-b";

beforeAll(async () => {
  db = await createPgliteDb();
  await db.execute(sql`
    insert into documents (user_id, key, body, schema_version, updated_at) values
      (${SUB}, 'data', '"damaged"'::jsonb, 1, '2030-01-02T00:00:00Z'),
      (${SUB}, 'settings', '{"defaultCurrency":"UAH"}'::jsonb, 1, '2030-01-02T00:00:00Z'),
      (${OTHER}, 'data', '"theirs"'::jsonb, 1, '2030-01-02T00:00:00Z')`);
  await db.execute(sql`
    insert into document_versions (user_id, key, body, schema_version, updated_at) values
      (${SUB}, 'data', '"good"'::jsonb, 1, '2030-01-01T00:00:00Z'),
      (${OTHER}, 'data', '"theirs, older"'::jsonb, 1, '2030-01-01T00:00:00Z')`);
});

describe("restore-document-version.sql — state transition", () => {
  it("has the three placeholders, and nothing else to fill in", () => {
    for (const name of ["{{SUB}}", "{{KEY}}", "{{VERSION_ID}}"]) {
      expect(RUNBOOK).toContain(name);
    }
    const left = fill("x", "data", 1).match(/\{\{[A-Z_]+\}\}/g);
    expect(left).toBeNull();
  });

  it("puts the old body back, keeps the damaged one as a version, and moves updated_at forward", async () => {
    const [version] = await rows(
      sql`select id from document_versions where user_id = ${SUB} and key = 'data'`,
    );
    const before = await rows(
      sql`select updated_at from documents where user_id = ${SUB} and key = 'data'`,
    );

    await (
      db as unknown as { $client: { exec: (s: string) => Promise<unknown> } }
    ).$client.exec(fill(SUB, "data", Number(version?.["id"])));

    const [now] = await rows(
      sql`select body, updated_at from documents where user_id = ${SUB} and key = 'data'`,
    );
    expect(now?.["body"]).toBe("good");
    expect(new Date(String(now?.["updated_at"])).getTime()).toBeGreaterThan(
      new Date(String(before[0]?.["updated_at"])).getTime(),
    );
    const versions = await rows(
      sql`select body from document_versions where user_id = ${SUB} and key = 'data' order by id`,
    );
    expect(versions.map((v) => v["body"])).toEqual(["good", "damaged"]);
  });

  it("touches no other key and no other user", async () => {
    const settings = await rows(
      sql`select body from documents where user_id = ${SUB} and key = 'settings'`,
    );
    const theirs = await rows(
      sql`select body from documents where user_id = ${OTHER}`,
    );
    const theirVersions = await rows(
      sql`select body from document_versions where user_id = ${OTHER}`,
    );
    expect(settings).toEqual([{ body: { defaultCurrency: "UAH" } }]);
    expect(theirs).toEqual([{ body: "theirs" }]);
    expect(theirVersions).toEqual([{ body: "theirs, older" }]);
  });

  it("a version id that belongs to someone else restores nothing and changes nothing", async () => {
    const [theirVersion] = await rows(
      sql`select id from document_versions where user_id = ${OTHER}`,
    );
    const countVersions = async (): Promise<number> =>
      (await rows(sql`select id from document_versions`)).length;
    const versionsBefore = await countVersions();

    await (
      db as unknown as { $client: { exec: (s: string) => Promise<unknown> } }
    ).$client.exec(fill(SUB, "data", Number(theirVersion?.["id"])));

    const [mine] = await rows(
      sql`select body from documents where user_id = ${SUB} and key = 'data'`,
    );
    expect(mine?.["body"]).toBe("good");
    // The insert is guarded by `exists`: without the guard it would keep her
    // document as a new version even though the update then matched nothing.
    expect(await countVersions()).toBe(versionsBefore);
  });
});
