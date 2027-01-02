import { useCallback, useSyncExternalStore } from "react";

/** Under 640 pixels: the bar of places is at the foot, and our own lists. */
export const PHONE = "(width < 40rem)";
/** Room for the panel of a lesson beside the calendar. */
export const WITH_PANEL = "(width >= 64rem)";

/** Does the window fit a media query? It follows the window. */
export const useMedia = (query: string): boolean => {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => {
        list.removeEventListener("change", onChange);
      };
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
  );
};

const followWindow = (onChange: () => void) => {
  window.addEventListener("resize", onChange);
  return () => {
    window.removeEventListener("resize", onChange);
  };
};

/** The width of the window without its scroll bar, in pixels. */
export const useWindowWidth = (): number =>
  useSyncExternalStore(
    followWindow,
    () => document.documentElement.clientWidth,
  );
