import type { ReactNode } from "react";
import { cx } from "./cx";

/** How a save stands: the words, and whether the server took it. */
export type SaveWords = { words: string; done: boolean };

/**
 * A short line beside the button that saved something (plan batch 10.2). The
 * tick is only for "saved": while the save is out, or has failed, the line says
 * so without one. It is a live region, so it is in the page before its words.
 */
export const SavedLine = ({
  saved = true,
  children,
}: {
  saved?: boolean;
  /** The words, or `false` for none. */
  children: ReactNode;
}) => (
  <span role="status" className={cx("saved-line", saved && "is-saved")}>
    {children}
  </span>
);
