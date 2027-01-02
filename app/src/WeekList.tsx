import type { CalendarLesson } from "./calendar-lessons";
import { cx } from "./cx";
import { LessonRow } from "./LessonBlock";
import type { DateKey } from "./types";
import { dayLabel } from "./week";
import styles from "./WeekList.module.css";

/** "Mon 15". The title of the page says the month. */
const shortDay = (day: DateKey): string =>
  dayLabel(day).split(" ").slice(0, 2).join(" ");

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
          className={cx(styles.day, own.length === 0 && styles.free)}
          data-date={day}
          aria-current={day === today ? "date" : undefined}
        >
          <h3>
            <span className={cx(day === today && styles.today)}>
              {shortDay(day)}
            </span>
          </h3>
          {own.length === 0 ? (
            <p>No lessons</p>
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
