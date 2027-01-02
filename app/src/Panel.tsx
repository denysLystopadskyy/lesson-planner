import { useEffect, useRef, type ReactNode } from "react";
import { cx } from "./cx";
import { Dialog } from "./Dialog";
import { CrossIcon } from "./icons";
import styles from "./Panel.module.css";

/**
 * What opens from the calendar (batch 10.4): **a panel beside it** on a wide
 * screen, and **a sheet from below** on a narrower one. Only one is open.
 *
 * The panel is not a dialog: the calendar beside it can be used, so the focus
 * is not kept in it. The sheet covers the page, so it is one. `CalendarPage`
 * gives the focus back.
 */
type Props = {
  title: ReactNode;
  /** Names it for assistive technology. */
  label: string;
  beside: boolean;
  /** A question is open on top of it, so Escape is for the question. */
  isUnderQuestion: boolean;
  onClose: () => void;
  children: ReactNode;
};

export const Panel = ({
  title,
  label,
  beside,
  isUnderQuestion,
  onClose,
  children,
}: Props) => {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    // A form in the panel has taken the focus for its first field already.
    if (panel.current?.contains(document.activeElement) === false) {
      panel.current.focus({ preventScroll: true });
    }
  }, []);

  const inside = (
    <>
      <div className={cx(styles.head)}>
        <h3>{title}</h3>
        <button
          type="button"
          className={cx(styles.close)}
          aria-label="Close"
          onClick={onClose}
        >
          <CrossIcon size="18px" />
        </button>
      </div>
      {children}
    </>
  );

  return beside ? (
    <aside
      ref={panel}
      className={cx(styles.panel)}
      aria-label={label}
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || isUnderQuestion) return;
        event.preventDefault();
        onClose();
      }}
    >
      {inside}
    </aside>
  ) : (
    <Dialog
      id="calendarSheet"
      label={label}
      fromBelow
      // The second tap of a double tap would close the sheet, or press what
      // stands where the button was.
      ignoresEarlyPress
      escapeCloses={!isUnderQuestion}
      onClose={onClose}
    >
      <div className={cx("modal", styles.sheet)}>{inside}</div>
    </Dialog>
  );
};
