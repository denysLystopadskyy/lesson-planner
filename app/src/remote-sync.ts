import {
  DOCUMENT_KEYS,
  type DocumentKey,
  type PutResult,
  type ServerDocuments,
} from "./documents-api";
import { groupsFromValue, settingsFromValue } from "./storage";
import type { LoadedData, PlannerState } from "./store";
import { DEFAULT_CURRENCY } from "./types";

/**
 * The pure half of remote mode — plan batch 6.2.
 *
 * Everything here is a plain function of its arguments, so the decisions that
 * carry the risk (what to send, when to try again, what the server's answer
 * becomes on screen) are component tests, not browser tests.
 */

/** The three bodies, exactly as they are sent to the server. */
export type PlannerDocuments = Record<DocumentKey, unknown>;

/** The state's three domains as the three bodies, one to one. */
export const documentsOf = (
  state: Pick<PlannerState, "groups" | "settings" | "template">,
): PlannerDocuments => ({
  data: state.groups,
  settings: state.settings,
  template: state.template,
});

/**
 * The same value with the keys of every object in sorted order. Arrays keep
 * their order: for a list, the order is the data.
 */
export const withSortedKeys = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(withSortedKeys);
  if (typeof value !== "object" || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, inner]) => [key, withSortedKeys(inner)]),
  );
};

/**
 * Whether two bodies are the same data: equal as serialized text, once the
 * keys of every object are put in order.
 *
 * One rule for "did it change?" and "does the server already hold this?", so
 * the two cannot drift apart. Not identity: a commit that rebuilds the list
 * without changing it is the same body.
 *
 * **The order of keys is not data.** The server stores a body as `jsonb`, and
 * Postgres does not keep the order of object keys (shorter keys first, then
 * byte order), so what comes back is what went out in another order. Comparing
 * the text as it was serialized made every answer look different (review fix
 * R1). The order of an array is data and stays. Never the other way round: two
 * bodies that differ in a value, a key or a list order are not the same, so a
 * mismatch is never adopted as saved.
 */
export const sameBody = (a: unknown, b: unknown): boolean =>
  JSON.stringify(withSortedKeys(a)) === JSON.stringify(withSortedKeys(b));

/**
 * The keys whose body differs from the last one the server took.
 *
 * Key order is fixed (`data`, `settings`, `template`), so a save always runs
 * in the same order.
 */
export const changedKeys = (
  current: PlannerDocuments,
  lastSaved: PlannerDocuments,
): DocumentKey[] =>
  DOCUMENT_KEYS.filter((key) => !sameBody(current[key], lastSaved[key]));

/**
 * What a save's answer means once the body that was sent is taken into account.
 *
 * A conflict whose body is the very body just sent is a save: the server
 * already holds it (an earlier answer was lost, say), so there is nothing to
 * choose between and no dialog to show, and the server's own stamp becomes the
 * base. Any other conflict, or a row that is gone (`document: null`), is a
 * real difference and stays a conflict.
 *
 * `sent` is the body that went out, not what is on screen now: an edit made
 * while the request was in flight is a *newer* edit, not a match.
 */
export const reconcile = (result: PutResult, sent: unknown): PutResult =>
  result.kind === "conflict" &&
  result.document !== null &&
  sameBody(result.document.body, sent)
    ? { kind: "saved", updatedAt: result.document.updatedAt }
    : result;

/** 1 s, 2 s, 5 s, 10 s, then 30 s for every later attempt. */
const RETRY_DELAYS_MS = [1000, 2000, 5000, 10000] as const;
const RETRY_CAP_MS = 30000;

/**
 * How long to wait before retry number `attempt + 1`.
 *
 * `attempt` counts the failures so far, from 0. The steps grow quickly and
 * stop at 30 s: offline for an hour costs 120 requests, not thousands, and a
 * network that comes back is noticed at once through the `online` event
 * anyway.
 */
export const retryDelayMs = (attempt: number): number =>
  RETRY_DELAYS_MS[Math.max(0, attempt)] ?? RETRY_CAP_MS;

/**
 * The server's documents as the same `LoadedData` the local loaders give, so
 * `initialState` has one input whichever mode it starts in.
 *
 * A key with no row is what an empty `localStorage` key is: an empty planner,
 * the default currency, the default template. A body goes through the same
 * checks the local loader uses, so a mended value is reported the same way.
 */
export const loadedFromServer = (docs: ServerDocuments): LoadedData => ({
  groups:
    docs.data === null
      ? { ok: true, value: [] }
      : groupsFromValue(docs.data.body),
  settings:
    docs.settings === null
      ? { ok: true, value: { defaultCurrency: DEFAULT_CURRENCY } }
      : settingsFromValue(docs.settings.body),
  template: typeof docs.template?.body === "string" ? docs.template.body : null,
});

/**
 * The newest stamp among the loaded documents: when the account was last
 * saved, from any device. `null` for an empty account.
 */
export const savedAtOf = (docs: ServerDocuments): string | null =>
  DOCUMENT_KEYS.map((key) => docs[key]?.updatedAt ?? null).reduce<
    string | null
  >(
    (latest, at) =>
      at !== null && (latest === null || Date.parse(at) > Date.parse(latest))
        ? at
        : latest,
    null,
  );
