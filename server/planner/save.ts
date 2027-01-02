import { sql, type SQL } from "drizzle-orm";

import {
  freeLessonsProblem,
  movesProblem,
  sameValue,
  type Change,
  type ChangesAnswer,
  type ChangesRequest,
  type Conflict,
  type ConflictAnswer,
  type ItemKind,
  type ReplaceRequest,
} from "../../shared/planner/changes.ts";
import type {
  GroupItem,
  LessonItem,
  Planner,
  Versioned,
} from "../../shared/planner/types.ts";
import type { Db, DbExecutor } from "../db.ts";
import { rowsOf, saveDocumentIn, selectDocument } from "../documents/store.ts";
import { refusedRule } from "./open.ts";
import {
  GROUP_COLUMNS,
  LESSON_COLUMNS,
  groupOf,
  iso,
  lessonOf,
  readPlanner,
  typed,
  type GroupRow,
  type LessonRow,
  type MonthRow,
} from "./store.ts";

/**
 * Saving the planner (batch 8.4): changes, a replacement, and deleting it all.
 * The design, and why each step is where it is, is on
 * docs/plan/p8-04-saving-routes.md.
 *
 * - **The `planners` row lock comes first** in every transaction. From this
 *   batch on it is what orders two saves of one user (C22). PGlite runs one
 *   transaction at a time, so no test on it can show two saves waiting.
 * - **Nothing is written until every change is decided.** A conflict is a
 *   `409` and the transaction writes nothing (DM-20).
 * - **A version only moves forward:** `greatest(clock, old + 1 ms)`, as
 *   `saveDocument` does, so a transaction that waited for the lock never
 *   writes an older stamp than the one it replaces.
 * - **Every update or deletion writes the old row to `row_history`** first,
 *   in the same transaction (DM-21). A group's body holds its month prices.
 * - **A device that holds the planner from before a replacement saves
 *   nothing** (DEF-059, batch 8.6c). A replacement can give every item a new
 *   id, so its changes would be answered item by item as "deleted", and
 *   "Keep this screen" would save each group beside its new copy.
 * - **Every query names `user_id = ${userId}`** (DM-23,
 *   `api/documents-scope.test.ts`).
 */

export const NOT_OPEN = "Open the planner first.";
export const RELOAD = "The planner was saved on another device. Reload it.";
/** A tab from before batch 8.6c shows these words, so they say what to do. */
export const REPLACED =
  "Your planner was replaced on another device. Reload the page.";

export type SaveOutcome =
  | { status: 200; answer: ChangesAnswer }
  | { status: 400; error: string }
  | { status: 409; answer: ConflictAnswer }
  | { status: 503 };

export type ReplaceOutcome =
  | { status: 200; planner: Planner }
  | { status: 400; error: string }
  | { status: 409; answer: ConflictAnswer }
  | { status: 503 };

export type DeletedCounts = Record<
  | "history"
  | "lessons"
  | "months"
  | "groups"
  | "planners"
  | "versions"
  | "documents",
  number
>;

/** Versions older than this are removed on a save (design, "Choices"). */
const HISTORY_DAYS = 90;
const DAY_MS = 86_400_000;

/** The database clock to the millisecond, read at each statement. */
const NOW = sql.raw("date_trunc('milliseconds', clock_timestamp())");

/** Thrown inside a transaction, so that it rolls back: a `400`. */
class Refused extends Error {}
/** Thrown inside a transaction: the planner is locked, a `503`. */
class Closed extends Error {}
/** Thrown inside a transaction: a document changed under it, a `409`. */
class Changed extends Error {
  constructor(readonly conflict: Conflict) {
    super("changed");
  }
}

/** The ids of a JSON list, as a set Postgres can compare with. */
const idsIn = (ids: readonly string[]): SQL =>
  sql`(select value::uuid from jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb))`;

type PlannerState = {
  revision: number;
  replaced_revision: number;
  moved: boolean;
  locked: boolean;
  time_zone: string;
  updated_at: string;
};

/** Locks the `planners` row of the user; `null` when there is none. */
const lockPlanner = async (
  tx: DbExecutor,
  userId: string,
): Promise<PlannerState | null> => {
  const [state] = rowsOf<PlannerState>(
    await tx.execute(
      sql`select revision, replaced_revision, moved_at is not null as moved,
            locked, time_zone,
            ${iso("updated_at")} as updated_at
          from planners where user_id = ${userId} for update`,
    ),
  );
  return state ?? null;
};

const revisionNow = async (db: Db, userId: string): Promise<number | null> => {
  const [row] = rowsOf<{ revision: number }>(
    await db.execute(
      sql`select revision from planners where user_id = ${userId}`,
    ),
  );
  return row?.revision ?? null;
};

// --- Reads ------------------------------------------------------------------

