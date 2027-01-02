import { sql } from "drizzle-orm";
import {
  bigint,
  bigserial,
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * The Drizzle schema: the app's own tables. `documents` and
 * `document_versions` are from batch 6.1; the planner tables are from batch
 * 8.3 (docs/plan/p8-03-tables-and-conversion.md, "Tables").
 *
 * Neon owns the sign-in tables in its own `neon_auth` schema (batch 5.5), so
 * nothing about users is defined here. `user_id` is the `sub` of the Neon Auth
 * token, stored as text, with no foreign key: the users live in a schema this
 * project does not control.
 *
 * **The deployed entry does not import this file** (lesson 31). It queries
 * with drizzle `sql` templates instead. The PGlite tests apply the migration
 * that `npm run db:generate` makes from this file, so a column the entry reads
 * and this file lacks fails a test rather than a deployment.
 *
 * The shape is fixed in the Phase 6 plan, "Batch 6.1", and recorded in
 * `.claude/context/storage-data-contract.md`.
 */

/**
 * One row per user and key: the current body of `data`, `settings` or
 * `template`. `body` is the same JSON the browser stored under that key.
 * It is nullable because a `template` of `null` means "use the default".
 */
export const documents = pgTable(
  "documents",
  {
    userId: text("user_id").notNull(),
    key: text("key").notNull(),
    body: jsonb("body"),
    schemaVersion: integer("schema_version").notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.key] }),
    check(
      "documents_key_check",
      sql`${table.key} in ('data', 'settings', 'template')`,
    ),
  ],
);

/**
 * The previous bodies of each document: a copy of the old row is written here
 * before every overwrite, and the entry keeps the newest 50 per user and key.
 * Restoring from it is a developer runbook (batch 6.5).
 */
export const documentVersions = pgTable(
  "document_versions",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: text("user_id").notNull(),
    key: text("key").notNull(),
    body: jsonb("body"),
    schemaVersion: integer("schema_version").notNull(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    savedAt: timestamp("saved_at", { withTimezone: true, mode: "string" })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("document_versions_user_key_saved_at_idx").on(
      table.userId,
      table.key,
      table.savedAt.desc(),
    ),
  ],
);

// ---------------------------------------------------------------------------
// The planner tables (batch 8.3). The design is
// docs/superpowers/specs/2026-12-17-lessons-and-week-view-design.md, "Data",
// and the rules are DM-1 to DM-32 in .claude/context/data-modeling.md.
//
// - Every table has `user_id`, and every primary key starts with it (DM-23).
// - Every link carries `user_id`, so the database refuses a link to another
//   user's row (DM-8), and every link is `restrict` (DM-10): batch 8.4 writes
//   each deleted row to `row_history` in the same transaction, and a `cascade`
//   would delete rows the application never saw.
// - Every limit is a named `check`, so a test can tell which one refused a
//   row (DM-12). Text with a check, never an enum type.
// - Money is `integer` minor units, the currency in the next column (DM-13).
// - Nothing reads a `date` or a `timestamptz` without a cast to text (DM-17).

const moment = (name: string) =>
  timestamp(name, { withTimezone: true, mode: "string" });

/** Three capital letters, compared byte by byte as the 8.2 count does. */
const isCurrency = (column: unknown) =>
  sql`${column} collate "C" ~ '^[A-Z]{3}$'`;
const isMonth = (column: unknown) =>
  sql`${column} ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'`;
/** 0 to 1,000,000.00 in minor units. */
const isPriceMinor = (column: unknown) =>
  sql`${column} between 0 and 100000000`;

/**
 * One row per user: the planner as a whole. `moved_at` is empty until the old
 * `data` document is moved into the tables; `confirm_from` is empty until the
 * app sets the start of confirming (batch 8.9). `locked` is set by the runbook
 * that goes back to the documents (batch 8.6), so that `open` does not move
 * the document again in between.
 *
 * `replaced_revision` (batch 8.6c, DEF-059) is the number of the last
 * replacement of the whole planner. It rises by one with each, and a new
 * planner starts at a random number (`server/planner/open.ts`); 0 is a
 * planner from before the column that was not replaced since. A replacement
 * can give every item a new id, so a device that holds the planner from
 * before one must load again: it sends the number it knows, and the server
 * compares. Only equality means something.
 */
export const planners = pgTable(
  "planners",
  {
    userId: text("user_id").primaryKey(),
    timeZone: text("time_zone").notNull(),
    confirmFrom: date("confirm_from", { mode: "string" }),
    revision: integer("revision").notNull().default(0),
    replacedRevision: integer("replaced_revision").notNull().default(0),
    movedAt: moment("moved_at"),
    locked: boolean("locked").notNull().default(false),
    updatedAt: moment("updated_at").notNull(),
  },
  (table) => [
    check("planners_time_zone_check", sql`${table.timeZone} <> ''`),
    check("planners_revision_check", sql`${table.revision} >= 0`),
    check(
      "planners_replaced_revision_check",
      sql`${table.replacedRevision} >= 0`,
    ),
  ],
);

