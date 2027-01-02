import { cx } from "./cx";
import styles from "./GroupBadge.module.css";

/**
 * The sign of a group: two letters on its colour (batch 10.4). The name of the
 * group always stands beside it, so a screen reader does not read the letters.
 */
export const GroupBadge = ({
  color,
  letters,
}: {
  color: number;
  letters: string;
}) => (
  <span
    className={cx(styles.badge, `group-color-${String(color)}`)}
    aria-hidden="true"
  >
    {letters}
  </span>
);
