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
  mustLoad,
  needsDialog,
  nextRevision,
  replaceRequestOf,
  requestsOf,
  resolve,
  startRevision,
  viewOf,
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
  /** After a replacement met a newer revision: show the saved planner. */
  reload: () => void;
  /** An editor holds a draft (stub, Red). */
  setEditing: (editing: boolean) => void;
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

  const stillRunning = () => running;
  const unsentEdits = () => hasUnsaved(state.items, view);
  const replaceWanted = () => state.replace.wanted > replaced;
  const unsent = () => unsentEdits() || replaceWanted();

  const step = (event: RevisionEvent) => {
    revision = nextRevision(revision, event);
  };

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
   * Loads the planner and shows it, unless she edited while it was out, or
   * a conflict opened. `force`: the reload after a refused replacement,
   * which drops what the screen holds on purpose.
   */
  const load = async (force: boolean): Promise<void> => {
    const before = state.items;
    const planner = await withToken(getToken, (token) =>
      openPlanner(token, timeZone),
    );
    if (!force && (state.items !== before || conflict !== null)) return;
    view = viewOf(planner);
    revision = startRevision(planner.revision);
    replaced = state.replace.wanted;
    dispatch({ type: "remote/loaded", upTo: replaced, view });
  };

  /** Sends the wanted replacement; false when it met a newer revision. */
  const sendReplacement = async (): Promise<boolean> => {
    const upTo = state.replace.wanted;
    const result = await withToken(getToken, (token) =>
      replacePlanner(token, replaceRequestOf(state.items, revision.base)),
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
          if (!needsDialog(result.answer)) {
            // A rule of the database refused it: no choice can help, and
            // the same request would be refused again.
            throw new ApiError(
              409,
              result.answer.error ?? "the server refused the change",
            );
          }
          conflict = { kind: "items", conflicts: result.answer.conflicts };
          step({ type: "conflicted", revision: result.answer.revision });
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
    if (!running || inFlight || conflict !== null) return;
    clearTimers();
    if (!unsent()) {
      failures = 0;
      step({ type: "sent" });
      if (mustLoad(revision)) {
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
      if (mustLoad(revision)) await load(false);
      finished = true;
    } catch (error) {
      failed(error);
    } finally {
      inFlight = false;
    }
    // An edit made during the load: the load was dropped, and the edit was
    // not scheduled while the request was out. Send it now, after its wait.
    if (finished && unsent()) schedule();
  };

  /** An edit the server has not taken: wait for the next one, then send. */
  const schedule = () => {
    if (!running || conflict !== null || inFlight) return;
    if (!unsent()) {
      clearTimers();
      failures = 0;
      dispatch({ type: "remote/idle" });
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
    if (mustLoad(revision)) void flush();
  };

  return {
    observe(next: PlannerState) {
      const edited =
        next.items !== state.items ||
        next.replace.wanted !== state.replace.wanted;
      const fromLoop = next.view !== state.view;
      state = next;
      if (edited && !fromLoop) {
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
      setEditing() {
        throw new Error("not implemented");
      },
      reload() {
        if (conflict?.kind !== "replaced") return;
        conflict = null;
        inFlight = true;
        load(true)
          .catch(failed)
          .finally(() => {
            inFlight = false;
          });
      },
    } satisfies PlannerControls,
  };
};
