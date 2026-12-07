import type { BackupData } from "./backup";
import {
  ApiError,
  DOCUMENT_KEYS,
  fetchDocuments,
  putDocument,
  withToken,
  type DocumentKey,
  type GetToken,
  type ServerDocuments,
} from "./documents-api";
import { loadedFromServer, reconcile, sameBody } from "./remote-sync";
import type { WriteResult } from "./storage";
import type { LoadedData } from "./store";
import { DEFAULT_CURRENCY, type Group, type Settings } from "./types";

/**
 * Moving this browser's planner into the account — plan batch 6.3.
 *
 * **Risk R8 is high: the move must never lose her data, double it, or delete
 * the local copy before the server copy is confirmed.** The order is fixed and
 * lives in `moveLocalData`:
 *
 * 1. prepare what to send — the data the app loaded, **after its repairs**
 *    (owner decision, 2026-11-16), so the server never refuses a shape the app
 *    only mends;
 * 2. `PUT` all three documents;
 * 3. `GET` them back and compare **the data**, not its serialized text;
 * 4. only then clear the planner keys.
 *
 * Any failure before step 4 leaves `localStorage` exactly as it was.
 *
 * ## How "the same" is decided
 *
 * Postgres stores a body as `jsonb` and does not keep the order of an object's
 * keys, so what the read-back returns is what was sent in another order. A
 * comparison of serialized text called every correct move a mismatch — the
 * defect batch 6.2 found (review fix R1). `sameBody` sorts the keys of every
 * object first and keeps the order of every array, because for a list the
 * order is the data.
 *
 * It compares the whole text and not `fingerprintOf`'s 32-bit hash. A hash
 * would be enough to notice a truncated file, which is what it is for; here a
 * false "equal" means a differing local copy is deleted, and a collision costs
 * one in four billion moves, which is still not zero.
 */

/** What this browser holds. Empty means no groups **and** a null template. */
export type LocalSnapshot = LoadedData & { isEmpty: boolean };

export type StartDecision =
  | "use-server"
  | "upload"
  | "choose"
  | "clear-local"
  /** Nothing readable to move, but something could not be read: tell her. */
  | "notify";

/** What will be sent, and what had to change to make it sendable. */
export type UploadPlan = {
  data: BackupData;
  repairs: string[];
  /** Keys that could not be read, so they are neither sent nor cleared. */
  skipped: DocumentKey[];
};

export type UploadResult =
  { ok: true; documents: ServerDocuments } | { ok: false; error: string };

/** The three bodies as `BackupData`, for comparing and counting. */
export const dataOf = (loaded: LoadedData): BackupData => ({
  groupLessonPlannerData: loaded.groups.ok ? loaded.groups.value : [],
  groupLessonPlannerSettings: loaded.settings.ok
    ? loaded.settings.value
    : { defaultCurrency: DEFAULT_CURRENCY },
  paymentTemplate: loaded.template,
});

/** What the account holds, as the app would show it. */
export const serverData = (server: ServerDocuments): BackupData =>
  dataOf(loadedFromServer(server));

const isEmptyData = (data: BackupData): boolean =>
  data.groupLessonPlannerData.length === 0 && data.paymentTemplate === null;

/** Same data, whatever the order of keys. See the file comment. */
export const sameData = (a: BackupData, b: BackupData): boolean =>
  sameBody(a, b);

/**
 * What to do with this browser's data when she is signed in and her account
 * has been read — a decision table (`migration.test.ts`, C1).
 *
 * | Local                                      | Account    | Decision      |
 * | ------------------------------------------ | ---------- | ------------- |
 * | no groups, no template, nothing unreadable | any        | `use-server`  |
 * | nothing readable to move, some unreadable  | any        | `notify`      |
 * | has data                                   | empty      | `upload`      |
 * | has data, nothing unreadable or mended     | the same   | `clear-local` |
 * | has data, something unreadable or mended   | the same   | `choose`      |
 * | has data                                   | different  | `choose`      |
 *
 * "Has data" means readable groups or a template. Settings alone do not count:
 * a browser that holds only settings still gets `use-server`. **Unreadable local data is
 * left where it is.** It is never uploaded (there is nothing to upload) and
 * never cleared (the bytes may be the only copy). She is told about it: the
 * `notify` notice, or the line in the move dialog.
 */
