import { withSigns, type GroupSign } from "../../shared/planner/group-signs.ts";
import {
  CHANGES_MAX_BYTES,
  CHANGES_MAX_ITEMS,
  sameValue,
  type Change,
  type ChangesAnswer,
  type ChangesRequest,
  type Conflict,
  type ConflictAnswer,
  type KnownLesson,
  type ReplaceRequest,
} from "../../shared/planner/changes.ts";
import {
  DEFAULT_CURRENCY,
  type GroupItem,
  type LessonItem,
  type Planner,
  type Settings,
  type Versioned,
} from "../../shared/planner/types";
import {
  scheduleChangeOf,
  withoutDropped,
  withoutFollowed,
  withoutZone,
  withUsualTimesOf,
} from "./use-saved";

/**
 * The pure half of saving the planner (batch 8.5): what to send, how to split
 * it, what an answer means, and when to load again. The design and the
 * decision tables are on docs/plan/p8-05-browser-side-of-saving.md.
 *
 * **Switched on in batch 8.6b**: the store (`store.ts`) and the save loop
 * (`planner-save-loop.ts`) use it (`planner-switched-off.test.ts`, C13).
 *
 * Every function is a plain function of its arguments: no `fetch`, no clock,
 * no `document`. The caller passes the time a tab was hidden and whether it
 * has unsent edits. So the same functions run in the component tests and
 * against the real server (`api/planner-sync.test.ts`).
 *
 * **Two pictures of the planner.** `PlannerItems` is what the screen holds.
 * `SavedView` is the last version of each item that the server gave. What
 * differs between them is what is waiting to be sent, worked out from the
 * state and never kept in a flag (the fix of DEF-043, used from 8.6 on).
 */

/** What the screen holds. */
export type PlannerItems = {
  timeZone: string;
  groups: GroupItem[];
  lessons: LessonItem[];
  settings: Settings;
  template: string | null;
};

/** The last version of each item that the server gave. */
export type SavedView = {
  /**
   * The last replacement the server knew when it gave these items (batch
   * 8.6c, DEF-059). It is part of the view, so it can only change together
   * with the ids it belongs to: a load, or this tab's own replacement.
   */
  replacedRevision: number;
  timeZone: Versioned<string>;
  groups: Versioned<GroupItem>[];
  lessons: Versioned<LessonItem>[];
  settings: Versioned<Settings> | null;
  template: Versioned<string | null> | null;
};

export type RequestLimits = { maxItems: number; maxBytes: number };

export type Choice = "mine" | "saved";

export type SyncPhase = "current" | "behind" | "behind-with-edits";

/**
 * `base`: the revision of the last complete load plus this tab's own saves
 * that wrote; `PUT` sends it. `seen`: the newest revision any answer showed.
 */
export type RevisionState = { phase: SyncPhase; base: number; seen: number };

export type RevisionEvent =
  | { type: "loaded"; revision: number }
  | { type: "answered"; revision: number; written: boolean; unsaved: boolean }
  | { type: "conflicted"; revision: number | null }
  | { type: "visible"; hiddenMs: number; unsaved: boolean }
  | { type: "edited" }
  | { type: "sent" };

/** A tab hidden longer than this loads the planner again (the design). */
export const STALE_AFTER_MS = 60_000;

const DEFAULT_SETTINGS: Settings = { defaultCurrency: DEFAULT_CURRENCY };

// --- The two pictures -------------------------------------------------------

/** The view of an opened planner (its revision is the state machine's). */
export const viewOf = (planner: Planner): SavedView => ({
  replacedRevision: planner.replacedRevision,
  timeZone: planner.timeZone,
  groups: planner.groups,
  lessons: planner.lessons,
  settings: planner.settings,
  template: planner.template,
});

/**
 * The screen as the view shows it. No settings row means the default
 * currency, and no template row means the default template (`null`), as the
 * documents API has always read them.
 */
export const itemsOf = (view: SavedView): PlannerItems => ({
  timeZone: view.timeZone.value,
  groups: view.groups.map((item) => item.value),
  lessons: view.lessons.map((item) => item.value),
  settings: view.settings?.value ?? DEFAULT_SETTINGS,
  template: view.template?.value ?? null,
});

