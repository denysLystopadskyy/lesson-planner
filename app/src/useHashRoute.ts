import { useCallback, useEffect, useRef, useState } from "react";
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
 * does it in a later task, and until then `history.state` is still the
 * entry's mark: a second `close` (two Cancels, or the drop of an old copy
 * under the conflict dialog) would go back a second step, out of the app.
 * So `close` does nothing while its Back is out. It has landed when the
 * route of the entry it arrived on is set: at `hashchange`, which React
 * draws before any other task (an update in `hashchange` has the discrete
 * priority), or at `popstate` when the address is the same, since no
 * `hashchange` follows then. A page that unloads, or goes into the
 * back/forward cache, has no Back out any more. The guard is a ref of this
 * hook, so it goes with the component.
 */

type Navigation = {
  route: Route;
  go: (next: Route) => void;
  replace: (next: Route) => void;
  close: () => void;
};

const PUSHED = { pushedByApp: true };

/** The fragment of an address, `null` when it has none (as the HTML standard compares them). */
const fragmentOf = (href: string): string | null => {
  const at = href.indexOf("#");
  return at === -1 ? null : href.slice(at);
};

/**
 * Whether the current entry has one before it. Without the Navigation API
 * the answer is yes, as before: a marked entry is pushed onto one.
 */
const canGoBack = (): boolean =>
  "navigation" in window ? window.navigation.canGoBack : true;

export const useHashRoute = (): Navigation => {
  const [route, setRoute] = useState<Route>(() =>
    parseRoute(window.location.hash),
  );
  // The fragment of the entry a Back of `close` is leaving, while that Back
  // is out; `null` when none is.
  const leaving = useRef<{ fragment: string | null } | null>(null);

  useEffect(() => {
    const onHashChange = () => {
      leaving.current = null;
      setRoute(parseRoute(window.location.hash));
    };
    const onPopState = () => {
      if (leaving.current?.fragment === fragmentOf(window.location.href)) {
        leaving.current = null;
      }
    };
    const onLeave = () => {
      leaving.current = null;
    };
    window.addEventListener("hashchange", onHashChange);
    window.addEventListener("popstate", onPopState);
    window.addEventListener("beforeunload", onLeave);
    window.addEventListener("pagehide", onLeave);
    return () => {
      window.removeEventListener("hashchange", onHashChange);
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("beforeunload", onLeave);
      window.removeEventListener("pagehide", onLeave);
    };
  }, []);

  const go = useCallback((next: Route) => {
    window.history.pushState(PUSHED, "", formatRoute(next));
    setRoute(next);
  }, []);

  const replace = useCallback((next: Route) => {
    // Keeps whatever mark the current entry had: replacing the add form with
    // the saved group leaves an entry Back should still close.
    window.history.replaceState(window.history.state, "", formatRoute(next));
    setRoute(next);
  }, []);

  const close = useCallback(() => {
    // The dialog is closed already; its Back is on the way.
    if (leaving.current !== null) return;
    const state: unknown = window.history.state;
    const pushedByApp =
      typeof state === "object" &&
      state !== null &&
      "pushedByApp" in state &&
      state.pushedByApp === true;

    if (pushedByApp && canGoBack()) {
      leaving.current = { fragment: fragmentOf(window.location.href) };
      window.history.back();
      return;
    }
    // The dialog was the entry point, or the browser dropped the entries
    // before it (it keeps about 50), so there is nothing of ours to go back
    // to. Replace rather than push, or Back would reopen the dialog.
    window.history.replaceState(null, "", formatRoute(MAIN));
    setRoute(MAIN);
  }, []);

  return { route, go, replace, close };
};
