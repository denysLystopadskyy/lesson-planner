import { CLOSED } from "../../shared/planner/messages.ts";
import type { ActionDispatch } from "react";
import {
  ApiError,
  isRetryable,
  withToken,
  type GetToken,
} from "./documents-api";
import { openPlanner, replacePlanner, sendChanges } from "./planner-api";
import {
  afterSave,
  changesOf,
  hasUnsaved,
  itemsOf,
  mustLoad,
  needsDialog,
  nextRevision,
  replaceRequestOf,
  requestsOf,
  resolve,
  startRevision,
  viewOf,
  withoutNewSigns,
  withStoredSigns,
  type RevisionEvent,
  type RevisionState,
  type SavedView,
} from "./planner-sync";
import { retryDelayMs } from "./remote-sync";
import {
  newestOf,
  type Action,
  type PlannerState,
  type SyncConflict,
  type SyncProblem,
} from "./store";

/**
 * The save loop of the switched-on app (batch 8.6b), outside React.
 *
 * It keeps the rules of the loop of batch 6.2 (state-management.md): an edit
 * waits `DEBOUNCE_MS` for the next one; an edit made while a request is out
 * goes in the same run; a failure keeps the edit and is retried after
 * `retryDelayMs` and at once on `online`, except a refusal (`400`, `413`, a
 * rule of the database), which the same request would meet again and which
 * waits for the next edit; a `401` gets one fresh token (`withToken`); a
 * `409` with conflicts stops everything until she chooses; `beforeunload`
 * warns while anything is unsent.
 *
 * What it sends (the design, "How it is saved"):
 *
 * - **an edit**: the changed items (`changesOf`), split into requests
 *   (`requestsOf`), each sent after the one before was saved;
 * - **a replacement** (restore, import, undo, Clear All): the whole planner
 *   with `PUT`, on the revision of the last load plus the tab's own saves.
 *   An old revision is a `409` with no items: nothing was replaced, and she
 *   is asked to reload.
 *
 * **After another device's replacement** (batch 8.6c, DEF-059) an edit is a
 * `409` that says `replaced`. The items it changes are gone, or are others
 * under the same ids, so there is no choice to offer: she reloads.
 *
 * **The revision rule** (batch 8.5) decides when to load the planner again
 * (`open`): when another device saved and nothing is unsent, and when the tab
 * becomes visible after more than a minute with nothing unsent. A load whose
 * answer comes after a new edit is dropped: the edit is sent first, and the
 * tab loads after it.
 *
 * Its state (the view, the revision, the timers, whether a request is out)
 * must not cause renders, so it lives here; React reaches it through
 * `observe` (every drawn state), `start` and `stop`. **Trigger 2 of
 * state-management.md** asks whether saving needs middleware: it still does
 * not. Every decision reads the state after the reducer ran, and nothing
 * changes an action before the reducer sees it.
 */

/** How long an edit waits for the next one before it is sent. */
const DEBOUNCE_MS = 1000;

/** What a failed request means for the teacher. */
const problemOf = (error: unknown): SyncProblem => {
  if (error instanceof ApiError && error.status === 401) {
    return { kind: "sign-in" };
  }
  // A locked planner (the way back): retried, but she must hear why. The
  // platform answers 503 too, for an ordinary outage: only the lock's own
  // words mean "closed".
  if (
    error instanceof ApiError &&
    error.status === 503 &&
    error.message === CLOSED
  ) {
    return { kind: "closed" };
  }
  if (error instanceof ApiError && !isRetryable(error)) {
    return { kind: "refused", message: error.message };
  }
  return { kind: "network" };
};

/** The newest `updatedAt` among the saved entries of answers, or `null`. */
const newestSaved = (stamps: (string | null)[]): string | null =>
  stamps.reduce<string | null>(
    (latest, at) =>
      at !== null && (latest === null || Date.parse(at) > Date.parse(latest))
        ? at
        : latest,
    null,
  );

export type PlannerControls = {
  /** Her answer to a conflict of items: send her versions again. */
  keepMine: () => void;
  /** Her answer to a conflict of items: show what the server holds. */
  useSaved: () => void;
  /**
   * After a replacement, hers that met a newer revision or another device's:
   * show the saved planner. `null` when the load succeeded; else why it
   * failed, and the dialog stays.
   */
  reload: () => Promise<SyncProblem | null>;
  /**
   * An editor (a group dialog, the template editor) holds a copy of what it
   * edits. While it is open no load runs (final review of 8.6b, finding 1):
   * Done must meet the versions its copy was made from, so a change made on
   * another device meanwhile is a conflict, never a silent overwrite.
   */
  setEditing: (editing: boolean) => void;
};

