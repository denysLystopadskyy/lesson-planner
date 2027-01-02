import FullCalendar, { type CalendarOptions } from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import interactionPlugin from "@fullcalendar/react/interaction";
import enGb from "@fullcalendar/react/locales/en-gb";
import "@fullcalendar/react/skeleton.css";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import { periodOf } from "../../shared/planner/amounts.ts";
import {
  endOnItsDay,
  hoursToDraw,
  type CalendarLesson,
} from "./calendar-lessons";
import { cx } from "./cx";
import { LessonBlock, lessonLook } from "./LessonBlock";
import styles from "./LessonGrid.module.css";
import { holds, type Shown } from "./period";
import { pad } from "./schedule";
import type { DateKey } from "./types";

/**
 * The day, the week and the month as the calendar library draws them (batch
 * 10.4, docs/research/rp18-calendar-library.md). On a phone it draws the day
 * only.
 *
 * **The library is told where to go and is never asked.** Title and money come
 * from `shown`. It runs in UTC, and it gets the stored date and time of a lesson
 * as they are, so nothing is converted between zones.
 */
type Props = {
  shown: Shown;
  lessons: readonly CalendarLesson[];
  /** The date and the time in the zone of the account, "2026-06-15T14:20:00". */
  getNow: () => string;
  /** The width of the grid, in pixels. */
  width: number;
  isPhone: boolean;
  onOpenLesson: (lesson: CalendarLesson) => void;
  onOpenDay: (date: DateKey) => void;
  onAddOn: (date: DateKey) => void;
};

const VIEWS = {
  day: "timeGridDay",
  week: "timeGridWeek",
  month: "dayGridMonth",
} as const;

/** The least height of a week in the month. Five of them fit a laptop. */
const MONTH_ROW = 80;
/** What a lesson needs for its time, and the column of the hours. */
const LESSON_WIDTH = 44;
const HOURS_WIDTH = 60;
/**
 * Ten hours fit a laptop of 1280 × 720 with two currencies in the money. On a
 * phone a lesson of an hour is as high as any other control.
 */
const HOUR_HEIGHT = 38;
const HOUR_HEIGHT_PHONE = 44;

/** At most three (call 6 of the approved demo), and fewer in a narrow column. */
const sideBySideIn = (width: number, kind: Shown["kind"]): number => {
  const column = (width - HOURS_WIDTH) / (kind === "week" ? 7 : 1);
  return Math.min(3, Math.max(1, Math.floor(column / LESSON_WIDTH)));
};

/** A name that no view has, so the library stays where it is (`zoomTo`). */
const OPEN_NOTHING = "our-own-panel";

const PLUGINS = [dayGridPlugin, timeGridPlugin, interactionPlugin];

const dateOf = (moment: Date): DateKey => moment.toISOString().slice(0, 10);
const isWeekend = ({ dow }: { dow: number }): boolean => dow === 0 || dow === 6;

const eventOf = (lesson: CalendarLesson, order: number) => ({
  id: lesson.id,
  title: lesson.name,
  extendedProps: { lesson, order },
  ...(lesson.time === null
    ? { start: lesson.date, allDay: true }
    : {
        start: `${lesson.date}T${lesson.time}:00`,
        end: `${lesson.date}T${endOnItsDay(lesson.time, lesson.minutes)}`,
      }),
});

const lessonIn = (event: { extendedProps: Record<string, unknown> }) =>
  event.extendedProps["lesson"] as CalendarLesson;

const MORE: Pick<
  CalendarOptions,
  "moreLinkClass" | "moreLinkContent" | "moreLinkInnerClass"
> = {
  moreLinkClass: cx(styles.more),
  moreLinkInnerClass: cx(styles.moreInner),
  moreLinkContent: ({ num, view }) => (
    <>
      <span aria-hidden="true" data-more>
        {view.type === VIEWS.month ? `${String(num)} more` : `+${String(num)}`}
      </span>
      <span className="sr-only">
        {num} more {num === 1 ? "lesson" : "lessons"}
      </span>
    </>
  ),
};