/**
 * The whole screen as the body of `PUT`, on the tab's `base` revision and the
 * replacement its view is from.
 */
export const replaceRequestOf = (
  items: PlannerItems,
  revision: number,
  view?: SavedView,
): ReplaceRequest => ({
  revision,
  ...(view === undefined ? {} : { replacedRevision: view.replacedRevision }),
  ...items,
});

// --- Which items changed ----------------------------------------------------

const byId = <T extends { id: string }>(
  list: readonly Versioned<T>[],
): Map<string, Versioned<T>> =>
  new Map(list.map((item) => [item.value.id, item]));

/** One kind of listed item: new, changed and removed, in screen order. */
const listChanges = <T extends { id: string }>(
  kind: "group" | "lesson",
  items: readonly T[],
  saved: readonly Versioned<T>[],
  removal: (item: Versioned<T>) => Change | null,
): Change[] => {
  const stored = byId(saved);
  const here = new Set(items.map((item) => item.id));
  const sent: Change[] = [];
  for (const item of items) {
    const was = stored.get(item.id);
    if (was === undefined) {
      sent.push({ kind, id: item.id, base: null, value: item });
    } else if (!sameValue(was.value, item)) {
      sent.push({ kind, id: item.id, base: was.updatedAt, value: item });
    }
  }
  for (const item of saved) {
    if (here.has(item.value.id)) continue;
    const change = removal(item);
    if (change !== null) sent.push(change);
  }
  return sent;
};

/** A single item (settings, template, time zone), when it changed. */
const singleChange = (
  kind: "settings" | "template" | "timeZone",
  value: unknown,
  saved: Versioned<unknown> | null,
  missing: unknown,
): Change[] =>
  sameValue(value, saved === null ? missing : saved.value)
    ? []
    : [{ kind, id: kind, base: saved?.updatedAt ?? null, value }];

/**
 * Every item that differs from the view, as the changes to send: groups,
 * then the settings, template and time zone, then lessons. Values are
 * compared with `sameValue`, the server's own "already saved" rule.
 *
 * **A removed group is one deletion with the lessons it knows** (the fifth
 * case of "Two devices"), each at the version the view holds. Its lessons
 * are not deleted one by one: the server deletes them with the group, and a
 * lesson the view does not know makes the deletion a conflict.
 */
export const changesOf = (items: PlannerItems, view: SavedView): Change[] => {
  const kept = new Set(items.groups.map((group) => group.id));
  const knownOf = (groupId: string): KnownLesson[] =>
    view.lessons
      .filter((lesson) => lesson.value.groupId === groupId)
      .map((lesson) => ({ id: lesson.value.id, base: lesson.updatedAt }));
  return [
    ...listChanges("group", items.groups, view.groups, (group) => ({
      kind: "group",
      id: group.value.id,
      base: group.updatedAt,
      deleted: true,
      lessons: knownOf(group.value.id),
    })),
    ...singleChange(
      "settings",
      items.settings,
      view.settings,
      DEFAULT_SETTINGS,
    ),
    ...singleChange("template", items.template, view.template, null),
    ...singleChange("timeZone", items.timeZone, view.timeZone, null),
    ...listChanges("lesson", items.lessons, view.lessons, (lesson) =>
      kept.has(lesson.value.groupId)
        ? {
            kind: "lesson",
            id: lesson.value.id,
            base: lesson.updatedAt,
            deleted: true,
          }
        : null,
    ),
  ];
};

/** Is anything waiting to be sent? Worked out from the state (DEF-043). */
export const hasUnsaved = (items: PlannerItems, view: SavedView): boolean =>
  changesOf(items, view).length > 0;

// --- Splitting a save -------------------------------------------------------

const encoder = new TextEncoder();

/** The bytes of a request's JSON body, as the server's limit counts them. */
export const bytesOf = (request: ChangesRequest): number =>
  encoder.encode(JSON.stringify(request)).length;

const ACTIVE = new Set(["planned", "completed"]);

