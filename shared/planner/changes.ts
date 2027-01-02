import {
  isCurrencyCode,
  isGroupColor,
  isGroupLetters,
  isLessonMinutes,
  isParticipants,
} from "../limits.ts";
import { isRealDate } from "./convert.ts";
import type {
  CalledOff,
  GroupItem,
  LessonItem,
  LessonStatus,
  Settings,
  Versioned,
} from "./types.ts";

/**
 * The names and checks of saving (batch 8.4), used by the server and, from
 * batch 8.5, by the browser.
 *
 * The types are fixed in the lesson tracking plan, "Names that several batches
 * share". The checks are pure, so both sides run the same ones.
 *
 * **What the checks refuse.** Every `check` of the tables (`db/schema.ts`), and
 * also what the database refuses before any check, with an error that is not a
 * rule and would be a `500`: U+0000 or a lone surrogate in a string, an
 * integer above 2,147,483,647, a date that does not exist, the year 0000. A
 * field the tables do not hold is refused, because it would be lost silently.
 * The rules that need the stored rows (a version, a day taken, a move to a
 * lesson of the same group) are the server's, in `server/planner/save.ts`.
 */

export type ItemKind =
  "group" | "lesson" | "settings" | "template" | "timeZone";

/** A lesson the sender of a group deletion knows, at the version it knows. */
export type KnownLesson = { id: string; base: string };

/**
 * One changed item. A template of `null` is a value, not a deletion. A group
 * deletion lists every lesson of the group that the sender knows (batch 8.5):
 * a stored lesson it does not list, or lists at another version, makes the
 * deletion a conflict `lessons-changed`.
 */
export type Change = { kind: ItemKind; id: string; base: string | null } & (
  { value: unknown } | { deleted: true; lessons?: KnownLesson[] }
);

/**
 * The body of `POST /api/planner/changes`. `replacedRevision` is the last
 * replacement the sender's planner is from (batch 8.6c, DEF-059). A tab from
 * before that batch does not send it.
 */
export type ChangesRequest = { changes: Change[]; replacedRevision?: number };

/**
 * The body of `PUT /api/planner`; the server gives every item a new version.
 * `replacedRevision` is as in `ChangesRequest`: after everything was deleted a
 * new planner starts at revision 0 again, so an old revision can fit it.
 */
export type ReplaceRequest = {
  revision: number;
  replacedRevision?: number;
  timeZone: string;
  groups: GroupItem[];
  lessons: LessonItem[];
  settings: Settings;
  template: string | null;
};

/**
 * `written` says whether this request wrote anything (batch 8.5). The revision
 * rises by one exactly when it did. Without it the browser cannot tell "this
 * request wrote" from "nothing written, and another device saved once".
 */
export type ChangesAnswer = {
  revision: number;
  written: boolean;
  saved: { kind: ItemKind; id: string; updatedAt: string | null }[];
};

export type Conflict =
  | {
      kind: ItemKind;
      id: string;
      reason: "newer" | "deleted" | "day-taken" | "group-deleted";
      current: Versioned<unknown> | null;
    }
  | {
      /**
       * Batch 8.5: a group deletion met a stored lesson it did not list, or
       * listed at another version. `current` is the group as stored, and
       * `lessons` every stored lesson of the group.
       */
      kind: "group";
      id: string;
      reason: "lessons-changed";
      current: Versioned<GroupItem>;
      lessons: Versioned<LessonItem>[];
    };

/**
 * The body of every `409` of the saving routes. `replaced` (batch 8.6c): the
 * whole planner was replaced since the sender loaded it, so nothing it holds
 * can be saved, and there is nothing to choose; it can only load again.
 */
export type ConflictAnswer = {
  revision: number | null;
  conflicts: Conflict[];
  error?: string;
  replaced?: true;
};

/** 256 KB and 500 items for one `changes` request, 2 MB for a replacement. */
export const CHANGES_MAX_BYTES = 262_144;
export const CHANGES_MAX_ITEMS = 500;
export const REPLACE_MAX_BYTES = 2_097_152;