const readLessons = async (
  tx: DbExecutor,
  userId: string,
  ids: readonly string[],
  groupIds: readonly string[],
): Promise<Versioned<LessonItem>[]> =>
  typed<LessonRow>(
    rowsOf(
      await tx.execute(
        sql`select ${LESSON_COLUMNS} from lessons
            where user_id = ${userId}
              and (id in ${idsIn(ids)} or group_id in ${idsIn(groupIds)})
            order by local_date, id`,
      ),
    ),
  ).map(lessonOf);

const readGroups = async (
  tx: DbExecutor,
  userId: string,
  ids: readonly string[],
): Promise<Versioned<GroupItem>[]> => {
  const groups = typed<GroupRow>(
    rowsOf(
      await tx.execute(
        sql`select ${GROUP_COLUMNS} from groups
            where user_id = ${userId} and id in ${idsIn(ids)}`,
      ),
    ),
  );
  const months = typed<MonthRow>(
    rowsOf(
      await tx.execute(
        sql`select group_id, month, price_minor from group_months
            where user_id = ${userId} and group_id in ${idsIn(ids)}`,
      ),
    ),
  );
  return groups.map((row) => groupOf(row, months));
};

// --- Writes -----------------------------------------------------------------

type Change_ = "update" | "delete";

const keepGroups = async (
  tx: DbExecutor,
  userId: string,
  ids: readonly string[],
  change: Change_,
): Promise<void> => {
  if (ids.length === 0) return;
  await tx.execute(
    sql`insert into row_history (user_id, table_name, row_id, body, change, changed_at)
        select user_id, 'groups', id::text,
          to_jsonb(g) || jsonb_build_object('months', coalesce(
            (select jsonb_object_agg(m.month, m.price_minor)
             from group_months m
             where m.user_id = ${userId} and m.group_id = g.id),
            '{}'::jsonb)),
          ${change}, ${NOW}
        from groups g
        where g.user_id = ${userId} and g.id in ${idsIn(ids)}`,
  );
};

const keepLessons = async (
  tx: DbExecutor,
  userId: string,
  ids: readonly string[],
  groupIds: readonly string[],
  change: Change_,
): Promise<void> => {
  if (ids.length === 0 && groupIds.length === 0) return;
  await tx.execute(
    sql`insert into row_history (user_id, table_name, row_id, body, change, changed_at)
        select user_id, 'lessons', id::text, to_jsonb(l), ${change}, ${NOW}
        from lessons l
        where l.user_id = ${userId}
          and (l.id in ${idsIn(ids)} or l.group_id in ${idsIn(groupIds)})`,
  );
};

/**
 * Inserts or updates groups and replaces their month prices. A group that does
 * not name its colour or its letters keeps the stored ones (batch 10.4).
 */
const writeGroups = async (
  tx: DbExecutor,
  userId: string,
  groups: readonly GroupItem[],
): Promise<Map<string, string>> => {
  const versions = new Map<string, string>();
  if (groups.length === 0) return versions;
  const groupJson = JSON.stringify(
    groups.map((group) => ({
      id: group.id,
      name: group.name,
      price_minor: group.priceMinor,
      currency: group.currency,
      participants: group.participants,
      usual_times: group.usualTimes,
      usual_minutes: group.usualMinutes,
      position: group.position,
      color: group.color ?? null,
      letters: group.letters ?? null,
    })),
  );
  const written = rowsOf<{ id: string; updated_at: string }>(
    await tx.execute(
      sql`insert into groups as g (user_id, id, name, price_minor, currency,
            participants, usual_times, usual_minutes, position, color, letters,
            created_at, updated_at)
          select ${userId}, r.id, r.name, r.price_minor, r.currency,
            r.participants, r.usual_times, r.usual_minutes, r.position,
            r.color, r.letters, ${NOW}, ${NOW}
          from jsonb_to_recordset(${groupJson}::jsonb) as r(id uuid, name text,
            price_minor integer, currency text, participants integer,
            usual_times jsonb, usual_minutes integer, position integer,
            color integer, letters text)
          on conflict (user_id, id) do update set
            name = excluded.name, price_minor = excluded.price_minor,
            currency = excluded.currency, participants = excluded.participants,
            usual_times = excluded.usual_times,
            usual_minutes = excluded.usual_minutes,
            position = excluded.position,
            color = coalesce(excluded.color, g.color),
            letters = coalesce(excluded.letters, g.letters),
            updated_at = greatest(${NOW}, g.updated_at + interval '1 millisecond')
          returning g.id, ${iso("g.updated_at")} as updated_at`,
    ),
  );
  for (const row of written) versions.set(row.id, row.updated_at);
  await deleteMonths(
    tx,
    userId,
    groups.map((group) => group.id),
  );
  const monthJson = JSON.stringify(
    groups.flatMap((group) =>
      Object.entries(group.months).map(([month, priceMinor]) => ({
        group_id: group.id,
        month,
        price_minor: priceMinor,
      })),
    ),
  );
  await tx.execute(
    sql`insert into group_months (user_id, group_id, month, price_minor)
        select ${userId}, r.group_id, r.month, r.price_minor
        from jsonb_to_recordset(${monthJson}::jsonb)
          as r(group_id uuid, month text, price_minor integer)`,
  );
  return versions;
};

