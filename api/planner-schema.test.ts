import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

import { createPgliteDb } from "@lesson-planner/db/testing";

import { isGroupColor, isGroupLetters } from "../shared/limits.ts";

/**
 * The tables of batch 8.3 (test conditions C6, C7 and C8): the rules the
 * database itself checks, the links between rows, and that the migration only
 * adds. Component integration tests on PGlite with the real migrations.
 *
 * Each `check` and each foreign key has a name in `db/schema.ts`, and a refused
 * row is matched by that name, so a refusal for another reason does not pass
 * for this one. One database for the file (testing.md §2.9); each row gets new
 * ids, so the rows of one test never meet another's.
 */

type Client = { query: (text: string, params?: unknown[]) => Promise<unknown> };
let client: Client;

const insert = async (table: string, row: Record<string, unknown>) => {
  const columns = Object.keys(row);
  const places = columns.map((_column, index) => `$${String(index + 1)}`);
  await client.query(
    `insert into ${table} (${columns.join(", ")}) values (${places.join(", ")})`,
    columns.map((column) => row[column]),
  );
};

/** "accepted", or the name of the constraint that refused the row. */
const outcome = async (run: () => Promise<unknown>): Promise<string> => {
  try {
    await run();
    return "accepted";
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return /constraint "([^"]+)"/.exec(message)?.[1] ?? message;
  }
};

const NOW = "2026-12-18T10:00:00Z";

const groupRow = (user: string, overrides: Record<string, unknown> = {}) => ({
  user_id: user,
  id: randomUUID(),
  name: "Group",
  price_minor: 25000,
  currency: "UAH",
  participants: null,
  usual_times: "{}",
  usual_minutes: 60,
  position: 0,
  created_at: NOW,
  updated_at: NOW,
  ...overrides,
});

const lessonRow = (
  user: string,
  groupId: string,
  overrides: Record<string, unknown> = {},
) => ({
  user_id: user,
  id: randomUUID(),
  group_id: groupId,
  local_date: "2026-12-14",
  start_time: null,
  minutes: 60,
  time_zone: "Europe/Warsaw",
  status: "planned",
  moved_to: null,
  charged_month: "2026-12",
  still_paid: false,
  closed_at: null,
  earned_price_minor: null,
  earned_participants: null,
  earned_currency: null,
  created_at: NOW,
  updated_at: NOW,
  ...overrides,
});

const EARNED = {
  closed_at: NOW,
  earned_price_minor: 25000,
  earned_participants: 4,
  earned_currency: "UAH",
};

/** A user with one group, ready for lessons and month prices. */
const withGroup = async (): Promise<{ user: string; group: string }> => {
  const user = randomUUID();
  const row = groupRow(user);
  await insert("groups", row);
  return { user, group: row.id };
};

beforeAll(async () => {
  const db = await createPgliteDb();
  client = db.$client;
});

