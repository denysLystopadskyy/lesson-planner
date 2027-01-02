import type { APIRequestContext } from "@playwright/test";
import {
  changesOf,
  itemsOf,
  viewOf,
  type PlannerItems,
} from "../../../app/src/planner-sync";
import {
  screenGroupsOf,
  withScreenGroups,
} from "../../../app/src/planner-screen";
import type { Planner } from "../../../shared/planner/types";
import type { PlannerState } from "./planner-state";
import type { Group } from "./test-data";

/**
 * The server's copy of a planner, for remote-mode specs — plan batch 6.2,
 * rewritten for the switch in batch 8.6b.
 *
 * Seeding goes **through the API**, with the spec's own minted token, rather
 * than into the database behind it. So a seeded row is one the API itself
 * accepted: a fixture the server would refuse cannot slip in and make a spec
 * pass for the wrong reason (testing.md §2.9).
 *
 * **Since batch 8.6b a spec seeds the old documents** (`/api/documents`),
 * before the page opens, as her account was before the switch. The page's
 * first `POST /api/planner/open` then moves them into the tables, so every
 * spec that seeds runs the move. After that the old routes answer `410`, so
 * **reading and "another device" go through the planner routes**:
 * `readServer` opens the planner and shows it as the old documents, in the
 * order the screen shows the groups (`screenGroupsOf`, which is `toDocument`,
 * the shape the move compares), and `putServerDocument` saves
 * a change with `POST /api/planner/changes`.
 */

export type DocumentKey = "data" | "settings" | "template";

export type ServerDocument = {
  body: unknown;
  schemaVersion: number;
  updatedAt: string;
};

export type ServerDocuments = Record<DocumentKey, ServerDocument | null>;

const auth = (token: string) => ({ authorization: `Bearer ${token}` });

/**
 * The account's planner, as `open` gives it (it moves an unmoved account).
 * Only the first `open` of an account sets its time zone.
 */
export const openServer = async (
  request: APIRequestContext,
  token: string,
  timeZone = "UTC",
): Promise<Planner> => {
  const response = await request.post("/api/planner/open", {
    headers: auth(token),
    data: { timeZone },
  });
  if (!response.ok()) {
    throw new Error(
      `POST /api/planner/open answered ${String(response.status())}: ${await response.text()}`,
    );
  }
  return (await response.json()) as Planner;
};

/** A screen group as the old document's group: without its id. */
const withoutId = <T extends { id: string }>(group: T): Omit<T, "id"> => {
  const copy: Partial<T> = { ...group };
  delete copy.id;
  return copy as Omit<T, "id">;
};

/** The newest `updatedAt` among some versions. */
const newest = (stamps: string[]): string =>
  stamps.reduce((latest, at) => (at > latest ? at : latest), "");

/**
 * Every document the account holds, as the old `GET /api/documents` showed
 * it: the planner opened, its groups and lessons as the old document
 * (`screenGroupsOf`, without the ids). That form writes every group's currency and month rows and
 * sorts the dates, as the move's comparison does.
 */
export const readServer = async (
  request: APIRequestContext,
  token: string,
): Promise<ServerDocuments> => {
  const planner = await openServer(request, token);
  const groups = planner.groups.map((item) => item.value);
  const lessons = planner.lessons.map((item) => item.value);
  const stamps = [...planner.groups, ...planner.lessons].map(
    (item) => item.updatedAt,
  );
  return {
    data:
      groups.length === 0
        ? null
        : {
            body: screenGroupsOf({ groups, lessons }).map(withoutId),
            schemaVersion: 1,
            updatedAt: newest(stamps),
          },
    settings:
      planner.settings === null
        ? null
        : {
            body: planner.settings.value,
            schemaVersion: 1,
            updatedAt: planner.settings.updatedAt,
          },
    template:
      planner.template === null
        ? null
        : {
            body: planner.template.value,
            schemaVersion: 1,
            updatedAt: planner.template.updatedAt,
          },
  };
};

/**
 * One save, as another device would make it after the move: the account's
 * planner is opened, one document's value is put into it (the groups matched
 * to the stored ones by their place in the list), and the difference is sent
 * with `POST /api/planner/changes`. Returns the newest version the answer
 * gave, and throws on anything but `200`, so a seeding mistake fails where
 * it happened. The versions come from the opened planner, so the old
 * signature's base version is gone.
 */
