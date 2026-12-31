import { randomUUID } from "node:crypto";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { createPgliteDb } from "@lesson-planner/db/testing";

import {
  deletePlanner,
  openPlanner,
  replacePlanner,
  sendChanges,
} from "../app/src/planner-api.ts";
import {
  afterSave,
  changesOf,
  itemsOf,
  replaceRequestOf,
  requestsOf,
  startRevision,
  viewOf,
  type PlannerItems,
  type SavedView,
} from "../app/src/planner-sync.ts";
import { setDb } from "../server/index.ts";
import type { ConflictAnswer } from "../shared/planner/changes.ts";
import { fromDocument, toDocument } from "../shared/planner/convert.ts";

import { group, lesson, mint, planner, stubSignIn } from "./planner-harness.ts";

/**
 * DEF-059: a replacement on one device gives every item a new id, and
 * another device still holds the old ids. Batch 8.6b pinned what happened
 * then: "Keep this screen" saved the old group again beside its new copy.
 * Since batch 8.6c the server refuses every change of such a device, and the
 * device can only reload.
 *
 * A replacement with new ids is what the app sends for a CSV import and for
 * a version 1 backup file (`fromDocument(…, newId)` in `App.tsx` and
 * `planner-backup.ts`). Undo sends the planner from before the import, so a
 * device that loaded the imported planner holds ids that Undo removes.
 *
 * Two devices of one user against the real server on PGlite, with the
 * browser modules (`planner-api`, `planner-sync`), as `planner-sync.test.ts`
 * does. **Confirmation tests** of DEF-059: the three ways in are the three
 * of batch 8.6b, with the wanted result in place of the pinned one.
 *
 * Technique: scenario-based testing, one scenario per way in (a group edit,
 * a new lesson, and the same after an Undo).
 */

let db: Awaited<ReturnType<typeof createPgliteDb>>;

beforeAll(async () => {
  db = await createPgliteDb();
});

beforeEach(() => {
  setDb(db);
  stubSignIn();
  const signIn = globalThis.fetch;
  vi.stubGlobal(
    "fetch",
    (input: string | URL | Request, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : input.toString();
      return url.startsWith("/api/")
        ? planner.request(url, init)
        : signIn(input, init);
    },
  );
});

