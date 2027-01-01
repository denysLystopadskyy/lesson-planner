import { parseReplace } from "../../shared/planner/changes.ts";
import {
  fromDocument,
  refusalsOf,
  withCurrencies,
} from "../../shared/planner/convert.ts";
import type { Id } from "../../shared/planner/types";
import { BACKUP_FORMAT, parseBackup } from "./backup";
import type { PlannerItems } from "./planner-sync";
import { fullSettings } from "./settings";

/**
 * Backup files of version 2, and version 1 through the conversion of the
 * move (batch 8.5; the design, "Backup, CSV and deleting").
 *
 * **Switched on in batch 8.6b**: the app saves version 2 and reads both
 * (`planner-switched-off.test.ts`, C13). Version 1 is read through
 * `backup.ts`, which this module does not change.
 *
 * - **Version 2** keeps the envelope of version 1 (`format`,
 *   `schemaVersion`, `exportedAt`, `source`, `counts`, `fingerprint`,
 *   `data`) and holds the planner's items: the time zone, groups, lessons,
 *   settings and template. It is checked with the server's own checks
 *   (`parseReplace`), so a file the server would refuse is refused before
 *   anything changes.
 * - **Version 1** is converted as the move does: the file's default currency
 *   for a group with none (DEF-003), the same refusals, and every date
 *   becomes a planned lesson with no time, in the account's time zone.
 * - **A file is refused, never partly read**, with a message for the person
 *   holding the file, as in version 1.
 */

export const PLANNER_BACKUP_VERSION = 2;

export type PlannerBackupCounts = {
  groups: number;
  lessons: number;
  months: number;
  templateChars: number;
};

export type PlannerBackup = {
  format: typeof BACKUP_FORMAT;
  schemaVersion: typeof PLANNER_BACKUP_VERSION;
  exportedAt: string;
  source: { origin: string };
  counts: PlannerBackupCounts;
  fingerprint: string;
  data: PlannerItems;
};

const NOT_A_BACKUP =
  "That file is not a Lesson Planner backup. Choose the .json file the planner saved.";
const NOTHING_CHANGED = "Nothing has been changed.";

const countsOf = (data: PlannerItems): PlannerBackupCounts => ({
  groups: data.groups.length,
  lessons: data.lessons.length,
  months: data.groups.reduce(
    (sum, group) => sum + Object.keys(group.months).length,
    0,
  ),
  templateChars: data.template?.length ?? 0,
});

/** FNV-1a, 32 bit, over the serialised data, as in version 1. */
const fingerprintOf = (data: PlannerItems): string => {
  const text = JSON.stringify(data);
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return `fnv1a32:${(hash >>> 0).toString(16).padStart(8, "0")}`;
};

/**
 * The items in a fixed key order, so that the fingerprint is stable. The
 * settings are written in full (batch 10.2), so that only a file from before
 * that batch has no default price and no default length.
 */
const ordered = (data: PlannerItems): PlannerItems => ({
  timeZone: data.timeZone,
  groups: data.groups,
  lessons: data.lessons,
  settings: fullSettings(data.settings),
  template: data.template,
});

export const createPlannerBackup = (
  data: PlannerItems,
  exportedAt: Date,
  origin: string,
): PlannerBackup => {
  const items = ordered(data);
  return {
    format: BACKUP_FORMAT,
    schemaVersion: PLANNER_BACKUP_VERSION,
    exportedAt: exportedAt.toISOString(),
    source: { origin },
    counts: countsOf(items),
    fingerprint: fingerprintOf(items),
    data: items,
  };
};

/** Indented, because the file is meant to be readable if the app is gone. */
export const serializePlannerBackup = (backup: PlannerBackup): string =>
  `${JSON.stringify(backup, null, 2)}\n`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** A version 1 file, converted as the move converts the old document. */
const fromVersion1 = (
  text: string,
  account: { timeZone: string; newId: () => Id },
): PlannerItems => {
  const { data } = parseBackup(text);
  const settings = data.groupLessonPlannerSettings;
  const groups = withCurrencies(
    data.groupLessonPlannerData,
    settings.defaultCurrency,
  );
  const reasons = refusalsOf(groups);
  if (reasons.length > 0) {
    throw new Error(
      `That backup cannot be loaded. ${reasons.join(" ")} ${NOTHING_CHANGED}`,
    );
  }
  const converted = fromDocument(groups, account.timeZone, account.newId);
  // The converted planner must also pass the server's checks (final review,
  // finding 9): the settings and the template are not part of `refusalsOf`.
  return checkedItems({
    timeZone: account.timeZone,
    groups: converted.groups,
    lessons: converted.lessons,
    settings,
    template: data.paymentTemplate,
  });
};

/** The items, checked with the server's checks for a replacement. */
const checkedItems = (data: unknown): PlannerItems => {
  if (!isRecord(data)) throw new Error(NOT_A_BACKUP);
  const checked = parseReplace({ revision: 0, ...data });
  if ("error" in checked) {
    throw new Error(
      `That backup file is damaged: ${checked.error}. ${NOTHING_CHANGED}`,
    );
  }
  const { timeZone, groups, lessons, settings, template } = checked.request;
  return { timeZone, groups, lessons, settings, template };
};

/** A version 2 file, checked with the server's own checks. */
const fromVersion2 = (parsed: Record<string, unknown>): PlannerItems => {
  const items = checkedItems(parsed["data"]);
  const fingerprint = parsed["fingerprint"];
  // Only checked when the file claims one, as in version 1.
  if (typeof fingerprint === "string" && fingerprint !== fingerprintOf(items)) {
    throw new Error(
      "That backup file looks incomplete or edited: its contents do not match " +
        `the checksum saved inside it. ${NOTHING_CHANGED}`,
    );
  }
  return items;
};

/**
 * Reads a backup file of version 1 or 2 as the items of a planner, or throws
 * with a message for the person holding the file. `account` gives the time
 * zone and the ids for a version 1 file, which has neither.
 */
export const parsePlannerBackup = (
  text: string,
  account: { timeZone: string; newId: () => Id },
): PlannerItems => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(NOT_A_BACKUP);
  }
  if (!isRecord(parsed) || parsed["format"] !== BACKUP_FORMAT) {
    throw new Error(NOT_A_BACKUP);
  }
  const version = parsed["schemaVersion"];
  if (typeof version !== "number" || !Number.isInteger(version)) {
    throw new Error(NOT_A_BACKUP);
  }
  if (version > PLANNER_BACKUP_VERSION) {
    throw new Error(
      `That backup was saved by a newer version of the planner ` +
        `(file version ${String(version)}, this app reads ${String(PLANNER_BACKUP_VERSION)}). ` +
        `Reload the page to update, then try again. ${NOTHING_CHANGED}`,
    );
  }
  if (version === PLANNER_BACKUP_VERSION) return fromVersion2(parsed);
  return fromVersion1(text, account);
};
