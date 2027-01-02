import { cx } from "./cx";
import { CrossIcon } from "./icons";
import styles from "./UndoBar.module.css";

/**
 * The bar with **Undo** (batch 10.4). It has no timer: it stays until the next
 * step or until she closes it.
 */
export const UndoBar = ({
  text,
  onUndo,
  onClose,
}: {
  text: string;
  onUndo: () => void;
  onClose: () => void;
}) => (
  <div id="undoBar" className={cx(styles.bar)}>
    <p role="status">{text}</p>
    <button type="button" className={cx(styles.undo)} onClick={onUndo}>
      Undo
    </button>
    <button
      type="button"
      className={cx(styles.close)}
      aria-label="Close"
      onClick={onClose}
    >
      <CrossIcon size="18px" />
    </button>
  </div>
);
