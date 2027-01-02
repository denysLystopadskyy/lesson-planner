import { useRef, useState } from "react";
import { periodOf } from "../../shared/planner/amounts.ts";
import { addDays, weekdayOn } from "../../shared/planner/clock.ts";
import type { CalendarLesson } from "./calendar-lessons";
import { cx } from "./cx";
import { LessonRow } from "./LessonBlock";
import styles from "./MonthGrid.module.css";
import { daysOf, holds } from "./period";
import { DAY_NAMES, FULL_DAY_NAMES, MONTH_NAMES, monthOf } from "./schedule";
import { counted } from "./times-draft";
import type { DateKey } from "./types";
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
  onOpenLesson: (lesson: CalendarLesson) => void;
};

/** More marks than this do not fit: then it is two marks and a plus. */
const MARKS = 3;

/** "Wed 17 June, 2 lessons" */
const nameOf = (day: DateKey, count: number): string => {
  const [weekday = ""] = dayLabel(day).split(" ");
  const month = MONTH_NAMES[monthOf(day).monthIndex] ?? "";
  return `${weekday} ${String(Number(day.slice(8)))} ${month}, ${count === 0 ? "no lessons" : counted(count, "lesson", "lessons")}`;
};

export const MonthGrid = ({ date, today, lessons, onOpenLesson }: Props) => {
  const month = periodOf("month", date);
  const [chosen, setChosen] = useState<DateKey>(
    holds(month, today) ? today : month.first,
  );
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
                const marks = held.length > MARKS ? MARKS - 1 : held.length;
                return (
                  <td
                    key={name}
                    className={cx(Number(weekdayOn(day)) > 5 && styles.weekend)}
                  >
                    <button
                      type="button"
                      className={cx(styles.day)}
                      aria-label={nameOf(day, held.length)}
                      aria-pressed={day === chosen}
                      aria-current={day === today ? "date" : undefined}
                      onClick={() => {
                        setChosen(day);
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
                        {held.slice(0, marks).map(({ id, group }) => (
                          <span
                            key={id}
                            className={cx(
                              styles.mark,
                              `group-color-${String(group.color)}`,
                            )}
                          />
                        ))}
                        {held.length > MARKS && "+"}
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