/** A load that reached the reducer and waits for React to draw it. */
type PendingLoad = {
  view: SavedView;
  items: PlannerState["items"];
  revision: number;
  upTo: number;
  basedOn: PlannerState["items"] | null;
};

export const createPlannerSync = ({
  getToken,
  dispatch,
  revision: firstRevision,
  first,
  timeZone,
}: {
  getToken: GetToken;
  dispatch: ActionDispatch<[Action]>;
  /** The revision of the planner `open` gave. */
  revision: number;
  first: PlannerState;
  /** Sent with every load; the server keeps the one of the first `open`. */
  timeZone: string;
}) => {
  let state = first;
  let view: SavedView = first.view;
  let revision: RevisionState = startRevision(firstRevision);
  /** The last replacement the server answered, or a load made pointless. */
  let replaced = first.replace.saved;
  let conflict: SyncConflict | null = null;
  let inFlight = false;
  let failures = 0;
  let running = false;
  let debounce: ReturnType<typeof setTimeout> | null = null;
  let retry: ReturnType<typeof setTimeout> | null = null;
  let hiddenSince: number | null = null;
  /** An editor is open: loads wait (finding 1). */
  let editing = false;
  /** A load dispatched and not yet drawn, or ignored, by the reducer. */
  let pending: PendingLoad | null = null;
  /** Reload is out: a second click waits for the same answer. */
  let reloading: Promise<SyncProblem | null> | null = null;

  const stillRunning = () => running;
  const unsentEdits = () => hasUnsaved(state.items, view);
  const replaceWanted = () => state.replace.wanted > replaced;
  const unsent = () => unsentEdits() || replaceWanted();

  const step = (event: RevisionEvent) => {
    revision = nextRevision(revision, event);
  };

  /**
   * A load is dispatched and not yet drawn. A function, not a test of
   * `pending` in place: TypeScript would keep a narrowing across `await`.
   */
  const loadWaits = () => pending !== null;

  /** Load now? Another device saved, nothing is unsent, no editor is open. */
  const loadDue = () => mustLoad(revision) && !editing;

  const clearTimers = () => {
    if (debounce !== null) clearTimeout(debounce);
    if (retry !== null) clearTimeout(retry);
    debounce = null;
    retry = null;
  };

  const scheduleRetry = () => {
    retry = setTimeout(() => {
      retry = null;
      void flush();
    }, retryDelayMs(failures));
    failures += 1;
  };

  const failed = (error: unknown) => {
    const problem = problemOf(error);
    dispatch({ type: "remote/failed", problem });
    if (problem.kind !== "refused" && stillRunning()) scheduleRetry();
  };

  /**
   * Loads the planner and asks the reducer to show it, unless she edited
   * while it was out, or a conflict opened. `force`: the reload after a
   * refused replacement, which drops what the screen holds on purpose.
   *
   * The loop takes the loaded view as its own only when React has drawn it
   * (`observe`): the reducer ignores a load that an edit overtook, which the
   * loop's copy of the state, one render behind, cannot see (finding 2).
   */
  const load = async (force: boolean): Promise<void> => {
    const before = state.items;
    const planner = await withToken(getToken, (token) =>
      openPlanner(token, timeZone),
    );
    // An editor opened while the load was out holds a copy of the old
    // planner: the load waits until it closes (`setEditing`).
    if (!force && (state.items !== before || conflict !== null || editing)) {
      return;
    }
    const loadedView = viewOf(planner);
    pending = {
      view: loadedView,
      items: itemsOf(loadedView),
      revision: planner.revision,
      upTo: state.replace.wanted,
      basedOn: force ? null : state.items,
    };
    dispatch({
      type: "remote/loaded",
      upTo: pending.upTo,
      view: pending.view,
      items: pending.items,
      basedOn: pending.basedOn,
      // Another device saved since this tab's last load and its own saves:
      // the revision rises only when something is saved (DEF-062). With
      // another number it is another planner, for example a new one after
      // everything was deleted: its revision starts at 0 again, so it cannot
      // be compared, and an Undo would write over that planner.
      elsewhere:
        planner.revision > revision.base ||
        planner.replacedRevision !== view.replacedRevision,
    });
  };

  /**
   * What React drew of a pending load: taken (the loop adopts its view and
   * revision), ignored (an edit overtook it: that edit is in the same
   * render, so `observe` sends it, and a later load follows), or not drawn
   * yet.
   */
  const settleLoad = (next: PlannerState) => {
    if (pending === null) return;
    if (next.view === pending.view) {
      view = pending.view;
      revision = startRevision(pending.revision);
      replaced = Math.max(replaced, pending.upTo);
      pending = null;
    } else if (
      pending.basedOn !== null &&
      (next.items !== pending.basedOn || next.replace.wanted !== pending.upTo)
    ) {
      pending = null;
    }
  };

  /** Sends the wanted replacement; false when it met a newer revision. */
  const sendReplacement = async (): Promise<boolean> => {
    const upTo = state.replace.wanted;
    const result = await withToken(getToken, (token) =>
      replacePlanner(token, replaceRequestOf(state.items, revision.base, view)),
    );
    if (result.kind === "conflict") {
      conflict = { kind: "replaced" };
      step({ type: "conflicted", revision: result.answer.revision });
      dispatch({ type: "remote/conflict", conflict });
      return false;
    }
    view = viewOf(result.planner);
    revision = startRevision(result.planner.revision);
    replaced = upTo;
    dispatch({
      type: "remote/replaced",
      upTo,
      at: newestOf(view),
      view,
    });
    return true;
  };

  /** Sends every unsent change; false when a conflict or refusal stopped it. */
  const sendChangesNow = async (): Promise<boolean> => {
    const stamps: (string | null)[] = [];
    for (
      let changes = changesOf(state.items, view);
      changes.length > 0;
      changes = changesOf(state.items, view)
    ) {
      for (const request of requestsOf(changes, view)) {
        const result = await withToken(getToken, (token) =>
          sendChanges(token, request),
        );
        if (result.kind === "conflict") {
          if (result.answer.replaced === true) {
            conflict = { kind: "replaced-elsewhere" };
            step({ type: "conflicted", revision: result.answer.revision });
            dispatch({ type: "remote/conflict", conflict });
            return false;
          }
          if (!needsDialog(result.answer)) {
            // A rule of the database refused it: no choice can help, and
            // the same request would be refused again.
            throw new ApiError(
              409,
              result.answer.error ?? "the server refused the change",
            );
          }
          step({ type: "conflicted", revision: result.answer.revision });
          const left = withoutNewSigns(
            view,
            result.answer.conflicts,
            state.items,
          );
          if (left.view !== view) {
            // Over what is on the screen now: she can have gone on meanwhile.
            dispatch({ type: "remote/signs", before: view, after: left.view });
            state = {
              ...state,
              items: withStoredSigns(state.items, view, left.view),
            };
            view = left.view;
          }
          // Nothing for her to choose: the same changes go again, each on the
          // version that the server holds now.
          if (left.conflicts.length === 0) break;
          conflict = { kind: "items", conflicts: left.conflicts };
          dispatch({ type: "remote/conflict", conflict });
          return false;
        }
        view = afterSave(view, request.changes, result.answer);
        step({
          type: "answered",
          revision: result.answer.revision,
          written: result.answer.written,
          unsaved: unsentEdits(),
        });
        stamps.push(...result.answer.saved.map((entry) => entry.updatedAt));
      }
    }
    dispatch({ type: "remote/saved", at: newestSaved(stamps), view });
    return true;
  };

  const flush = async (): Promise<void> => {
    if (!running || inFlight || conflict !== null || pending !== null) return;
    clearTimers();
    if (!unsent()) {
      failures = 0;
      step({ type: "sent" });
      if (loadDue()) {
        inFlight = true;
        try {
          await load(false);
        } catch (error) {
          failed(error);
          return;
        } finally {
          inFlight = false;
        }
      }
      // An edit made while the load was out is sent after its wait.
      if (unsent()) schedule();
      else dispatch({ type: "remote/idle" });
      return;
    }
    inFlight = true;
    // Always, never decided from `state.sync`, which lags the reducer by one
    // render (batch 6.2): the reducer ignores a repeat.
    dispatch({ type: "remote/saving" });
    let finished = false;
    try {
      if (replaceWanted() && !(await sendReplacement())) return;
      if (!(await sendChangesNow())) return;
      failures = 0;
      step({ type: "sent" });
      if (loadDue()) await load(false);
      finished = true;
    } catch (error) {
      failed(error);
    } finally {
      inFlight = false;
    }
    // An edit made during the load: the load was dropped, and the edit was
    // not scheduled while the request was out. Send it now, after its wait.
    // A load still waiting to be drawn decides in `observe` instead.
    if (finished && !loadWaits() && unsent()) schedule();
  };

  /** An edit the server has not taken: wait for the next one, then send. */
  const schedule = () => {
    if (!running || conflict !== null || inFlight) return;
    if (!unsent()) {
      clearTimers();
      failures = 0;
      // Nothing is unsent, so the tab is no longer "behind with edits": an
      // edit undone while it was behind lets it load (scoped review 1,
      // finding 5).
      step({ type: "sent" });
      dispatch({ type: "remote/idle" });
      if (loadDue()) void flush();
      return;
    }
    if (debounce !== null) clearTimeout(debounce);
    debounce = setTimeout(() => {
      debounce = null;
      void flush();
    }, DEBOUNCE_MS);
    dispatch({ type: "remote/saving" });
  };

  const onOnline = () => {
    if (retry !== null) clearTimeout(retry);
    retry = null;
    void flush();
  };

  const onBeforeUnload = (event: BeforeUnloadEvent) => {
    if (unsent() || conflict !== null) event.preventDefault();
  };

  const onVisibility = () => {
    if (document.visibilityState === "hidden") {
      hiddenSince = Date.now();
      return;
    }
    if (hiddenSince === null) return;
    const hiddenMs = Date.now() - hiddenSince;
    hiddenSince = null;
    step({ type: "visible", hiddenMs, unsaved: unsent() });
    if (loadDue()) void flush();
  };

  return {
    observe(next: PlannerState) {
      settleLoad(next);
      // Any new items, or a new replacement, count as an edit, so a render
      // that holds both the loop's load and her edit still sends the edit
      // (finding 3). A drawn load counts too; `schedule` then finds nothing
      // unsent and only says so. Her choice in a conflict does not: the loop
      // sets its own `state` to it at once.
      const edited =
        next.items !== state.items ||
        next.replace.wanted !== state.replace.wanted;
      state = next;
      if (edited) {
        step({ type: "edited" });
        schedule();
      }
    },
    start() {
      running = true;
      window.addEventListener("online", onOnline);
      window.addEventListener("beforeunload", onBeforeUnload);
      document.addEventListener("visibilitychange", onVisibility);
      schedule();
    },
    stop() {
      running = false;
      clearTimers();
      window.removeEventListener("online", onOnline);
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("visibilitychange", onVisibility);
    },
    controls: {
      keepMine() {
        if (conflict?.kind !== "items") return;
        const chosen = resolve(state.items, view, conflict.conflicts, "mine");
        conflict = null;
        view = chosen.view;
        dispatch({ type: "remote/resolved", items: chosen.items, view });
        state = { ...state, items: chosen.items, view };
        void flush();
      },
      useSaved() {
        if (conflict?.kind !== "items") return;
        const chosen = resolve(state.items, view, conflict.conflicts, "saved");
        conflict = null;
        view = chosen.view;
        dispatch({ type: "remote/resolved", items: chosen.items, view });
        state = { ...state, items: chosen.items, view };
        void flush();
      },
      setEditing(next: boolean) {
        editing = next;
        // Later, not now: App's layout effect runs before the provider's
        // `observe`, so the render that closes an editor may hold its Done,
        // which the loop has not seen yet (scoped review 1, finding 6).
        // After a click the provider's effect runs before this microtask.
        // After a render that is not from a click (the Back button), it can
        // run later: then a load starts, is thrown away when Done is seen,
        // and Done is sent. One request wasted, nothing lost (scoped review
        // 3, finding 4).
        if (!editing) {
          queueMicrotask(() => {
            if (!editing && mustLoad(revision)) void flush();
          });
        }
      },
      reload() {
        // The dialog stays until the load succeeds (finding 6): a failed
        // load leaves it, so she can try again, and nothing is sent. The
        // answer tells the dialog which (scoped review 1, finding 4).
        if (conflict === null || conflict.kind === "items") {
          return Promise.resolve({ kind: "network" });
        }
        if (reloading !== null) return reloading;
        inFlight = true;
        reloading = load(true)
          .then(() => {
            conflict = null;
            return null;
          })
          // Its reason, so the dialog does not send her to the connection
          // when the session has ended (scoped review 2, finding 4).
          .catch((error: unknown) => problemOf(error))
          .finally(() => {
            reloading = null;
            inFlight = false;
          });
        return reloading;
      },
    } satisfies PlannerControls,
  };
};
