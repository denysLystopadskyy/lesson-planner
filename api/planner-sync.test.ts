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

import { screenGroupsOf, withScreenGroups } from "../app/src/planner-screen.ts";
import {
  openPlanner,
  replacePlanner,
  sendChanges,
} from "../app/src/planner-api.ts";
import {
  afterSave,
  changesOf,
  itemsOf,
  mustLoad,
  nextRevision,
  replaceRequestOf,
  requestsOf,
  resolve,
  startRevision,
  viewOf,
  type PlannerItems,
  type RevisionState,
  type SavedView,
} from "../app/src/planner-sync.ts";
import { setDb } from "../server/index.ts";
import { CHANGES_MAX_ITEMS } from "../shared/planner/changes.ts";
import type { LessonItem } from "../shared/planner/types.ts";

import {
  countsOf,
  group,
  lesson,
  mint,
  planner,
  stubSignIn,
} from "./planner-harness.ts";

/**
 * Batch 8.5, test condition C11: the browser modules against the real
 * server. `planner-api` calls `fetch("/api/…")`; here `fetch` hands those
 * requests to the Hono app made by `createApp({ planner: true })`, with a
 * real PGlite database, the real migrations and real EdDSA tokens. Nothing of
 * the browser side is stubbed, so each side is tested against the other's
 * real idea of the request, not its own.
 *
 * Each "device" is a view and a revision state of the same user.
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

type Device = { items: PlannerItems; view: SavedView; revision: RevisionState };

const user = async () => {
  const sub = randomUUID();
  return { sub, token: await mint(sub) };
};

/** A device that opens the planner. */
const device = async (token: string): Promise<Device> => {
  const opened = await openPlanner(token, "Europe/Warsaw");
  const view = viewOf(opened);
  return {
    items: itemsOf(view),
    view,
    revision: startRevision(opened.revision),
  };
};

/** Sends every change of a device, split as `requestsOf` says. */
const save = async (token: string, from: Device): Promise<Device> => {
  let { view, revision } = from;
  for (const request of requestsOf(changesOf(from.items, view), view)) {
    const result = await sendChanges(token, request);
    if (result.kind !== "saved") {
      throw new Error(`a conflict: ${JSON.stringify(result.answer)}`);
    }
    view = afterSave(view, request.changes, result.answer);
    revision = nextRevision(revision, {
      type: "answered",
      revision: result.answer.revision,
      written: result.answer.written,
      unsaved: changesOf(from.items, view).length > 0,
    });
  }
  return { items: from.items, view, revision };
};