export const LessonGrid = ({
  shown,
  lessons,
  getNow,
  width,
  isPhone,
  onOpenLesson,
  onOpenDay,
  onAddOn,
}: Props) => {
  const period = periodOf(shown.kind, shown.date);
  const inPeriod = lessons.filter(({ date }) => holds(period, date));
  const hours = hoursToDraw(inPeriod, shown.kind);
  const isMonth = shown.kind === "month";
  return (
    <FullCalendar
      // Another period is another calendar: the library has no prop for it.
      key={`${shown.kind} ${period.first}`}
      className={cx(styles.grid)}
      plugins={PLUGINS}
      locales={[enGb]}
      locale="en-gb"
      timeZone="UTC"
      now={getNow}
      initialView={VIEWS[shown.kind]}
      initialDate={period.first}
      firstDay={1}
      fixedWeekCount={false}
      // The library makes a row of the month this high: the width ÷ ratio ÷ 6.
      aspectRatio={width / 6 / MONTH_ROW}
      headerToolbar={false}
      height="auto"
      tableHeaderSticky={false}
      events={lessons.map(eventOf)}
      eventOrder={isMonth ? "order" : "start,order"}
      eventOrderStrict
      eventDisplay="block"
      eventInteractive
      eventClick={({ event }) => {
        onOpenLesson(lessonIn(event));
      }}
      dateClick={({ dateStr }) => {
        onAddOn(dateStr.slice(0, 10));
      }}
      moreLinkClick={({ date }) => {
        onOpenDay(dateOf(date));
        return OPEN_NOTHING;
      }}
      {...MORE}
      // The days and the hours.
      allDaySlot={inPeriod.some(({ time }) => time === null)}
      allDayText="No time"
      timedText="Hours"
      slotMinTime={`${pad(hours.from)}:00`}
      slotMaxTime={`${pad(hours.to)}:00`}
      slotDuration="01:00"
      slotMinHeight={isPhone ? HOUR_HEIGHT_PHONE : HOUR_HEIGHT}
      slotEventOverlap={false}
      eventMaxStack={sideBySideIn(width, shown.kind)}
      eventMinHeight={24}
      dayMaxEvents={3}
      nowIndicator
      // Our own text: the library's hour is wrong at 01:00 under a fixed clock.
      slotHeaderContent={({ date }) => `${pad(date.getUTCHours())}:00`}
      dayHeaderContent={({ isToday, text }) => (
        <span className={cx(isToday && styles.today)}>{text}</span>
      )}
      dayCellTopContent={({ dayNumberText, isToday }) => (
        <span className={cx(styles.cellDate, isToday && styles.today)}>
          {dayNumberText}
        </span>
      )}
      // The look.
      dayHeaderClass={(info) =>
        cx(styles.line, isWeekend(info) && styles.weekend)
      }
      dayHeaderInnerClass={cx(styles.dayHead)}
      dayHeaderDividerClass={cx(styles.divider)}
      dayRowClass={cx(styles.line)}
      dayCellClass={(info) =>
        cx(
          styles.line,
          isWeekend(info) && styles.weekend,
          info.isOther && styles.otherMonth,
        )
      }
      dayCellTopClass={isMonth ? cx(styles.cellTop) : ""}
      dayCellBottomClass={cx(styles.cellFoot)}
      dayLaneClass={(info) =>
        cx(styles.line, isWeekend(info) && styles.weekend)
      }
      dayLaneInnerClass={cx(styles.lane)}
      allDayDividerClass={cx(styles.divider)}
      allDayHeaderInnerClass={cx(styles.noTime)}
      slotHeaderInnerClass={cx(styles.hour)}
      slotHeaderDividerClass={cx(styles.axisDivider)}
      slotLaneClass={cx(styles.line)}
      nowIndicatorLineClass={cx(styles.nowLine)}
      nowIndicatorDotClass={cx(styles.nowDot)}
      eventClass={({ event }) =>
        cx(
          styles.lesson,
          lessonLook(lessonIn(event)),
          // The money of the month does not count it.
          !holds(period, lessonIn(event).date) && styles.elsewhere,
        )
      }
      columnEventClass={cx(styles.timed)}
      rowEventClass={cx(styles.inRow)}
      eventContent={({ event, isNarrow }) => (
        <LessonBlock
          lesson={lessonIn(event)}
          saysNoTime={isMonth}
          size={
            isMonth || event.allDay ? "small" : isNarrow ? "narrow" : "tall"
          }
        />
      )}
    />
  );
};