/**
 * One row per group. `participants` is empty until she enters it (batch 8.7).
 * `usual_times` is a small object, "1" (Monday) to "7", each a start time; it
 * is read and saved with the group, so DM-2 allows it.
 *
 * `color` and `letters` are the sign of the group on the calendar (batch 10.4):
 * its place in the eight group colours of the design system, and one or two
 * characters. Empty means "not given yet". The app gives a group its sign at
 * the next save and then keeps it (`shared/planner/group-signs.ts`), so no
 * migration fills them. The limits are also in `shared/limits.ts`.
 */
export const groups = pgTable(
  "groups",
  {
    userId: text("user_id").notNull(),
    id: uuid("id").notNull(),
    name: text("name").notNull(),
    priceMinor: integer("price_minor").notNull(),
    currency: text("currency").notNull(),
    participants: integer("participants"),
    usualTimes: jsonb("usual_times")
      .notNull()
      .default(sql`'{}'::jsonb`),
    usualMinutes: integer("usual_minutes").notNull().default(60),
    position: integer("position").notNull(),
    color: integer("color"),
    letters: text("letters"),
    createdAt: moment("created_at").notNull(),
    updatedAt: moment("updated_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    check("groups_name_check", sql`btrim(${table.name}) <> ''`),
    check("groups_price_minor_check", isPriceMinor(table.priceMinor)),
    check("groups_currency_check", isCurrency(table.currency)),
    check(
      "groups_participants_check",
      sql`${table.participants} between 1 and 500`,
    ),
    check(
      "groups_usual_minutes_check",
      sql`${table.usualMinutes} between 5 and 1440`,
    ),
    check("groups_position_check", sql`${table.position} >= 0`),
    check("groups_color_check", sql`${table.color} between 1 and 8`),
    check(
      "groups_letters_check",
      sql`char_length(${table.letters}) between 1 and 2
        and btrim(${table.letters}) = ${table.letters}`,
    ),
    // `strict`: in the default lax mode the path unwraps an array, so
    // {"1": ["17:00"]} would pass (found by the final review of batch 8.3).
    check(
      "groups_usual_times_check",
      sql`jsonb_typeof(${table.usualTimes}) = 'object'
        and ${table.usualTimes} - array['1','2','3','4','5','6','7'] = '{}'::jsonb
        and not jsonb_path_exists(${table.usualTimes},
          'strict $.* ? (@.type() != "string" || !(@ like_regex "^([01][0-9]|2[0-3]):[0-5][0-9]$"))')`,
    ),
  ],
);

/**
 * The price of one month of a group, in minor units. It shares the version of
 * its group: it has no time stamps of its own (design, "Choices").
 */
export const groupMonths = pgTable(
  "group_months",
  {
    userId: text("user_id").notNull(),
    groupId: uuid("group_id").notNull(),
    month: text("month").notNull(),
    priceMinor: integer("price_minor").notNull(),
  },
  (table) => [
    // Starts with the foreign key, so it is also that key's index (DM-9).
    primaryKey({ columns: [table.userId, table.groupId, table.month] }),
    foreignKey({
      name: "group_months_group_fk",
      columns: [table.userId, table.groupId],
      foreignColumns: [groups.userId, groups.id],
    })
      .onDelete("restrict")
      .onUpdate("restrict"),
    check("group_months_month_check", isMonth(table.month)),
    check("group_months_price_minor_check", isPriceMinor(table.priceMinor)),
  ],
);

/**
 * One row per lesson. The empty values: `start_time` — no time yet;
 * `moved_to` — not moved; `closed_at` and the three `earned_` columns — not
 * completed, not cancelled late and not written off. A cancelled or moved
 * lesson is kept (DM-18).
 *
 * The cancel rule (batch 8.11, DM-47 to DM-50). `called_off`: who called the
 * lesson off its day, and whether it was late; empty — it was not called off,
 * or, on a lesson that is off its day, nobody knows who it was. `free_for`: this
 * is the free lesson for that lesson; empty — an ordinary lesson.
 * `free_written_off`: the free lesson for this one never got a day and is no
 * longer owed. The rules between two lessons are the server's
 * (`freeLessonsProblem` in `shared/planner/changes.ts`).
 */
export const lessons = pgTable(
  "lessons",
  {
    userId: text("user_id").notNull(),
    id: uuid("id").notNull(),
    groupId: uuid("group_id").notNull(),
    localDate: date("local_date", { mode: "string" }).notNull(),
    startTime: text("start_time"),
    minutes: integer("minutes").notNull(),
    timeZone: text("time_zone").notNull(),
    status: text("status").notNull(),
    movedTo: uuid("moved_to"),
    chargedMonth: text("charged_month").notNull(),
    stillPaid: boolean("still_paid").notNull().default(false),
    closedAt: moment("closed_at"),
    earnedPriceMinor: integer("earned_price_minor"),
    earnedParticipants: integer("earned_participants"),
    earnedCurrency: text("earned_currency"),
    calledOff: text("called_off"),
    freeFor: uuid("free_for"),
    freeWrittenOff: boolean("free_written_off").notNull().default(false),
    createdAt: moment("created_at").notNull(),
    updatedAt: moment("updated_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    foreignKey({
      name: "lessons_group_fk",
      columns: [table.userId, table.groupId],
      foreignColumns: [groups.userId, groups.id],
    })
      .onDelete("restrict")
      .onUpdate("restrict"),
    foreignKey({
      name: "lessons_moved_to_fk",
      columns: [table.userId, table.movedTo],
      foreignColumns: [table.userId, table.id],
    })
      .onDelete("restrict")
      .onUpdate("restrict"),
    foreignKey({
      name: "lessons_free_for_fk",
      columns: [table.userId, table.freeFor],
      foreignColumns: [table.userId, table.id],
    })
      .onDelete("restrict")
      .onUpdate("restrict"),
    index("lessons_user_group_idx").on(table.userId, table.groupId),
    index("lessons_user_moved_to_idx").on(table.userId, table.movedTo),
    index("lessons_user_free_for_idx").on(table.userId, table.freeFor),
    index("lessons_user_date_idx").on(table.userId, table.localDate),
    // A group has at most one active lesson on a day (design, "The life of a
    // lesson"). Active means planned or completed.
    uniqueIndex("lessons_one_active_per_day")
      .on(table.userId, table.groupId, table.localDate)
      .where(sql`${table.status} in ('planned', 'completed')`),
    check("lessons_minutes_check", sql`${table.minutes} between 5 and 1440`),
    check("lessons_time_zone_check", sql`${table.timeZone} <> ''`),
    check(
      "lessons_start_time_check",
      sql`${table.startTime} ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'`,
    ),
    check(
      "lessons_status_check",
      sql`${table.status} in ('planned', 'completed', 'cancelled', 'postponed', 'moved', 'written_off')`,
    ),
    check("lessons_charged_month_check", isMonth(table.chargedMonth)),
    check(
      "lessons_still_paid_check",
      sql`not ${table.stillPaid} or ${table.status} = 'cancelled'`,
    ),
    check(
      "lessons_moved_to_check",
      sql`(${table.movedTo} is not null) = (${table.status} = 'moved')
        and ${table.movedTo} is distinct from ${table.id}`,
    ),
    check(
      "lessons_closed_check",
      sql`num_nonnulls(${table.closedAt}, ${table.earnedPriceMinor},
            ${table.earnedParticipants}, ${table.earnedCurrency})
          = case when ${table.status} in ('completed', 'written_off')
                   or (${table.status} = 'cancelled' and ${table.stillPaid})
                 then 4 else 0 end`,
    ),
    check(
      "lessons_earned_price_minor_check",
      isPriceMinor(table.earnedPriceMinor),
    ),
    check(
      "lessons_earned_participants_check",
      sql`${table.earnedParticipants} between 1 and 500`,
    ),
    check("lessons_earned_currency_check", isCurrency(table.earnedCurrency)),
    check(
      "lessons_called_off_check",
      sql`${table.calledOff} in ('participants', 'participants-late', 'teacher', 'teacher-late')`,
    ),
    check(
      "lessons_called_off_status_check",
      sql`${table.calledOff} is null
        or ${table.status} in ('postponed', 'moved', 'written_off')
        or (${table.status} = 'cancelled' and ${table.stillPaid}
          and ${table.calledOff} = 'participants-late')`,
    ),
    // `is not distinct from`: a plain "=" gives "unknown" for an empty
    // `called_off`, and a check lets that pass.
    check(
      "lessons_free_written_off_check",
      sql`not ${table.freeWrittenOff}
        or ${table.calledOff} is not distinct from 'teacher-late'`,
    ),
    check(
      "lessons_free_for_check",
      sql`${table.freeFor} is distinct from ${table.id}`,
    ),
    check(
      "lessons_free_price_check",
      sql`${table.freeFor} is null or coalesce(${table.earnedPriceMinor}, 0) = 0`,
    ),
  ],
);

/**
 * The previous versions of planner rows (DM-21). Batch 8.4 writes the old row
 * here, as JSON, in the same transaction as every change, and removes versions
 * older than 90 days. `row_id` is text, because the key of a month price has
 * two parts.
 */
export const rowHistory = pgTable(
  "row_history",
  {
    userId: text("user_id").notNull(),
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity(),
    tableName: text("table_name").notNull(),
    rowId: text("row_id").notNull(),
    body: jsonb("body").notNull(),
    change: text("change").notNull(),
    changedAt: moment("changed_at").notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    check(
      "row_history_table_name_check",
      sql`${table.tableName} in ('planners', 'groups', 'group_months', 'lessons')`,
    ),
    check(
      "row_history_change_check",
      sql`${table.change} in ('update', 'delete')`,
    ),
  ],
);