/**
 * What a lesson change touches: its id, the lessons it moves to (before and
 * after), and the group and day it holds while active (before and after).
 * Two changes that share one of these must be decided together by the
 * server, which checks the final state of each request.
 */
const touchedBy = (
  change: Change,
  saved: Map<string, Versioned<LessonItem>>,
): string[] => {
  const keys = [`id:${change.id}`];
  const before = saved.get(change.id)?.value;
  const after = "value" in change ? (change.value as LessonItem) : undefined;
  for (const lesson of [before, after]) {
    if (lesson === undefined) continue;
    if (lesson.movedTo !== null) keys.push(`id:${lesson.movedTo}`);
    if (ACTIVE.has(lesson.status)) {
      keys.push(`day:${lesson.groupId}/${lesson.localDate}`);
    }
  }
  return keys;
};

/**
 * The changes in units that must travel in one request. Groups and the
 * single items each make a unit of their own and come first, so a lesson
 * never arrives before its new group. Lesson changes that share an id, a
 * move target, or an active group and day are one unit (union-find), in the
 * order of their first change.
 */
const unitsOf = (changes: readonly Change[], view: SavedView): Change[][] => {
  const saved = byId(view.lessons);
  const lessons = changes.filter((change) => change.kind === "lesson");
  const parent = lessons.map((_, index) => index);
  const root = (index: number): number => {
    let at = index;
    while (parent[at] !== at) at = parent[at] ?? at;
    parent[index] = at;
    return at;
  };
  const owner = new Map<string, number>();
  lessons.forEach((change, index) => {
    for (const key of touchedBy(change, saved)) {
      const other = owner.get(key);
      if (other === undefined) owner.set(key, index);
      else parent[root(index)] = root(other);
    }
  });
  const byRoot = new Map<number, Change[]>();
  lessons.forEach((change, index) => {
    const top = root(index);
    byRoot.set(top, [...(byRoot.get(top) ?? []), change]);
  });
  return [
    ...changes
      .filter((change) => change.kind !== "lesson")
      .map((change) => [change]),
    ...byRoot.values(),
  ];
};

/**
 * A save split into requests of at most `maxItems` changes and `maxBytes`
 * bytes (500 and 256 KB), each complete in itself (the design, "Limits").
 * Units are packed in order; a request is sent only after the one before it
 * was saved. A unit larger than one request is sent alone and never broken:
 * the server then answers `413`, which is better than a half-saved move.
 *
 * Every request names the replacement the view is from (DEF-059), so another
 * device's replacement between two requests stops the second one.
 */
export const requestsOf = (
  changes: Change[],
  view: SavedView,
  limits: RequestLimits = {
    maxItems: CHANGES_MAX_ITEMS,
    maxBytes: CHANGES_MAX_BYTES,
  },
): ChangesRequest[] => {
  const { replacedRevision } = view;
  // Everything but the changes, and one comma between two changes.
  const frame = bytesOf({ changes: [], replacedRevision });
  const requests: ChangesRequest[] = [];
  let current: Change[] = [];
  let bytes = frame;
  for (const unit of unitsOf(changes, view)) {
    const unitBytes = unit.reduce(
      (sum, change) => sum + encoder.encode(JSON.stringify(change)).length + 1,
      0,
    );
    const fits =
      current.length + unit.length <= limits.maxItems &&
      bytes + unitBytes - (current.length === 0 ? 1 : 0) <= limits.maxBytes;
    if (!fits && current.length > 0) {
      requests.push({ changes: current, replacedRevision });
      current = [];
      bytes = frame;
    }
    bytes += unitBytes - (current.length === 0 ? 1 : 0);
    current = [...current, ...unit];
  }
  if (current.length > 0) requests.push({ changes: current, replacedRevision });
  return requests;
};

// --- What an answer means ---------------------------------------------------

/** The view after a saved answer: each item at the version the server gave. */
export const afterSave = (
  view: SavedView,
  sent: Change[],
  answer: ChangesAnswer,
): SavedView => {
  let next = view;
  for (const entry of answer.saved) {
    const change = sent.find(
      (item) => item.kind === entry.kind && item.id === entry.id,
    );
    if (change === undefined) continue;
    next =
      "deleted" in change || entry.updatedAt === null
        ? withoutItem(next, change.kind, change.id)
        : withItem(next, change.kind, {
            value: change.value,
            updatedAt: entry.updatedAt,
          });
  }
  return next;
};

