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
  resolve,
  startRevision,
  viewOf,
  type PlannerItems,
  type SavedView,
} from "../app/src/planner-sync.ts";
import { setDb } from "../server/index.ts";
import type { Conflict } from "../shared/planner/changes.ts";
import { fromDocument, toDocument } from "../shared/planner/convert.ts";

import {
  countsOf,
  group,
  lesson,
  mint,
  planner,
  stubSignIn,
} from "./planner-harness.ts";

/**
 * DEF-059 (batch 8.6b, records round): a replacement on one device gives
 * every item a new id, and another device that still holds the old ids
 * chooses "Keep this screen" in the conflict that follows.
 *
 * A replacement with new ids is what the app sends for a CSV import and for
 * a version 1 backup file (`fromDocument(…, newId)` in `App.tsx` and
 * `planner-backup.ts`). Undo sends the planner from before the import, so a
 * device that loaded the imported planner holds ids that Undo removes.
 *
 * Two devices of one user against the real server on PGlite, with the
 * browser modules (`planner-api`, `planner-sync`), as `planner-sync.test.ts`
 * does. The tests pin **today's** result. The wanted result is the owner's
 * decision (TBD), so these tests describe the defect, not a fix.
 *
 * Technique: scenario-based testing, one scenario per way in (a group edit
 * answered `deleted`, a new lesson answered `group-deleted`, and the same
 * after an Undo).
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
 * conflicts of the first request the server refused.
 */
const send = async (
  token: string,
  from: Device,
): Promise<{ device: Device } | { conflicts: Conflict[] }> => {
  let { view, revision } = from;
  for (const request of requestsOf(changesOf(from.items, view), view)) {
    const result = await sendChanges(token, request);
    if (result.kind === "conflict")
      return { conflicts: result.answer.conflicts };
    view = afterSave(view, request.changes, result.answer);
    revision = result.answer.revision;
  }
  return { device: { items: from.items, view, revision } };
};

const saved = async (token: string, from: Device): Promise<Device> => {
  const result = await send(token, from);
  if ("conflicts" in result) {
    throw new Error(`a conflict: ${JSON.stringify(result.conflicts)}`);
  }
  return result.device;
};

/**
 * Replaces the planner with the same groups and dates under new ids, as a
 * CSV import or a version 1 file does: through the old document shape.
 */
const importWithNewIds = async (token: string, from: Device) => {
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
};

/** Group G with two dates, saved by the laptop; the phone opens after. */
const twoDevices = async () => {
  const { sub, token } = await user();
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
  return { sub, token, g, laptop, phone };
};

/** The laptop keeps its screen in every conflict, and sends again. */
const keepMine = async (token: string, laptop: Device) => {
  const first = await send(token, laptop);
  if (!("conflicts" in first)) throw new Error("expected a conflict");
  const next = resolve(laptop.items, laptop.view, first.conflicts, "mine");
  await saved(token, { ...laptop, ...next });
  return first.conflicts.map((conflict) => conflict.reason);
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

describe("DEF-059 a replacement on another device, then Keep this screen — scenario-based testing", () => {
  it("DEF-059: a group edit answered `deleted`, kept: the old group is saved again beside its imported copy", async () => {
    const { sub, token, g, laptop, phone } = await twoDevices();
    await importWithNewIds(token, phone);

    const reasons = await keepMine(token, {
      ...laptop,
      items: {
        ...laptop.items,
        groups: [{ ...g, name: "Renamed on the laptop" }],
      },
    });

    expect(reasons).toEqual(["deleted"]);
    expect(await serverGroups(token)).toEqual([
      { name: "Renamed on the laptop", dates: ["2027-01-12", "2027-01-19"] },
      { name: "Tuesday Group", dates: ["2027-01-12", "2027-01-19"] },
    ]);
    expect((await countsOf(db, sub))?.["groups"]).toBe(2);
  });

  it("DEF-059: a new lesson answered `group-deleted`, kept: the old group is saved again beside its imported copy", async () => {
    const { token, g, laptop, phone } = await twoDevices();
    await importWithNewIds(token, phone);

    const reasons = await keepMine(token, {
      ...laptop,
      items: {
        ...laptop.items,
        lessons: [
          ...laptop.items.lessons,
          lesson(g.id, { localDate: "2027-01-26" }),
        ],
      },
    });

    expect(reasons).toContain("group-deleted");
    expect(await serverGroups(token)).toEqual([
      {
        name: "Tuesday Group",
        dates: ["2027-01-12", "2027-01-19"],
      },
      {
        name: "Tuesday Group",
        dates: ["2027-01-12", "2027-01-19", "2027-01-26"],
      },
    ]);
  });

  it("DEF-059: after an Undo on another device, a kept edit of the imported group saves it again beside the restored one", async () => {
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
    const reasons = await keepMine(token, {
      ...laptop,
      items: {
        ...laptop.items,
        groups: [{ ...imported, name: "Renamed on the laptop" }],
      },
    });

    expect(reasons).toEqual(["deleted"]);
    expect((await serverGroups(token)).map((entry) => entry.name)).toEqual([
      "Renamed on the laptop",
      "Tuesday Group",
    ]);
  });
});
