import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";
import { cx } from "./cx";
import type { EditorHandle } from "./editor-handle";
import styles from "./GroupForm.module.css";
import { currencyChoices } from "./format";
import { currencyRefusal, priceRefusal } from "./limits";
import {
  focusField,
  GroupTimesFields,
  unreadableField,
} from "./GroupTimesFields";
import type { Weekday } from "./lesson-times";
import {
  timesRefusal,
  type TimesDraft,
  type TimesRefusal,
} from "./times-draft";

/**
 * The form of a group — plan batch 8.7. **The only editor** of a group's
 * participants, usual times and usual length, for all uses of the page that has
 * it (`GroupFormPage`; docs/superpowers/specs/2026-12-31-group-editor-design.md):
 *
 * - one group later: name, price and currency above people and times;
 * - the first setup, and the last step of a new group: people and times only;
 * - the first step of a new group: name, price and currency only.
 *
 * It holds a draft and nothing reaches the group until Save, so Cancel has
 * nothing to undo (DEF-008) and one field cannot wipe another (DEF-009). The
 * page gives it a `key`, so another group is another form with fresh values.
 *
 * Since batch 8.2 it refuses a value that breaks a limit, but only one that
 * this edit would add: a stored one blocks nothing (`limits.ts`).
 */

export type GroupDraft = {
  name: string;
  price: string;
  currency: string;
  /** Her letters on the calendar; `null` where the form has no such field. */
  letters: string | null;
  /** Participants, usual times and usual length (batch 8.7). */
  times: TimesDraft;
};

type Props = {
  ref: Ref<EditorHandle>;
  /** The values it opens with. */
  initial: GroupDraft;
  /** The stored group, or null for a new one. */
  stored: { name: string; price: number; currency?: string } | null;
  shows: { details: boolean; times: boolean };
  /** Why these letters cannot be saved, or `null` (batch 10.4). */
  lettersRefusal: (letters: string) => string | null;
  /** The form of another group stood here a moment ago (`PRESS_PAUSE_MS`). */
  takesOver: boolean;
  /** The weekdays that apply to this group. */
  days: readonly Weekday[];
  timeZone: string;
  saveLabel: string;
  /** Skip in the setup, Cancel elsewhere. */
  other: { id: string; label: string; onClick: () => void };
  onSave: (draft: GroupDraft) => void;
};

/**
 * For this long, a form that took the place of another one ignores a press on
 * its buttons, unless she has typed in it: the press was meant for the group
 * before, and this one would be saved or passed over unseen. Chromium protects
 * its permission prompts in this way, for the time of a double click. A page
 * cannot read that time, so this is the usual default.
 */
const PRESS_PAUSE_MS = 500;

/** The id of the fields of people and times. */
const TIMES_ID = "group-times";