const deleteMonths = async (
  tx: DbExecutor,
  userId: string,
  groupIds: readonly string[],
): Promise<void> => {
  if (groupIds.length === 0) return;
  await tx.execute(
    sql`delete from group_months
        where user_id = ${userId} and group_id in ${idsIn(groupIds)}`,
  );
};

/** Inserts or updates lessons, all in one statement. */
const writeLessons = async (
  tx: DbExecutor,
  userId: string,
  lessons: readonly LessonItem[],
  versions: Map<string, string>,
): Promise<void> => {
  if (lessons.length === 0) return;
  const json = JSON.stringify(
    lessons.map((lesson) => ({
      id: lesson.id,
      group_id: lesson.groupId,
      local_date: lesson.localDate,
      start_time: lesson.startTime,
      minutes: lesson.minutes,
      time_zone: lesson.timeZone,
      status: lesson.status,
      moved_to: lesson.movedTo,
      charged_month: lesson.chargedMonth,
      still_paid: lesson.stillPaid,
      closed_at: lesson.closedAt,
      earned_price_minor: lesson.earned?.priceMinor ?? null,
      earned_participants: lesson.earned?.participants ?? null,
      earned_currency: lesson.earned?.currency ?? null,
      called_off: lesson.calledOff ?? null,
      free_for: lesson.freeFor ?? null,
      free_written_off: lesson.freeWrittenOff ?? false,
    })),
  );
  const written = rowsOf<{ id: string; updated_at: string }>(
    await tx.execute(
      sql`insert into lessons as l (user_id, id, group_id, local_date,
            start_time, minutes, time_zone, status, moved_to, charged_month,
            still_paid, closed_at, earned_price_minor, earned_participants,
            earned_currency, called_off, free_for, free_written_off,
            created_at, updated_at)
          select ${userId}, r.id, r.group_id, r.local_date, r.start_time,
            r.minutes, r.time_zone, r.status, r.moved_to, r.charged_month,
            r.still_paid, r.closed_at, r.earned_price_minor,
            r.earned_participants, r.earned_currency, r.called_off,
            r.free_for, r.free_written_off, ${NOW}, ${NOW}
          from jsonb_to_recordset(${json}::jsonb) as r(id uuid, group_id uuid,
            local_date date, start_time text, minutes integer, time_zone text,
            status text, moved_to uuid, charged_month text, still_paid boolean,
            closed_at timestamptz, earned_price_minor integer,
            earned_participants integer, earned_currency text,
            called_off text, free_for uuid, free_written_off boolean)
          on conflict (user_id, id) do update set
            group_id = excluded.group_id, local_date = excluded.local_date,
            start_time = excluded.start_time, minutes = excluded.minutes,
            time_zone = excluded.time_zone, status = excluded.status,
            moved_to = excluded.moved_to,
            charged_month = excluded.charged_month,
            still_paid = excluded.still_paid, closed_at = excluded.closed_at,
            earned_price_minor = excluded.earned_price_minor,
            earned_participants = excluded.earned_participants,
            earned_currency = excluded.earned_currency,
            called_off = excluded.called_off, free_for = excluded.free_for,
            free_written_off = excluded.free_written_off,
            updated_at = greatest(${NOW}, l.updated_at + interval '1 millisecond')
          returning l.id, ${iso("l.updated_at")} as updated_at`,
    ),
  );
  for (const row of written) versions.set(row.id, row.updated_at);
};

/** Deletes lessons by id, or every lesson of some groups. */
const deleteLessons = async (
  tx: DbExecutor,
  userId: string,
  ids: readonly string[],
  groupIds: readonly string[],
): Promise<number> => {
  if (ids.length === 0 && groupIds.length === 0) return 0;
  return rowsOf(
    await tx.execute(
      sql`delete from lessons
          where user_id = ${userId}
            and (id in ${idsIn(ids)} or group_id in ${idsIn(groupIds)})
          returning id`,
    ),
  ).length;
};

/**
 * Makes stored lessons neutral: cancelled, with no link, nothing closed and
 * nobody who called it off.
 * Each row stays valid for every `check`, and leaves the partial unique index.
 */
