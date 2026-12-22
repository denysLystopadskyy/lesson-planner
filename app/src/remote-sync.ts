import type { ServerDocuments } from "./documents-api";
import { groupsFromValue, settingsFromValue, type LoadResult } from "./storage";
import { DEFAULT_CURRENCY, type Group, type Settings } from "./types";

/**
 * What is left of the pure half of the documents' remote mode (plan batch
 * 6.2), after the switch of batch 8.6b:
 *
 * - `retryDelayMs`, the steps between two tries of a failed save, which the
 *   planner's save loop keeps (`planner-save-loop.ts`);
 * - `loadedFromServer`, which reads the old documents, for the backup that
 *   the screen of a failed move offers (`RemoteGate.tsx`).
 *
 * The functions that decided what to send of the three documents went with
 * the old save loop: the planner saves item by item (`planner-sync.ts`).
 */

/** What the three documents read back as, with what had to be mended. */
export type LoadedData = {
  groups: LoadResult<Group[]>;
  settings: LoadResult<Settings>;
  template: string | null;
};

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
 * The server's documents as `LoadedData`.
 *
 * A key with no row is what an empty `localStorage` key is: an empty planner,
 * the default currency, the default template. A body goes through the same
 * checks the local loader uses, so a mended value is reported the same way.
 */
export const loadedFromServer = (docs: ServerDocuments): LoadedData => ({
  // `== null`: a key the answer left out reads as a key with no row, so
  // the screen of a failed first start never throws (batch 8.6b, scoped
  // review 3, finding 1).
  groups:
    docs.data == null
      ? { ok: true, value: [] }
      : groupsFromValue(docs.data.body),
  settings:
    docs.settings == null
      ? { ok: true, value: { defaultCurrency: DEFAULT_CURRENCY } }
      : settingsFromValue(docs.settings.body),
  template: typeof docs.template?.body === "string" ? docs.template.body : null,
});