/** An item put into the view, in its place or at the end. */
const withItem = (
  view: SavedView,
  kind: Change["kind"],
  item: Versioned<unknown>,
): SavedView => {
  const replace = <T extends { id: string }>(list: Versioned<T>[]) => {
    const value = item.value as T;
    const at = list.findIndex((entry) => entry.value.id === value.id);
    const next = { value, updatedAt: item.updatedAt };
    return at === -1
      ? [...list, next]
      : list.map((entry, index) => (index === at ? next : entry));
  };
  switch (kind) {
    case "group":
      return { ...view, groups: replace(view.groups) };
    case "lesson":
      return { ...view, lessons: replace(view.lessons) };
    case "settings":
      return { ...view, settings: item as Versioned<Settings> };
    case "template":
      return { ...view, template: item as Versioned<string | null> };
    case "timeZone":
      return { ...view, timeZone: item as Versioned<string> };
  }
};

/** An item taken out of the view; a group goes with its lessons. */
const withoutItem = (
  view: SavedView,
  kind: Change["kind"],
  id: string,
): SavedView => {
  if (kind === "group") {
    return {
      ...view,
      groups: view.groups.filter((group) => group.value.id !== id),
      lessons: view.lessons.filter((lesson) => lesson.value.groupId !== id),
    };
  }
  if (kind === "lesson") {
    return {
      ...view,
      lessons: view.lessons.filter((lesson) => lesson.value.id !== id),
    };
  }
  // The settings or the template: no row on the server. The time zone is
  // never deleted.
  if (kind === "settings") return { ...view, settings: null };
  if (kind === "template") return { ...view, template: null };
  return view;
};

/**
 * Does this `409` need her choice? Conflicts do. An answer with no conflicts
 * and an `error` (not opened yet, an old revision, a rule of the database) is
 * a reload, not a dialog. A `replaced` answer has its own dialog, with no
 * choice in it; the loop asks for that one first.
 */
export const needsDialog = (answer: ConflictAnswer): boolean =>
  answer.conflicts.length > 0;

/** A group without its sign. */
const unsigned = (group: GroupItem): GroupItem => {
  const bare = { ...group };
  delete bare.color;
  delete bare.letters;
  return bare;
};

/** The signs that a screen works out for the groups of a view (batch 10.4). */
const signsOf = (view: SavedView): Map<string, GroupSign> =>
  new Map(
    withSigns(view.groups.map(({ value }) => value)).map((group) => [
      group.id,
      group,
    ]),
  );

/** Is the sign that the app gave the only thing that is new in this group? */
const isOnlySigned = (
  mine: GroupItem | undefined,
  was: GroupItem,
  given: GroupSign | undefined,
): boolean =>
  mine !== undefined &&
  sameValue(unsigned(mine), unsigned(was)) &&
  (mine.letters === was.letters || mine.letters === given?.letters);

/** Does a lesson of this group on the screen differ from the saved ones? */
const hasOwnLessons = (
  items: PlannerItems,
  view: SavedView,
  groupId: string,
): boolean => {
  const saved = savedLessons(view);
  return items.lessons.some(
    (lesson) =>
      lesson.groupId === groupId &&
      !sameValue(lesson, saved.get(lesson.id) ?? null),
  );
};

/**
 * The conflicts that need her choice, and the view without the others. The first
 * edit gives every group its colour and letters (batch 10.4), so a group can
 * stand against another device with nothing to choose:
 *
 * - **there only the sign is new.** Her change goes on, on the new version;
 * - **here only the sign is new.** Their change stays, also when they deleted the
 *   group. Without this rule she was asked about a group that she did not touch.
 *
 * `withStoredSigns` makes the screen that fits.
 */
