import type { Conflict } from "../../shared/planner/changes.ts";
import { withSignsOfBefore } from "../../shared/planner/group-signs.ts";
import type { Planner } from "../../shared/planner/types";
import { screenGroupsOf, type ScreenGroup } from "./planner-screen";
import {
  hasUnsaved,
  itemsOf,
  viewOf,
  withStoredSigns,
  type PlannerItems,
  type SavedView,
} from "./planner-sync";

/**
 * The planner's state, as a reducer (batch 8.6b; batch 2b.10 made the first
 * one).
 *
 * React's own tools, not a state library: .claude/context/state-management.md
 * records the choice and the triggers that would change it. A `useReducer`
 * reducer has the shape of a Redux Toolkit slice reducer, so this file would
 * port almost as it is. **Nothing here touches the network or React**, so
 * every transition is a unit test.
 *
 * **Two pictures of the planner** (batch 8.5, `planner-sync.ts`):
 *
 * - `items`: what the screen holds, her edits included;
 * - `view`: the last version of each item that the server gave.
 *
 * What is waiting to be sent is the difference of the two, worked out when it
 * is needed (`isUnsaved`), never kept in a flag. So the render that shows an
 * edit also shows that it is not saved yet: the fix of DEF-043.
 *
 * The screens keep the old group shape: `groups` is made from the items by
 * `screenGroupsOf` whenever the items change (`planner-screen.ts`).
 *
 * **A replacement** (a restore, an import, an undo, Clear All) is sent whole,
 * with `PUT /api/planner`, even when it differs from nothing. `replace.wanted`
 * counts the replacements asked for, `replace.saved` the last one the server
 * answered (or that a load made pointless); one is unsaved while they differ.
 */

/**
 * Where saving stands.
 *
 * - `off`: nothing has been sent since the planner opened.
 * - `saving`: an edit waits or a request is out.
 * - `saved`: the server took everything that was sent.
 * - `retrying`: the last save failed; the edit is kept (and sent again,
 *   unless it was refused).
 * - `conflict`: the server holds something newer; she chooses.
 */
export type SyncStatus = "off" | "saving" | "saved" | "retrying" | "conflict";

/**
 * Why the last save failed.
 *
 * - `network`: no answer, or a server error. Retried on a timer.
 * - `sign-in`: the token was refused twice. Retried; she is asked to sign in.
 * - `refused`: the server refused the request (`400`, `413`, a rule of the
 *   database). Not retried on a timer, since the same request would be
 *   refused again; the next edit sends again.
 */
export type SyncProblem =
  | { kind: "network" }
  | { kind: "sign-in" }
  | { kind: "refused"; message: string }
  /**
   * The planner is closed (`503`): the owner took it back to the old
   * version (the return runbook sets `locked`). Retried on a timer; she is
   * told to stop editing and reload later (final review of 8.6b, finding 8).
   */
  | { kind: "closed" };

/**
 * An open conflict:
 *
 * - `items`: the server holds items in another version; she chooses once for
 *   all of them;
 * - `replaced`: **her** replacement met a newer revision; nothing was
 *   replaced, and she reloads;
 * - `replaced-elsewhere` (batch 8.6c, DEF-059): **another device** replaced
 *   the whole planner, so her unsent changes have nothing left to change;
 *   she reloads, and they are lost.
 */
export type SyncConflict =
  | { kind: "items"; conflicts: Conflict[] }
  | { kind: "replaced" }
  | { kind: "replaced-elsewhere" };

export type SyncState = {
  status: SyncStatus;
  /** The newest version the server gave for anything. */
  savedAt: string | null;
  conflict: SyncConflict | null;
  /** Kept from a failure until a save succeeds. */
  problem: SyncProblem | null;
};

export type PlannerState = {
  items: PlannerItems;
  view: SavedView;
  /** The items as the screens show them, with each group's id. */
  groups: ScreenGroup[];
  replace: { wanted: number; saved: number };
  sync: SyncState;
  /**
   * How many loads that brought another device's changes this tab has taken
   * (batch 8.6c, DEF-062). The Undo of an import ends when it changes.
   */
  elsewhere: number;
};

export type Action =
  /** An edit on screen: sent as changes. */
  | { type: "items/edit"; items: PlannerItems }
  /** A restore, an import, an undo or Clear All: sent whole, with `PUT`. */
  | { type: "items/replace"; items: PlannerItems }
  /**
   * The actions of the save loop (`planner-save-loop.ts`). Only the loop
   * sends them.
   */
  | { type: "remote/saving" }
  /** Changes saved: the view after the answers, and the newest version. */
  | { type: "remote/saved"; at: string | null; view: SavedView }
  /** Replacements up to `upTo` saved: the view is the server's planner. */
  | {
      type: "remote/replaced";
      upTo: number;
      at: string | null;
      view: SavedView;
    }
  /**
   * The planner loaded again: the screen shows the server's planner (`items`,
   * made from `view` by the loop, so that the loop knows them by reference).
   * Ends replacements up to `upTo`. `basedOn` is the screen the load was
   * asked for: **when the items or the replacements changed since, the load
   * is ignored** (final review of 8.6b, finding 2), because an edit reached
   * the reducer before React drew it. `null` forces it (Reload).
   */
  | {
      type: "remote/loaded";
      upTo: number;
      view: SavedView;
      items: PlannerItems;
      basedOn: PlannerItems | null;
      /** The load brought another device's changes (DEF-062). */
      elsewhere: boolean;
    }
  /** A save found nothing left to send. */
  | { type: "remote/idle" }
  | { type: "remote/failed"; problem: SyncProblem }
  | { type: "remote/conflict"; conflict: SyncConflict }
  /** Another device gave groups their first sign: the stored ones stay. */
  | { type: "remote/signs"; before: SavedView; after: SavedView }
  /** Her choice: what the screen shows and what the server holds. */
  | { type: "remote/resolved"; items: PlannerItems; view: SavedView };