export const GroupEditor = ({
  ref,
  initial,
  stored,
  shows,
  lettersRefusal,
  takesOver,
  days,
  timeZone,
  saveLabel,
  other,
  onSave,
}: Props) => {
  const [first] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const nameInput = useRef<HTMLInputElement>(null);
  const priceInput = useRef<HTMLInputElement>(null);
  const lettersInput = useRef<HTMLInputElement>(null);
  const [lettersRefused, setLettersRefused] = useState<string | null>(null);
  /** Why the form refused the last Save, or null. */
  const [formRefusal, setFormRefusal] = useState<string | null>(null);
  /** Which of participants, length and times it refused, or null. */
  const [timesRefused, setTimesRefused] = useState<TimesRefusal | null>(null);

  // A half-typed value is an empty text for the app, so the browser is asked
  // too: it is something she would lose.
  const hasTyped = () =>
    JSON.stringify(draft) !== JSON.stringify(first) ||
    (priceInput.current?.validity.badInput ?? false) ||
    unreadableField(TIMES_ID) !== null;
  const gone = useRef(false);
  useImperativeHandle(ref, () => ({
    hasTyped: () => !gone.current && hasTyped(),
    letGo: () => {
      gone.current = true;
    },
  }));

  const settled = useRef(!takesOver);
  useEffect(() => {
    const timer = setTimeout(() => {
      settled.current = true;
    }, PRESS_PAUSE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, []);
  const isForThisForm = (): boolean =>
    !gone.current && (settled.current || hasTyped());

  // Focus on open, and only on open. No timeout, so nothing can steal focus
  // out from under a user — or a test — that starts typing immediately.
  useEffect(() => {
    if (nameInput.current !== null) nameInput.current.focus();
    else focusField(TIMES_ID, "participants");
  }, []);

  const save = () => {
    if (!isForThisForm()) return;
    const name = draft.name.trim() || stored?.name || "Untitled Group";
    const refusedLetters =
      draft.letters === null || draft.letters === first.letters
        ? null
        : lettersRefusal(draft.letters);
    setLettersRefused(refusedLetters);
    if (refusedLetters !== null) {
      lettersInput.current?.focus();
      return;
    }
    const refused = shows.details
      ? (priceRefusal(
          name,
          draft.price,
          priceInput.current?.validity.badInput ?? false,
          stored?.price,
        ) ?? currencyRefusal(name, draft.currency, stored?.currency))
      : null;
    setFormRefusal(refused);
    const refusedTimes =
      refused === null && shows.times
        ? timesRefusal(name, draft.times, unreadableField(TIMES_ID))
        : null;
    setTimesRefused(refusedTimes);
    if (refusedTimes !== null) focusField(TIMES_ID, refusedTimes.field);
    if (refused !== null || refusedTimes !== null) return;
    gone.current = true;
    onSave(draft);
  };

  return (
    <form
      id="groupInfoForm"
      className={styles.infoForm}
      // The browser's own check cannot name the group, and it
      // refused 19.99 on Enter (DEF-044). `save` checks instead.
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
      // A key that is held down repeats, and each repeat would press the
      // button of the form that is there by then.
      onKeyDown={(event) => {
        if (event.key === "Enter" && event.repeat) event.preventDefault();
      }}
    >
      {shows.details && (
        <>
          <div className={cx(styles.nameAndLetters)}>
            <div className="field">
              <label htmlFor="groupNameInput">Group Name</label>
              <input
                id="groupNameInput"
                ref={nameInput}
                type="text"
                value={draft.name}
                onChange={(event) => {
                  setDraft({ ...draft, name: event.target.value });
                }}
              />
            </div>
            {draft.letters !== null && (
              <div className={cx("field", styles.lettersField)}>
                <label htmlFor="groupLettersInput">Letters</label>
                <input
                  id="groupLettersInput"
                  ref={lettersInput}
                  type="text"
                  autoCapitalize="characters"
                  autoComplete="off"
                  value={draft.letters}
                  aria-invalid={lettersRefused !== null}
                  aria-describedby={
                    lettersRefused === null ? undefined : "groupLettersError"
                  }
                  onChange={(event) => {
                    setLettersRefused(null);
                    setDraft({ ...draft, letters: event.target.value });
                  }}
                />
              </div>
            )}
          </div>
          {lettersRefused !== null && (
            <p
              id="groupLettersError"
              role="alert"
              className={cx("field-error", styles.refusal)}
            >
              {lettersRefused}
            </p>
          )}
          <div className={styles.priceDetails}>
            <div className="field">
              <label htmlFor="groupPriceInput">Default Price</label>
              <input
                id="groupPriceInput"
                ref={priceInput}
                type="number"
                value={draft.price}
                aria-invalid={formRefusal !== null}
                aria-describedby={
                  formRefusal === null ? undefined : "groupPriceError"
                }
                onChange={(event) => {
                  setFormRefusal(null);
                  setDraft({ ...draft, price: event.target.value });
                }}
              />
            </div>
            <div className="field">
              <label htmlFor="groupCurrencyInput">Currency</label>
              <select
                id="groupCurrencyInput"
                value={draft.currency}
                onChange={(event) => {
                  setDraft({ ...draft, currency: event.target.value });
                }}
              >
                {currencyChoices(draft.currency).map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </>
      )}

      {formRefusal !== null && (
        <p
          id="groupPriceError"
          role="alert"
          className={cx("field-error", styles.refusal)}
        >
          {formRefusal}
        </p>
      )}

      {shows.times && (
        <div className={styles.timesFields}>
          <GroupTimesFields
            id={TIMES_ID}
            name={stored?.name ?? draft.name}
            draft={draft.times}
            days={days}
            timeZone={timeZone}
            onChange={(times) => {
              setTimesRefused(null);
              setDraft({ ...draft, times });
            }}
            refusal={timesRefused}
            reasonId="groupTimesError"
          />
        </div>
      )}

      <div className={styles.formActions}>
        <button
          id={other.id}
          type="button"
          className="quiet"
          onClick={() => {
            if (isForThisForm()) other.onClick();
          }}
        >
          {other.label}
        </button>
        <button id="saveGroupBtn" className="primary" type="submit">
          {saveLabel}
        </button>
      </div>
    </form>
  );
};
