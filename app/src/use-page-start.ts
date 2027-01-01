import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

/** The row that she left Groups by, and how far the page was scrolled then. */
export type ReturnPoint = {
  scroll: number;
  groupId: string;
  /**
   * The name of the group, **Enter details**, or the button at the end of its
   * row.
   */
  part: "name" | "details" | "action";
};

const partOf = (main: HTMLElement | null, at: ReturnPoint) => {
  const row = main?.querySelector(`[data-row-id="${at.groupId}"]`);
  return (
    row?.querySelector<HTMLElement>(`[data-part="${at.part}"]`) ??
    // With the details saved, **Enter details** is gone from the row.
    row?.querySelector<HTMLElement>('[data-part="action"]') ??
    null
  );
};

/**
 * Where a page starts (batch 10.3). A dialog brought this with it: the browser
 * gave it the focus, and the page behind it did not move. A page has to say it.
 *
 * - A new page starts at its top. Groups starts at the row that she left it by.
 * - The focus goes there only when it was in the page that went. A press in the
 *   bar leaves it in the bar, and a form takes it for its first field.
 */
export const usePageStart = (
  page: string,
  main: RefObject<HTMLElement | null>,
  /** Set on Groups, when she comes back to it. */
  returnTo: ReturnPoint | null,
): void => {
  const scrolledFor = useRef(page);
  const focusedFor = useRef(page);

  useLayoutEffect(() => {
    if (scrolledFor.current === page) return;
    scrolledFor.current = page;
    window.scrollTo(0, returnTo?.scroll ?? 0);
    if (returnTo !== null) {
      // The row can stand elsewhere now: she may have given it another name.
      partOf(main.current, returnTo)?.scrollIntoView({ block: "nearest" });
    }
  }, [page, main, returnTo]);

  // After the effects of the page itself, which put the focus into a form.
  useEffect(() => {
    if (focusedFor.current === page) return;
    focusedFor.current = page;
    if (document.activeElement !== document.body) return;
    const target =
      (returnTo === null ? null : partOf(main.current, returnTo)) ??
      main.current?.querySelector<HTMLElement>("h2");
    target?.focus({ preventScroll: true });
  }, [page, main, returnTo]);
};
