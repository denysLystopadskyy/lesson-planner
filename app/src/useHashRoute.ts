import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { parentOf } from "./places";
import { formatRoute, parseRoute, type Route } from "./route";

/**
 * The current route, and the ways to change it.
 *
 * `go` pushes a history entry, so the browser's Back leads to the page before —
 * which is what a phone's back gesture does.
 * `replace` swaps the current entry instead, for a move that should not be
 * something to go back to: saving a new group leads on to its dates, and Back
 * from there should return to the list rather than to the empty add form.
 *
 * `close` is the interesting one: it leads to where she came from. Going back is
 * right when this app pushed the entry, and wrong when the page *was* the
 * entry — someone opening a shared `#/group/<id>` link would be sent out of the
 * app entirely. So a pushed entry is marked, and only a marked entry is closed
 * by going back. Any other leads to the page above it (`parentOf`).
 */

type Navigation = {
  route: Route;
  go: (next: Route) => void;
  replace: (next: Route) => void;
  close: () => void;
  /** The same, with the page to show when nothing of ours is behind (10.4). */
  closeTo: (above: Route) => void;
};

const PUSHED = { pushedByApp: true };

export const useHashRoute = (
  /**
   * The browser is changing the address, by Back or by a link. The page of the
   * old address is still drawn, so its form can say what it holds.
   */
  onLeaving: () => void,
): Navigation => {
  const [route, setRoute] = useState<Route>(() =>
    parseRoute(window.location.hash),
  );
  const leaving = useRef(onLeaving);
  useLayoutEffect(() => {
    leaving.current = onLeaving;
  });

  useEffect(() => {
    const onHashChange = () => {
      leaving.current();
      setRoute(parseRoute(window.location.hash));
    };
    window.addEventListener("hashchange", onHashChange);
    return () => {
      window.removeEventListener("hashchange", onHashChange);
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

  const closeTo = useCallback((above: Route) => {
    const state: unknown = window.history.state;
    const pushedByApp =
      typeof state === "object" &&
      state !== null &&
      "pushedByApp" in state &&
      state.pushedByApp === true;

    if (pushedByApp) {
      window.history.back();
      return;
    }
    // The page was the entry point, so there is nothing of ours to go back to.
    // Replace rather than push, or Back would open it again.
    window.history.replaceState(null, "", formatRoute(above));
    setRoute(above);
  }, []);

  const close = useCallback(() => {
    closeTo(parentOf(parseRoute(window.location.hash)));
  }, [closeTo]);

  return { route, go, replace, close, closeTo };
};