describe("C11 the browser modules against the real server — scenario-based testing", () => {
  it("a save of more than 500 changes is split, every request is accepted, and a move arrives whole", async () => {
    const { token } = await user();
    let phone = await device(token);
    const g = group();
    const lessons: LessonItem[] = Array.from(
      { length: CHANGES_MAX_ITEMS + 120 },
      (_, index) =>
        lesson(g.id, {
          localDate: new Date(Date.UTC(2027, 0, 1 + index))
            .toISOString()
            .slice(0, 10),
          chargedMonth: "2027-01",
        }),
    );
    phone = { ...phone, items: { ...phone.items, groups: [g], lessons } };
    expect(
      requestsOf(changesOf(phone.items, phone.view), phone.view).length,
    ).toBe(2);
    phone = await save(token, phone);

    // A move whose two halves would fall at the edge of the next split.
    const target = lesson(g.id, { localDate: "2030-01-01" });
    const moved = lesson(g.id, {
      ...(lessons[0] as LessonItem),
      status: "moved",
      movedTo: target.id,
    });
    const filler = lessons
      .slice(1, CHANGES_MAX_ITEMS)
      .map((item) => ({ ...item, startTime: "17:00" }));
    phone = {
      ...phone,
      items: {
        ...phone.items,
        lessons: [
          moved,
          ...filler,
          ...lessons.slice(CHANGES_MAX_ITEMS),
          target,
        ],
      },
    };
    phone = await save(token, phone);

    const reopened = viewOf(await openPlanner(token, "Europe/Warsaw"));
    expect(changesOf(phone.items, reopened)).toEqual([]);
    expect(phone.revision.phase).toBe("current");
  });

  /**
   * Batch 8.12, fix round 1. Only steps that the screens of today can make, with
   * their own edit functions. A review found that the first version of 8.12
   * asked the same question for ever.
   */
  it("a date is unticked and ticked again while its save is out, and the other device has it too: two answers, and the day has one lesson", async () => {
    const { token } = await user();
    const day = "2027-01-18";
    /** The dates of the group as "Lesson dates" saves them. */
    const withDates = (items: PlannerItems, dates: string[]): PlannerItems =>
      withScreenGroups(
        items,
        screenGroupsOf(items).map((entry) => ({ ...entry, dates })),
        randomUUID,
      );
    const start = await device(token);
    await save(token, {
      ...start,
      items: { ...start.items, groups: [group()] },
    });
    const phone = await device(token);
    const laptop = await device(token);
    const onPhone = withDates(phone.items, [day]);
    await save(token, { ...phone, items: onPhone });

    let { view } = laptop;
    // Ticked, and its save goes out. Then unticked, and ticked again.
    const sent = withDates(laptop.items, [day]);
    let items = withDates(withDates(sent, []), [day]);
    let outgoing = sent;
    let answers = 0;
    for (;;) {
      const [request] = requestsOf(changesOf(outgoing, view), view);
      if (!request) break;
      const result = await sendChanges(token, request);
      if (result.kind === "saved") break;
      answers += 1;
      if (answers > 4) break;
      ({ items, view } = resolve(items, view, result.answer.conflicts, "mine"));
      outgoing = items;
    }

    expect(answers).toBe(2);
    const stored = (await device(token)).items.lessons;
    expect(stored.map(({ id, localDate }) => ({ id, localDate }))).toEqual([
      { id: onPhone.lessons[0]?.id, localDate: day },
    ]);
  });

  it("another device's save is noticed: the answer jumps, the tab loads, and an old replacement is refused", async () => {
    const { token } = await user();
    let laptop = await device(token);
    let phone = await device(token);

    phone = {
      ...phone,
      items: { ...phone.items, groups: [group({ name: "From the phone" })] },
    };
    phone = await save(token, phone);
    expect(phone.revision.phase).toBe("current");

    laptop = {
      ...laptop,
      items: { ...laptop.items, template: "From the laptop" },
    };
    laptop = await save(token, laptop);
    expect(laptop.revision.phase).toBe("behind");
    expect(mustLoad(laptop.revision)).toBe(true);

    const refused = await replacePlanner(
      token,
      replaceRequestOf(laptop.items, laptop.revision.base),
    );
    expect(refused.kind).toBe("conflict");

    const loaded = await openPlanner(token, "Europe/Warsaw");
    laptop = {
      items: itemsOf(viewOf(loaded)),
      view: viewOf(loaded),
      revision: nextRevision(laptop.revision, {
        type: "loaded",
        revision: loaded.revision,
      }),
    };
    expect(laptop.items.groups.map((item) => item.name)).toEqual([
      "From the phone",
    ]);
    const replaced = await replacePlanner(
      token,
      replaceRequestOf(laptop.items, laptop.revision.base),
    );
    expect(replaced.kind).toBe("saved");
  });

  /**
   * The fifth case. The laptop and the phone share a group with one lesson.
   * The phone adds a lesson; the laptop, still on its older screen, deletes
   * the group.
   */
  const fifthCase = async () => {
    const { sub, token } = await user();
    const g = group();
    const first = lesson(g.id, { localDate: "2027-03-02" });
    let laptop = await device(token);
    laptop = {
      ...laptop,
      items: { ...laptop.items, groups: [g], lessons: [first] },
    };
    laptop = await save(token, laptop);
    const added = lesson(g.id, { localDate: "2027-03-09" });
    const phone = await device(token);
    await save(token, {
      ...phone,
      items: { ...phone.items, lessons: [...phone.items.lessons, added] },
    });

    laptop = { ...laptop, items: { ...laptop.items, groups: [], lessons: [] } };
    const [request] = requestsOf(
      changesOf(laptop.items, laptop.view),
      laptop.view,
    );
    if (!request) throw new Error("expected one request");
    const result = await sendChanges(token, request);
    if (result.kind !== "conflict") throw new Error("expected a conflict");
    return { sub, token, g, first, added, laptop, answer: result.answer };
  };

  it("the fifth case: the laptop's delete is a conflict that names the group, and nothing is deleted", async () => {
    const { sub, g, answer } = await fifthCase();
    expect(answer.conflicts).toEqual([
      expect.objectContaining({
        kind: "group",
        id: g.id,
        reason: "lessons-changed",
      }),
    ]);
    const counts = await countsOf(db, sub);
    expect([counts?.["groups"], counts?.["lessons"]]).toEqual([1, 2]);
  });

  it("the fifth case, keep mine: the group goes with both lessons", async () => {
    const { sub, token, laptop, answer } = await fifthCase();
    const next = resolve(laptop.items, laptop.view, answer.conflicts, "mine");
    await save(token, { ...laptop, ...next });
    const counts = await countsOf(db, sub);
    expect([counts?.["groups"], counts?.["lessons"]]).toEqual([0, 0]);
  });

  it("the fifth case, use the saved one: the laptop shows the group with both lessons, and nothing is sent", async () => {
    const { sub, g, first, added, laptop, answer } = await fifthCase();
    const next = resolve(laptop.items, laptop.view, answer.conflicts, "saved");
    expect(next.items.groups).toEqual([g]);
    expect(next.items.lessons.map((item) => item.id).sort()).toEqual(
      [first.id, added.id].sort(),
    );
    expect(changesOf(next.items, next.view)).toEqual([]);
    const counts = await countsOf(db, sub);
    expect([counts?.["groups"], counts?.["lessons"]]).toEqual([1, 2]);
  });

  it("a retry after a lost answer is saved once; the tab cannot tell it from another device, so it loads once", async () => {
    const { token } = await user();
    const phone = await device(token);
    const items = { ...phone.items, groups: [group({ name: "Once" })] };
    const [request] = requestsOf(changesOf(items, phone.view), phone.view);
    if (!request) throw new Error("expected one request");
    await sendChanges(token, request); // the answer is "lost"
    const again = await sendChanges(token, request);
    if (again.kind !== "saved") throw new Error("expected saved");
    expect(again.answer.written).toBe(false);
    const revision = nextRevision(phone.revision, {
      type: "answered",
      revision: again.answer.revision,
      written: again.answer.written,
      unsaved: false,
    });
    expect(mustLoad(revision)).toBe(true);
    const reopened = await openPlanner(token, "Europe/Warsaw");
    expect(reopened.groups.map((item) => item.value.name)).toEqual(["Once"]);
  });

  it("a deletion of what another device already deleted writes nothing, so the tab is behind and its replacement is refused (final review, finding 4)", async () => {
    const { token } = await user();
    const g = group({ name: "Deleted on the phone" });
    const x = lesson(g.id);
    let laptop = await device(token);
    laptop = await save(token, {
      ...laptop,
      items: { ...laptop.items, groups: [g], lessons: [x] },
    });
    const phone = await device(token);
    await save(token, {
      ...phone,
      items: { ...phone.items, groups: [], lessons: [] },
    });

    laptop = await save(token, {
      ...laptop,
      items: { ...laptop.items, lessons: [] },
    });
    expect(laptop.revision.phase).toBe("behind");
    const replaced = await replacePlanner(
      token,
      replaceRequestOf(laptop.items, laptop.revision.base),
    );
    expect(replaced.kind).toBe("conflict");
  });
});

