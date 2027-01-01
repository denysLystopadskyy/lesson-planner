import type { ReactNode } from "react";

/**
 * A short line that says that something was saved, with a tick (plan batch
 * 10.2). It is a live region, so it is in the page before its words are.
 */
export const SavedLine = ({
  children,
}: {
  /** The words, or `false` for none. */
  children: ReactNode;
}) => (
  <span role="status" className="saved-line">
    {children}
  </span>
);
