import styles from "./WeekView.module.css";
import { addDays, dayLabel, lessonsInWeek, weekTitle } from "./week";
import type { DateKey, Group } from "./types";

/**
 * One week of lessons, from Monday to Sunday, for all groups together.
 *
 * Read only, and it holds no state. The week to show and today's date come
 * from `App`, because the address bar decides the week and the clock decides
 * today. The buttons only ask `App` to change the week.
 */
type Props = {
  groups: Group[];
  monday: DateKey;
  today: DateKey;
  onShowWeek: (monday: DateKey) => void;
  onShowThisWeek: () => void;
};

export const WeekView = ({
  groups,
  monday,
  today,
  onShowWeek,
  onShowThisWeek,
}: Props) => {
  const lessons = lessonsInWeek(groups, monday);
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
          {lessons.map((lesson, position) => (
            <li
              // A group can hold the same date twice, so the position is part
              // of the key.
              key={`${lesson.date}-${String(lesson.groupIndex)}-${String(position)}`}
              data-testid="week-lesson"
              className={styles.lesson}
            >
              <span className={styles.day}>{dayLabel(lesson.date)}</span>{" "}
              <span className={styles.name}>{lesson.groupName}</span>
              {lesson.date === today && (
                <>
                  {" "}
                  <span className={styles.today}>today</span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