export const withoutNewSigns = (
  view: SavedView,
  conflicts: Conflict[],
  items: PlannerItems,
): { view: SavedView; conflicts: Conflict[] } => {
  const known = byId(view.groups);
  const given = signsOf(view);
  const needsNoChoice = (conflict: Conflict): boolean => {
    if (conflict.kind !== "group") return false;
    const was = known.get(conflict.id)?.value;
    if (was === undefined) return false;
    const isMineOnlySigned = isOnlySigned(
      items.groups.find(({ id }) => id === conflict.id),
      was,
      given.get(conflict.id),
    );
    if (conflict.reason === "deleted") {
      return isMineOnlySigned && !hasOwnLessons(items, view, conflict.id);
    }
    if (conflict.reason !== "newer" || conflict.current === null) return false;
    const now = conflict.current.value as GroupItem;
    const { color = now.color, letters = now.letters } = was;
    return isMineOnlySigned || sameValue({ ...was, color, letters }, now);
  };
  return {
    view: conflicts
      .filter(needsNoChoice)
      .reduce(
        (next, conflict) =>
          conflict.reason === "newer" && conflict.current !== null
            ? withItem(next, conflict.kind, conflict.current)
            : withoutItem(next, conflict.kind, conflict.id),
        view,
      ),
    conflicts: conflicts.filter((conflict) => !needsNoChoice(conflict)),
  };
};

/**
 * The screen after `withoutNewSigns`. What she changed stays, field by field, and
 * everything else is the stored value: she can have gone on while the answer was
 * on its way. A group keeps its sign for life (DM-46), so the stored one stays,
 * and not the one that this tab worked out; letters that she typed are her edit.
 */
export const withStoredSigns = (
  items: PlannerItems,
  before: SavedView,
  after: SavedView,
): PlannerItems => {
  const was = byId(before.groups);
  const stored = byId(after.groups);
  const given = signsOf(before);
  const isGone = (group: GroupItem): boolean => {
    const old = was.get(group.id)?.value;
    return (
      old !== undefined &&
      !stored.has(group.id) &&
      isOnlySigned(group, old, given.get(group.id)) &&
      !hasOwnLessons(items, before, group.id)
    );
  };
  return items.groups
    .filter(isGone)
    .reduce((next, { id }) => hidden(next, id), {
      ...items,
      groups: items.groups.map((group) => {
        const old = was.get(group.id)?.value;
        const now = stored.get(group.id)?.value;
        if (old === undefined || now === undefined || now === old) return group;
        const hers = Object.fromEntries(
          Object.entries(unsigned(group)).filter(
            ([field, value]) =>
              !sameValue(value, old[field as keyof GroupItem]),
          ),
        );
        const typed =
          group.letters !== old.letters &&
          group.letters !== given.get(group.id)?.letters;
        const color = now.color ?? group.color;
        const letters = typed ? group.letters : (now.letters ?? group.letters);
        return {
          ...unsigned(now),
          ...hers,
          ...(color === undefined ? {} : { color }),
          ...(letters === undefined ? {} : { letters }),
        };
      }),
    });
};

// --- Keep mine or use the saved one -----------------------------------------

type Pictures = { items: PlannerItems; view: SavedView };

/** The screen with a group and lessons put back, each in place or at the end. */
const shown = (
  items: PlannerItems,
  groups: GroupItem[],
  lessons: LessonItem[],
): PlannerItems => {
  const put = <T extends { id: string }>(list: T[], more: T[]): T[] => {
    const next = [...list];
    for (const item of more) {
      const at = next.findIndex((entry) => entry.id === item.id);
      if (at === -1) next.push(item);
      else next[at] = item;
    }
    return next;
  };
  return {
    ...items,
    groups: put(items.groups, groups),
    lessons: put(items.lessons, lessons),
  };
};

/** The screen without a group and its lessons. */
const hidden = (items: PlannerItems, groupId: string): PlannerItems => ({
  ...items,
  groups: items.groups.filter((group) => group.id !== groupId),
  lessons: items.lessons.filter((lesson) => lesson.groupId !== groupId),
});

const lessonsOfGroup = (view: SavedView, groupId: string): LessonItem[] =>
  view.lessons
    .filter((lesson) => lesson.value.groupId === groupId)
    .map((lesson) => lesson.value);

