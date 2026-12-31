import styles from "./WeekView.module.css";
import { groupsToSetUp } from "./times-draft";
import { addDays, dayLabel, lessonsInWeek, weekTitle } from "./week";
import type { Id } from "../../shared/planner/types";
import type { PlannerItems } from "./planner-sync";
import type { DateKey } from "./types";

/**
 * One week of lessons, from Monday to Sunday, for all groups together.
 *
 * It holds no state. The week to show and today's date come from `App`,
 * because the address bar decides the week and the clock decides today. The
 * buttons only ask `App` for another week or for a dialog.
 */
type Props = {
  items: Pick<PlannerItems, "groups" | "lessons">;
  monday: DateKey;
  today: DateKey;
  onShowWeek: (monday: DateKey) => void;
  onShowThisWeek: () => void;
  /** Opens the form of all groups (batch 8.7). */
  onSetUp: () => void;
  /** Opens the start time of one planned lesson (batch 8.7). */
  onChangeTime: (id: Id) => void;
};

export const WeekView = ({
  items,
  monday,
  today,
  onShowWeek,
  onShowThisWeek,
  onSetUp,
  onChangeTime,
}: Props) => {
  const lessons = lessonsInWeek(items, monday);
  const missing = groupsToSetUp(items.groups);
  return (
    <section className={styles.week} aria-labelledby="week-heading">
      <h2 id="week-heading" data-testid="week-title">
        Week {weekTitle(monday)}
      </h2>
      <div className={styles.controls}>
        <button
          type="button"
          onClick={() => {
            onShowWeek(addDays(monday, -7));
          }}
        >
          Previous week
        </button>
        <button type="button" onClick={onShowThisWeek}>
          This week
        </button>
        <button
          type="button"
          onClick={() => {
            onShowWeek(addDays(monday, 7));
          }}
        >
          Next week
        </button>
      </div>
      {lessons.length === 0 ? (
        <p className={styles.empty}>No lessons this week.</p>
      ) : (
        <ul className={styles.lessons}>
          {lessons.map((lesson) => (
            <li key={lesson.id} className={styles.lesson}>
              <span data-testid="week-lesson" className={styles.text}>
                <span className={styles.day}>{dayLabel(lesson.date)}</span>{" "}
                <span className={styles.time}>{lesson.time ?? "no time"}</span>{" "}
                <span className={styles.name}>{lesson.groupName}</span>
                {lesson.date === today && (
                  <>
                    {" "}
                    <span className={styles.today}>today</span>
                  </>
                )}
              </span>
              {lesson.canChangeTime && (
                <button
                  type="button"
                  aria-label={`Change time: ${lesson.groupName}, ${dayLabel(lesson.date)}`}
                  onClick={() => {
                    onChangeTime(lesson.id);
                  }}
                >
                  Change time
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className={styles.setup}>
        {missing > 0 && (
          <p>
            {missing === 1 ? "1 group has" : `${String(missing)} groups have`}{" "}
            no number of participants or no usual time.
          </p>
        )}
        <button type="button" onClick={onSetUp}>
          Participants and times
        </button>
      </div>
    </section>
  );
};