describe("C6 every check holds its limit — 3-value boundary value analysis and equivalence partitioning", () => {
  describe("groups", () => {
    it.each([
      ["price_minor", -1, "groups_price_minor_check"],
      ["price_minor", 0, "accepted"],
      ["price_minor", 1, "accepted"],
      ["price_minor", 99_999_999, "accepted"],
      ["price_minor", 100_000_000, "accepted"],
      ["price_minor", 100_000_001, "groups_price_minor_check"],
      ["participants", 0, "groups_participants_check"],
      ["participants", 1, "accepted"],
      ["participants", 2, "accepted"],
      ["participants", 499, "accepted"],
      ["participants", 500, "accepted"],
      ["participants", 501, "groups_participants_check"],
      ["participants", null, "accepted"],
      ["usual_minutes", 4, "groups_usual_minutes_check"],
      ["usual_minutes", 5, "accepted"],
      ["usual_minutes", 1440, "accepted"],
      ["usual_minutes", 1441, "groups_usual_minutes_check"],
      ["position", -1, "groups_position_check"],
      ["currency", "UAH", "accepted"],
      ["currency", "uah", "groups_currency_check"],
      ["currency", "UA", "groups_currency_check"],
      ["name", " ", "groups_name_check"],
      ["usual_times", '{"1":"17:00","7":"23:59"}', "accepted"],
      ["usual_times", '{"8":"17:00"}', "groups_usual_times_check"],
      ["usual_times", '{"1":"24:00"}', "groups_usual_times_check"],
      ["usual_times", '{"1":17}', "groups_usual_times_check"],
      ["usual_times", "[]", "groups_usual_times_check"],
      ["usual_times", '{"1":["17:00"]}', "groups_usual_times_check"],
      ["usual_times", '{"1":[]}', "groups_usual_times_check"],
    ])("%s = %j: %s", async (column, value, expected) => {
      const row = groupRow(randomUUID(), { [column]: value });

      expect(await outcome(() => insert("groups", row))).toBe(expected);
    });

    // Batch 10.4, C10. An empty value means "not given yet", so it is allowed
    // here and is no value for the limit of the app.
    it.each([
      ["color", null, "accepted"],
      ["color", 0, "groups_color_check"],
      ["color", 1, "accepted"],
      ["color", 2, "accepted"],
      ["color", 7, "accepted"],
      ["color", 8, "accepted"],
      ["color", 9, "groups_color_check"],
      ["letters", null, "accepted"],
      ["letters", "", "groups_letters_check"],
      ["letters", "A", "accepted"],
      ["letters", "AB", "accepted"],
      ["letters", "ABC", "groups_letters_check"],
      ["letters", "ЇЖ", "accepted"],
      ["letters", "𝒜𝒷", "accepted"],
      ["letters", "𝒜𝒷C", "groups_letters_check"],
      ["letters", " ", "groups_letters_check"],
      ["letters", "A ", "groups_letters_check"],
      ["letters", " A", "groups_letters_check"],
    ])(
      "the sign: %s = %j: %s, and the app's limit agrees",
      async (column, value, expected) => {
        const row = groupRow(randomUUID(), { [column]: value });
        const isAllowed = column === "color" ? isGroupColor : isGroupLetters;

        expect(await outcome(() => insert("groups", row))).toBe(expected);
        if (value !== null) {
          expect(isAllowed(value)).toBe(expected === "accepted");
        }
      },
    );
  });

  describe("group_months", () => {
    it.each([
      ["price_minor", -1, "group_months_price_minor_check"],
      ["price_minor", 100_000_000, "accepted"],
      ["price_minor", 100_000_001, "group_months_price_minor_check"],
      ["month", "2026-12", "accepted"],
      ["month", "2026-13", "group_months_month_check"],
      ["month", "2026-1", "group_months_month_check"],
    ])("%s = %j: %s", async (column, value, expected) => {
      const { user, group } = await withGroup();
      const row = {
        user_id: user,
        group_id: group,
        month: "2026-12",
        price_minor: 25000,
        [column]: value,
      };

      expect(await outcome(() => insert("group_months", row))).toBe(expected);
    });
  });

  describe("lessons", () => {
    it.each([
      [{ minutes: 4 }, "lessons_minutes_check"],
      [{ minutes: 5 }, "accepted"],
      [{ minutes: 1440 }, "accepted"],
      [{ minutes: 1441 }, "lessons_minutes_check"],
      [{ start_time: "00:00" }, "accepted"],
      [{ start_time: "23:59" }, "accepted"],
      [{ start_time: "24:00" }, "lessons_start_time_check"],
      [{ start_time: "9:00" }, "lessons_start_time_check"],
      [{ charged_month: "2026-00" }, "lessons_charged_month_check"],
      [{ status: "done" }, "lessons_status_check"],
      [{ time_zone: "" }, "lessons_time_zone_check"],
      [{ still_paid: true }, "lessons_still_paid_check"],
      [{ status: "cancelled", still_paid: true, ...EARNED }, "accepted"],
      [{ status: "moved" }, "lessons_moved_to_check"],
      [{ moved_to: randomUUID() }, "lessons_moved_to_check"],
      [{ status: "completed" }, "lessons_closed_check"],
      [{ status: "completed", ...EARNED }, "accepted"],
      [{ status: "planned", ...EARNED }, "lessons_closed_check"],
      [{ status: "cancelled", ...EARNED }, "lessons_closed_check"],
      [
        { status: "completed", ...EARNED, earned_currency: null },
        "lessons_closed_check",
      ],
      [
        { status: "completed", ...EARNED, earned_price_minor: 100_000_001 },
        "lessons_earned_price_minor_check",
      ],
      [
        { status: "completed", ...EARNED, earned_participants: 501 },
        "lessons_earned_participants_check",
      ],
      [
        { status: "completed", ...EARNED, earned_currency: "uah" },
        "lessons_earned_currency_check",
      ],
      // Batch 8.11, C14. Each check has a row for every value that can be
      // empty, because a check that gives "unknown" lets the row pass.
      [{ status: "written_off", ...EARNED }, "accepted"],
      [{ status: "written_off" }, "lessons_closed_check"],
      [
        { status: "written_off", still_paid: true, ...EARNED },
        "lessons_still_paid_check",
      ],
      [{ status: "postponed", called_off: null }, "accepted"],
      [{ status: "postponed", called_off: "participants" }, "accepted"],
      [{ status: "postponed", called_off: "participants-late" }, "accepted"],
      [{ status: "postponed", called_off: "teacher" }, "accepted"],
      [{ status: "postponed", called_off: "teacher-late" }, "accepted"],
      [
        { status: "postponed", called_off: "student" },
        "lessons_called_off_check",
      ],
      [{ status: "postponed", called_off: "" }, "lessons_called_off_check"],
      [
        { status: "written_off", called_off: "teacher-late", ...EARNED },
        "accepted",
      ],
      [{ called_off: "teacher" }, "lessons_called_off_status_check"],
      [
        { status: "completed", called_off: "teacher", ...EARNED },
        "lessons_called_off_status_check",
      ],
      [
        { status: "cancelled", called_off: "participants" },
        "lessons_called_off_status_check",
      ],
      [
        { status: "cancelled", called_off: "participants-late" },
        "lessons_called_off_status_check",
      ],
      [
        {
          status: "cancelled",
          called_off: "participants-late",
          still_paid: true,
          ...EARNED,
        },
        "accepted",
      ],
      [
        {
          status: "cancelled",
          called_off: "teacher-late",
          still_paid: true,
          ...EARNED,
        },
        "lessons_called_off_status_check",
      ],
      [
        {
          status: "postponed",
          called_off: "teacher-late",
          free_written_off: true,
        },
        "accepted",
      ],
      [
        { status: "postponed", called_off: "teacher", free_written_off: true },
        "lessons_free_written_off_check",
      ],
      // A plain "=" gives "unknown" here, and the row would pass.
      [
        { status: "postponed", called_off: null, free_written_off: true },
        "lessons_free_written_off_check",
      ],
      [{ free_written_off: true }, "lessons_free_written_off_check"],
    ])("%j: %s", async (overrides, expected) => {
      const { user, group } = await withGroup();

      expect(
        await outcome(() =>
          insert("lessons", lessonRow(user, group, overrides)),
        ),
      ).toBe(expected);
    });

    it("a moved lesson names another lesson, never itself", async () => {
      const { user, group } = await withGroup();
      const target = lessonRow(user, group, { local_date: "2026-12-15" });
      await insert("lessons", target);
      const id = randomUUID();

      expect(
        await outcome(() =>
          insert(
            "lessons",
            lessonRow(user, group, { id, status: "moved", moved_to: id }),
          ),
        ),
      ).toBe("lessons_moved_to_check");
      expect(
        await outcome(() =>
          insert(
            "lessons",
            lessonRow(user, group, { status: "moved", moved_to: target.id }),
          ),
        ),
      ).toBe("accepted");
    });

    it("a free lesson costs 0 or nothing yet, and is not for itself (batch 8.11, C14)", async () => {
      const { user, group } = await withGroup();
      const source = lessonRow(user, group, {
        status: "postponed",
        called_off: "teacher-late",
      });
      await insert("lessons", source);
      const free = (overrides: Record<string, unknown>) =>
        outcome(() =>
          insert(
            "lessons",
            lessonRow(user, group, { free_for: source.id, ...overrides }),
          ),
        );
      const given = (price: number, day: string) => ({
        local_date: day,
        status: "completed",
        ...EARNED,
        earned_price_minor: price,
      });
      const id = randomUUID();

      expect(await free({ local_date: "2026-12-15" })).toBe("accepted");
      expect(await free(given(0, "2026-12-16"))).toBe("accepted");
      expect(await free(given(1, "2026-12-17"))).toBe(
        "lessons_free_price_check",
      );
      expect(await free({ id, free_for: id, local_date: "2026-12-18" })).toBe(
        "lessons_free_for_check",
      );
    });

    it.each([
      ["planned", "planned", "lessons_one_active_per_day"],
      ["completed", "planned", "lessons_one_active_per_day"],
      ["cancelled", "planned", "accepted"],
      ["written_off", "planned", "accepted"],
    ])(
      "one active lesson per group and day: %s, then %s: %s",
      async (first, second, expected) => {
        const { user, group } = await withGroup();
        const earned = (status: string) =>
          status === "completed" || status === "written_off" ? EARNED : {};
        await insert(
          "lessons",
          lessonRow(user, group, { status: first, ...earned(first) }),
        );

        expect(
          await outcome(() =>
            insert("lessons", lessonRow(user, group, { status: second })),
          ),
        ).toBe(expected);
      },
    );
  });

  describe("planners", () => {
    it.each([
      [{}, "accepted"],
      [{ revision: -1 }, "planners_revision_check"],
      // Batch 8.6c, C4.
      [{ replaced_revision: -1 }, "planners_replaced_revision_check"],
      [{ replaced_revision: 0 }, "accepted"],
      [{ replaced_revision: 1 }, "accepted"],
      [{ time_zone: "" }, "planners_time_zone_check"],
      [{ confirm_from: null, moved_at: null }, "accepted"],
    ])("%j: %s", async (overrides, expected) => {
      const row = {
        user_id: randomUUID(),
        time_zone: "Europe/Warsaw",
        confirm_from: "2026-12-14",
        revision: 0,
        moved_at: NOW,
        locked: false,
        updated_at: NOW,
        ...overrides,
      };

      expect(await outcome(() => insert("planners", row))).toBe(expected);
    });
  });

  describe("row_history", () => {
    it.each([
      [{ table_name: "lessons", change: "update" }, "accepted"],
      [
        { table_name: "documents", change: "update" },
        "row_history_table_name_check",
      ],
      [{ table_name: "lessons", change: "insert" }, "row_history_change_check"],
    ])("%j: %s", async (overrides, expected) => {
      const row = {
        user_id: randomUUID(),
        row_id: randomUUID(),
        body: "{}",
        changed_at: NOW,
        ...overrides,
      };

      expect(await outcome(() => insert("row_history", row))).toBe(expected);
    });
  });
});