/**
 * The newest version of her data in a view, or `null` when it holds none.
 * The time zone is left out: the first `open` writes it, not her, and an
 * empty account must say that nothing is saved yet.
 */
export const newestOf = (view: SavedView): string | null =>
  [
    ...view.groups,
    ...view.lessons,
    ...(view.settings === null ? [] : [view.settings]),
    ...(view.template === null ? [] : [view.template]),
  ]
    .map((item) => item.updatedAt)
    .reduce<string | null>(
      (latest, at) =>
        latest === null || Date.parse(at) > Date.parse(latest) ? at : latest,
      null,
    );

/** Is anything on screen not saved yet? An edit, or a replacement. */
export const isUnsaved = (state: PlannerState): boolean =>
  state.replace.wanted !== state.replace.saved ||
  hasUnsaved(state.items, state.view);

/**
 * The items of an edit, with a colour and letters on every group (batch 10.4).
 * Here and not in each page that edits, so that no edit can forget it. An edit
 * that changes nothing gives back the same items and stays no edit.
 */
const signed = (state: PlannerState, items: PlannerItems): PlannerItems =>
  items === state.items
    ? items
    : {
        ...items,
        groups: withSignsOfBefore(state.items.groups, items.groups),
      };

/** The state with new items, and the screen's groups made from them. */
const withItems = (state: PlannerState, items: PlannerItems): PlannerState =>
  items === state.items
    ? state
    : { ...state, items, groups: screenGroupsOf(items) };

/**
 * The sync status machine (batch 6.2, test condition C3; the same table
 * since). An answer counts only while a request is out: `saved`, `failed`
 * and `conflict` move on from `saving` alone. `idle` settles `saving` or
 * `retrying` at `saved`. While a conflict is open, only `resolved` (or a
 * load, after the replacement's conflict) moves it.
 */
const syncReducer = (sync: SyncState, action: Action): SyncState => {
  switch (action.type) {
    case "remote/saving":
      return sync.status === "conflict" || sync.status === "saving"
        ? sync
        : { ...sync, status: "saving" };
    case "remote/saved":
    case "remote/replaced":
      return sync.status === "saving"
        ? {
            ...sync,
            status: "saved",
            savedAt: action.at ?? sync.savedAt,
            problem: null,
          }
        : sync;
    case "remote/idle":
      return sync.status === "saving" || sync.status === "retrying"
        ? { ...sync, status: "saved", problem: null }
        : sync;
    case "remote/failed":
      return sync.status === "saving"
        ? { ...sync, status: "retrying", problem: action.problem }
        : sync;
    case "remote/conflict":
      return sync.status === "saving"
        ? { ...sync, status: "conflict", conflict: action.conflict }
        : sync;
    case "remote/signs":
      return sync;
    case "remote/resolved":
      return sync.status === "conflict"
        ? { ...sync, status: "saved", conflict: null }
        : sync;
    case "remote/loaded":
      return {
        ...sync,
        status: sync.status === "off" ? "off" : "saved",
        savedAt: newestOf(action.view) ?? sync.savedAt,
        conflict: null,
        problem: null,
      };
    case "items/edit":
    case "items/replace":
      return sync;
  }
};

/** A load that an edit or a replacement made since has overtaken. */
const overtaken = (state: PlannerState, action: Action): boolean =>
  action.type === "remote/loaded" &&
  action.basedOn !== null &&
  (action.basedOn !== state.items || action.upTo !== state.replace.wanted);

export const plannerReducer = (
  state: PlannerState,
  action: Action,
): PlannerState => {
  if (overtaken(state, action)) return state;
  const sync = syncReducer(state.sync, action);
  const next = sync === state.sync ? state : { ...state, sync };
  switch (action.type) {
    case "items/edit":
      return withItems(next, signed(state, action.items));
    case "items/replace":
      return {
        ...withItems(next, signed(state, action.items)),
        replace: { ...state.replace, wanted: state.replace.wanted + 1 },
      };
    case "remote/saved":
      return { ...next, view: action.view };
    case "remote/replaced":
      return {
        ...next,
        view: action.view,
        replace: {
          ...state.replace,
          saved: Math.max(state.replace.saved, action.upTo),
        },
      };
    case "remote/loaded":
      return {
        ...withItems(next, action.items),
        view: action.view,
        elsewhere: state.elsewhere + (action.elsewhere ? 1 : 0),
        replace: {
          ...state.replace,
          saved: Math.max(state.replace.saved, action.upTo),
        },
      };
    case "remote/resolved":
      return { ...withItems(next, action.items), view: action.view };
    case "remote/signs":
      return {
        ...withItems(
          next,
          withStoredSigns(state.items, action.before, action.after),
        ),
        view: action.after,
      };
    case "remote/saving":
    case "remote/idle":
    case "remote/failed":
    case "remote/conflict":
      return next;
  }
};

/** The state on the first render: the planner `open` gave. */
export const initialState = (planner: Planner): PlannerState => {
  const view = viewOf(planner);
  const items = itemsOf(view);
  return {
    items,
    view,
    groups: screenGroupsOf(items),
    replace: { wanted: 0, saved: 0 },
    elsewhere: 0,
    sync: {
      status: "off",
      savedAt: newestOf(view),
      conflict: null,
      problem: null,
    },
  };
};