const KINDS: readonly ItemKind[] = [
  "group",
  "lesson",
  "settings",
  "template",
  "timeZone",
];
const STATUSES: readonly LessonStatus[] = [
  "planned",
  "completed",
  "cancelled",
  "postponed",
  "moved",
  "written_off",
];
const CALLED_OFF: readonly CalledOff[] = [
  "participants",
  "participants-late",
  "teacher",
  "teacher-late",
];

/** The largest value of a Postgres `integer`. */
const INT_MAX = 2_147_483_647;
const PRICE_MINOR_MAX = 100_000_000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const TIME = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
/** A moment exactly as `Date.prototype.toISOString` writes it. */
const MOMENT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
/** An IANA name such as `Europe/Warsaw` or `UTC`; an offset is refused. */
const ZONE_NAME = /^[A-Za-z_]+(?:\/[A-Za-z0-9_+-]+)*$/;
/** A surrogate that is not half of a pair. */
const LONE_SURROGATE =
  /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isWhole = (value: unknown, min: number, max: number): boolean =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= min &&
  value <= max;

/** Text Postgres can store: no U+0000 and no lone surrogate. */
export const isStorableText = (value: string): boolean =>
  !value.includes("\u0000") && !LONE_SURROGATE.test(value);

/**
 * The deepest value a check reads. The deepest valid value is a lesson's
 * `earned`, two levels down; a deeper one would overflow the stack of a
 * recursive check (a `500`), so it is refused.
 */
const MAX_DEPTH = 8;

/**
 * Does any string or key in this value hold text Postgres cannot store, or
 * is the value nested deeper than `MAX_DEPTH`?
 */
const holdsUnstorableText = (value: unknown, depth = 0): boolean => {
  if (depth > MAX_DEPTH) return true;
  if (typeof value === "string") return !isStorableText(value);
  if (Array.isArray(value)) {
    return value.some((item) => holdsUnstorableText(item, depth + 1));
  }
  if (isRecord(value)) {
    return Object.entries(value).some(
      ([key, item]) =>
        !isStorableText(key) || holdsUnstorableText(item, depth + 1),
    );
  }
  return false;
};

const isMoment = (value: unknown): value is string =>
  typeof value === "string" &&
  MOMENT.test(value) &&
  !value.startsWith("0000") &&
  !Number.isNaN(Date.parse(value)) &&
  new Date(value).toISOString() === value;

