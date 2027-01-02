import { sql, type SQL } from "drizzle-orm";

import type {
  CalledOff,
  GroupItem,
  LessonItem,
  LessonStatus,
  Planner,
  Settings,
  Versioned,
} from "../../shared/planner/types.ts";
import type { DbExecutor } from "../db.ts";
import { rowsOf } from "../documents/store.ts";

/**
 * Reading the whole planner of one user (batch 8.3).
 *
 * **Every value is read as text, a whole number or a boolean** (DM-17). A
 * `date` is cast to text and a `timestamptz` is formatted in SQL, so `pg` in
 * production and PGlite in the tests hand back the same strings. `pg` would
 * otherwise turn a `date` into a JavaScript `Date` at local midnight, which
 * moved 17 December to 16 December 23:00 UTC on a machine in Central European
 * Time. `api/planner-open.test.ts`, C14, sends every column of these reads
 * through `pg`'s own parsers.
 *
 * Each read is its own query with `user_id = ${userId}`, and none joins
 * another table, so `api/documents-scope.test.ts` can check each one.
 */

/** A moment as ISO 8601 in UTC, to the millisecond, made by the database. */
const isoText = (column: string): string =>
  `to_char(${column} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;
export const iso = (column: string): SQL => sql.raw(isoText(column));

/** The columns of a group, read as `GroupRow` (DM-17). */
export const GROUP_COLUMNS = sql.raw(
  `id, name, price_minor, currency, participants,
   usual_times::text as usual_times, usual_minutes, position, color, letters,
   ${isoText("updated_at")} as updated_at`,
);

/** The columns of a lesson, read as `LessonRow` (DM-17). */
export const LESSON_COLUMNS = sql.raw(
  `id, group_id, local_date::text as local_date, start_time,
   minutes, time_zone, status, moved_to, charged_month, still_paid,
   ${isoText("closed_at")} as closed_at, earned_price_minor,
   earned_participants, earned_currency, called_off, free_for,
   free_written_off,
   ${isoText("updated_at")} as updated_at`,
);

export type PlannerReads = Record<
  "planner" | "groups" | "months" | "lessons" | "documents",
  SQL
>;

export type PlannerRows = Record<keyof PlannerReads, Record<string, unknown>[]>;

/** The five reads of one user's planner, in a fixed order. */
export const plannerReads = (userId: string): PlannerReads => ({
  planner: sql`select time_zone, confirm_from::text as confirm_from, revision,
                 replaced_revision,
                 ${iso("updated_at")} as updated_at
               from planners
               where user_id = ${userId}`,
  groups: sql`select ${GROUP_COLUMNS}
              from groups
              where user_id = ${userId}
              order by position, id`,
  months: sql`select group_id, month, price_minor
              from group_months
              where user_id = ${userId}
              order by group_id, month`,
  lessons: sql`select ${LESSON_COLUMNS}
               from lessons
               where user_id = ${userId}
               order by local_date, id`,
  documents: sql`select key, body::text as body, ${iso("updated_at")} as updated_at
                 from documents
                 where user_id = ${userId} and key in ('settings', 'template')
                 order by key`,
});

type PlannerRow = {
  time_zone: string;
  confirm_from: string | null;
  revision: number;
  replaced_revision: number;
  updated_at: string;
};
export type GroupRow = {
  id: string;
  name: string;
  price_minor: number;
  currency: string;
  participants: number | null;
  usual_times: string;
  usual_minutes: number;
  position: number;
  color: number | null;
  letters: string | null;
  updated_at: string;
};
export type MonthRow = { group_id: string; month: string; price_minor: number };
export type LessonRow = {
  id: string;
  group_id: string;
  local_date: string;
  start_time: string | null;
  minutes: number;
  time_zone: string;
  status: LessonStatus;
  moved_to: string | null;
  charged_month: string;
  still_paid: boolean;
  closed_at: string | null;
  earned_price_minor: number | null;
  earned_participants: number | null;
  earned_currency: string | null;
  called_off: CalledOff | null;
  free_for: string | null;
  free_written_off: boolean;
  updated_at: string;
};
type DocumentRow = { key: string; body: string | null; updated_at: string };

export const typed = <T>(rows: Record<string, unknown>[]): T[] => rows as T[];

export const groupOf = (
  row: GroupRow,
  months: MonthRow[],
): Versioned<GroupItem> => ({
  value: {
    id: row.id,
    name: row.name,
    priceMinor: row.price_minor,
    currency: row.currency,
    participants: row.participants,
    usualTimes: JSON.parse(row.usual_times) as GroupItem["usualTimes"],
    usualMinutes: row.usual_minutes,
    position: row.position,
    months: Object.fromEntries(
      months
        .filter((month) => month.group_id === row.id)
        .map((month) => [month.month, month.price_minor]),
    ),
    ...(row.color === null ? {} : { color: row.color }),
    ...(row.letters === null ? {} : { letters: row.letters }),
  },
  updatedAt: row.updated_at,
});

export const lessonOf = (row: LessonRow): Versioned<LessonItem> => ({
  value: {
    id: row.id,
    groupId: row.group_id,
    localDate: row.local_date,
    startTime: row.start_time,
    minutes: row.minutes,
    timeZone: row.time_zone,
    status: row.status,
    movedTo: row.moved_to,
    chargedMonth: row.charged_month,
    stillPaid: row.still_paid,
    closedAt: row.closed_at,
    earned:
      row.earned_price_minor === null ||
      row.earned_participants === null ||
      row.earned_currency === null
        ? null
        : {
            priceMinor: row.earned_price_minor,
            participants: row.earned_participants,
            currency: row.earned_currency,
          },
    // There only when they say something (batch 8.11): a lesson that was never
    // called off has the text that it had before.
    ...(row.called_off === null ? {} : { calledOff: row.called_off }),
    ...(row.free_for === null ? {} : { freeFor: row.free_for }),
    ...(row.free_written_off ? { freeWrittenOff: true as const } : {}),
  },
  updatedAt: row.updated_at,
});

const documentOf = <T>(
  rows: DocumentRow[],
  key: string,
): Versioned<T> | null => {
  const row = rows.find((document) => document.key === key);
  if (!row) return null;
  return {
    value: (row.body === null ? null : JSON.parse(row.body)) as T,
    updatedAt: row.updated_at,
  };
};

/** The planner from the rows of the five reads. Pure, so C14 can call it. */
export const plannerFromRows = (rows: PlannerRows): Planner => {
  const [planner] = typed<PlannerRow>(rows.planner);
  if (!planner) throw new Error("the user has no planner");
  const months = typed<MonthRow>(rows.months);
  const documents = typed<DocumentRow>(rows.documents);
  return {
    revision: planner.revision,
    replacedRevision: planner.replaced_revision,
    timeZone: { value: planner.time_zone, updatedAt: planner.updated_at },
    confirmFrom: planner.confirm_from,
    groups: typed<GroupRow>(rows.groups).map((row) => groupOf(row, months)),
    lessons: typed<LessonRow>(rows.lessons).map(lessonOf),
    settings: documentOf<Settings>(documents, "settings"),
    template: documentOf<string | null>(documents, "template"),
  };
};

/** The whole planner of one user. Throws when the user has none. */
export const readPlanner = async (
  db: DbExecutor,
  userId: string,
): Promise<Planner> => {
  const reads = plannerReads(userId);
  const rows = {} as PlannerRows;
  for (const key of Object.keys(reads) as (keyof PlannerReads)[]) {
    rows[key] = rowsOf<Record<string, unknown>>(await db.execute(reads[key]));
  }
  return plannerFromRows(rows);
};