const neutralLessons = async (
  tx: DbExecutor,
  userId: string,
  ids: readonly string[],
): Promise<void> => {
  if (ids.length === 0) return;
  await tx.execute(
    sql`update lessons
        set status = 'cancelled', moved_to = null, still_paid = false,
            closed_at = null, earned_price_minor = null,
            earned_participants = null, earned_currency = null,
            called_off = null, free_for = null, free_written_off = false
        where user_id = ${userId} and id in ${idsIn(ids)}`,
  );
};

const deleteGroups = async (
  tx: DbExecutor,
  userId: string,
  ids: readonly string[],
): Promise<void> => {
  if (ids.length === 0) return;
  await tx.execute(
    sql`delete from groups where user_id = ${userId} and id in ${idsIn(ids)}`,
  );
};

/** Saves the time zone, keeping the old planner row; its new version. */
const writeTimeZone = async (
  tx: DbExecutor,
  userId: string,
  timeZone: string,
): Promise<string> => {
  await tx.execute(
    sql`insert into row_history (user_id, table_name, row_id, body, change, changed_at)
        select user_id, 'planners', user_id, to_jsonb(p), 'update', ${NOW}
        from planners p where p.user_id = ${userId}`,
  );
  const [row] = rowsOf<{ updated_at: string }>(
    await tx.execute(
      sql`update planners
          set time_zone = ${timeZone},
              updated_at = greatest(${NOW}, updated_at + interval '1 millisecond')
          where user_id = ${userId}
          returning ${iso("updated_at")} as updated_at`,
    ),
  );
  if (!row) throw new Error("the locked planner row disappeared");
  return row.updated_at;
};

/**
 * Raises the revision by one and removes old history; the new revision.
 * `replaced`: this save replaced the whole planner, so the number of its
 * last replacement rises by one too (batch 8.6c, DEF-059).
 */
const finishSave = async (
  tx: DbExecutor,
  userId: string,
  now: Date,
  replaced: boolean,
): Promise<number> => {
  const [row] = rowsOf<{ revision: number }>(
    await tx.execute(
      sql`update planners
          set revision = revision + 1,
              replaced_revision = case when ${replaced}::boolean
                then replaced_revision + 1 else replaced_revision end
          where user_id = ${userId} returning revision`,
    ),
  );
  const cutoff = new Date(now.getTime() - HISTORY_DAYS * DAY_MS).toISOString();
  await tx.execute(
    sql`delete from row_history
        where user_id = ${userId} and changed_at < ${cutoff}::timestamptz`,
  );
  if (!row) throw new Error("the locked planner row disappeared");
  return row.revision;
};

/** Saves the settings or the template inside this transaction. */
const writeDocument = async (
  tx: DbExecutor,
  userId: string,
  key: "settings" | "template",
  value: unknown,
  base: string | null,
): Promise<string> => {
  const outcome = await saveDocumentIn(tx, userId, key, value, base);
  if (outcome.saved) return outcome.updatedAt;
  if ("refused" in outcome) throw new Refused(outcome.refused);
  // The document row is locked once it exists. A first save of the document
  // through the old documents route can still create it in between (until
  // batch 8.6 retires that route): a conflict, as if it were a moment earlier.
  const current = outcome.document;
  throw new Changed({
    kind: key,
    id: key,
    reason: "newer",
    current:
      current === null
        ? null
        : { value: current.body, updatedAt: current.updatedAt },
  });
};

// --- Deciding the changes ---------------------------------------------------

const ACTIVE = new Set(["planned", "completed"]);
const isActive = (lesson: LessonItem): boolean => ACTIVE.has(lesson.status);

type Current = Versioned<unknown> | null;

/**
 * A group as it will be stored: with the stored colour and letters where the
 * sender names none (batch 10.4).
 */
const withStoredSign = (
  sent: GroupItem,
  stored: GroupItem | undefined,
): GroupItem => ({
  ...(stored?.color === undefined ? {} : { color: stored.color }),
  ...(stored?.letters === undefined ? {} : { letters: stored.letters }),
  ...sent,
});

/** Is this change already on the server exactly as sent? */
const alreadySaved = (change: Change, current: Current): boolean => {
  if ("deleted" in change) return current === null;
  if (current === null) return false;
  const sent =
    change.kind === "group"
      ? withStoredSign(change.value as GroupItem, current.value as GroupItem)
      : change.value;
  return sameValue(current.value, sent);
};

/** The version conflict of one change, or `null` when it can be written. */
const versionConflict = (
  change: Change,
  current: Current,
): "deleted" | "newer" | null => {
  if (change.base !== null && current === null) return "deleted";
  if (current !== null && change.base !== current.updatedAt) return "newer";
  return null;
};

/**
 * The fifth case of "Two devices" (batch 8.5, the owner's decision of
 * 2026-12-19): a group deletion that meets a stored lesson of the group it
 * does not list, or lists at another version, is a conflict. A lesson another
 * device changed counts like an added one. A listed lesson that is gone is
 * not a conflict: both devices want it gone. The conflict carries the group
 * as stored and every stored lesson of the group, so that "keep mine" can
 * send the deletion again and "use the saved one" can show them.
 */
