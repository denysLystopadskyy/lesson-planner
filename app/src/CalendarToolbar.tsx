import type { PeriodKind } from "../../shared/planner/amounts.ts";
import styles from "./CalendarToolbar.module.css";
import { cx } from "./cx";
import { ChevronLeftIcon, ChevronRightIcon } from "./icons";
import { beside, periodTitle, type Shown } from "./period";

/** The period on screen and the ways to another one (batch 10.4). */
type Props = {
  shown: Shown;
  /** Two lines, with the title between the arrows. */
  isPhone: boolean;
  onShow: (next: Shown) => void;
  onToday: () => void;
  onView: (kind: PeriodKind) => void;
  onAddLesson: () => void;
};

const VIEWS = [
  ["day", "Day"],
  ["week", "Week"],
  ["month", "Month"],
] as const;

export const CalendarToolbar = ({
  shown,
  isPhone,
  onShow,
  onToday,
  onView,
  onAddLesson,
}: Props) => {
  const today = (
    <button type="button" onClick={onToday}>
      Today
    </button>
  );
  const title = (
    <h2 id="calendar-heading" data-testid="period-title" tabIndex={-1}>
      {periodTitle(shown)}
    </h2>
  );
  // The order of the page is the order on the screen, also for the keyboard.
  return (
    <div className={cx(styles.toolbar)}>
      <button
        type="button"
        className={cx(styles.arrow)}
        aria-label={`Previous ${shown.kind}`}
        onClick={() => {
          onShow(beside(shown, -1));
        }}
      >
        <ChevronLeftIcon size="18px" />
      </button>
      {isPhone ? title : today}
      <button
        type="button"
        className={cx(styles.arrow)}
        aria-label={`Next ${shown.kind}`}
        onClick={() => {
          onShow(beside(shown, 1));
        }}
      >
        <ChevronRightIcon size="18px" />
      </button>
      {!isPhone && title}
      {/* The focus stays on the arrow, so the new period is said (DEF-039). */}
      <p className="sr-only" role="status">
        {periodTitle(shown)}
      </p>
      <div className={cx(styles.views)} role="radiogroup" aria-label="View">
        {VIEWS.map(([kind, name]) => (
          <label key={kind} className={cx(styles.view)}>
            <input
              type="radio"
              name="calendar-view"
              value={kind}
              checked={kind === shown.kind}
              onChange={() => {
                onView(kind);
              }}
            />
            {name}
          </label>
        ))}
      </div>
      {isPhone && today}
      <button
        id="addLessonBtn"
        type="button"
        className={cx("primary", styles.add)}
        onClick={onAddLesson}
      >
        <span aria-hidden="true">+ </span>Add lesson
      </button>
    </div>
  );
};