export const putServerDocument = async (
  request: APIRequestContext,
  token: string,
  key: DocumentKey,
  body: unknown,
): Promise<string> =>
  editServer(request, token, (items) => {
    const ids = screenGroupsOf(items).map((group) => group.id);
    return key === "data"
      ? withScreenGroups(
          items,
          (body as Group[]).map((group, index) => ({
            ...group,
            id: ids[index] ?? crypto.randomUUID(),
          })),
          () => crypto.randomUUID(),
        )
      : key === "settings"
        ? { ...items, settings: body as { defaultCurrency: string } }
        : { ...items, template: body as string | null };
  });

/**
 * Any change of the planner's items, saved as another device would save it.
 * For what the old documents cannot hold: participants, usual times, lesson
 * times (batch 8.7). Returns the newest version the answer gave.
 */
export const editServer = async (
  request: APIRequestContext,
  token: string,
  edit: (items: PlannerItems) => PlannerItems,
): Promise<string> => {
  const planner = await openServer(request, token);
  const view = viewOf(planner);
  const next = edit(itemsOf(view));
  const response = await request.post("/api/planner/changes", {
    headers: auth(token),
    data: {
      changes: changesOf(next, view),
      replacedRevision: planner.replacedRevision,
    },
  });
  if (response.status() !== 200) {
    throw new Error(
      `POST /api/planner/changes answered ${String(response.status())}: ${await response.text()}`,
    );
  }
  const answer = (await response.json()) as {
    saved: { updatedAt: string | null }[];
  };
  return newest(
    answer.saved.flatMap((entry) =>
      entry.updatedAt === null ? [] : [entry.updatedAt],
    ),
  );
};

/**
 * One old document, written through the old route as the app wrote it
 * before the switch: for seeding an account that has not opened the planner
 * yet (its first `open` moves it). Throws on anything but `200`.
 */
const putOldDocument = async (
  request: APIRequestContext,
  token: string,
  key: DocumentKey,
  body: unknown,
): Promise<void> => {
  const response = await request.put(`/api/documents/${key}`, {
    headers: auth(token),
    data: { body, schemaVersion: 1, baseUpdatedAt: null },
  });
  if (response.status() !== 200) {
    throw new Error(
      `PUT /api/documents/${key} answered ${String(response.status())}: ${await response.text()}`,
    );
  }
};

/**
 * Writes a planner state into an empty account that has not opened the
 * planner, one old document per key, as her account was before the switch.
 */
export const seedServer = async (
  request: APIRequestContext,
  token: string,
  state: PlannerState,
): Promise<void> => {
  await putOldDocument(request, token, "data", state.groups);
  await putOldDocument(request, token, "settings", {
    defaultCurrency: state.defaultCurrency,
  });
  if (state.template !== undefined) {
    await putOldDocument(request, token, "template", state.template);
  }
};

/**
 * Erases everything the account holds, as "Delete my account and data" does
 * (`DELETE /api/planner` since batch 8.6b: the planner, its history and the
 * old documents), and then writes `state` as old documents. The account is
 * then not moved, and the next `open` moves it again. For a spec that needs
 * the account to look wiped, with a known planner left in it — a template
 * that is gone, and not merely emptied.
 */
export const replaceServer = async (
  request: APIRequestContext,
  token: string,
  state: PlannerState,
): Promise<void> => {
  const response = await request.delete("/api/planner", {
    headers: auth(token),
  });
  if (!response.ok()) {
    throw new Error(
      `DELETE /api/planner answered ${String(response.status())}`,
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

/** The planner's items as the account holds them now, ids included. */
export const serverItems = async (
  request: APIRequestContext,
  token: string,
): Promise<PlannerItems> => itemsOf(viewOf(await openServer(request, token)));

/**
 * Gives a group usual times on the server, and its lessons no time. A row of
 * the week has a time button only when its group has a usual time (batch 8.7).
 */
export const giveUsualTimes = async (
  request: APIRequestContext,
  token: string,
  name: string,
  usualTimes: PlannerItems["groups"][number]["usualTimes"],
): Promise<void> => {
  await editServer(request, token, (items) => ({
    ...items,
    groups: items.groups.map((group) =>
      group.name === name ? { ...group, usualTimes } : group,
    ),
  }));
};

/** Gives a group a number of participants and a usual time (batch 10.3). */
export const giveDetails = async (
  request: APIRequestContext,
  token: string,
  name: string,
): Promise<void> => {
  await editServer(request, token, (items) => ({
    ...items,
    groups: items.groups.map((group) =>
      group.name === name
        ? { ...group, participants: 4, usualTimes: { "1": "17:00" } }
        : group,
    ),
  }));
};
