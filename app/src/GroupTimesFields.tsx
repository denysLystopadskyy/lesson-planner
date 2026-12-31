import styles from "./GroupTimesFields.module.css";
import { WEEKDAYS } from "./lesson-times";
import {
  dayName,
  type TimesDraft,
  type TimesField,
  type TimesRefusal,
} from "./times-draft";

/**
 * The fields of one group's participants, usual length and usual times (batch
 * 8.7), in the form of one group (`GroupModal`) and in the form of all groups
 * (`GroupSetupForm`). A `fieldset`, so that a screen reader says which group a
 * field belongs to.
 */
type Props = {
  /** Unique on the page: it starts the id and the name of every field. */
  id: string;
  legend: string;
  draft: TimesDraft;
  onChange: (next: TimesDraft) => void;
  /**
   * What the last Save refused, or null. The reason stands with the group's
   * fields: with many groups, one at the end of the form is out of sight.
   */
  refusal: TimesRefusal | null;
  reasonId: string;
};

const fieldId = (id: string, field: TimesField): string => `${id}-${field}`;

const FIELDS: readonly TimesField[] = ["participants", "minutes", ...WEEKDAYS];

const inputOf = (id: string, field: TimesField): HTMLInputElement | null => {
  const element = document.getElementById(fieldId(id, field));
  return element instanceof HTMLInputElement ? element : null;
};

/** The first field that holds something the browser cannot read, or null. */
export const unreadableField = (id: string): TimesField | null =>
  FIELDS.find((field) => inputOf(id, field)?.validity.badInput === true) ??
  null;

/** Puts the focus on the field she has to correct. */
export const focusField = (id: string, field: TimesField): void => {
  inputOf(id, field)?.focus();
};

export const GroupTimesFields = ({
  id,
  legend,
  draft,
  onChange,
  refusal,
  reasonId,
}: Props) => {
  /** What every field shares: its id, its value and its refusal. */
  const field = (
    name: TimesField,
    value: string,
    change: (value: string) => TimesDraft,
  ) => ({
    id: fieldId(id, name),
    value,
    "aria-invalid": refusal?.field === name,
    "aria-describedby": refusal?.field === name ? reasonId : undefined,
    onChange: (event: { target: { value: string } }) => {
      onChange(change(event.target.value));
    },
  });
  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>{legend}</legend>
      <div className={styles.numbers}>
        <div className="field">
          <label htmlFor={fieldId(id, "participants")}>Participants</label>
          <input
            type="number"
            {...field("participants", draft.participants, (participants) => ({
              ...draft,
              participants,
            }))}
          />
        </div>
        <div className="field">
          <label htmlFor={fieldId(id, "minutes")}>Usual length (minutes)</label>
          <input
            type="number"
            {...field("minutes", draft.minutes, (minutes) => ({
              ...draft,
              minutes,
            }))}
          />
        </div>
      </div>
      <p className={styles.caption}>Usual start time</p>
      <div className={styles.week}>
        {WEEKDAYS.map((day) => (
          <div className="field" key={day}>
            <label htmlFor={fieldId(id, day)}>{dayName(day)}</label>
            <input
              type="time"
              {...field(day, draft.times[day], (time) => ({
                ...draft,
                times: { ...draft.times, [day]: time },
              }))}
            />
          </div>
        ))}
      </div>
      {refusal !== null && (
        <p id={reasonId} role="alert" className={styles.refusal}>
          {refusal.text}
        </p>
      )}
    </fieldset>
  );
};