describe("C7 the database checks every link — equivalence partitioning", () => {
  it("a month price, a lesson and a move to the user's own rows are accepted", async () => {
    const { user, group } = await withGroup();
    const target = lessonRow(user, group, { local_date: "2026-12-15" });

    expect(
      await outcome(() =>
        insert("group_months", {
          user_id: user,
          group_id: group,
          month: "2026-12",
          price_minor: 1,
        }),
      ),
    ).toBe("accepted");
    expect(await outcome(() => insert("lessons", target))).toBe("accepted");
    expect(
      await outcome(() =>
        insert(
          "lessons",
          lessonRow(user, group, { status: "moved", moved_to: target.id }),
        ),
      ),
    ).toBe("accepted");
  });

  it("a month price, a lesson and a move to another user's rows are refused (DM-8)", async () => {
    const her = await withGroup();
    const his = await withGroup();
    const hisLesson = lessonRow(his.user, his.group);
    await insert("lessons", hisLesson);

    expect(
      await outcome(() =>
        insert("group_months", {
          user_id: her.user,
          group_id: his.group,
          month: "2026-12",
          price_minor: 1,
        }),
      ),
    ).toBe("group_months_group_fk");
    expect(
      await outcome(() => insert("lessons", lessonRow(her.user, his.group))),
    ).toBe("lessons_group_fk");
    expect(
      await outcome(() =>
        insert(
          "lessons",
          lessonRow(her.user, her.group, {
            status: "moved",
            moved_to: hisLesson.id,
          }),
        ),
      ),
    ).toBe("lessons_moved_to_fk");
    expect(
      await outcome(() =>
        insert(
          "lessons",
          lessonRow(her.user, her.group, { free_for: hisLesson.id }),
        ),
      ),
    ).toBe("lessons_free_for_fk");
  });

  // Batch 8.11, C14: DM-9 and DM-10 for `free_for`.
  it("a lesson with a free lesson cannot be deleted alone, both go in one statement, and the link has an index", async () => {
    const { user, group } = await withGroup();
    const source = lessonRow(user, group, {
      status: "postponed",
      called_off: "teacher-late",
    });
    await insert("lessons", source);
    await insert("lessons", lessonRow(user, group, { free_for: source.id }));

    expect(
      await outcome(() =>
        client.query("delete from lessons where user_id = $1 and id = $2", [
          user,
          source.id,
        ]),
      ),
    ).toBe("lessons_free_for_fk");
    expect(
      await outcome(() =>
        client.query("delete from lessons where user_id = $1", [user]),
      ),
    ).toBe("accepted");
    expect(
      await client.query(
        `select indexdef from pg_indexes
         where indexname = 'lessons_user_free_for_idx'`,
      ),
    ).toMatchObject({
      rows: [
        { indexdef: expect.stringContaining("(user_id, free_for)") as string },
      ],
    });
  });

  it("a group with a lesson or a month price cannot be deleted alone (DM-10)", async () => {
    const withLesson = await withGroup();
    await insert("lessons", lessonRow(withLesson.user, withLesson.group));
    const withMonth = await withGroup();
    await insert("group_months", {
      user_id: withMonth.user,
      group_id: withMonth.group,
      month: "2026-12",
      price_minor: 1,
    });
    const remove =
      ({ user, group }: { user: string; group: string }) =>
      () =>
        client.query("delete from groups where user_id = $1 and id = $2", [
          user,
          group,
        ]);

    expect(await outcome(remove(withLesson))).toBe("lessons_group_fk");
    expect(await outcome(remove(withMonth))).toBe("group_months_group_fk");
  });
});