export const decideStart = (
  local: LocalSnapshot,
  server: ServerDocuments,
): StartDecision => {
  const unreadable = unreadableKeys(local);
  const hasReadableData =
    (local.groups.ok && local.groups.value.length > 0) ||
    local.template !== null;
  // Nothing readable to move. If something could not be read, she is told
  // before she goes on (owner decision (c) of 2026-11-30); if not, there is
  // nothing to say.
  if (!hasReadableData) return unreadable.length > 0 ? "notify" : "use-server";
  const { data, repairs } = normalise(dataOf(local));
  const theirs = serverData(server);
  if (isEmptyData(theirs)) return "upload";
  // A key that could not be read is not compared: it is not moved.
  const mine = {
    ...data,
    ...(unreadable.includes("data")
      ? { groupLessonPlannerData: theirs.groupLessonPlannerData }
      : {}),
    ...(unreadable.includes("settings")
      ? { groupLessonPlannerSettings: theirs.groupLessonPlannerSettings }
      : {}),
  };
  if (!sameData(mine, theirs)) return "choose";
  // The same on everything that can be read. Still she is asked, and not
  // cleared silently, when something could not be read (round 4) or was
  // mended on the way: the stored original would be deleted, or left behind,
  // and the dialog names which (review of batch 6.3, M7).
  return unreadable.length === 0 &&
    [...loaderRepairsOf(local), ...repairs].length === 0
    ? "clear-local"
    : "choose";
};

/** The keys whose stored value could not be read. Never sent, never cleared. */
export const unreadableKeys = (local: LocalSnapshot): DocumentKey[] => [
  ...(local.groups.ok ? [] : (["data"] as const)),
  ...(local.settings.ok ? [] : (["settings"] as const)),
];

/** What the loader mended on the way in, in her words. */
const loaderRepairsOf = (local: LocalSnapshot): string[] => [
  ...(local.groups.ok ? (local.groups.repairs ?? []) : []),
  ...(local.settings.ok ? (local.settings.repairs ?? []) : []),
];

// ---------------------------------------------------------------------------
// What is sent
// ---------------------------------------------------------------------------

// The shapes the server accepts (`validateDocument` in `api/[...all].ts`; it
// cannot import this file, so `api/validation-parity.test.ts` and the e2e
// specs keep the two in step).
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const NUL = "\u0000";

const withoutNul = (text: string): string => text.split(NUL).join("");

/**
 * Makes loaded data into data the server accepts, and says what changed.
 *
 * The loader **mends shapes, not strings**, so it keeps two kinds of value the
 * server refuses with `400` (found in batch 6.1's review, pinned by
 * `api/validation-parity.test.ts`): a date that is not `YYYY-MM-DD`, and a
 * string holding U+0000. This is the one place both are handled, and every
 * change is reported — the move dialog lists them, so nothing is changed
 * silently and nothing is sent that fails halfway.
 *
 * A date left out is a date she can add again; a group with no name, once
 * U+0000 is removed, has nothing to be shown under, and is dropped as the
 * loader drops such a group.
 */