afterEach(() => {
  setDb(null);
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

type Device = { items: PlannerItems; view: SavedView; revision: number };

const TIME_ZONE = "Europe/Warsaw";

const user = async () => {
  const sub = randomUUID();
  return { sub, token: await mint(sub) };
};

/** A device that opens the planner. */
const device = async (token: string): Promise<Device> => {
  const opened = await openPlanner(token, TIME_ZONE);
  const view = viewOf(opened);
  return { items: itemsOf(view), view, revision: opened.revision };
};

/**
 * Sends every change of a device. Returns the device after the save, or the
 * answer of the first request the server refused.
 */
const send = async (
  token: string,
  from: Device,
): Promise<{ device: Device } | { refused: ConflictAnswer }> => {
  let { view, revision } = from;
  for (const request of requestsOf(changesOf(from.items, view), view)) {
    const result = await sendChanges(token, request);
    if (result.kind === "conflict") return { refused: result.answer };
    view = afterSave(view, request.changes, result.answer);
    revision = result.answer.revision;
  }
  return { device: { items: from.items, view, revision } };
};

const saved = async (token: string, from: Device): Promise<Device> => {
  const result = await send(token, from);
  if ("refused" in result) {
    throw new Error(`refused: ${JSON.stringify(result.refused)}`);
  }
  return result.device;
};

/**
 * Replaces the planner with the same groups and dates under new ids, as a
 * CSV import or a version 1 file does: through the old document shape.
 * Returns the device as the answer leaves it, as the save loop takes it.
 */
const importWithNewIds = async (
  token: string,
  from: Device,
): Promise<Device> => {
  const converted = fromDocument(
    toDocument(from.items.groups, from.items.lessons),
    TIME_ZONE,
    randomUUID,
  );
  const items = { ...from.items, ...converted };
  const result = await replacePlanner(
    token,
    replaceRequestOf(items, startRevision(from.revision).base),
  );
  if (result.kind !== "saved") throw new Error("the import was refused");
  const view = viewOf(result.planner);
  return { items: itemsOf(view), view, revision: result.planner.revision };
};

/** Group G with two dates, saved by the laptop; the phone opens after. */
const twoDevices = async () => {
  const { token } = await user();
  const g = group({ name: "Tuesday Group" });
  let laptop = await device(token);
  laptop = await saved(token, {
    ...laptop,
    items: {
      ...laptop.items,
      groups: [g],
      lessons: [
        lesson(g.id, { localDate: "2027-01-12" }),
        lesson(g.id, { localDate: "2027-01-19" }),
      ],
    },
  });
  const phone = await device(token);
  return { token, g, laptop, phone };
};

/** What the server says to a device whose changes it refuses. */
const refusalOf = async (
  token: string,
  laptop: Device,
): Promise<ConflictAnswer> => {
  const result = await send(token, laptop);
  if (!("refused" in result)) throw new Error("expected a refusal");
  return result.refused;
};

/** The group names the server holds, and the dates of each. */
const serverGroups = async (token: string) => {
  const opened = await openPlanner(token, TIME_ZONE);
  return (
    opened.groups
      .map((entry) => ({
        name: entry.value.name,
        dates: opened.lessons
          .filter((l) => l.value.groupId === entry.value.id)
          .map((l) => l.value.localDate)
          .sort(),
      }))
      // By name, then by dates: two groups may have one name.
      .sort(
        (a, b) =>
          a.name.localeCompare(b.name) ||
          a.dates.join().localeCompare(b.dates.join()),
      )
  );
};

describe("C11 DEF-059 a replacement on another device, then an unsent change — scenario-based testing", () => {
  /** Nothing to choose from, only "replaced": the device can only reload. */
  const REPLACED = expect.objectContaining({
    conflicts: [],
    replaced: true,
  }) as unknown;

  it("DEF-059: a group edit is refused as replaced, and the group is there once", async () => {
    const { token, g, laptop, phone } = await twoDevices();
    await importWithNewIds(token, phone);

    const answer = await refusalOf(token, {
      ...laptop,
      items: {
        ...laptop.items,
        groups: [{ ...g, name: "Renamed on the laptop" }],
      },
    });

    expect(answer).toEqual(REPLACED);
    expect(await serverGroups(token)).toEqual([
      { name: "Tuesday Group", dates: ["2027-01-12", "2027-01-19"] },
    ]);
  });

  it("DEF-059: a new lesson is refused as replaced, and the group is there once", async () => {
    const { token, g, laptop, phone } = await twoDevices();
    await importWithNewIds(token, phone);

    const answer = await refusalOf(token, {
      ...laptop,
      items: {
        ...laptop.items,
        lessons: [
          ...laptop.items.lessons,
          lesson(g.id, { localDate: "2027-01-26" }),
        ],
      },
    });

    expect(answer).toEqual(REPLACED);
    expect(await serverGroups(token)).toEqual([
      { name: "Tuesday Group", dates: ["2027-01-12", "2027-01-19"] },
    ]);
  });

  it("DEF-059: after an Undo on another device, an edit of the imported group is refused, and the restored one is there once", async () => {
    const { token, phone: first } = await twoDevices();
    const before = first.items;
    await importWithNewIds(token, first);
    const laptop = await device(token); // holds the imported ids
    const phone = await device(token);
    const undo = await replacePlanner(
      token,
      replaceRequestOf(
        { ...phone.items, groups: before.groups, lessons: before.lessons },
        startRevision(phone.revision).base,
      ),
    );
    expect(undo.kind).toBe("saved");

    const [imported] = laptop.items.groups;
    if (imported === undefined) throw new Error("expected the imported group");
    const answer = await refusalOf(token, {
      ...laptop,
      items: {
        ...laptop.items,
        groups: [{ ...imported, name: "Renamed on the laptop" }],
      },
    });

    expect(answer).toEqual(REPLACED);
    expect((await serverGroups(token)).map((entry) => entry.name)).toEqual([
      "Tuesday Group",
    ]);
  });

  // Review of 8.6c, finding 1.
  it("everything was deleted and she started again: an open tab writes nothing of the old planner back", async () => {
    const { token, g, laptop } = await twoDevices();
    await deletePlanner(token);
    await device(token); // the new start

    const answer = await refusalOf(token, {
      ...laptop,
      items: {
        ...laptop.items,
        groups: [
          { ...g, name: "Renamed on the laptop" },
          group({ name: "Added on the laptop", position: 1 }),
        ],
      },
    });

    expect(answer).toEqual(REPLACED);
    expect(await serverGroups(token)).toEqual([]);
  });

  it("the device that replaced, and a device that loaded it, both save on", async () => {
    const { token, phone } = await twoDevices();
    const renamed = async (from: Device, name: string): Promise<Device> => {
      const [only] = from.items.groups;
      if (only === undefined) throw new Error("expected the imported group");
      return saved(token, {
        ...from,
        items: { ...from.items, groups: [{ ...only, name }] },
      });
    };
    const names = async () =>
      (await serverGroups(token)).map((entry) => entry.name);

    // The device that replaced goes on from the answer of its own `PUT`.
    const replacing = await importWithNewIds(token, phone);
    await renamed(await renamed(replacing, "Renamed once"), "Renamed twice");
    expect(await names()).toEqual(["Renamed twice"]);

    // A device that loads the planner after that saves on too.
    const loaded = await device(token);
    await renamed(await renamed(loaded, "Renamed again"), "Renamed last");
    expect(await names()).toEqual(["Renamed last"]);
  });
});