describe("C8 the migration only adds — equivalence partitioning: old tables / new tables", () => {
  const MIGRATIONS = path.join(import.meta.dirname, "..", "db", "migrations");
  const files = readdirSync(MIGRATIONS)
    .filter((name) => name.endsWith(".sql"))
    .sort();

  const statements = (file: string): string[] =>
    readFileSync(path.join(MIGRATIONS, file), "utf8")
      .split("--> statement-breakpoint")
      .map((text) => text.trim())
      .filter((text) => text !== "");

  /** The columns, constraints and indexes of the two old tables, as text. */
  const shape = async (pg: PGlite) => ({
    columns: (
      await pg.query(
        `select table_name, column_name, data_type, is_nullable, column_default
         from information_schema.columns
         where table_name in ('documents', 'document_versions')
         order by table_name, ordinal_position`,
      )
    ).rows,
    constraints: (
      await pg.query(
        `select conrelid::regclass::text as table_name, conname,
                pg_get_constraintdef(oid) as definition
         from pg_constraint
         where conrelid in ('documents'::regclass, 'document_versions'::regclass)
         order by 1, 2`,
      )
    ).rows,
    indexes: (
      await pg.query(
        `select tablename, indexname, indexdef from pg_indexes
         where tablename in ('documents', 'document_versions')
         order by 1, 2`,
      )
    ).rows,
  });

  it("finds the migrations of batches 6.1, 8.3, 8.6c, 10.4 and 8.11", () => {
    expect(files).toEqual([
      "0000_furry_justice.sql",
      "0001_curved_joseph.sql",
      "0002_replaced_revision.sql",
      "0003_group_signs.sql",
      "0004_cancel_rule.sql",
    ]);
  });

  /**
   * Batch 8.11, C15: the columns go to production before the code that reads
   * them. So no row changes, and the statements of the code of before (each
   * names its columns, as `writeLessons` and `neutralLessons` do) still work.
   */
  it("the columns of 8.11 leave every lesson as it was, and the code of before still saves", async () => {
    expect(files).toHaveLength(5);
    const pg = new PGlite();
    for (const file of files.slice(0, 4)) {
      for (const text of statements(file)) await pg.exec(text);
    }
    const user = "user-a";
    const group = groupRow(user);
    const write = (row: Record<string, unknown>) => {
      const columns = Object.keys(row);
      return pg.query(
        `insert into lessons (${columns.join(", ")})
         values (${columns.map((_c, n) => `$${String(n + 1)}`).join(", ")})
         on conflict (user_id, id) do update set status = excluded.status,
           still_paid = excluded.still_paid, closed_at = excluded.closed_at,
           earned_price_minor = excluded.earned_price_minor,
           earned_participants = excluded.earned_participants,
           earned_currency = excluded.earned_currency`,
        Object.values(row),
      );
    };
    await pg.query(
      `insert into groups (user_id, id, name, price_minor, currency, position,
         created_at, updated_at)
       values ($1, $2, 'Group', 25000, 'UAH', 0, '${NOW}', '${NOW}')`,
      [user, group.id],
    );
    // A lesson in every state that the tables could hold before.
    const target = lessonRow(user, group.id, { local_date: "2026-12-01" });
    const old = [
      target,
      lessonRow(user, group.id, {
        local_date: "2026-12-02",
        status: "completed",
        ...EARNED,
      }),
      lessonRow(user, group.id, { status: "cancelled" }),
      lessonRow(user, group.id, {
        status: "cancelled",
        still_paid: true,
        ...EARNED,
      }),
      lessonRow(user, group.id, { status: "postponed" }),
      lessonRow(user, group.id, { status: "moved", moved_to: target.id }),
    ];
    for (const row of old) await write(row);
    const all = async () =>
      (await pg.query<object>("select * from lessons order by id")).rows;
    const before = await all();
    expect(before).toHaveLength(6);

    for (const text of statements(files[4] ?? "")) await pg.exec(text);

    const empty = { called_off: null, free_for: null, free_written_off: false };
    expect(await all()).toEqual(before.map((row) => ({ ...row, ...empty })));
    // An update, a new lesson, and the neutral row of the code of before.
    await write({ ...target, status: "completed", ...EARNED });
    await write(lessonRow(user, group.id, { local_date: "2026-12-03" }));
    await pg.query(
      `update lessons
       set status = 'cancelled', moved_to = null, still_paid = false,
           closed_at = null, earned_price_minor = null,
           earned_participants = null, earned_currency = null
       where user_id = $1`,
      [user],
    );
    expect(await all()).toHaveLength(7);
    const columns = await pg.query(
      `select column_name, data_type, is_nullable, column_default
       from information_schema.columns
       where table_name = 'lessons'
         and column_name in ('called_off', 'free_for', 'free_written_off')
       order by column_name`,
    );
    expect(columns.rows).toEqual([
      {
        column_name: "called_off",
        data_type: "text",
        is_nullable: "YES",
        column_default: null,
      },
      {
        column_name: "free_for",
        data_type: "uuid",
        is_nullable: "YES",
        column_default: null,
      },
      {
        column_name: "free_written_off",
        data_type: "boolean",
        is_nullable: "NO",
        column_default: "false",
      },
    ]);
  });

  // Batch 10.4, C11: the columns go to production before the code that reads
  // them, so the rows and the statements of the code before must not notice.
  it("the columns of 10.4 leave every group as it was, with no sign", async () => {
    expect(files.length).toBeGreaterThanOrEqual(4);
    const pg = new PGlite();
    for (const file of files.slice(0, 3)) {
      for (const text of statements(file)) await pg.exec(text);
    }
    const id = randomUUID();
    const old = async (name: string) => {
      // The statement names its columns, as `writeGroups` does.
      await pg.query(
        `insert into groups as g (user_id, id, name, price_minor, currency,
           participants, usual_times, usual_minutes, position, created_at, updated_at)
         values ('user-a', $1, $2, 25000,
           'UAH', 4, '{"1":"17:00"}', 90, 0, '${NOW}', '${NOW}')
         on conflict (user_id, id) do update set name = excluded.name`,
        [id, name],
      );
      return (await pg.query<object>("select * from groups")).rows;
    };
    const before = await old("Before");

    for (const text of statements(files[3] ?? "")) await pg.exec(text);

    const after = (await pg.query<object>("select * from groups")).rows;
    expect(after).toEqual([{ ...before[0], color: null, letters: null }]);
    expect(await old("After")).toEqual([{ ...after[0], name: "After" }]);
    const columns = await pg.query(
      `select column_name, data_type, is_nullable, column_default
       from information_schema.columns
       where table_name = 'groups' and column_name in ('color', 'letters')
       order by column_name`,
    );
    const empty = { is_nullable: "YES", column_default: null };
    expect(columns.rows).toEqual([
      { column_name: "color", data_type: "integer", ...empty },
      { column_name: "letters", data_type: "text", ...empty },
    ]);
  });

  // Batch 8.6c, C4: the column goes to production before the code that reads
  // it, so the rows and the statements of the code before it must not notice.
  it("the column of 8.6c leaves every planner as it was and counts it as never replaced", async () => {
    const pg = new PGlite();
    for (const file of files.slice(0, 2)) {
      for (const text of statements(file)) await pg.exec(text);
    }
    await pg.query(
      `insert into planners (user_id, time_zone, revision, moved_at, updated_at)
       values ('user-a', 'Europe/Warsaw', 7, '${NOW}', '${NOW}')`,
    );
    const before = (await pg.query<object>("select * from planners")).rows;

    for (const text of statements(files[2] ?? "")) await pg.exec(text);
    // The insert and the update of the code before this batch still work.
    await pg.query(
      `insert into planners (user_id, time_zone, revision, locked, updated_at)
       values ('user-b', 'UTC', 0, false, '${NOW}')`,
    );
    await pg.query(
      "update planners set revision = revision + 1 where user_id = 'user-b'",
    );

    const after = await pg.query<object>(
      "select * from planners order by user_id",
    );
    expect(after.rows[0]).toEqual({ ...before[0], replaced_revision: 0 });
    expect(after.rows[1]).toMatchObject({ revision: 1, replaced_revision: 0 });
    const column = await pg.query(
      `select data_type, is_nullable, column_default
       from information_schema.columns
       where table_name = 'planners' and column_name = 'replaced_revision'`,
    );
    expect(column.rows).toEqual([
      { data_type: "integer", is_nullable: "NO", column_default: "0" },
    ]);
  });

  it("leaves the schema and the rows of documents and document_versions as they were", async () => {
    const pg = new PGlite();
    for (const text of statements(files[0] ?? "")) await pg.exec(text);
    await pg.query(
      `insert into documents (user_id, key, body, schema_version, updated_at)
       values ('user-a', 'data', '[{"name":"A","price":1,"dates":[]}]', 1, '${NOW}')`,
    );
    await pg.query(
      `insert into document_versions (user_id, key, body, schema_version, updated_at)
       values ('user-a', 'data', '[]', 1, '${NOW}')`,
    );
    const rowsOf = async () => ({
      documents: (await pg.query("select * from documents")).rows,
      versions: (await pg.query("select * from document_versions")).rows,
    });
    const before = { shape: await shape(pg), rows: await rowsOf() };

    for (const text of statements(files[1] ?? "")) await pg.exec(text);

    expect({ shape: await shape(pg), rows: await rowsOf() }).toEqual(before);
    // and the new tables are there
    const tables = await pg.query<{ table_name: string }>(
      `select table_name from information_schema.tables
       where table_schema = 'public' order by 1`,
    );
    expect(tables.rows.map((row) => row.table_name)).toEqual([
      "document_versions",
      "documents",
      "group_months",
      "groups",
      "lessons",
      "planners",
      "row_history",
    ]);
  });
});
