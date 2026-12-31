import { useRef, useState } from "react";
import type { LessonItem, TimeKey } from "../../shared/planner/types";
import { cx } from "./cx";
import { Dialog } from "./Dialog";
import styles from "./TimesDialog.module.css";
import { dayLabel } from "./week";

/**
 * The start time of one planned lesson — plan batch 8.7.
 *
 * **The time only.** The owner decided on 2026-12-31 that a lesson takes the
 * length of its group, so the length is shown here and has no field. It is
 * the lesson's own number, because a lesson from before today or from a
 * backup can hold another length than its group.
 */
type Props = {
  lesson: LessonItem;
  groupName: string;
  onSave: (startTime: TimeKey | null) => void;
  onClose: () => void;
};

export const LessonDialog = ({ lesson, groupName, onSave, onClose }: Props) => {
  const [time, setTime] = useState(lesson.startTime ?? "");
  const [refused, setRefused] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const save = () => {
    // A half-typed time reaches the app as an empty text, which would clear
    // the time she wanted to change.
    if (input.current?.validity.badInput === true) {
      setRefused(true);
      input.current.focus();
      return;
    }
    onSave(time === "" ? null : time);
  };

  return (
    <Dialog
      id="lessonModal"
      label="Change time"
      describedBy="lessonHelp"
      onClose={onClose}
    >
      <form
        className={cx("modal", styles.dialog)}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <h3>Change time</h3>
        <div id="lessonHelp">
          <p className={styles.subject}>
            {groupName}, {dayLabel(lesson.localDate)}
          </p>
          <p>
            This lesson takes {lesson.minutes} minutes. You set the usual length
            of a group under “Participants and times”.
          </p>
        </div>
        <div className="field">
          <label htmlFor="lessonTime">Start time</label>
          <input
            id="lessonTime"
            ref={input}
            type="time"
            className={styles.time}
            value={time}
            aria-invalid={refused}
            aria-describedby={refused ? "lessonTimeError" : undefined}
            onChange={(event) => {
              setRefused(false);
              setTime(event.target.value);
            }}
          />
          {refused && (
            <p id="lessonTimeError" role="alert" className={styles.refusal}>
              The time is not complete. Type a time such as 17:00, or leave it
              empty.
            </p>
          )}
        </div>
        <div className={cx("dialog-actions", styles.actions)}>
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary">
            Save
          </button>
        </div>
      </form>
    </Dialog>
  );
};