export const isTimeZone = (value: unknown): value is string => {
  if (typeof value !== "string" || value.length > 64) return false;
  if (!ZONE_NAME.test(value)) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

/**
 * The fields of a value are exactly these: none missing, none more. An
 * `optional` one may be missing (DM-42).
 */
const fieldProblem = (
  value: Record<string, unknown>,
  fields: readonly string[],
  optional: readonly string[] = [],
): string | null => {
  const missing = fields.filter((field) => !(field in value));
  if (missing.length > 0) return `${missing.join(", ")} is missing`;
  const extra = Object.keys(value).filter(
    (key) => !fields.includes(key) && !optional.includes(key),
  );
  if (extra.length > 0) {
    return `${extra.join(", ")} is not a field the planner holds`;
  }
  return null;
};

const GROUP_FIELDS = [
  "id",
  "name",
  "priceMinor",
  "currency",
  "participants",
  "usualTimes",
  "usualMinutes",
  "position",
  "months",
] as const;
/** Batch 10.4: a missing one means "keep what is stored". */
const OPTIONAL_GROUP_FIELDS = ["color", "letters"] as const;

const usualTimesProblem = (value: unknown): string | null => {
  if (!isRecord(value)) return "usualTimes must be an object";
  for (const [day, time] of Object.entries(value)) {
    if (!/^[1-7]$/.test(day)) return "usualTimes has a day that is not 1 to 7";
    if (typeof time !== "string" || !TIME.test(time)) {
      return "usualTimes has a time that is not 00:00 to 23:59";
    }
  }
  return null;
};

const monthsProblem = (value: unknown): string | null => {
  if (!isRecord(value)) return "months must be an object";
  for (const [month, price] of Object.entries(value)) {
    if (!MONTH.test(month)) return `the month ${month} is not YYYY-MM`;
    if (!isWhole(price, 0, PRICE_MINOR_MAX)) {
      return `the price of ${month} is not 0 to 100,000,000 minor units`;
    }
  }
  return null;
};

/** Why this is not a group the tables can hold, or `null`. */
export const groupProblem = (value: unknown): string | null => {
  if (!isRecord(value)) return "a group must be an object";
  if (holdsUnstorableText(value)) {
    return "a group holds text the database cannot store, or is nested too deeply";
  }
  const fields = fieldProblem(value, GROUP_FIELDS, OPTIONAL_GROUP_FIELDS);
  if (fields !== null) return fields;
  const { id, name, priceMinor, currency, participants } = value;
  if (typeof id !== "string" || !UUID.test(id)) {
    return "a group id must be a UUID in lower case";
  }
  // The JavaScript check, not the database's `btrim`: a tab-only name is
  // blank too (batch 8.3, final review, finding 3).
  if (typeof name !== "string" || name.trim() === "") {
    return "a group name must not be blank";
  }
  if (!isWhole(priceMinor, 0, PRICE_MINOR_MAX)) {
    return "priceMinor must be 0 to 100,000,000";
  }
  if (!isCurrencyCode(currency)) {
    return "currency must be three capital letters";
  }
  if (participants !== null && !isParticipants(participants)) {
    return "participants must be empty or 1 to 500";
  }
  if (!isLessonMinutes(value["usualMinutes"])) {
    return "usualMinutes must be 5 to 1440";
  }
  if (!isWhole(value["position"], 0, INT_MAX)) {
    return "position must be 0 to 2,147,483,647";
  }
  if ("color" in value && !isGroupColor(value["color"])) {
    return "color must be 1 to 8";
  }
  if ("letters" in value && !isGroupLetters(value["letters"])) {
    return "letters must be one or two characters with no space";
  }
  return (
    usualTimesProblem(value["usualTimes"]) ?? monthsProblem(value["months"])
  );
};

const LESSON_FIELDS = [
  "id",
  "groupId",
  "localDate",
  "startTime",
  "minutes",
  "timeZone",
  "status",
  "movedTo",
  "chargedMonth",
  "stillPaid",
  "closedAt",
  "earned",
] as const;
/** Batch 8.11: there only when they say something. */
const OPTIONAL_LESSON_FIELDS = [
  "calledOff",
  "freeFor",
  "freeWrittenOff",
] as const;

const earnedProblem = (value: unknown): string | null => {
  if (!isRecord(value)) return "earned must be empty or an object";
  const fields = fieldProblem(value, [
    "priceMinor",
    "participants",
    "currency",
  ]);
  if (fields !== null) return `earned: ${fields}`;
  if (!isWhole(value["priceMinor"], 0, PRICE_MINOR_MAX)) {
    return "earned.priceMinor must be 0 to 100,000,000";
  }
  if (!isParticipants(value["participants"])) {
    return "earned.participants must be 1 to 500";
  }
  if (!isCurrencyCode(value["currency"])) {
    return "earned.currency must be three capital letters";
  }
  return null;
};

/** The rules between fields: the `check`s on status, closing and moves. */
const lessonRuleProblem = (value: Record<string, unknown>): string | null => {
  const { id, status, stillPaid, closedAt, earned, movedTo } = value;
  if (stillPaid === true && status !== "cancelled") {
    return "only a cancelled lesson can still be paid";
  }
  const closes =
    status === "completed" ||
    status === "written_off" ||
    (status === "cancelled" && stillPaid === true);
  if (closes && (closedAt === null || earned === null)) {
    return "a completed, late cancelled or written off lesson needs closedAt and earned";
  }
  if (!closes && (closedAt !== null || earned !== null)) {
    return "only a completed, late cancelled or written off lesson has closedAt and earned";
  }
  if ((movedTo !== null) !== (status === "moved")) {
    return "movedTo is set exactly when the lesson is moved";
  }
  if (movedTo !== null && movedTo === id) {
    return "a lesson cannot move to itself";
  }
  return null;
};

/**
 * The fields of the cancel rule (batch 8.11), each alone and with the others.
 * A field is there only when it says something, so `null` and `false` are
 * refused. The rules between two lessons are `freeLessonsProblem`.
 */
const cancelRuleProblem = (value: Record<string, unknown>): string | null => {
  const { id, status, stillPaid, earned, calledOff, freeFor } = value;
  if ("calledOff" in value) {
    if (!CALLED_OFF.includes(calledOff as CalledOff)) {
      return `calledOff must be one of ${CALLED_OFF.join(", ")}`;
    }
    if (status === "planned" || status === "completed") {
      return "a planned or completed lesson was not called off";
    }
    if (
      status === "cancelled" &&
      (calledOff !== "participants-late" || stillPaid !== true)
    ) {
      return "a cancelled lesson was called off by the participants, late, and is still paid";
    }
  }
  if ("freeWrittenOff" in value) {
    if (value["freeWrittenOff"] !== true) {
      return "freeWrittenOff must be true, or not be there";
    }
    if (calledOff !== "teacher-late") {
      return "only a lesson that the teacher called off late has a free lesson";
    }
  }
  if ("freeFor" in value) {
    if (typeof freeFor !== "string" || !UUID.test(freeFor)) {
      return "freeFor must be a UUID in lower case";
    }
    if (freeFor === id) return "a lesson cannot be the free lesson for itself";
    if (isRecord(earned) && earned["priceMinor"] !== 0) {
      return "a free lesson costs 0";
    }
  }
  return null;
};

/** Why this is not a lesson the tables can hold, or `null`. */
export const lessonProblem = (value: unknown): string | null => {
  if (!isRecord(value)) return "a lesson must be an object";
  if (holdsUnstorableText(value)) {
    return "a lesson holds text the database cannot store, or is nested too deeply";
  }
  const fields = fieldProblem(value, LESSON_FIELDS, OPTIONAL_LESSON_FIELDS);
  if (fields !== null) return fields;
  const { id, groupId, localDate, startTime, movedTo, closedAt, earned } =
    value;
  if (typeof id !== "string" || !UUID.test(id)) {
    return "a lesson id must be a UUID in lower case";
  }
  if (typeof groupId !== "string" || !UUID.test(groupId)) {
    return "groupId must be a UUID in lower case";
  }
  if (typeof localDate !== "string" || !isRealDate(localDate)) {
    return "localDate must be a date that exists, such as 2027-01-12";
  }
  if (
    startTime !== null &&
    (typeof startTime !== "string" || !TIME.test(startTime))
  ) {
    return "startTime must be empty or 00:00 to 23:59";
  }
  if (!isLessonMinutes(value["minutes"])) return "minutes must be 5 to 1440";
  if (!isTimeZone(value["timeZone"])) {
    return "timeZone must be a time zone name, such as Europe/Warsaw";
  }
  if (!STATUSES.includes(value["status"] as LessonStatus)) {
    return `status must be one of ${STATUSES.join(", ")}`;
  }
  if (
    movedTo !== null &&
    (typeof movedTo !== "string" || !UUID.test(movedTo))
  ) {
    return "movedTo must be empty or a UUID in lower case";
  }
  const chargedMonth = value["chargedMonth"];
  if (typeof chargedMonth !== "string" || !MONTH.test(chargedMonth)) {
    return "chargedMonth must be YYYY-MM";
  }
  if (typeof value["stillPaid"] !== "boolean") {
    return "stillPaid must be true or false";
  }
  if (closedAt !== null && !isMoment(closedAt)) {
    return "closedAt must be empty or a moment such as 2027-01-12T18:00:00.000Z";
  }
  if (earned !== null) {
    const problem = earnedProblem(earned);
    if (problem !== null) return problem;
  }
  return lessonRuleProblem(value) ?? cancelRuleProblem(value);
};

/**
 * The settings as the documents API accepts them (`validateDocument`), and the
 * two defaults of batch 10.2. Both may be missing: a tab or a backup file from
 * before that batch has neither.
 */
const settingsProblem = (value: unknown): string | null => {
  if (
    !isRecord(value) ||
    typeof value["defaultCurrency"] !== "string" ||
    value["defaultCurrency"] === "" ||
    holdsUnstorableText(value)
  ) {
    return "the settings need a defaultCurrency";
  }
  const { defaultPriceMinor: price, defaultMinutes: minutes } = value;
  if (price !== undefined && !isWhole(price, 0, PRICE_MINOR_MAX)) {
    return `the default price must be a whole number, 0 to ${String(PRICE_MINOR_MAX)}`;
  }
  if (minutes !== undefined && !isLessonMinutes(minutes)) {
    return "the default length must be 5 to 1440 minutes";
  }
  return null;
};

const templateProblem = (value: unknown): string | null =>
  value === null || (typeof value === "string" && isStorableText(value))
    ? null
    : "the template must be empty or text the database can store";

const valueProblem = (kind: ItemKind, value: unknown): string | null => {
  switch (kind) {
    case "group":
      return groupProblem(value);
    case "lesson":
      return lessonProblem(value);
    case "settings":
      return settingsProblem(value);
    case "template":
      return templateProblem(value);
    case "timeZone":
      return isTimeZone(value)
        ? null
        : "timeZone must be a time zone name, such as Europe/Warsaw";
  }
};

/**
 * The lessons a group deletion lists, or why they were refused: each with
 * exactly a lower-case UUID `id` and a `base` the server gave, no id twice.
 */
const knownLessons = (value: unknown): KnownLesson[] | string => {
  if (!Array.isArray(value)) return "lessons must be a list";
  const ids = new Set<string>();
  for (const [index, entry] of value.entries()) {
    const name = `lessons ${String(index + 1)}`;
    if (!isRecord(entry)) return `${name} is not an object`;
    const fields = fieldProblem(entry, ["id", "base"]);
    if (fields !== null) return `${name}: ${fields}`;
    const { id, base } = entry;
    if (typeof id !== "string" || !UUID.test(id)) {
      return `${name}: the id must be a UUID in lower case`;
    }
    if (!isMoment(base))
      return `${name}: base must be a version the server gave`;
    if (ids.has(id)) return `${name}: the lesson is listed twice`;
    ids.add(id);
  }
  return (value as KnownLesson[]).map(({ id, base }) => ({ id, base }));
};

/** One change, or why it was refused. */
const parseChange = (raw: unknown): Change | string => {
  if (!isRecord(raw)) return "it is not an object";
  const { kind, id, base } = raw;
  if (!KINDS.includes(kind as ItemKind)) {
    return `kind must be one of ${KINDS.join(", ")}`;
  }
  const itemKind = kind as ItemKind;
  const deleting = "deleted" in raw;
  // A group deletion lists the lessons it knows (batch 8.5).
  const listsLessons = deleting && itemKind === "group";
  const fields = fieldProblem(raw, [
    "kind",
    "id",
    "base",
    deleting ? "deleted" : "value",
    ...(listsLessons ? ["lessons"] : []),
  ]);
  if (fields !== null) return fields;
  const single = itemKind !== "group" && itemKind !== "lesson";
  if (single ? id !== itemKind : typeof id !== "string" || !UUID.test(id)) {
    return single
      ? `the id of ${itemKind} must be "${itemKind}"`
      : "the id must be a UUID in lower case";
  }
  if (base !== null && !isMoment(base)) {
    return "base must be null or a version the server gave";
  }
  if (deleting) {
    if (raw["deleted"] !== true) return "deleted must be true";
    if (single) return `${itemKind} cannot be deleted`;
    if (!listsLessons) {
      return { kind: itemKind, id: id as string, base, deleted: true };
    }
    const lessons = knownLessons(raw["lessons"]);
    if (typeof lessons === "string") return lessons;
    return { kind: itemKind, id: id as string, base, deleted: true, lessons };
  }
  const value = raw["value"];
  const problem = valueProblem(itemKind, value);
  if (problem !== null) return problem;
  if (!single && isRecord(value) && value["id"] !== id) {
    return "the id must be the id of the value";
  }
  return { kind: itemKind, id: id as string, base, value };
};

/**
 * The replacement a body says its sender knows (batch 8.6c, DEF-059), and
 * what is wrong with it. A tab from before that batch says nothing.
 */
const knownReplacement = (
  body: Record<string, unknown>,
): { told: { replacedRevision?: number }; problem: string | null } => {
  if (!("replacedRevision" in body)) return { told: {}, problem: null };
  const { replacedRevision } = body;
  return {
    told: { replacedRevision: replacedRevision as number },
    problem: isWhole(replacedRevision, 0, INT_MAX)
      ? null
      : "replacedRevision must be a whole number, 0 or more",
  };
};

/** The body of `changes`, or why it was refused. */
export const parseChanges = (
  body: unknown,
): { request: ChangesRequest } | { error: string } => {
  if (!isRecord(body)) return { error: "the request is not an object" };
  const known = knownReplacement(body);
  const fields = fieldProblem(body, ["changes", ...Object.keys(known.told)]);
  if (fields !== null) return { error: fields };
  if (known.problem !== null) return { error: known.problem };
  const list = body["changes"];
  if (!Array.isArray(list)) return { error: "changes must be a list" };
  if (list.length > CHANGES_MAX_ITEMS) {
    return {
      error: `a request holds at most ${String(CHANGES_MAX_ITEMS)} changes`,
    };
  }
  const changes: Change[] = [];
  const seen = new Set<string>();
  for (const [index, raw] of list.entries()) {
    const change = parseChange(raw);
    const name = `change ${String(index + 1)}`;
    if (typeof change === "string") return { error: `${name}: ${change}` };
    const key = `${change.kind}/${change.id}`;
    if (seen.has(key)) {
      return { error: `${name}: the same item is changed twice` };
    }
    seen.add(key);
    changes.push(change);
  }
  return { request: { changes, ...known.told } };
};

/**
 * A move points to one lesson of the same group, and no two lessons move to
 * one lesson (DEF-046). `lessons` must hold every lesson of the groups it
 * touches, so that a move's target can be found.
 */
export const movesProblem = (lessons: readonly LessonItem[]): string | null => {
  const byId = new Map(lessons.map((lesson) => [lesson.id, lesson]));
  const targets = new Set<string>();
  for (const lesson of lessons) {
    if (lesson.movedTo === null) continue;
    if (byId.get(lesson.movedTo)?.groupId !== lesson.groupId) {
      return "a lesson moves to a lesson that is not in its group";
    }
    if (targets.has(lesson.movedTo)) {
      return "two lessons move to the same lesson";
    }
    targets.add(lesson.movedTo);
  }
  return null;
};

/**
 * The rules between a free lesson and its lesson (batch 8.11): it points to a
 * lesson of its own group that the teacher called off late and whose free lesson
 * is not written off; that lesson has no second free lesson; and a move keeps a
 * lesson free, or keeps it paid. `lessons` must hold every lesson of the groups
 * it touches, as for `movesProblem`.
 *
 * The database cannot check the second rule with a unique index: a save can
 * hold both lessons of a move for a moment.
 */
export const freeLessonsProblem = (
  lessons: readonly LessonItem[],
): string | null => {
  const byId = new Map(lessons.map((lesson) => [lesson.id, lesson]));
  const served = new Set<string>();
  for (const { groupId, status, movedTo, freeFor } of lessons) {
    if (movedTo !== null && byId.get(movedTo)?.freeFor !== freeFor) {
      return "a lesson and its new lesson are not free for the same lesson";
    }
    if (freeFor === undefined) continue;
    const source = byId.get(freeFor);
    if (
      source?.groupId !== groupId ||
      source.calledOff !== "teacher-late" ||
      source.freeWrittenOff === true
    ) {
      return "a free lesson points to a lesson that has no free lesson due";
    }
    // A free lesson that moved on is the same free lesson as its new one.
    if (status === "moved") continue;
    if (served.has(freeFor)) return "a lesson has two free lessons";
    served.add(freeFor);
  }
  return null;
};

/**
 * The rules of a whole set of lessons that need no version: one active lesson
 * per group and day, `movesProblem` and `freeLessonsProblem`.
 */
export const lessonSetProblem = (
  lessons: readonly LessonItem[],
): string | null => {
  const days = new Set<string>();
  for (const lesson of lessons) {
    if (lesson.status !== "planned" && lesson.status !== "completed") continue;
    const day = `${lesson.groupId}/${lesson.localDate}`;
    if (days.has(day)) {
      return `two active lessons of one group on ${lesson.localDate}`;
    }
    days.add(day);
  }
  return movesProblem(lessons) ?? freeLessonsProblem(lessons);
};

const REPLACE_FIELDS = [
  "revision",
  "timeZone",
  "groups",
  "lessons",
  "settings",
  "template",
] as const;

/** Each item of a list, checked, with no id twice; or why not. */
const checkedList = (
  name: string,
  items: unknown[],
  problemOf: (value: unknown) => string | null,
): string | null => {
  const ids = new Set<unknown>();
  for (const [index, item] of items.entries()) {
    const problem = problemOf(item);
    if (problem !== null) return `${name} ${String(index + 1)}: ${problem}`;
    const { id } = item as { id: string };
    if (ids.has(id)) return `the ${name} id ${id} is there twice`;
    ids.add(id);
  }
  return null;
};

/** The body of `PUT`, or why it was refused. */
export const parseReplace = (
  body: unknown,
): { request: ReplaceRequest } | { error: string } => {
  if (!isRecord(body)) return { error: "the request is not an object" };
  const known = knownReplacement(body);
  const fields = fieldProblem(body, [
    ...REPLACE_FIELDS,
    ...Object.keys(known.told),
  ]);
  if (fields !== null) return { error: fields };
  if (known.problem !== null) return { error: known.problem };
  const { revision, timeZone, groups, lessons, settings, template } = body;
  if (!isWhole(revision, 0, INT_MAX)) {
    return { error: "revision must be a whole number, 0 or more" };
  }
  if (!isTimeZone(timeZone)) {
    return {
      error: "timeZone must be a time zone name, such as Europe/Warsaw",
    };
  }
  if (!Array.isArray(groups) || !Array.isArray(lessons)) {
    return { error: "groups and lessons must be lists" };
  }
  const problem =
    settingsProblem(settings) ??
    templateProblem(template) ??
    checkedList("group", groups, groupProblem) ??
    checkedList("lesson", lessons, lessonProblem);
  if (problem !== null) return { error: problem };
  const request: ReplaceRequest = {
    revision: revision as number,
    ...known.told,
    timeZone,
    groups: groups as GroupItem[],
    lessons: lessons as LessonItem[],
    settings: settings as Settings,
    template: template as string | null,
  };
  const groupIds = new Set(request.groups.map((group) => group.id));
  if (request.lessons.some((lesson) => !groupIds.has(lesson.groupId))) {
    return { error: "a lesson is in a group that is not in the body" };
  }
  const setProblem = lessonSetProblem(request.lessons);
  return setProblem === null ? { request } : { error: setProblem };
};

/** The value in a normal form: the keys of every object sorted. */
const normalForm = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(normalForm);
  if (isRecord(value)) {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, normalForm(value[key])]),
    );
  }
  return value;
};

/** Are two values the same, in a normal form (keys in any order)? */
export const sameValue = (a: unknown, b: unknown): boolean =>
  JSON.stringify(normalForm(a)) === JSON.stringify(normalForm(b));
