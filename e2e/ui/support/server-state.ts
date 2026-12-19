import type { APIRequestContext } from "@playwright/test";
import type { PlannerState } from "./planner-state";
import type { Group } from "./test-data";

/**
 * The server's copy of a planner, for remote-mode specs — plan batch 6.2.
 *
 * Seeding goes **through the API**, with the spec's own minted token, rather
 * than into the database behind it. So a seeded row is one the API itself
 * accepted: a fixture the server would refuse cannot slip in and make a spec
 * pass for the wrong reason (testing.md §2.9).
 */

export type DocumentKey = "data" | "settings" | "template";

export type ServerDocument = {
  body: unknown;
  schemaVersion: number;
  updatedAt: string;
};

export type ServerDocuments = Record<DocumentKey, ServerDocument | null>;

const auth = (token: string) => ({ authorization: `Bearer ${token}` });

/** Every document the account holds, as `GET /api/documents` answers. */
export const readServer = async (
  request: APIRequestContext,
  token: string,
): Promise<ServerDocuments> => {
  const response = await request.get("/api/documents", {
    headers: auth(token),
  });
  if (!response.ok()) {
    throw new Error(`GET /api/documents answered ${String(response.status())}`);
  }
  const { documents } = (await response.json()) as {
    documents: ServerDocuments;
  };
  return documents;
};

/**
 * One save, as another device would make it. Returns the new stamp, and
 * throws on anything but 200 so a seeding mistake fails where it happened.
 */
export const putServerDocument = async (
  request: APIRequestContext,
  token: string,
  key: DocumentKey,
  body: unknown,
  baseUpdatedAt: string | null,
): Promise<string> => {
  const response = await request.put(`/api/documents/${key}`, {
    headers: auth(token),
    data: { body, schemaVersion: 1, baseUpdatedAt },
  });
  if (response.status() !== 200) {
    throw new Error(
      `PUT /api/documents/${key} answered ${String(response.status())}: ${await response.text()}`,
    );
  }
  const { updatedAt } = (await response.json()) as { updatedAt: string };
  return updatedAt;
};

/** Writes a planner state into an empty account, one document per key. */
export const seedServer = async (
  request: APIRequestContext,
  token: string,
  state: PlannerState,
): Promise<void> => {
  await putServerDocument(request, token, "data", state.groups, null);
  await putServerDocument(
    request,
    token,
    "settings",
    { defaultCurrency: state.defaultCurrency },
    null,
  );
  if (state.template !== undefined) {
    await putServerDocument(request, token, "template", state.template, null);
  }
};

/**
 * Erases everything the account holds, as "Delete my account and data" does
 * (`DELETE /api/documents`), and then writes `state`. For a spec that needs
 * the account to look wiped, with a known planner left in it — a template that
 * is gone, and not merely emptied.
 */
export const replaceServer = async (
  request: APIRequestContext,
  token: string,
  state: PlannerState,
): Promise<void> => {
  const response = await request.delete("/api/documents", {
    headers: auth(token),
  });
  if (!response.ok()) {
    throw new Error(
      `DELETE /api/documents answered ${String(response.status())}`,
    );
  }
  await seedServer(request, token, state);
};

/** The groups the account holds, in stored order. */
export const serverGroups = async (
  request: APIRequestContext,
  token: string,
): Promise<Group[]> =>
  ((await readServer(request, token)).data?.body ?? []) as Group[];

/** The names of the groups the account holds, in stored order. */
export const serverGroupNames = async (
  request: APIRequestContext,
  token: string,
): Promise<string[]> =>
  (await serverGroups(request, token)).map((group) => group.name);

/** One group's price in the account, located by name. */
export const serverPriceOf = async (
  request: APIRequestContext,
  token: string,
  name: string,
): Promise<number | undefined> =>
  (await serverGroups(request, token)).find((group) => group.name === name)
    ?.price;

/** The payment template the account holds, or null when it holds none. */
export const serverTemplate = async (
  request: APIRequestContext,
  token: string,
): Promise<string | null> =>
  ((await readServer(request, token)).template?.body ?? null) as string | null;

/**
 * The spec's token, or a failure that says what went wrong. For specs that
 * start `signedIn`, where a missing token is a setup mistake and not a case.
 */
export const tokenOf = (token: string | null): string => {
  if (token === null) throw new Error("signed in without a token");
  return token;
};

/**
 * Writes a document straight into the local server's database (batch 8.2), as
 * it was stored before the limits existed. The API refuses such a value, so
 * `seedServer` cannot write it. The route is in `scripts/test-seed.mjs`; no
 * deployment has it.
 */
export const seedStored = async (
  request: APIRequestContext,
  token: string,
  key: DocumentKey,
  body: unknown,
): Promise<void> => {
  const response = await request.post("/__test/documents", {
    data: { userId: userIdOf(token), key, body },
  });
  if (!response.ok()) {
    throw new Error(
      `POST /__test/documents answered ${String(response.status())}`,
    );
  }
};

/** The user id (`sub`) of a minted token. */
const userIdOf = (token: string): string => {
  const payload = token.split(".")[1] ?? "";
  const { sub } = JSON.parse(
    Buffer.from(payload, "base64url").toString("utf8"),
  ) as { sub: string };
  return sub;
};

/**
 * Marks the account as moved, as `open` leaves it (batch 8.6b), through the
 * test route in `scripts/test-seed.mjs`. The old documents routes then answer
 * `410`. No deployment has the route.
 */
export const markMoved = async (
  request: APIRequestContext,
  token: string,
): Promise<void> => {
  const response = await request.post("/__test/moved", {
    data: { userId: userIdOf(token) },
  });
  if (!response.ok()) {
    throw new Error(`POST /__test/moved answered ${String(response.status())}`);
  }
};