/** The saved value of each lesson, by its id. */
const savedLessons = (view: SavedView): Map<string, LessonItem> =>
  new Map(view.lessons.map((lesson) => [lesson.value.id, lesson.value]));

/**
 * The screen with the saved version of a group. Her dropped change of a usual
 * time or length goes from the lessons too (DEF-071). A group she deleted
 * comes back with the lessons the view holds.
 */
const withSavedGroup = (
  items: PlannerItems,
  view: SavedView,
  group: GroupItem,
): PlannerItems => {
  const mine = items.groups.find((item) => item.id === group.id);
  if (mine === undefined) {
    return shown(items, [group], lessonsOfGroup(view, group.id));
  }
  const was = byId(view.groups).get(group.id)?.value;
  return {
    ...shown(items, [group], []),
    lessons:
      was === undefined
        ? items.lessons
        : withoutFollowed(items.lessons, savedLessons(view), was, mine, group),
  };
};

/**
 * The screen without an item that the server no longer holds. A lesson is
 * taken off by `resolve`, with what hangs on it.
 */
const withoutOnScreen = (
  items: PlannerItems,
  conflict: Conflict,
): PlannerItems => {
  switch (conflict.kind) {
    case "group":
      return hidden(items, conflict.id);
    // No row means the default, as `itemsOf` reads it.
    case "settings":
      return { ...items, settings: DEFAULT_SETTINGS };
    case "template":
      return { ...items, template: null };
    case "lesson":
    case "timeZone":
      return items;
  }
};

/** Is this lesson on the screen, and does the server hold it already? */
const isSavedLesson = (
  items: PlannerItems,
  view: SavedView,
  id: string,
): boolean =>
  items.lessons.some((lesson) => lesson.id === id) &&
  savedLessons(view).has(id);

/**
 * Does this saved lesson have another day on the screen, or none? Then the other
 * device gave it the day that it has now. **No screen of today makes such a
 * state.** A lesson that is on the screen on the same day is a different case:
 * an answer before this one put it there (`api/planner-sync.test.ts`, "a date is
 * unticked and ticked again").
 */
const standsElsewhere = (items: PlannerItems, saved: LessonItem): boolean => {
  const mine = items.lessons.find((lesson) => lesson.id === saved.id);
  return (
    mine !== undefined &&
    (mine.localDate !== saved.localDate || !ACTIVE.has(mine.status))
  );
};

/**
 * One conflict answered; the decision table on the batch page. For "use the
 * saved one" on a lesson only the view changes here: `resolve` puts back the
 * lessons of the whole answer at once.
 */
