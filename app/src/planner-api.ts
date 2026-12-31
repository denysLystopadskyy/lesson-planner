import {
  isTimeZone,
  type ChangesAnswer,
  type ChangesRequest,
  type ConflictAnswer,
  type ReplaceRequest,
} from "../../shared/planner/changes.ts";
import type { DateKey, OpenRequest, Planner } from "../../shared/planner/types";
import { ApiError } from "./documents-api";

/**
 * The browser's half of the planner routes (batch 8.5): `open`, `changes`,
 * the replacement and the deletion. The server half is
 * `server/planner/routes.ts` (batches 8.3 and 8.4).
 *
 * **Switched on in batch 8.6b**: the gate opens the planner, and the save
 * loop sends it, through this module (`planner-switched-off.test.ts`, C13).
 *
 * Like `documents-api.ts`, it only speaks HTTP: it knows the paths, the
 * bodies and what each status means. What to send and when is
 * `planner-sync.ts`'s business. **Every answer that is not a result throws
 * `ApiError`**, the same class as the documents API, with the HTTP status or
 * `0` when no answer arrived, so `isRetryable` decides a retry for both.
 */

export type SendResult =
  | { kind: "saved"; answer: ChangesAnswer }
  | { kind: "conflict"; answer: ConflictAnswer };

export type ReplaceResult =
  | { kind: "saved"; planner: Planner }
  | { kind: "conflict"; answer: ConflictAnswer };

/** What `DELETE /api/planner` removed, table by table. */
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

const COUNT_KEYS: readonly (keyof DeletedCounts)[] = [
  "history",
  "lessons",
  "months",
  "groups",
  "planners",
  "versions",
  "documents",
];

/**
 * The canonical name of a time zone, or `null` when it is not one the server
 * takes. `Intl` accepts `europe/warsaw` and answers `Europe/Warsaw`; the
 * server stores the name as it is sent (DEF-048), so the browser sends this
 * one. `Intl` also accepts an offset such as `+01:00`, which the server's
 * `isTimeZone` refuses (an offset has no clock changes), so the result is
 * checked with the server's own rule.
 */
export const canonicalTimeZone = (name: string): string | null => {
  if (name === "") return null;
  try {
    const canonical = new Intl.DateTimeFormat("en", {
      timeZone: name,
    }).resolvedOptions().timeZone;
    return isTimeZone(canonical) ? canonical : null;
  } catch {
    return null;
  }
};

/**
 * The browser's time zone by its canonical name, or `UTC` when `Intl` does
 * not know the browser's own name. A wrong first value does no harm before
 * lessons have times (the design, "Time zone"); she can change it later.
 */
export const browserTimeZone = (): string =>
  canonicalTimeZone(new Intl.DateTimeFormat().resolvedOptions().timeZone) ??
  "UTC";

/** The error the server named, or a plain description of the status. */
const reasonOf = async (response: Response): Promise<string> => {
  try {
    const body: unknown = await response.json();
    if (
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof body.error === "string"
    ) {
      return body.error;
    }
  } catch {
    // Not JSON: a proxy's error page, say. The status is all there is.
  }
  return `the server answered ${String(response.status)}`;
};

/** `fetch`, with "no answer at all" turned into `ApiError(0)`. */
const send = async (
  path: string,
  method: string,
  token: string,
  body?: unknown,
): Promise<Response> => {
  try {
    return await fetch(path, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch (error) {
    throw new ApiError(
      0,
      error instanceof Error ? error.message : "the request did not complete",
    );
  }
};

const failed = async (response: Response): Promise<never> => {
  throw new ApiError(response.status, await reasonOf(response));
};

/**
 * `POST /api/planner/open`: the whole planner. The first call moves the old
 * document. `422` (the move failed), `503` (closed for a few minutes) and
 * every other status are an `ApiError` with the server's reason.
 */
export const openPlanner = async (
  token: string,
  timeZone: string,
  confirmFrom?: DateKey,
): Promise<Planner> => {
  const request: OpenRequest =
    confirmFrom === undefined ? { timeZone } : { timeZone, confirmFrom };
  const response = await send("/api/planner/open", "POST", token, request);
  if (!response.ok) return failed(response);
  return (await response.json()) as Planner;
};

/**
 * `POST /api/planner/changes`. `409` is a conflict, never an error: its body
 * lists every item in conflict, or (with no conflicts) the reason to load
 * again. `413` means the save was not split enough; like `400` it is an
 * `ApiError` that a retry cannot help.
 */
export const sendChanges = async (
  token: string,
  request: ChangesRequest,
): Promise<SendResult> => {
  const response = await send("/api/planner/changes", "POST", token, request);
  if (response.status === 409) {
    return {
      kind: "conflict",
      answer: (await response.json()) as ConflictAnswer,
    };
  }
  if (!response.ok) return failed(response);
  return { kind: "saved", answer: (await response.json()) as ChangesAnswer };
};

/**
 * `PUT /api/planner`: replaces everything when `revision` is the stored one.
 * An old revision is a `409` conflict with no items: load again.
 */
export const replacePlanner = async (
  token: string,
  request: ReplaceRequest,
): Promise<ReplaceResult> => {
  const response = await send("/api/planner", "PUT", token, request);
  if (response.status === 409) {
    return {
      kind: "conflict",
      answer: (await response.json()) as ConflictAnswer,
    };
  }
  if (!response.ok) return failed(response);
  return { kind: "saved", planner: (await response.json()) as Planner };
};

/**
 * `DELETE /api/planner`: every row of the account. Anything but a `200` with
 * the seven counts is an error, so a caller never reports a deletion that
 * did not happen.
 */
export const deletePlanner = async (token: string): Promise<DeletedCounts> => {
  const response = await send("/api/planner", "DELETE", token);
  if (!response.ok) return failed(response);
  const body = (await response.json()) as { deleted?: Record<string, unknown> };
  const deleted = body.deleted ?? {};
  if (COUNT_KEYS.some((key) => typeof deleted[key] !== "number")) {
    throw new ApiError(
      response.status,
      "the server's answer did not say what was deleted",
    );
  }
  return deleted as DeletedCounts;
};
