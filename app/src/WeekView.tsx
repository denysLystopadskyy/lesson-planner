import styles from "./WeekView.module.css";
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
  /** Opens the start time of one lesson (batch 8.7). */
  onChangeTime: (id: Id) => void;
};

export const WeekView = ({
  items,
  monday,
  today,
  onShowWeek,
  onShowThisWeek,
  onChangeTime,
}: Props) => {
  const lessons = lessonsInWeek(items, monday);
  return (
    <section className={styles.week} aria-labelledby="week-heading">
      <h2 id="week-heading" data-testid="week-title" tabIndex={-1}>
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
            <li
              key={lesson.id}
              data-testid="week-lesson"
              className={styles.lesson}
            >
              <span className={styles.day}>{dayLabel(lesson.date)}</span>{" "}
              {lesson.canChangeTime ? (
                <button
                  type="button"
                  className={styles.time}
                  // It starts with the time that it shows (WCAG 2.5.3).
                  aria-label={`${lesson.time ?? "no time"}, change time: ${lesson.groupName}, ${dayLabel(lesson.date)}`}
                  onClick={() => {
                    onChangeTime(lesson.id);
                  }}
                >
                  {lesson.time ?? "no time"}
                </button>
              ) : (
                <span className={styles.time}>{lesson.time ?? "no time"}</span>
              )}{" "}
              <span className={styles.name}>
                {lesson.groupName}
                {lesson.date === today && (
                  <>
                    {" "}
                    <span className={styles.today}>today</span>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