const resolveOne = (
  { items, view }: Pictures,
  conflict: Conflict,
  choice: Choice,
): Pictures => {
  const mine = choice === "mine";
  switch (conflict.reason) {
    case "newer": {
      const current = conflict.current;
      if (current === null) return { items, view };
      const nextView = withItem(view, conflict.kind, current);
      if (mine) return { items, view: nextView };
      if (conflict.kind === "lesson") return { items, view: nextView };
      if (conflict.kind === "group") {
        const group = current.value as GroupItem;
        return { items: withSavedGroup(items, view, group), view: nextView };
      }
      if (conflict.kind === "timeZone") {
        const timeZone = current.value as string;
        const lessons = withoutZone(
          items.lessons,
          savedLessons(view),
          timeZone,
        );
        return { items: { ...items, timeZone, lessons }, view: nextView };
      }
      return {
        items: { ...items, [conflict.kind]: current.value },
        view: nextView,
      };
    }
    case "deleted": {
      const nextView = withoutItem(view, conflict.kind, conflict.id);
      if (mine) return { items, view: nextView };
      return { items: withoutOnScreen(items, conflict), view: nextView };
    }
    case "day-taken": {
      const holder = conflict.current as Versioned<LessonItem> | null;
      if (holder === null) return { items, view };
      const nextView = withItem(view, "lesson", holder);
      if (
        !mine ||
        isSavedLesson(items, view, conflict.id) ||
        standsElsewhere(items, holder.value)
      ) {
        // "Use the saved one", or `goingBack`: `resolve` puts back the lessons
        // of the whole answer at once. Or my new lesson is on the day of a lesson
        // that the other device moved there: my version of that one replaces
        // theirs, so both stay.
        return { items, view: nextView };
      }
      const myLesson = items.lessons.find((l) => l.id === conflict.id);
      const others = items.lessons.filter((l) => l.id !== conflict.id);
      if (myLesson) {
        // My lesson was never saved: the saved one takes its values and keeps
        // its own id; a move to my lesson now points to it.
        const taken = { ...myLesson, id: holder.value.id };
        return {
          items: {
            ...items,
            lessons: others
              .filter((l) => l.id !== holder.value.id)
              .map((l) =>
                l.movedTo === conflict.id ? { ...l, movedTo: taken.id } : l,
              )
              .concat(taken),
          },
          view: nextView,
        };
      }
      // She took her lesson off while the save was out, so there is nothing of
      // hers to keep: theirs is shown, or the next save would delete it.
      const stored = savedLessons(view).get(conflict.id);
      const back = stored ? [stored, holder.value] : [holder.value];
      return { items: shown(items, [], back), view: nextView };
    }
    case "group-deleted": {
      const groupId = items.lessons.find((l) => l.id === conflict.id)?.groupId;
      if (groupId === undefined) return { items, view };
      const nextView = withoutItem(view, "group", groupId);
      return {
        items: mine ? items : hidden(items, groupId),
        view: nextView,
      };
    }
    case "lessons-changed": {
      const nextView = withItem(
        {
          ...view,
          lessons: view.lessons
            .filter((lesson) => lesson.value.groupId !== conflict.id)
            .concat(conflict.lessons),
        },
        "group",
        conflict.current,
      );
      if (mine) return { items, view: nextView };
      return {
        items: shown(
          hidden(items, conflict.id),
          [conflict.current.value],
          conflict.lessons.map((lesson) => lesson.value),
        ),
        view: nextView,
      };
    }
  }
};

/** The lessons whose unsaved change "use the saved one" drops. */
const droppedBy = (conflict: Conflict): string[] => {
  if (conflict.kind !== "lesson") return [];
  switch (conflict.reason) {
    case "newer":
    case "deleted":
      return [conflict.id];
    case "day-taken": {
      const holder = conflict.current?.value as LessonItem | undefined;
      return holder === undefined ? [] : [conflict.id, holder.id];
    }
    case "group-deleted":
      return [];
  }
};

/**
 * The lessons that go back although she keeps her screen (batch 8.12): her
 * lesson is saved, and another one took the day she gave it. If that one took
 * her values, as it does for a new lesson of hers, two paid lessons would become
 * one. So hers goes back to what is saved, and both stay (the owner, 2027-01-02:
 * "Hers stays on its old day").
 */
const goingBack = ({ items, view }: Pictures, conflict: Conflict): string[] =>
  conflict.reason === "day-taken" && isSavedLesson(items, view, conflict.id)
    ? droppedBy(conflict)
    : [];

/**
 * The rest of each schedule change that "use the saved one" drops (batch 8.12):
 * its other lessons, and the groups with the usual times of before. It is
 * dropped when one of its lessons is in conflict, or when the group is and the
 * change reached its usual times. The saved version of a group in conflict is
 * put on the screen by `resolveOne`.
 */
const wholeScheduleChanges = (
  { items, view }: Pictures,
  conflicts: readonly Conflict[],
  dropped: readonly string[],
): { lessons: string[]; groups: Map<string, GroupItem> } => {
  const saved = savedLessons(view);
  const lessons: string[] = [];
  const groups = new Map<string, GroupItem>();
  for (const { value: was } of view.groups) {
    const mine = items.groups.find((group) => group.id === was.id);
    if (mine === undefined) continue;
    const change = scheduleChangeOf(items.lessons, saved, was, mine);
    const usualChanged = change.weekdays.some(
      (day) => was.usualTimes[day] !== mine.usualTimes[day],
    );
    const groupInConflict = conflicts.some(
      ({ kind, id }) => kind === "group" && id === was.id,
    );
    const isDropped =
      (groupInConflict && usualChanged) ||
      [...change.lessons, ...change.targets].some((id) => dropped.includes(id));
    if (!isDropped) continue;
    lessons.push(...change.lessons);
    if (!groupInConflict && usualChanged) {
      groups.set(was.id, withUsualTimesOf(mine, was, change.weekdays));
    }
  }
  return { lessons, groups };
};

