import { useRef } from "react";
import { periodOf } from "../../shared/planner/amounts.ts";
import { addDays } from "../../shared/planner/clock.ts";
import type { CalendarLesson } from "./calendar-lessons";
import { cx } from "./cx";
import { lessonLook, LessonRow } from "./LessonBlock";
import styles from "./MonthGrid.module.css";
import { daysOf, holds } from "./period";
import { DAY_NAMES, FULL_DAY_NAMES, MONTH_NAMES, monthOf } from "./schedule";
import { counted } from "./times-draft";
import type { DateKey } from "./types";
import { useMedia } from "./use-media";
import { dayLabel } from "./week";

/**
 * The month on a phone (batch 10.4). The library's month has no room there for
 * a time (RP-18, limit 3). A day is one button, and a tap shows its lessons
 * under the month.
 */
type Props = {
  /** Any day of the month. */
  date: DateKey;
  today: DateKey;
  lessons: readonly CalendarLesson[];
  /** The day whose lessons stand under the month. */
  chosen: DateKey;
  onChoose: (day: DateKey) => void;
  onOpenLesson: (lesson: CalendarLesson) => void;
};

/** Two signs of 22 pixels fill a day at 375 pixels, and one does at 320. */
const NARROW = "(width < 22.5rem)";

/** "Wed 17 June, 2 lessons" */
const nameOf = (day: DateKey, count: number): string => {
  const [weekday = ""] = dayLabel(day).split(" ");
  const month = MONTH_NAMES[monthOf(day).monthIndex] ?? "";
  return `${weekday} ${String(Number(day.slice(8)))} ${month}, ${count === 0 ? "no lessons" : counted(count, "lesson", "lessons")}`;
};

export const MonthGrid = ({
  date,
  today,
  lessons,
  chosen,
  onChoose,
  onOpenLesson,
}: Props) => {
  const month = periodOf("month", date);
  const room = useMedia(NARROW) ? 1 : 2;
  const list = useRef<HTMLElement>(null);
  const days = daysOf(month);
  const weeks = [...new Set(days.map((day) => periodOf("week", day).first))];
  const lessonsOn = (day: DateKey) =>
    lessons.filter((lesson) => lesson.date === day);
  const own = lessonsOn(chosen);

  return (
    <>
      <table className={cx(styles.month)} aria-label="Month">
        <thead>
          <tr>
            {DAY_NAMES.map((name, at) => (
              <th key={name} scope="col" abbr={FULL_DAY_NAMES[at]}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((monday) => (
            <tr key={monday}>
              {DAY_NAMES.map((name, at) => {
                const day = addDays(monday, at);
                if (!holds(month, day)) return <td key={name} />;
                const held = lessonsOn(day);
                // With a number there is room for one sign only.
                const signs = held.length > room ? 1 : held.length;
                return (
                  <td key={name}>
                    <button
                      type="button"
                      className={cx(styles.day)}
                      aria-label={nameOf(day, held.length)}
                      aria-pressed={day === chosen}
                      aria-current={day === today ? "date" : undefined}
                      onClick={() => {
                        onChoose(day);
                        // After the list has its new lessons.
                        requestAnimationFrame(() => {
                          list.current?.scrollIntoView({ block: "nearest" });
                        });
                      }}
                    >
                      <span
                        className={cx(
                          styles.number,
                          day === today && styles.today,
                        )}
                      >
                        {Number(day.slice(8))}
                      </span>
                      <span className={cx(styles.marks)}>
                        {held.slice(0, signs).map((lesson) => (
                          <span
                            key={lesson.id}
                            className={cx(lessonLook(lesson), styles.mark)}
                          >
                            {lesson.group.letters}
                          </span>
                        ))}
                        {held.length > signs &&
                          `+${String(held.length - signs)}`}
                      </span>
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <section
        ref={list}
        className={cx(styles.chosen)}
        data-date={chosen}
        aria-labelledby="chosen-day"
      >
        <h3 id="chosen-day">{dayLabel(chosen)}</h3>
        {own.length === 0 ? (
          <p>No lessons</p>
        ) : (
          <ul>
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
      </section>
    </>
  );
};
