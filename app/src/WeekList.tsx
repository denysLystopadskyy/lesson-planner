import type { CalendarLesson } from "./calendar-lessons";
import { cx } from "./cx";
import { LessonRow } from "./LessonBlock";
import type { DateKey } from "./types";
import { dayLabel } from "./week";
import styles from "./WeekList.module.css";

/** Some days as a list: the week on a phone (batch 10.4). Every day is there. */
export const WeekList = ({
  days,
  today,
  lessons,
  onOpenLesson,
}: {
  days: readonly DateKey[];
  today: DateKey;
  lessons: readonly CalendarLesson[];
  onOpenLesson: (lesson: CalendarLesson) => void;
}) => (
  <ol className={cx(styles.week)} aria-label="Days">
    {days.map((day) => {
      const own = lessons.filter(({ date }) => date === day);
      return (
        <li
          key={day}
          className={cx(styles.day)}
          data-date={day}
          aria-current={day === today ? "date" : undefined}
        >
          <h3>
            <span className={cx(day === today && styles.today)}>
              {dayLabel(day)}
            </span>
          </h3>
          {own.length === 0 ? (
            <p className={cx(styles.empty)}>No lessons</p>
          ) : (
            <ul className={cx(styles.lessons)}>
              {own.map((lesson) => (
                <li key={lesson.id}>
                  <LessonRow
                    lesson={lesson}
                    onOpen={() => {
                      onOpenLesson(lesson);
                    }}
                  />
                </li>
              ))}
            </ul>
          )}
        </li>
      );
    })}
  </ol>
);
