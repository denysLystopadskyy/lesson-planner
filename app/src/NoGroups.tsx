import type { ReactNode } from "react";
import { cx } from "./cx";
import styles from "./NoGroups.module.css";

/**
 * A planner with no groups (batch 10.3). Calendar and Groups both say why they
 * are empty, and offer the first step.
 */
export const NoGroups = ({
  onAdd,
  children,
}: {
  onAdd: () => void;
  children: ReactNode;
}) => (
  <div className={cx(styles.empty)}>
    <h2 tabIndex={-1}>No groups yet</h2>
    <p>{children}</p>
    <button type="button" className="primary" onClick={onAdd}>
      Add your first group
    </button>
  </div>
);