const normalise = (data: BackupData): UploadPlan => {
  const repairs: string[] = [];
  const cleaned = (text: string, where: string): string => {
    if (!text.includes(NUL)) return text;
    repairs.push(`${where}: removed a character that cannot be stored.`);
    return withoutNul(text);
  };
  const goodDates = (dates: string[], where: string): string[] => {
    const kept = dates.filter((date) => DATE.test(date));
    for (const date of dates.filter((item) => !DATE.test(item))) {
      repairs.push(
        `${where}: left out “${withoutNul(date)}”, which is not a date (YYYY-MM-DD).`,
      );
    }
    return kept;
  };

  const groups: Group[] = [];
  for (const [index, group] of data.groupLessonPlannerData.entries()) {
    const name = cleaned(group.name, `Entry ${String(index + 1)}`);
    if (name.trim() === "") {
      repairs.push(
        `Dropped entry ${String(index + 1)}: it had no name once an unstorable character was removed.`,
      );
      continue;
    }
    const next: Group = {
      name,
      price: group.price,
      dates: goodDates(group.dates, `“${name}”`),
    };
    if (group.currency !== undefined) {
      next.currency = cleaned(group.currency, `“${name}”, currency`);
    }
    if (group.monthlyOverrides !== undefined) {
      next.monthlyOverrides = {};
      for (const [month, row] of Object.entries(group.monthlyOverrides)) {
        if (!MONTH.test(month)) {
          repairs.push(
            `“${name}”: left out the month “${withoutNul(month)}”, which is not a month (YYYY-MM).`,
          );
          continue;
        }
        next.monthlyOverrides[month] = {
          price: row.price,
          dates: goodDates(row.dates, `“${name}”, ${month}`),
        };
      }
    }
    groups.push(next);
  }

  const settings: Settings = {
    defaultCurrency: cleaned(
      data.groupLessonPlannerSettings.defaultCurrency,
      "The default currency",
    ),
  };
  if (settings.defaultCurrency === "") {
    settings.defaultCurrency = DEFAULT_CURRENCY;
    repairs.push("The default currency was empty, so the default applies.");
  }

  return {
    skipped: [],
    data: {
      groupLessonPlannerData: groups,
      groupLessonPlannerSettings: settings,
      paymentTemplate:
        data.paymentTemplate === null
          ? null
          : cleaned(data.paymentTemplate, "The payment template"),
    },
    repairs,
  };
};

/**
 * What the move would send, and every repair behind it: the loader's own
 * (`LoadResult.repairs`) followed by this file's.
 */
export const prepareUpload = (local: LocalSnapshot): UploadPlan => {
  const skipped = unreadableKeys(local);
  const { data, repairs } = normalise(dataOf(local));
  return {
    data,
    // A key that could not be read is not sent as a default in its place
    // (review of batch 6.3, I2). It is named once, in the dialog's own line
    // about data that could not be read, and not in this list.
    repairs: [...loaderRepairsOf(local), ...repairs],
    skipped,
  };
};

// ---------------------------------------------------------------------------
// Sending, reading back, comparing
// ---------------------------------------------------------------------------

const bodiesOf = (data: BackupData): Record<DocumentKey, unknown> => ({
  data: data.groupLessonPlannerData,
  settings: data.groupLessonPlannerSettings,
  template: data.paymentTemplate,
});

const describe = (error: unknown): string =>
  error instanceof ApiError
    ? error.status === 0
      ? `the server could not be reached (${error.message})`
      : error.message
    : error instanceof Error
      ? error.message
      : String(error);

/**
 * `PUT`s all three documents, `GET`s them back and compares. **It clears
 * nothing** and cannot: it has no storage in reach.
 *
 * **`base` is the account as she was shown it**, the snapshot `decideStart`
 * and the dialog were made from, and its stamps are the version each `PUT`
 * replaces (`null` for a key with no row). A `PUT` names the version it
 * replaces, and a mismatch is a conflict and not an overwrite, so a change
 * from another device between the dialog and her click is a `409` and the move
 * stops: nothing of hers is overwritten, and nothing here is cleared. A fresh
 * `GET` for stamps would have made every such change look like the version she
 * saw (review of batch 6.3).
 *
 * One conflict is not a conflict: when the row already holds **the body that
 * was just sent**, a first try that stopped halfway has put it there, and the
 * retry (which names the same stamps, because the dialog was not reopened)
 * meets its own copy. `reconcile` is the rule batch 6.2 made for the same
 * case in the save loop: the server's stamp becomes the base and the key counts
 * as saved.
 *
 * The comparison is of **every** document, the template included, against the
 * bodies that were sent. A row missing from the read-back is a mismatch.
 */
