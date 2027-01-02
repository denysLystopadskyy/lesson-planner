import type { CalendarLesson } from "./calendar-lessons";
import { cx } from "./cx";
import { GroupBadge } from "./GroupBadge";
import { TickIcon } from "./icons";
import styles from "./LessonBlock.module.css";

/**
 * How a lesson looks (batch 10.4): as a block that the calendar library places,
 * and as a row of our own lists. What a screen reader says is one text, the
 * group, the time and the state; the parts that she sees are hidden from it.
 */

/** The edge and the ground: the colour of the group, and the state. */
export const lessonLook = (lesson: CalendarLesson): string =>
  cx(
    styles.edge,
    `group-color-${String(lesson.group.color)}`,
    lesson.state === "Cancelled, still paid" || lesson.status === "written_off"
      ? styles.paid
      : lesson.status !== "planned" && styles[lesson.status],
  );

const Spoken = ({ lesson }: { lesson: CalendarLesson }) => (
  <span className="sr-only">{lesson.name}</span>
);

const State = ({ lesson }: { lesson: CalendarLesson }) =>
  lesson.state === null ? null : (
    <span className={cx(styles.state)}>
      {lesson.status === "completed" && <TickIcon />} {lesson.state}
    </span>
  );

/** The inside of a block. `LessonGrid` puts `lessonLook` on the block itself. */
export const LessonBlock = ({
  lesson,
  size,
  saysNoTime = false,
}: {
  lesson: CalendarLesson;
  size: "narrow" | "small" | "tall";
  /** In the month, where no row says it. */
  saysNoTime?: boolean;
}) => (
  <span
    className={cx(styles.block, styles[size])}
    data-testid="calendar-lesson"
    data-lesson-id={lesson.id}
  >
    <Spoken lesson={lesson} />
    <span className={cx(styles.visual)} aria-hidden="true">
      <GroupBadge {...lesson.group} />
      {(lesson.time !== null || saysNoTime) && (
        <span className={cx(styles.time, styles.struck)}>
          {lesson.time ?? "No time"}
        </span>
      )}
      <span className={cx(styles.name, styles.struck)}>
        {lesson.group.name}
      </span>
      <State lesson={lesson} />
    </span>
  </span>
);

/** One lesson of a list. The whole row opens it. */
export const LessonRow = ({
  lesson,
  onOpen,
}: {
  lesson: CalendarLesson;
  onOpen: () => void;
}) => (
  <button
    type="button"
    className={cx(styles.row, lessonLook(lesson))}
    onClick={onOpen}
  >
    <span
      className={cx(styles.visual)}
      data-testid="calendar-lesson"
      data-lesson-id={lesson.id}
    >
      <Spoken lesson={lesson} />
      <span className={cx(styles.visual)} aria-hidden="true">
        <GroupBadge {...lesson.group} />
        <span className={cx(styles.time, styles.struck)}>
          {lesson.time ?? "No time"}
        </span>
        <span className={cx(styles.name, styles.struck)}>
          {lesson.group.name}
        </span>
        <State lesson={lesson} />
      </span>
    </span>
  </button>
);