const unseenLessons = (stored: Stored, change: Change): Conflict | null => {
  if (change.kind !== "group" || !("deleted" in change)) return null;
  const group = stored.groups.get(change.id);
  if (!group) return null;
  const known = new Map(
    (change.lessons ?? []).map((entry) => [entry.id, entry.base]),
  );
  const lessons = [...stored.lessons.values()].filter(
    (lesson) => lesson.value.groupId === change.id,
  );
  const changed = lessons.some(
    (lesson) => known.get(lesson.value.id) !== lesson.updatedAt,
  );
  if (!changed) return null;
  return {
    kind: "group",
    id: change.id,
    reason: "lessons-changed",
    current: group,
    lessons,
  };
};

type Decision =
  | { kind: "saved"; updatedAt: string | null }
  | { kind: "write" }
  | { kind: "conflict"; conflict: Conflict };

/** The stored state that the changes are decided against. */
type Stored = {
  groups: Map<string, Versioned<GroupItem>>;
  lessons: Map<string, Versioned<LessonItem>>;
  documents: Map<string, Current>;
  timeZone: Versioned<string>;
};

const readStored = async (
  tx: DbExecutor,
  userId: string,
  changes: readonly Change[],
  planner: PlannerState,
): Promise<Stored> => {
  const lessonIds = changes
    .filter((change) => change.kind === "lesson")
    .map((change) => change.id);
  const groupIds = new Set(
    changes.flatMap((change) => {
      if (change.kind === "group") return [change.id];
      if (change.kind === "lesson" && "value" in change) {
        return [(change.value as LessonItem).groupId];
      }
      return [];
    }),
  );
  const lessons = await readLessons(tx, userId, lessonIds, [...groupIds]);
  // A deleted lesson's group: its other lessons may point to it.
  const more = [
    ...new Set(lessons.map((lesson) => lesson.value.groupId)),
  ].filter((id) => !groupIds.has(id));
  if (more.length > 0) {
    lessons.push(...(await readLessons(tx, userId, [], more)));
    for (const id of more) groupIds.add(id);
  }
  const groups = await readGroups(tx, userId, [...groupIds]);
  const documents = new Map<string, Current>();
  for (const key of ["settings", "template"] as const) {
    if (changes.some((change) => change.kind === key)) {
      const stored = await selectDocument(tx, userId, key, true);
      documents.set(
        key,
        stored === null
          ? null
          : { value: stored.body, updatedAt: stored.updatedAt },
      );
    }
  }
  return {
    groups: new Map(groups.map((group) => [group.value.id, group])),
    lessons: new Map(lessons.map((lesson) => [lesson.value.id, lesson])),
    documents,
    timeZone: { value: planner.time_zone, updatedAt: planner.updated_at },
  };
};

const currentOf = (stored: Stored, change: Change): Current => {
  switch (change.kind) {
    case "group":
      return stored.groups.get(change.id) ?? null;
    case "lesson":
      return stored.lessons.get(change.id) ?? null;
    case "timeZone":
      return stored.timeZone;
    case "settings":
    case "template":
      return stored.documents.get(change.kind) ?? null;
  }
};

/**
 * The lessons of the touched groups as they will be after the request, or
 * why the request contradicts itself (a `400`).
 */
const finalLessons = (
  stored: Stored,
  changes: readonly Change[],
): Map<string, { lesson: LessonItem; sent: boolean }> => {
  const deletedGroups = new Set(
    changes
      .filter((change) => change.kind === "group" && "deleted" in change)
      .map((change) => change.id),
  );
  const result = new Map<string, { lesson: LessonItem; sent: boolean }>();
  for (const [id, { value }] of stored.lessons) {
    if (!deletedGroups.has(value.groupId)) {
      result.set(id, { lesson: value, sent: false });
    }
  }
  for (const change of changes) {
    if (change.kind !== "lesson") continue;
    if ("deleted" in change) {
      result.delete(change.id);
      continue;
    }
    const lesson = change.value as LessonItem;
    if (deletedGroups.has(lesson.groupId)) {
      throw new Refused("a lesson is in a group that this request deletes");
    }
    const stored_ = stored.lessons.get(change.id);
    if (stored_ && stored_.value.groupId !== lesson.groupId) {
      throw new Refused("a lesson cannot move to another group");
    }
    result.set(change.id, { lesson, sent: true });
  }
  return result;
};

