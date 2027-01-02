import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";
import { usualTimeOn } from "../../shared/planner/lesson-life.ts";
import type { GroupItem, Id } from "../../shared/planner/types";
import { cx } from "./cx";
import type { EditorHandle } from "./editor-handle";
import { inListOrder } from "./group-order";
import styles from "./Panel.module.css";
import type { DateKey } from "./types";
import { isRealDate } from "./week";

/**
 * **Add lesson** (batch 10.4): the group and the day. The time is the usual one
 * of the group, so there is no field for it.
 */
type Props = {
  ref: Ref<EditorHandle>;
  groups: readonly GroupItem[];
  /** The day that she clicked, or the one of the button. */
  date: DateKey;
  /** Adds it, or says why not. */
  onAdd: (groupId: Id, date: DateKey) => string | null;
  onCancel: () => void;
};

const timeText = (group: GroupItem, date: DateKey): string => {
  const time = usualTimeOn(group, date);
  const length = `${String(group.usualMinutes)} minutes`;
  return time === null
    ? `The lesson has no time: this group has no usual time on that day. ${length}.`
    : `${time}, the usual time. ${length}.`;
};

export const AddLessonForm = ({
  ref,
  groups,
  date: first,
  onAdd,
  onCancel,
}: Props) => {
  const choices = inListOrder(groups);
  const [firstGroup] = useState(
    choices.length === 1 ? (choices[0]?.id ?? "") : "",
  );
  const [groupId, setGroupId] = useState(firstGroup);
  const [date, setDate] = useState(first);
  const [refusal, setRefusal] = useState<{
    field: "day" | "group";
    text: string;
  } | null>(null);
  const select = useRef<HTMLSelectElement>(null);
  const day = useRef<HTMLInputElement>(null);
  const gone = useRef(false);
  useImperativeHandle(ref, () => ({
    hasTyped: () =>
      !gone.current &&
      (groupId !== firstGroup ||
        date !== first ||
        day.current?.validity.badInput === true),
    letGo: () => {
      gone.current = true;
    },
  }));
  useEffect(() => {
    (firstGroup === "" ? select : day).current?.focus();
  }, [firstGroup]);

  const refuse = (field: "day" | "group", text: string) => {
    setRefusal({ field, text });
    (field === "day" ? day : select).current?.focus();
  };
  const save = () => {
    if (gone.current) return;
    if (groupId === "") {
      refuse("group", "Choose a group.");
      return;
    }
    const refused = onAdd(groupId, date);
    if (refused === null) gone.current = true;
    else refuse("day", refused);
  };

  const group = groups.find(({ id }) => id === groupId);
  const error = (field: "day" | "group") =>
    refusal?.field === field && (
      <p id="addLessonError" role="alert" className="field-error">
        {refusal.text}
      </p>
    );
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <div className="field">
        <label htmlFor="addLessonGroup">Group</label>
        <select
          id="addLessonGroup"
          ref={select}
          value={groupId}
          aria-invalid={refusal?.field === "group"}
          aria-describedby={
            refusal?.field === "group" ? "addLessonError" : undefined
          }
          onChange={(event) => {
            setRefusal(null);
            setGroupId(event.target.value);
          }}
        >
          {firstGroup === "" && <option value="">Choose a group</option>}
          {choices.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        {error("group")}
      </div>
      <div className="field">
        <label htmlFor="addLessonDay">Day</label>
        <input
          id="addLessonDay"
          ref={day}
          type="date"
          min="2000-01-01"
          max="2100-12-31"
          value={date}
          aria-invalid={refusal?.field === "day"}
          aria-describedby={
            refusal?.field === "day" ? "addLessonError" : undefined
          }
          onChange={(event) => {
            setRefusal(null);
            setDate(event.target.value);
          }}
        />
        {error("day")}
      </div>
      {group !== undefined && isRealDate(date) && (
        <p className={cx(styles.note)}>{timeText(group, date)}</p>
      )}
      <div className={cx(styles.actions, styles.end)}>
        <button type="button" className="quiet" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="primary">
          Add lesson
        </button>
      </div>
    </form>
  );
};