/**
 * Defects of moves, each pinned with the answer it should give (testing.md: a
 * known defect gets a DEF row and a pinned test). DEF-052, DEF-053 and DEF-055
 * are fixed in batch 8.8a, so their tests run. DEF-050, DEF-051,
 * DEF-079, DEF-080 and DEF-081 are open: Vitest has no `fixme`, so they are skipped. The
 * app first writes moves in batch 8.8b, so only DEF-079 can happen before it.
 * DEF-093 and DEF-094 are from batch 8.11, and wait for 8.8b too.
 */
describe("Defects of moves, fixed and pinned — error guessing", () => {
  /** A group with lessons, saved by one device; a second device opens. */
  const twoDevices = async (lessons: (groupId: string) => LessonItem[]) => {
    const { token } = await user();
    const g = group();
    const first = lessons(g.id);
    let phone = await device(token);
    phone = await save(token, {
      ...phone,
      items: { ...phone.items, groups: [g], lessons: first },
    });
    const laptop = await device(token);
    return { token, g, phone, laptop, first };
  };

  it.skip("DEF-050: a stale edit of a moved lesson whose move was undone elsewhere is a 409, not a 400", async () => {
    const target = lesson(randomUUID(), { localDate: "2027-01-20" });
    const { token, g, phone, laptop } = await twoDevices((groupId) => {
      target.groupId = groupId;
      return [
        lesson(groupId, {
          id: "0b1c2d3e-4f5a-4b6c-8d7e-9f0a1b2c3d4e",
          localDate: "2027-01-05",
          status: "moved",
          movedTo: target.id,
        }),
        target,
      ];
    });
    const [moved] = phone.items.lessons;
    if (!moved) throw new Error("expected the moved lesson");
    await save(token, {
      ...phone,
      items: {
        ...phone.items,
        lessons: [{ ...moved, status: "planned", movedTo: null }],
      },
    });
    const items = {
      ...laptop.items,
      lessons: [{ ...moved, chargedMonth: "2027-02" }, target],
    };
    const [request] = requestsOf(changesOf(items, laptop.view), laptop.view);
    if (!request) throw new Error("expected one request");
    const result = await sendChanges(token, request);
    expect(result.kind).toBe("conflict");
    expect(g.id).toBe(target.groupId);
  });

  /**
   * Sends `items`, answers the conflict with "use the saved one", and sends
   * what is left. Returns the kind of each answer of that second save; a
   * `400` throws an `ApiError`.
   */
  const useSaved = async (
    token: string,
    items: PlannerItems,
    view: SavedView,
  ): Promise<string[]> => {
    const [request] = requestsOf(changesOf(items, view), view);
    if (!request) throw new Error("expected one request");
    const result = await sendChanges(token, request);
    if (result.kind !== "conflict") throw new Error("expected a conflict");
    const next = resolve(items, view, result.answer.conflicts, "saved");
    const kinds: string[] = [];
    for (const again of requestsOf(
      changesOf(next.items, next.view),
      next.view,
    )) {
      kinds.push((await sendChanges(token, again)).kind);
    }
    return kinds;
  };

  /** A moved lesson A and its target M, both saved. */
  const aMovedPair = async () => {
    const m = lesson(randomUUID(), { localDate: "2027-02-20" });
    const setup = await twoDevices((groupId) => {
      m.groupId = groupId;
      return [
        lesson(groupId, {
          localDate: "2027-02-05",
          status: "moved",
          movedTo: m.id,
        }),
        m,
      ];
    });
    const [a] = setup.first;
    if (!a) throw new Error("expected the moved lesson");
    return { ...setup, a, m };
  };

  /** The other device adds a lesson on A's day, so A's day is taken. */
  const addOn = async (token: string, phone: Device, added: LessonItem) => {
    await save(token, {
      ...phone,
      items: { ...phone.items, lessons: [...phone.items.lessons, added] },
    });
  };

  it("DEF-052: use the saved one on an undone move keeps the next save acceptable", async () => {
    const { token, g, phone, laptop, a, m } = await aMovedPair();
    await addOn(token, phone, lesson(g.id, { localDate: a.localDate }));
    // The laptop undoes the move: A is planned again, its target removed.
    const items = {
      ...laptop.items,
      lessons: [{ ...a, status: "planned" as const, movedTo: null }],
    };
    expect(m.id).not.toBe(a.id);
    expect(await useSaved(token, items, laptop.view)).not.toContain("conflict");
  });

  it("DEF-052: use the saved one does not leave two moves to one lesson", async () => {
    const { token, g, phone, laptop, a, m } = await aMovedPair();
    await addOn(token, phone, lesson(g.id, { localDate: a.localDate }));
    // The laptop undoes A's move and moves a new lesson B to M instead.
    const b = lesson(g.id, {
      localDate: "2027-02-12",
      status: "moved",
      movedTo: m.id,
    });
    const items = {
      ...laptop.items,
      lessons: [{ ...a, status: "planned" as const, movedTo: null }, m, b],
    };
    expect(await useSaved(token, items, laptop.view)).not.toContain("conflict");
  });

  it("DEF-053: use the saved one on a never-saved move keeps one active lesson per day", async () => {
    const { token, g, phone, laptop } = await twoDevices(() => []);
    await addOn(token, phone, lesson(g.id, { localDate: "2027-02-10" }));
    // M is new on 1 February and moved to a new N; a new P takes 1 February.
    const n = lesson(g.id, { localDate: "2027-02-10" });
    const items = {
      ...laptop.items,
      lessons: [
        lesson(g.id, {
          localDate: "2027-02-01",
          status: "moved",
          movedTo: n.id,
        }),
        n,
        lesson(g.id, { localDate: "2027-02-01" }),
      ],
    };
    expect(await useSaved(token, items, laptop.view)).not.toContain("conflict");
  });

  it("DEF-053: use the saved one on a changed day meets no second conflict", async () => {
    const { token, g, phone, laptop, first } = await twoDevices((groupId) => [
      lesson(groupId, { localDate: "2027-02-01" }),
    ]);
    const [l] = first;
    if (!l) throw new Error("expected a lesson");
    await addOn(token, phone, lesson(g.id, { localDate: "2027-02-10" }));
    // The laptop moves L to the taken day and adds a new P on L's old day.
    const items = {
      ...laptop.items,
      lessons: [
        { ...l, localDate: "2027-02-10" },
        lesson(g.id, { localDate: "2027-02-01" }),
      ],
    };
    expect(await useSaved(token, items, laptop.view)).not.toContain("conflict");
  });

  it("DEF-055: use the saved one on a lesson deleted elsewhere keeps the next save acceptable", async () => {
    const { token, phone, laptop, first } = await twoDevices((groupId) => [
      lesson(groupId, { localDate: "2027-02-05" }),
      lesson(groupId, { localDate: "2027-02-20" }),
    ]);
    const [m, l] = first;
    if (!m || !l) throw new Error("expected two lessons");
    await save(token, {
      ...phone,
      items: { ...phone.items, lessons: [m] },
    });
    // The laptop moves M to L and also changes L.
    const items = {
      ...laptop.items,
      lessons: [
        { ...m, status: "moved" as const, movedTo: l.id },
        { ...l, startTime: "17:00" },
      ],
    };
    expect(await useSaved(token, items, laptop.view)).not.toContain("conflict");
  });

  it.skip("DEF-051: keep mine after two devices moved two lessons into one day is accepted", async () => {
    const { token, g, phone, laptop, first } = await twoDevices((groupId) => [
      lesson(groupId, { localDate: "2027-01-05" }),
      lesson(groupId, { localDate: "2027-01-06" }),
    ]);
    const [a, z] = first;
    if (!a || !z) throw new Error("expected two lessons");
    const h = lesson(g.id, { localDate: "2027-01-20" });
    await save(token, {
      ...phone,
      items: {
        ...phone.items,
        lessons: [a, { ...z, status: "moved", movedTo: h.id }, h],
      },
    });
    const m = lesson(g.id, { localDate: "2027-01-20" });
    const items = {
      ...laptop.items,
      lessons: [{ ...a, status: "moved" as const, movedTo: m.id }, z, m],
    };
    const [request] = requestsOf(changesOf(items, laptop.view), laptop.view);
    if (!request) throw new Error("expected one request");
    const first409 = await sendChanges(token, request);
    if (first409.kind !== "conflict") throw new Error("expected a conflict");
    const next = resolve(items, laptop.view, first409.answer.conflicts, "mine");
    const [again] = requestsOf(changesOf(next.items, next.view), next.view);
    if (!again) throw new Error("expected one request");
    expect((await sendChanges(token, again)).kind).toBe("saved");
  });

  /** Sends the first request of a device that must meet a conflict. */
  const conflictsOf = async (
    token: string,
    items: PlannerItems,
    view: SavedView,
  ) => {
    const [request] = requestsOf(changesOf(items, view), view);
    if (!request) throw new Error("expected one request");
    const result = await sendChanges(token, request);
    if (result.kind !== "conflict") throw new Error("expected a conflict");
    return result.answer.conflicts;
  };

  it.skip("DEF-079: keep mine, after I deleted the group while the save was out, asks no second time", async () => {
    const { token, g, phone, laptop } = await twoDevices(() => []);
    await addOn(token, phone, lesson(g.id, { localDate: "2027-02-10" }));
    // The laptop adds a lesson on the same day and sends it.
    const sent = {
      ...laptop.items,
      lessons: [lesson(g.id, { localDate: "2027-02-10" })],
    };
    const conflicts = await conflictsOf(token, sent, laptop.view);
    // Meanwhile she deletes the whole group, and then keeps her screen.
    const now = { ...sent, groups: [], lessons: [] };
    const next = resolve(now, laptop.view, conflicts, "mine");
    expect(next.items.lessons).toEqual([]);
    const after = await save(token, { ...laptop, ...next });
    expect(changesOf(after.items, after.view)).toEqual([]);
  });

  it.skip("DEF-080: keep mine on a lesson that the other device moved leaves one lesson, not two", async () => {
    const { token, g, phone, laptop, first } = await twoDevices((groupId) => [
      lesson(groupId, { localDate: "2027-02-05" }),
    ]);
    const [a] = first;
    if (!a) throw new Error("expected a lesson");
    const x = lesson(g.id, { localDate: "2027-02-20" });
    await save(token, {
      ...phone,
      items: {
        ...phone.items,
        lessons: [{ ...a, status: "moved", movedTo: x.id }, x],
      },
    });
    // The laptop postpones the same lesson, and she keeps her screen.
    const items = {
      ...laptop.items,
      lessons: [{ ...a, status: "postponed" as const }],
    };
    const conflicts = await conflictsOf(token, items, laptop.view);
    const next = resolve(items, laptop.view, conflicts, "mine");
    await save(token, { ...laptop, ...next });
    expect((await device(token)).items.lessons).toEqual([
      { ...a, status: "postponed" },
    ]);
  });

  it.skip("DEF-081: keep mine on a taken day, then the saved version of the other lesson, gives the moved lesson back", async () => {
    const { token, g, phone, laptop, first } = await twoDevices((groupId) => [
      lesson(groupId, { localDate: "2027-01-05", chargedMonth: "2027-01" }),
    ]);
    const [a] = first;
    if (!a) throw new Error("expected a lesson");
    const day = { localDate: "2027-02-01" };
    const h = lesson(g.id, { ...day, chargedMonth: "2027-02" });
    const withH = await save(token, {
      ...phone,
      items: { ...phone.items, lessons: [a, h] },
    });
    // The laptop moves A to that day, and she keeps her screen: A moves to H.
    const m = lesson(g.id, { ...day, chargedMonth: "2027-01" });
    const mine = {
      ...laptop.items,
      lessons: [{ ...a, status: "moved" as const, movedTo: m.id }, m],
    };
    const taken = await conflictsOf(token, mine, laptop.view);
    const kept = resolve(mine, laptop.view, taken, "mine");
    // Before her next save the phone changes H, and she takes the saved one.
    const theirs = { ...h, startTime: "11:00" };
    await save(token, {
      ...withH,
      items: { ...withH.items, lessons: [a, theirs] },
    });
    const newer = await conflictsOf(token, kept.items, kept.view);
    const next = resolve(kept.items, kept.view, newer, "saved");
    await save(token, { ...laptop, ...next });
    // H is the phone's own lesson, so A must be charged in January again.
    const stored = (await device(token)).items.lessons;
    expect(stored.find(({ id }) => id === h.id)).toEqual(theirs);
    expect(stored.find(({ id }) => id === a.id)).toEqual(a);
  });

  /**
   * DEF-093: two devices change a free lesson and its lesson. Today the answer
   * is `400` and nothing is saved (`planner-cancel-rule.test.ts`, C17), so the
   * laptop can never save again. It must be a conflict that she can answer.
   */
  const lateByHer = {
    status: "postponed",
    calledOff: "teacher-late",
  } as const;
  /** The phone has given the free lesson a day; the laptop does not know it. */
  const aPlacedFreeLesson = async () => {
    const setup = await twoDevices((groupId) => [
      lesson(groupId, { localDate: "2027-01-05", ...lateByHer }),
    ]);
    const { token, g, phone, laptop, first } = setup;
    const [source] = first;
    if (!source) throw new Error("expected a lesson");
    const free = lesson(g.id, { localDate: "2027-01-19", freeFor: source.id });
    await save(token, {
      ...phone,
      items: { ...phone.items, lessons: [source, free] },
    });
    /** The kind of the answer to what the laptop sends. */
    const answerTo = async (lessons: LessonItem[]): Promise<string> => {
      const items = { ...laptop.items, lessons };
      const [request] = requestsOf(changesOf(items, laptop.view), laptop.view);
      if (!request) throw new Error("expected one request");
      return (await sendChanges(token, request)).kind;
    };
    return { g, source, answerTo };
  };

  it.skip("DEF-093: the phone gives the free lesson a day, and the laptop undoes the late step: a conflict, not a 400", async () => {
    const { g, source, answerTo } = await aPlacedFreeLesson();
    const back = lesson(g.id, { id: source.id, localDate: "2027-01-05" });
    expect(await answerTo([back])).toBe("conflict");
  });

  it.skip("DEF-093: the phone gives the free lesson a day, and the laptop says 'no longer owed': a conflict, not a 400", async () => {
    const { source, answerTo } = await aPlacedFreeLesson();
    expect(await answerTo([{ ...source, freeWrittenOff: true }])).toBe(
      "conflict",
    );
  });

  it.skip("DEF-093: both devices give the free lesson a day: a conflict, not a 400", async () => {
    const { g, source, answerTo } = await aPlacedFreeLesson();
    const mine = lesson(g.id, { localDate: "2027-01-20", freeFor: source.id });
    expect(await answerTo([source, mine])).toBe("conflict");
  });

  it.skip("DEF-094: use the saved one on the new day of a lesson that was never saved leaves a lesson that the server takes", async () => {
    const { token, g, phone, laptop } = await twoDevices(() => []);
    await addOn(token, phone, lesson(g.id, { localDate: "2027-02-10" }));
    // The laptop adds a lesson and moves it to that day, before any save.
    const n = lesson(g.id, { localDate: "2027-02-10" });
    const items = {
      ...laptop.items,
      lessons: [
        lesson(g.id, {
          localDate: "2027-02-01",
          status: "moved",
          movedTo: n.id,
          // `cut` must take both fields away.
          calledOff: "teacher-late",
          freeWrittenOff: true,
        }),
        n,
      ],
    };
    expect(await useSaved(token, items, laptop.view)).toEqual(["saved"]);
  });

  /**
   * Batch 8.12: a schedule change is the first action that gives a stored
   * lesson another day. Invented: a group on Mondays and Tuesdays, and the
   * laptop moves the Tuesdays to Thursdays.
   */
  describe("8.12 C3 a schedule change on two devices, against the real server — scenario-based testing", () => {
    const TUESDAYS = ["2027-06-15", "2027-06-22", "2027-06-29"];
    const THURSDAYS = ["2027-06-17", "2027-06-24", "2027-07-01"];
    const shape = (lessons: LessonItem[]) =>
      lessons
        .map(({ id, localDate, chargedMonth }) => ({
          id,
          localDate,
          chargedMonth,
        }))
        .sort((a, b) => a.localDate.localeCompare(b.localDate));

    /** Both devices hold the Tuesdays; the laptop has changed them, unsaved. */
    const aScheduleChange = async () => {
      const setup = await twoDevices((groupId) =>
        TUESDAYS.map((localDate) =>
          lesson(groupId, { localDate, chargedMonth: "2027-06" }),
        ),
      );
      const { laptop } = setup;
      const withUsual = (
        items: PlannerItems,
        usualTimes: PlannerItems["groups"][number]["usualTimes"],
      ) => items.groups.map((entry) => ({ ...entry, usualTimes }));
      const before = await save(setup.token, {
        ...laptop,
        items: {
          ...laptop.items,
          groups: withUsual(laptop.items, { "2": "17:00" }),
        },
      });
      const phone = await device(setup.token);
      const mine: PlannerItems = {
        ...before.items,
        groups: withUsual(before.items, { "4": "17:00" }),
        lessons: before.items.lessons.map((entry) => ({
          ...entry,
          localDate:
            THURSDAYS[TUESDAYS.indexOf(entry.localDate)] ?? entry.localDate,
        })),
      };
      return { ...setup, phone, before, mine };
    };

    it("the phone added a lesson on a new day, and I keep my screen: every paid lesson is still there", async () => {
      const { token, g, phone, before, mine } = await aScheduleChange();
      const theirs = lesson(g.id, {
        localDate: "2027-06-24",
        chargedMonth: "2027-06",
      });
      await addOn(token, phone, theirs);
      const conflicts = await conflictsOf(token, mine, before.view);
      expect(conflicts.map(({ reason }) => reason)).toEqual(["day-taken"]);
      const next = resolve(mine, before.view, conflicts, "mine");
      await save(token, { ...before, ...next });
      const [first, second, third] = before.items.lessons;
      const stored = (await device(token)).items;
      expect(shape(stored.lessons)).toEqual(
        shape([
          { ...theirs, localDate: "2027-06-24" },
          { ...(first as LessonItem), localDate: "2027-06-17" },
          second as LessonItem,
          { ...(third as LessonItem), localDate: "2027-07-01" },
        ]),
      );
      expect(stored.groups[0]?.usualTimes).toEqual({ "4": "17:00" });
    });

    it("the phone saved the change first, I added a lesson on a new day, and I keep my screen: every paid lesson is still there", async () => {
      const { token, g, phone, before, mine } = await aScheduleChange();
      await save(token, { ...phone, items: mine });
      // 1 July is the new day of the lesson of 29 June, which June pays.
      const added = lesson(g.id, {
        localDate: "2027-07-01",
        chargedMonth: "2027-07",
      });
      const items = {
        ...before.items,
        lessons: [...before.items.lessons, added],
      };
      const conflicts = await conflictsOf(token, items, before.view);
      expect(conflicts.map(({ reason }) => reason)).toEqual(["day-taken"]);
      const next = resolve(items, before.view, conflicts, "mine");
      await save(token, { ...before, ...next });
      const stored = (await device(token)).items.lessons;
      expect(stored.map(({ id }) => id).sort()).toEqual(
        items.lessons.map(({ id }) => id).sort(),
      );
      expect(
        stored.filter(({ chargedMonth }) => chargedMonth === "2027-06"),
      ).toHaveLength(3);
    });

    it.each([
      ["renamed the group", "group"],
      ["added a lesson on a new day", "lesson"],
    ] as const)(
      "the phone %s, and I use the saved version: the whole change is gone, and nothing is sent",
      async (_title, kind) => {
        const { token, g, phone, before, mine } = await aScheduleChange();
        const theirs = lesson(g.id, { localDate: "2027-06-24" });
        const onPhone: PlannerItems =
          kind === "group"
            ? {
                ...phone.items,
                groups: phone.items.groups.map((entry) => ({
                  ...entry,
                  name: "Renamed",
                })),
              }
            : { ...phone.items, lessons: [...phone.items.lessons, theirs] };
        await save(token, { ...phone, items: onPhone });
        const conflicts = await conflictsOf(token, mine, before.view);
        expect(conflicts.map((entry) => entry.kind)).toEqual([kind]);
        const next = resolve(mine, before.view, conflicts, "saved");
        expect(changesOf(next.items, next.view)).toEqual([]);
        expect(shape(next.items.lessons)).toEqual(shape(onPhone.lessons));
        expect(next.items.groups).toEqual(onPhone.groups);
      },
    );

    it("a saved change is undone: the same lessons are on their old days", async () => {
      const { token, before, mine } = await aScheduleChange();
      const changed = await save(token, { ...before, items: mine });
      expect(shape((await device(token)).items.lessons)).toEqual(
        shape(mine.lessons),
      );
      await save(token, { ...changed, items: before.items });
      const stored = (await device(token)).items;
      expect(shape(stored.lessons)).toEqual(shape(before.items.lessons));
      expect(stored.groups).toEqual(before.items.groups);
    });

    it("a saved removal is undone: the lessons come back with the same ids", async () => {
      const { token, before } = await aScheduleChange();
      const removed = await save(token, {
        ...before,
        items: {
          ...before.items,
          groups: before.items.groups.map((entry) => ({
            ...entry,
            usualTimes: {},
          })),
          lessons: before.items.lessons.slice(0, 1),
        },
      });
      expect((await device(token)).items.lessons).toHaveLength(1);
      await save(token, { ...removed, items: before.items });
      const stored = (await device(token)).items;
      expect(shape(stored.lessons)).toEqual(shape(before.items.lessons));
      expect(stored.groups).toEqual(before.items.groups);
    });

    it("two changes in one save: the Tuesdays go to Thursdays, and the Mondays to those Tuesdays", async () => {
      const { token, laptop } = await twoDevices((groupId) => [
        lesson(groupId, { localDate: "2027-06-21", chargedMonth: "2027-06" }),
        lesson(groupId, { localDate: "2027-06-22", chargedMonth: "2027-06" }),
      ]);
      const nextDay: Record<string, string> = {
        "2027-06-21": "2027-06-22",
        "2027-06-22": "2027-06-24",
      };
      const lessons = laptop.items.lessons.map((entry) => ({
        ...entry,
        localDate: nextDay[entry.localDate] ?? entry.localDate,
      }));
      await save(token, { ...laptop, items: { ...laptop.items, lessons } });
      expect(shape((await device(token)).items.lessons)).toEqual(
        shape(lessons),
      );
    });
  });
});