/** Each sent lesson whose day a stored lesson holds: the stored lesson. */
const takenDays = (
  stored: Stored,
  lessons: Map<string, { lesson: LessonItem; sent: boolean }>,
  groupExists: (id: string) => boolean,
): Map<string, Versioned<LessonItem>> => {
  const byDay = new Map<string, { lesson: LessonItem; sent: boolean }[]>();
  for (const entry of lessons.values()) {
    if (!isActive(entry.lesson) || !groupExists(entry.lesson.groupId)) {
      continue;
    }
    const day = `${entry.lesson.groupId}/${entry.lesson.localDate}`;
    byDay.set(day, [...(byDay.get(day) ?? []), entry]);
  }
  const taken = new Map<string, Versioned<LessonItem>>();
  for (const entries of byDay.values()) {
    if (entries.length < 2) continue;
    const sent = entries.filter((entry) => entry.sent);
    if (sent.length > 1) {
      throw new Refused("two active lessons of one group on one day");
    }
    const holder = entries.find((entry) => !entry.sent);
    const mine = sent[0];
    const held = holder && stored.lessons.get(holder.lesson.id);
    if (mine && held) taken.set(mine.lesson.id, held);
  }
  return taken;
};

/** Decides every change; throws `Refused` for a request that contradicts itself. */
const decide = (stored: Stored, changes: readonly Change[]): Decision[] => {
  const createdGroups = new Set(
    changes
      .filter((change) => change.kind === "group" && "value" in change)
      .map((change) => change.id),
  );
  const groupExists = (id: string) =>
    stored.groups.has(id) || createdGroups.has(id);
  const lessons = finalLessons(stored, changes);
  const known = [...lessons.values()]
    .map((entry) => entry.lesson)
    .filter((lesson) => groupExists(lesson.groupId));
  const problem = movesProblem(known) ?? freeLessonsProblem(known);
  if (problem !== null) throw new Refused(problem);
  const taken = takenDays(stored, lessons, groupExists);

  return changes.map((change): Decision => {
    const current = currentOf(stored, change);
    if (
      change.kind === "lesson" &&
      "value" in change &&
      !groupExists((change.value as LessonItem).groupId)
    ) {
      return {
        kind: "conflict",
        conflict: {
          kind: "lesson",
          id: change.id,
          reason: "group-deleted",
          current: null,
        },
      };
    }
    if (alreadySaved(change, current)) {
      return { kind: "saved", updatedAt: current?.updatedAt ?? null };
    }
    const unseen = unseenLessons(stored, change);
    if (unseen !== null) return { kind: "conflict", conflict: unseen };
    const reason = versionConflict(change, current);
    if (reason !== null) {
      return {
        kind: "conflict",
        conflict: { kind: change.kind, id: change.id, reason, current },
      };
    }
    const holder = taken.get(change.id);
    if (holder) {
      return {
        kind: "conflict",
        conflict: {
          kind: "lesson",
          id: change.id,
          reason: "day-taken",
          current: holder,
        },
      };
    }
    return { kind: "write" };
  });
};

// --- Writing the changes ----------------------------------------------------

/**
 * Writes the decided changes in an order the database accepts (the batch
 * page, "The order of the writes"). The partial unique index "one active
 * lesson per group and day" is checked for each row, and `moved_to` after
 * each statement. So the stored lessons that change first become neutral,
 * and then all sent lessons are written in one statement. Returns each new
 * version by `kind/id`.
 */
const writeChanges = async (
  tx: DbExecutor,
  userId: string,
  stored: Stored,
  writes: readonly Change[],
): Promise<Map<string, string>> => {
  const values = <T>(kind: ItemKind): T[] =>
    writes.flatMap((change) =>
      change.kind === kind && "value" in change ? [change.value as T] : [],
    );
  const deletions = (kind: ItemKind): string[] =>
    writes
      .filter((change) => change.kind === kind && "deleted" in change)
      .map((change) => change.id);
  const groups = values<GroupItem>("group");
  const lessons = values<LessonItem>("lesson");
  const deletedGroups = deletions("group");
  const deletedLessons = deletions("lesson");

  // The old rows first, before anything changes them.
  await keepGroups(
    tx,
    userId,
    groups.filter((group) => stored.groups.has(group.id)).map((g) => g.id),
    "update",
  );
  await keepGroups(tx, userId, deletedGroups, "delete");
  await keepLessons(
    tx,
    userId,
    lessons.filter((lesson) => stored.lessons.has(lesson.id)).map((l) => l.id),
    [],
    "update",
  );
  await keepLessons(tx, userId, deletedLessons, deletedGroups, "delete");

  const versions = new Map<string, string>();
  for (const [id, version] of await writeGroups(tx, userId, groups)) {
    versions.set(`group/${id}`, version);
  }

  // 2. Every stored lesson that this request changes or deletes becomes a
  //    neutral row: cancelled, with no link and nothing closed. That frees
  //    its day and its link before anything takes them. The version is not
  //    touched; the old row is already in the history.
  await neutralLessons(tx, userId, [
    ...lessons.filter((l) => stored.lessons.has(l.id)).map((l) => l.id),
    ...deletedLessons.filter((id) => stored.lessons.has(id)),
  ]);
  // 3. The deleted lessons, in one statement.
  await deleteLessons(tx, userId, deletedLessons, []);
  // 4. Every sent lesson, in one statement. No row can meet the unique index
  //    on the way, because the final state was checked and every other
  //    lesson of the request is neutral; `moved_to` is checked at the end of
  //    the statement.
  const lessonVersions = new Map<string, string>();
  await writeLessons(tx, userId, lessons, lessonVersions);
  // 5. Deleted groups: their lessons, their month prices, then the group.
  await deleteLessons(tx, userId, [], deletedGroups);
  await deleteMonths(tx, userId, deletedGroups);
  await deleteGroups(tx, userId, deletedGroups);
  for (const [id, version] of lessonVersions) {
    versions.set(`lesson/${id}`, version);
  }

  // 6. The settings, the template and the time zone.
  for (const change of writes) {
    if (!("value" in change)) continue;
    if (change.kind === "settings" || change.kind === "template") {
      versions.set(
        `${change.kind}/${change.id}`,
        await writeDocument(tx, userId, change.kind, change.value, change.base),
      );
    }
    if (change.kind === "timeZone") {
      versions.set(
        `timeZone/${change.id}`,
        await writeTimeZone(tx, userId, change.value as string),
      );
    }
  }
  return versions;
};

