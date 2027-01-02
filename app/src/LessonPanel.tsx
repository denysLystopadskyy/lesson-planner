import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";
import { lessonValueOf } from "../../shared/planner/amounts.ts";
import type {
  GroupItem,
  LessonItem,
  TimeKey,
} from "../../shared/planner/types";
import type { CalendarLesson } from "./calendar-lessons";
import { cx } from "./cx";
import type { EditorHandle } from "./editor-handle";
import { showCurrency } from "./format";
import { GroupBadge } from "./GroupBadge";
import styles from "./Panel.module.css";
import { periodTitle } from "./period";
import { counted } from "./times-draft";
import { canChangeTime } from "./week";

/**
 * One lesson (batch 10.4): what it is, and its start time. Its other actions
 * come with batch 8.8b.
 *
 * **The time only.** The owner decided on 2026-12-31 that a lesson takes the
 * length of its group, so the length is shown and has no field.
 */
type Props = {
  ref: Ref<EditorHandle>;
  lesson: LessonItem;
  drawn: CalendarLesson;
  group: GroupItem;
  onOpenGroup: () => void;
  /** The number of people and the usual times of the group. */
  onEnterDetails: () => void;
  onSaveTime: (to: TimeKey | null) => void;
  /** Runs at once, or after her yes when she has typed something. */
  leave: (then: () => void) => void;
};

/** "UAH 250.00 × 4 people = UAH 1,000.00", or `null` when it does not count. */
const priceText = (group: GroupItem, lesson: LessonItem): string | null => {
  const value = lessonValueOf(group, lesson);
  if (value === null) return null;
  const { priceMinor, currency, participants, valueMinor } = value;
  const price = showCurrency(priceMinor / 100, currency);
  return participants === null || valueMinor === null
    ? `${price} for each person. No number of people.`
    : `${price} × ${counted(participants, "person", "people")} = ${showCurrency(valueMinor / 100, currency)}`;
};

export const LessonPanel = ({
  ref,
  lesson,
  drawn,
  group,
  onOpenGroup,
  onEnterDetails,
  onSaveTime,
  leave,
}: Props) => {
  const [isChanging, setIsChanging] = useState(false);
  const change = useRef<HTMLButtonElement>(null);
  const price = priceText(group, lesson);
  const hasTime = canChangeTime(lesson, group);
  const needsTimes = lesson.status === "planned" && !hasTime;
  if (isChanging) {
    return (
      <TimeForm
        ref={ref}
        time={lesson.startTime}
        onSave={onSaveTime}
        onCancel={() => {
          leave(() => {
            setIsChanging(false);
            requestAnimationFrame(() => change.current?.focus());
          });
        }}
      />
    );
  }
  return (
    <>
      <dl className={cx(styles.facts)}>
        <div>
          <dt>Day</dt>
          <dd>{periodTitle({ kind: "day", date: lesson.localDate })}</dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd>
            {lesson.startTime ?? "No time"}, {lesson.minutes} minutes
          </dd>
        </div>
        <div>
          <dt>State</dt>
          <dd>{drawn.state ?? "Planned"}</dd>
        </div>
        {price !== null && (
          <div>
            <dt>Price</dt>
            <dd>{price}</dd>
          </div>
        )}
      </dl>
      {needsTimes && (
        <p className={cx(styles.note)}>
          This group has no usual time yet. Set it first, then one lesson can
          have its own time.
        </p>
      )}
      <div className={cx(styles.actions)}>
        {needsTimes && (
          <button type="button" onClick={onEnterDetails}>
            Enter details
          </button>
        )}
        {hasTime && (
          <button
            ref={change}
            type="button"
            onClick={() => {
              setIsChanging(true);
            }}
          >
            Change the start time
          </button>
        )}
        <button type="button" className="quiet" onClick={onOpenGroup}>
          Open the group
        </button>
      </div>
    </>
  );
};

/** The title of the panel: the sign and the name of the group. */
export const LessonTitle = ({ drawn }: { drawn: CalendarLesson }) => (
  <span className={cx(styles.group)}>
    <GroupBadge {...drawn.group} />
    <span>{drawn.group.name}</span>
  </span>
);

const TimeForm = ({
  ref,
  time: first,
  onSave,
  onCancel,
}: {
  ref: Ref<EditorHandle>;
  time: TimeKey | null;
  onSave: (to: TimeKey | null) => void;
  onCancel: () => void;
}) => {
  const [time, setTime] = useState(first ?? "");
  const [refused, setRefused] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const gone = useRef(false);
  const isHalfTyped = () => input.current?.validity.badInput === true;
  useImperativeHandle(ref, () => ({
    hasTyped: () => !gone.current && (time !== (first ?? "") || isHalfTyped()),
    letGo: () => {
      gone.current = true;
    },
  }));
  useEffect(() => {
    input.current?.focus();
  }, []);

  const save = () => {
    if (gone.current) return;
    // A half-typed time reaches the app as an empty text, which would clear
    // the time she wanted to change.
    if (isHalfTyped()) {
      setRefused(true);
      input.current?.focus();
      return;
    }
    gone.current = true;
    onSave(time === "" ? null : time);
  };

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <div className="field">
        <label htmlFor="lessonTime">Start time</label>
        <input
          id="lessonTime"
          ref={input}
          type="time"
          className={cx(styles.time)}
          value={time}
          aria-invalid={refused}
          aria-describedby={refused ? "lessonTimeError" : "lessonTimeHelp"}
          onChange={(event) => {
            setRefused(false);
            setTime(event.target.value);
          }}
        />
        {refused ? (
          <p id="lessonTimeError" role="alert" className="field-error">
            The time is not complete. Type a time such as 17:00, or leave it
            empty.
          </p>
        ) : (
          <p id="lessonTimeHelp" className="field-help">
            For this lesson only. Leave it empty for no time.
          </p>
        )}
      </div>
      <div className={cx(styles.actions, styles.end)}>
        <button type="button" className="quiet" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="primary">
          Save
        </button>
      </div>
    </form>
  );
};
