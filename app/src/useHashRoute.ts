import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { MAIN, formatRoute, parseRoute, type Route } from "./route";

/**
 * The current route, and the two ways to change it.
 *
 * `go` pushes a history entry, so the browser's Back button closes a dialog —
 * which is what a phone's back gesture does, and what the plan asks for.
 * `replace` swaps the current entry instead, for a move that should not be
 * something to go back to: saving a new group lands on that group, and Back
 * from there should return to the list rather than to the empty add form.
 *
 * `close` is the interesting one. Going back is right when this app pushed the
 * entry, and wrong when the dialog *was* the entry — someone opening a shared
 * `#/group/1` link would be sent out of the app entirely. So a pushed entry is
 * marked, and only a marked entry is closed by going back.
 *
 * **A Back of `close` is out until it has landed** (DEF-068). The browser
 * does `history.back()` in a later task, and until then `history.state` is
 * still the entry's mark: a second `close` (two Cancels, or the drop of an old
 * copy under the conflict dialog) would go back a second step, out of the app.
 * So `close` does nothing while its own Back is out — and it decides that
 * when it is called, from what it can read then, never from a flag that an
 * event must clear (`backIsOut`). Each of its conditions can only let a close
 * through:
 *
 * - the Back is younger than `BACK_BOUND_MS`;
 * - and either the browser is still on the entry this close left (which
 *   carries this close's own stamp, and which no landing and no route has
 *   moved away from since), or the address is not the one whose route was
 *   last drawn (the Back has landed and its route is not drawn yet).
 *
 * After the bound, a close on the entry that Back has still not moved off
 * replaces the entry instead of going back: a Back that slow may still
 * land, and a second one would be a second step.
 *
 * A pushed entry is still `{ pushedByApp: true }`, as in the version before;
 * the stamp is written only on the entry a close leaves.
 */

type Navigation = {
  route: Route;
  go: (next: Route) => void;
  replace: (next: Route) => void;
  close: () => void;
};

const PUSHED = { pushedByApp: true };

/**
 * The longest time a Back of `close` counts as out. A Back in the same
 * document lands in about 1 ms (Chromium, a probe), and the tests slow it
 * to 300 and 700 ms. A Back that never moves the browser (no entry before,
 * a Back to another document that she cancels, one that Firefox cancels for
 * a push) holds a close for this long at most; after it, a close on that
 * entry replaces it.
 */
export const BACK_BOUND_MS = 1000;

/** A Back of `close` that was started, and what shows it is still out. */
type Leaving = {
  /** The stamp written on the entry it left; unique across reloads. */
  stamp: string;
  /** When it was started (`performance.now()`). */
  at: number;
  /** A landing or a route was seen since, so the entry it left is left. */
  left: boolean;
};

const stampOf = (state: unknown): string | null =>
  typeof state === "object" &&
  state !== null &&
  "leaving" in state &&
  typeof state.leaving === "string"
    ? state.leaving
    : null;

/** A state as it was, without the stamp of a close. */
const unstamped = (state: unknown): unknown => {
  if (typeof state !== "object" || state === null || !("leaving" in state)) {
    return state;
  }
  const copy = { ...state };
  Reflect.deleteProperty(copy, "leaving");
  return copy;
};

/**
 * Whether the current entry has one before it. Without the Navigation API
 * (Firefox 146 has none) the answer is yes, as before: then a close on an
 * entry with nothing before it calls `history.back()`, which does nothing.
 */
const canGoBack = (): boolean => {
  const { navigation } = window as Partial<Pick<Window, "navigation">>;
  return navigation === undefined ? true : navigation.canGoBack;
};

export const useHashRoute = (): Navigation => {
  // The route, and the address it was set for. One route object per entry,
  // which `App` needs: a route is set only by `go`, `replace`, `close` and
  // `hashchange`.
  const [shown, setShown] = useState(() => ({
    route: parseRoute(window.location.hash),
    hash: window.location.hash,
  }));
  // The address of the route last drawn: set after each commit, so it is
  // never ahead of what is on the screen.
  const drawnHash = useRef(window.location.hash);
  const leaving = useRef<Leaving | null>(null);

  useLayoutEffect(() => {
    drawnHash.current = shown.hash;
  }, [shown]);

  const show = useCallback((route: Route) => {
    if (leaving.current !== null) leaving.current.left = true;
    setShown({ route, hash: window.location.hash });
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      show(parseRoute(window.location.hash));
    };
    // A landing anywhere but on the stamped entry leaves it, also when no
    // `hashchange` follows (the same address).
    const onPopState = () => {
      const out = leaving.current;
      if (out !== null && stampOf(window.history.state) !== out.stamp) {
        out.left = true;
      }
    };
    window.addEventListener("hashchange", onHashChange);
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("hashchange", onHashChange);
      window.removeEventListener("popstate", onPopState);
    };
  }, [show]);

  /**
   * What a close does about a Back of an earlier close: `"wait"` while that
   * Back is out, `"replace"` when it has not moved the browser for longer
   * than the bound (a second Back could be a second step), else `"free"`.
   */
  const earlierBack = useCallback((): "wait" | "replace" | "free" => {
    const out = leaving.current;
    if (out === null) return "free";
    const onTheEntryItLeft =
      !out.left && stampOf(window.history.state) === out.stamp;
    const routeNotDrawn = window.location.hash !== drawnHash.current;
    if (performance.now() - out.at <= BACK_BOUND_MS) {
      return onTheEntryItLeft || routeNotDrawn ? "wait" : "free";
    }
    return onTheEntryItLeft ? "replace" : "free";
  }, []);

  const go = useCallback(
    (next: Route) => {
      window.history.pushState(PUSHED, "", formatRoute(next));
      show(next);
    },
    [show],
  );

  const replace = useCallback(
    (next: Route) => {
      // Keeps whatever mark the current entry had: replacing the add form
      // with the saved group leaves an entry Back should still close.
      window.history.replaceState(
        unstamped(window.history.state),
        "",
        formatRoute(next),
      );
      show(next);
    },
    [show],
  );

  const close = useCallback(() => {
    const earlier = earlierBack();
    // The dialog is closed already; its Back is on the way.
    if (earlier === "wait") return;
    leaving.current = null;
    const state: unknown = window.history.state;
    const pushedByApp =
      typeof state === "object" &&
      state !== null &&
      "pushedByApp" in state &&
      state.pushedByApp === true;

    if (pushedByApp && canGoBack() && earlier === "free") {
      const stamp = crypto.randomUUID();
      window.history.replaceState({ ...state, leaving: stamp }, "");
      leaving.current = { stamp, at: performance.now(), left: false };
      window.history.back();
      return;
    }
    // The dialog was the entry point, or the browser dropped the entries
    // before it (it keeps a fixed number), so there is nothing of ours to go
    // back to; or a Back of an earlier close is still on this entry after the
    // bound. Replace rather than push, or Back would reopen the dialog.
    window.history.replaceState(null, "", formatRoute(MAIN));
    show(MAIN);
  }, [earlierBack, show]);

  return { route: shown.route, go, replace, close };
};