/**
 * Is the sender's planner from before the last replacement (DEF-059)?
 *
 * **Different, not older.** After "Delete my account and data" a new planner
 * starts at a random number, above or below what an old tab knows. A tab from
 * before batch 8.6c says nothing: it is saved only while the planner holds
 * the 0 of the migration, because its items may be from before anything else.
 */
const isReplaced = (planner: PlannerState, known: number | undefined) =>
  known === undefined
    ? planner.replaced_revision > 0
    : known !== planner.replaced_revision;

const notOpen = (
  revision: number | null,
): { status: 409; answer: ConflictAnswer } => ({
  status: 409,
  answer: { revision, conflicts: [], error: NOT_OPEN },
});

/** The answer to a refusal thrown inside a transaction, or `null`. */
const refusal = async (
  db: Db,
  userId: string,
  error: unknown,
): Promise<
  | { status: 400; error: string }
  | { status: 409; answer: ConflictAnswer }
  | { status: 503 }
  | null
> => {
  if (error instanceof Refused) return { status: 400, error: error.message };
  if (error instanceof Closed) return { status: 503 };
  if (error instanceof Changed) {
    return {
      status: 409,
      answer: {
        revision: await revisionNow(db, userId),
        conflicts: [error.conflict],
      },
    };
  }
  // A rule of the database (SQLSTATE class 23) is a `409`, never a `500`:
  // the app repeats a `500` without end. The transaction wrote nothing.
  const rule = refusedRule(error);
  if (rule === null) return null;
  return {
    status: 409,
    answer: {
      revision: await revisionNow(db, userId),
      conflicts: [],
      error: `A rule of the database refused the change: ${rule}.`,
    },
  };
};

/** `POST /api/planner/changes`: saves the changed items, all or nothing. */
export const saveChanges = async (
  db: Db,
  userId: string,
  request: ChangesRequest,
  now: Date,
): Promise<SaveOutcome> => {
  try {
    return await db.transaction(async (tx): Promise<SaveOutcome> => {
      const planner = await lockPlanner(tx, userId);
      if (planner === null) return notOpen(null);
      if (planner.locked) throw new Closed();
      if (!planner.moved) return notOpen(planner.revision);

      if (isReplaced(planner, request.replacedRevision)) {
        return {
          status: 409,
          answer: {
            revision: planner.revision,
            conflicts: [],
            replaced: true,
            error: REPLACED,
          },
        };
      }

      const { changes } = request;
      const stored = await readStored(tx, userId, changes, planner);
      const decisions = decide(stored, changes);
      const conflicts = decisions.flatMap((decision) =>
        decision.kind === "conflict" ? [decision.conflict] : [],
      );
      if (conflicts.length > 0) {
        return {
          status: 409,
          answer: { revision: planner.revision, conflicts },
        };
      }

      const writes = changes.filter(
        (_, index) => decisions[index]?.kind === "write",
      );
      const versions = await writeChanges(tx, userId, stored, writes);
      const revision =
        writes.length > 0
          ? await finishSave(tx, userId, now, false)
          : planner.revision;
      const saved = changes.map((change, index) => {
        const decision = decisions[index];
        const updatedAt =
          decision?.kind === "saved"
            ? decision.updatedAt
            : "deleted" in change
              ? null
              : (versions.get(`${change.kind}/${change.id}`) ?? null);
        return { kind: change.kind, id: change.id, updatedAt };
      });
      // `written` (batch 8.5): the revision rose for this request exactly
      // when it wrote, so the browser can tell its own save from another
      // device's.
      return {
        status: 200,
        answer: { revision, written: writes.length > 0, saved },
      };
    });
  } catch (error) {
    const answer = await refusal(db, userId, error);
    if (answer === null) throw error;
    return answer;
  }
};