export const uploadAndVerify = async (
  local: LocalSnapshot,
  getToken: GetToken,
  base: ServerDocuments,
): Promise<UploadResult> => {
  const plan = prepareUpload(local);
  const sent = bodiesOf(plan.data);
  const keys = DOCUMENT_KEYS.filter((key) => !plan.skipped.includes(key));

  try {
    for (const key of keys) {
      const result = reconcile(
        await withToken(getToken, (token) =>
          putDocument(token, key, sent[key], base[key]?.updatedAt ?? null),
        ),
        sent[key],
      );
      if (result.kind === "conflict") {
        return {
          ok: false,
          error:
            "your account changed after this was shown. Reload the page to see what it holds now",
        };
      }
    }
    const after = await withToken(getToken, fetchDocuments);
    for (const key of keys) {
      const row = after[key];
      if (row === null || !sameBody(row.body, sent[key])) {
        return {
          ok: false,
          error: `what the server holds for "${key}" is not what was sent`,
        };
      }
    }
    return { ok: true, documents: after };
  } catch (error) {
    return { ok: false, error: describe(error) };
  }
};

/**
 * Upload, verify, and only then clear — the one place the three meet, so the
 * order is a component test and not only a browser test.
 *
 * A clean-up that fails after a verified upload is **reported and not
 * hidden**, but the move is still a success: the account holds her data. The
 * copy left here will be seen at the next sign-in as "the same data on both
 * sides" and removed then (`decideStart`).
 */
/**
 * Clears only if this browser still holds what the dialog showed — review of
 * batch 6.3, M5. A second tab may have added a group since, and a clean-up
 * made from the older snapshot would delete it. Whatever is not removed is
 * reported with a reason, in words she can read.
 *
 * It re-reads right before it clears, so the window is as short as it can be,
 * and it never clears a key that could not be read (`unreadableKeys`).
 */
export const clearIfUnchanged = (
  shown: LocalSnapshot,
  readNow: () => LocalSnapshot,
  clear: (keep: DocumentKey[]) => WriteResult,
): { cleared: true } | { cleared: false; reason: string } => {
  if (!sameLocal(shown, readNow())) {
    return {
      cleared: false,
      reason:
        "This browser's planner changed after it was shown (in another tab, perhaps), so it was not removed from this browser.",
    };
  }
  const result = clear(unreadableKeys(shown));
  return result.ok
    ? { cleared: true }
    : {
        cleared: false,
        reason: `This browser's copy could not be removed: ${result.error}. It is still here, and it will be offered or removed the next time you sign in.`,
      };
};

/** Two snapshots hold the same thing, unreadable values included. */
const sameLocal = (a: LocalSnapshot, b: LocalSnapshot): boolean => {
  const comparable = (local: LocalSnapshot) => ({
    groups: local.groups.ok
      ? local.groups.value
      : { unreadable: local.groups.raw },
    settings: local.settings.ok
      ? local.settings.value
      : { unreadable: local.settings.raw },
    template: local.template,
  });
  return sameBody(comparable(a), comparable(b));
};

export type MoveResult =
  | {
      ok: true;
      documents: ServerDocuments;
      cleared: boolean;
      clearError?: string;
    }
  | { ok: false; error: string };

export const moveLocalData = async (
  local: LocalSnapshot,
  getToken: GetToken,
  base: ServerDocuments,
  clear: (keep: DocumentKey[]) => WriteResult,
  readNow: () => LocalSnapshot,
): Promise<MoveResult> => {
  const uploaded = await uploadAndVerify(local, getToken, base);
  if (!uploaded.ok) return uploaded;
  const cleared = clearIfUnchanged(local, readNow, clear);
  return cleared.cleared
    ? { ok: true, documents: uploaded.documents, cleared: true }
    : {
        ok: true,
        documents: uploaded.documents,
        cleared: false,
        clearError: cleared.reason,
      };
};