/**
 * Her answer to a `409`, the same choice for every conflict of the answer
 * (the design). The result is what to show and what the server holds; the
 * next `changesOf` is what to send: for "keep mine" her version on the
 * stored one, for "use the saved one" nothing of those items.
 *
 * "Use the saved one" drops the whole edit that a lesson in conflict was part
 * of, not only that lesson (batch 8.8a, `use-saved.ts`). That is done after
 * every conflict of the answer, when the view holds all that the server said.
 * "Keep mine" puts a saved lesson back only when its new day is taken.
 */
export const resolve = (
  items: PlannerItems,
  view: SavedView,
  conflicts: Conflict[],
  choice: Choice,
): Pictures => {
  const before: Pictures = { items, view };
  const answered = conflicts.reduce<Pictures>(
    (pictures, conflict) => resolveOne(pictures, conflict, choice),
    before,
  );
  const named = conflicts.flatMap((conflict) =>
    choice === "saved" ? droppedBy(conflict) : goingBack(before, conflict),
  );
  const whole =
    choice === "saved"
      ? wholeScheduleChanges(before, conflicts, named)
      : { lessons: [], groups: new Map<string, GroupItem>() };
  const dropped = [...named, ...whole.lessons];
  if (dropped.length === 0) return answered;
  return {
    ...answered,
    items: {
      ...answered.items,
      groups:
        whole.groups.size === 0
          ? answered.items.groups
          : answered.items.groups.map(
              (group) => whole.groups.get(group.id) ?? group,
            ),
      lessons: withoutDropped(
        answered.items.lessons,
        savedLessons(answered.view),
        dropped,
      ),
    },
  };
};

// --- The revision rule ------------------------------------------------------

export const startRevision = (revision: number): RevisionState => ({
  phase: "current",
  base: revision,
  seen: revision,
});

/**
 * The revision rule as a state machine (the batch page has its table).
 *
 * An answer **fits** when the tab is current and its revision is `base + 1`
 * for a request that wrote, or `base` for one that wrote nothing (the
 * server's `written`). Any other answer means another device saved: the tab
 * is then behind, and stays behind until it loads. A retry after a lost
 * answer writes nothing at `base + 1`, so it loads once too: the tab cannot
 * tell its own lost save from another device's, and a load is safe. Behind with unsent edits waits
 * for them; behind with nothing unsent loads at once (`mustLoad`). `base`
 * moves only with a fitting answer or a load, so a replacement from a tab
 * that is behind always meets `409`.
 */
export const nextRevision = (
  state: RevisionState,
  event: RevisionEvent,
): RevisionState => {
  if (event.type === "loaded") return startRevision(event.revision);
  const behindNow = state.phase !== "current";
  const phase = (behind: boolean, unsaved: boolean): SyncPhase =>
    !behind ? "current" : unsaved ? "behind-with-edits" : "behind";
  switch (event.type) {
    case "answered": {
      const fits =
        !behindNow && event.revision === state.base + (event.written ? 1 : 0);
      if (fits) return startRevision(event.revision);
      return {
        phase: phase(true, event.unsaved),
        base: state.base,
        seen: Math.max(state.seen, event.revision),
      };
    }
    case "conflicted":
      return {
        phase: "behind-with-edits",
        base: state.base,
        seen: Math.max(state.seen, event.revision ?? state.seen),
      };
    case "visible":
      return {
        ...state,
        phase: phase(
          behindNow || event.hiddenMs > STALE_AFTER_MS,
          event.unsaved,
        ),
      };
    case "edited":
      return { ...state, phase: phase(behindNow, true) };
    case "sent":
      return { ...state, phase: phase(behindNow, false) };
  }
};

/** Load the planner now: another device saved, and nothing is unsent. */
export const mustLoad = (state: RevisionState): boolean =>
  state.phase === "behind";