/**
 * `PUT /api/planner`: replaces every group and lesson, and the settings,
 * template and time zone, when `revision` is the stored one. Every item gets
 * a new version; the old rows go to `row_history`.
 */
export const replacePlanner = async (
  db: Db,
  userId: string,
  request: ReplaceRequest,
  now: Date,
): Promise<ReplaceOutcome> => {
  try {
    return await db.transaction(async (tx): Promise<ReplaceOutcome> => {
      const planner = await lockPlanner(tx, userId);
      if (planner === null) return notOpen(null);
      if (planner.locked) throw new Closed();
      if (!planner.moved) return notOpen(planner.revision);
      // The revision guards a replacement against every other save. After a
      // deletion it starts at 0 again, so a tab with the deleted planner can
      // name one that fits; its number of the last replacement does not. A
      // tab from before batch 8.6c does not say it.
      if (
        request.revision !== planner.revision ||
        (request.replacedRevision !== undefined &&
          isReplaced(planner, request.replacedRevision))
      ) {
        return {
          status: 409,
          answer: { revision: planner.revision, conflicts: [], error: RELOAD },
        };
      }

      const current = await readPlanner(tx, userId);
      const groupIds = current.groups.map((group) => group.value.id);
      await keepGroups(tx, userId, groupIds, "delete");
      await keepLessons(tx, userId, [], groupIds, "delete");
      await deleteLessons(tx, userId, [], groupIds);
      await deleteMonths(tx, userId, groupIds);
      await deleteGroups(tx, userId, groupIds);
      // The rows are gone, so the stored signs go in with the new ones.
      const was = new Map(
        current.groups.map(({ value }) => [value.id, value] as const),
      );
      await writeGroups(
        tx,
        userId,
        request.groups.map((group) => withStoredSign(group, was.get(group.id))),
      );
      // One statement: the user has no lesson left, so no day is taken on
      // the way, and `moved_to` is checked at its end.
      await writeLessons(tx, userId, request.lessons, new Map());

      if (!sameValue(current.settings?.value, request.settings)) {
        await writeDocument(
          tx,
          userId,
          "settings",
          request.settings,
          current.settings?.updatedAt ?? null,
        );
      }
      if (
        current.template === null ||
        !sameValue(current.template.value, request.template)
      ) {
        await writeDocument(
          tx,
          userId,
          "template",
          request.template,
          current.template?.updatedAt ?? null,
        );
      }
      if (request.timeZone !== planner.time_zone) {
        await writeTimeZone(tx, userId, request.timeZone);
      }
      await finishSave(tx, userId, now, true);
      return { status: 200, planner: await readPlanner(tx, userId) };
    });
  } catch (error) {
    const answer = await refusal(db, userId, error);
    if (answer === null) throw error;
    return answer;
  }
};

/**
 * `DELETE /api/planner`: every row of the user in all seven tables, the
 * history and the documents included. Without the `data` document and
 * `moved_at`, the next `open` would move the old document again, so the
 * documents go too. It works when the planner is locked. It takes the
 * planner row lock first, making the row if there is none, and counts only
 * the rows that were there before.
 */
export const deletePlanner = (db: Db, userId: string): Promise<DeletedCounts> =>
  db.transaction(async (tx) => {
    // A row to lock, also for an account that never opened: a first `open`
    // that starts now waits at its own insert, then finds no documents.
    const made = rowsOf(
      await tx.execute(
        sql`insert into planners (user_id, time_zone, revision, locked, updated_at)
            values (${userId}, 'UTC', 0, false, ${NOW})
            on conflict (user_id) do nothing
            returning user_id`,
      ),
    ).length;
    await lockPlanner(tx, userId);
    const count = async (query: SQL): Promise<number> =>
      rowsOf(await tx.execute(query)).length;
    return {
      history: await count(
        sql`delete from row_history where user_id = ${userId} returning id`,
      ),
      lessons: await count(
        sql`delete from lessons where user_id = ${userId} returning id`,
      ),
      months: await count(
        sql`delete from group_months where user_id = ${userId} returning month`,
      ),
      groups: await count(
        sql`delete from groups where user_id = ${userId} returning id`,
      ),
      planners:
        (await count(
          sql`delete from planners where user_id = ${userId} returning user_id`,
        )) - made,
      versions: await count(
        sql`delete from document_versions where user_id = ${userId} returning id`,
      ),
      documents: await count(
        sql`delete from documents where user_id = ${userId} returning key`,
      ),
    };
  });
