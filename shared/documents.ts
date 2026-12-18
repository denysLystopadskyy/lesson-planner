/**
 * The documents API's names, used by the app and by the server (batch 7.4).
 *
 * Code in `shared/` runs in the browser and on the server, so it imports
 * nothing from either side. The server bundle (`npm run build:api`) and the
 * app's Vite build each copy what they use into their own output.
 */

/** The three documents a user has, one per planner key (batch 6.1). */
export type DocumentKey = "data" | "settings" | "template";

export const DOCUMENT_KEYS: readonly DocumentKey[] = [
  "data",
  "settings",
  "template",
];

/** The one schema version every body is written with (RP-09 AC 23). */
export const SCHEMA_VERSION = 1;
