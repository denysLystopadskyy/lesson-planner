import { useRef, useState } from "react";
import styles from "./AccountView.module.css";
import { cx } from "./cx";
import {
  defaultsRefusal,
  type DefaultsDraft,
  type DefaultsRefusal,
} from "./defaults-draft";
import { currencyChoices } from "./format";
import { SavedLine, type SaveWords } from "./SavedLine";

/**
 * What a new group starts with: the price for each person, the currency and
 * the lesson length (plan batch 10.2).
 *
 * A refused value stays in its field, and the reason stands where the help
 * line was. Nothing is saved while one of the two is refused.
 */

const NOT_REFUSED: DefaultsRefusal = { price: null, minutes: null };

type Props = {
  draft: DefaultsDraft;
  /** The words beside the button after a save, or null. */
  saved: SaveWords | null;
  onChange: (next: DefaultsDraft) => void;
  onSave: () => void;
};

export const DefaultsForm = ({ draft, saved, onChange, onSave }: Props) => {
  const [refusal, setRefusal] = useState(NOT_REFUSED);
  const priceInput = useRef<HTMLInputElement>(null);
  const minutesInput = useRef<HTMLInputElement>(null);

  const save = () => {
    const refused = defaultsRefusal(draft);
    setRefusal(refused);
    if (refused.price !== null) priceInput.current?.focus();
    else if (refused.minutes !== null) minutesInput.current?.focus();
    else onSave();
  };

  return (
    <form
      className={cx(styles.form)}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <div className={cx(styles.three)}>
        <div className={cx("field", styles.field)}>
          <label htmlFor="defaultPrice">Price for each person</label>
          {/* A text field: a number field hides what it cannot read, and the
              reason must name it ("Use a dot for decimals"). */}
          <input
            id="defaultPrice"
            ref={priceInput}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={draft.price}
            aria-invalid={refusal.price !== null}
            aria-describedby="defaultPriceHelp"
            onChange={(event) => {
              setRefusal({ ...refusal, price: null });
              onChange({ ...draft, price: event.target.value });
            }}
          />
          <Help id="defaultPriceHelp" refusal={refusal.price}>
            Empty means 0.
          </Help>
        </div>
        <div className={cx("field", styles.field)}>
          <label htmlFor="defaultCurrency">Currency</label>
          <select
            id="defaultCurrency"
            value={draft.currency}
            onChange={(event) => {
              onChange({ ...draft, currency: event.target.value });
            }}
          >
            {currencyChoices(draft.currency).map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </div>
        <div className={cx("field", styles.field, styles.length)}>
          <label htmlFor="defaultMinutes">Lesson length (minutes)</label>
          <input
            id="defaultMinutes"
            ref={minutesInput}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={draft.minutes}
            aria-invalid={refusal.minutes !== null}
            aria-describedby="defaultMinutesHelp"
            onChange={(event) => {
              setRefusal({ ...refusal, minutes: null });
              onChange({ ...draft, minutes: event.target.value });
            }}
          />
          <Help id="defaultMinutesHelp" refusal={refusal.minutes}>
            From 5 to 1440.
          </Help>
        </div>
      </div>
      <div className={cx(styles.actions)}>
        <button type="submit" className="primary">
          Save defaults
        </button>
        <SavedLine saved={saved?.done ?? false}>{saved?.words}</SavedLine>
      </div>
    </form>
  );
};

/** The line under a field: how to fill it, or why it was refused. */
const Help = ({
  id,
  refusal,
  children,
}: {
  id: string;
  refusal: string | null;
  children: string;
}) =>
  refusal === null ? (
    <p id={id} className="field-help">
      {children}
    </p>
  ) : (
    <p id={id} role="alert" className="field-error">
      {refusal}
    </p>
  );
