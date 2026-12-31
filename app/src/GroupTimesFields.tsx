import { useEffect, useRef, useState } from "react";
import styles from "./GroupTimesFields.module.css";
import { unknownZoneNote, WEEKDAYS, type Weekday } from "./lesson-times";
import {
  dayName,
  type TimesDraft,
  type TimesField,
  type TimesRefusal,
} from "./times-draft";

/**
 * People and times of one group (batch 8.7): the number of participants, a
 * start time for each day that applies, and the usual length as one line until
 * she changes it. The draft holds all seven days, so a day that is not shown
 * loses nothing.
 *
 * The length always stands here, also as a line: a form must show the length
 * of every group that it saves (DM-34).
 *
 * A `group` with the name of the teaching group, so that a screen reader says
 * whose fields these are when the setup goes on to the next one.
 */
type Props = {
  /** Unique on the page: it starts the id of every field. */
  id: string;
  /** The name of the teaching group. */
  name: string;
  draft: TimesDraft;
  days: readonly Weekday[];
  timeZone: string;
  onChange: (next: TimesDraft) => void;
  /** What the last Save refused, or null. */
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
  name,
  draft,
  days,
  timeZone,
  onChange,
  refusal,
  reasonId,
}: Props) => {
  const [added, setAdded] = useState<readonly Weekday[]>([]);
  const [choosingDay, setChoosingDay] = useState(false);
  const [changingLength, setChangingLength] = useState(false);
  /** A field that this render adds, and that takes the focus. */
  const appeared = useRef<TimesField | null>(null);
  useEffect(() => {
    if (appeared.current === null) return;
    focusField(id, appeared.current);
    appeared.current = null;
  });

  const shown = WEEKDAYS.filter(
    (day) => days.includes(day) || added.includes(day),
  );
  const hidden = WEEKDAYS.filter((day) => !shown.includes(day));

  /** What every field shares: its id, its value and its refusal. */
  const field = (
    which: TimesField,
    value: string,
    change: (value: string) => TimesDraft,
  ) => ({
    id: fieldId(id, which),
    value,
    "aria-invalid": refusal?.field === which,
    "aria-describedby": refusal?.field === which ? reasonId : undefined,
    onChange: (event: { target: { value: string } }) => {
      onChange(change(event.target.value));
    },
  });

  return (
    <div role="group" aria-label={name} className={styles.group}>
      <div className={styles.fields}>
        <div className="field">
          <label htmlFor={fieldId(id, "participants")}>How many people?</label>
          <input
            type="number"
            {...field("participants", draft.participants, (participants) => ({
              ...draft,
              participants,
            }))}
          />
        </div>
        {shown.map((day) => (
          <div className="field" key={day}>
            <label htmlFor={fieldId(id, day)}>{dayName(day)} starts at</label>
            <input
              type="time"
              {...field(day, draft.times[day], (time) => ({
                ...draft,
                times: { ...draft.times, [day]: time },
              }))}
            />
          </div>
        ))}
        {changingLength && (
          <div className="field">
            <label htmlFor={fieldId(id, "minutes")}>
              Usual length (minutes)
            </label>
            <input
              type="number"
              {...field("minutes", draft.minutes, (minutes) => ({
                ...draft,
                minutes,
              }))}
            />
          </div>
        )}
      </div>
      <div className={styles.line}>
        {!changingLength && (
          <span id="groupLengthLine" className={styles.length}>
            {draft.minutes} minutes{" "}
            <button
              id="groupLengthChangeBtn"
              type="button"
              aria-label="Change the usual length"
              onClick={() => {
                appeared.current = "minutes";
                setChangingLength(true);
              }}
            >
              Change
            </button>
          </span>
        )}
        {hidden.length > 0 && (
          <button
            id="groupAddDayBtn"
            type="button"
            aria-expanded={choosingDay}
            onClick={() => {
              setChoosingDay(!choosingDay);
            }}
          >
            Add a day
          </button>
        )}
      </div>
      {choosingDay && (
        <div role="group" aria-label="Which day?" className={styles.line}>
          {hidden.map((day) => (
            <button
              key={day}
              type="button"
              onClick={() => {
                appeared.current = day;
                setAdded([...added, day]);
                setChoosingDay(false);
              }}
            >
              {dayName(day)}
            </button>
          ))}
        </div>
      )}
      {refusal !== null && (
        <p id={reasonId} role="alert" className={styles.refusal}>
          {refusal.text}
        </p>
      )}
      <p className={styles.note}>
        Times are in {timeZone}. Planned lessons from today on get these times,
        except those that you changed yourself. {unknownZoneNote(timeZone)}
      </p>
    </div>
  );
};
