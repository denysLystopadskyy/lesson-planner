import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";
import { cx } from "./cx";
import styles from "./GroupModal.module.css";
import { SUPPORTED_CURRENCIES } from "./format";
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
 * The form of the group dialog — plan batch 8.7. **The only editor** of a
 * group's participants, usual times and usual length, for all three uses of
 * the dialog (docs/superpowers/specs/2026-12-31-group-editor-design.md):
 *
 * - one group later: name, price and currency above people and times;
 * - the first setup, and the last step of a new group: people and times only;
 * - the first step of a new group: name, price and currency only.
 *
 * It holds a draft and nothing reaches the group until Save, so Cancel has
 * nothing to undo (DEF-008) and one field cannot wipe another (DEF-009). The
 * dialog gives it a `key`, so another group is another form with fresh values.
 *
 * Since batch 8.2 it refuses a value that breaks a limit, but only one that
 * this edit would add: a stored one blocks nothing (`limits.ts`).
 */

export type GroupDraft = {
  name: string;
  price: string;
  currency: string;
  /** Participants, usual times and usual length (batch 8.7). */
  times: TimesDraft;
};

/** What the dialog asks the form before it closes. */
export type GroupEditorHandle = { hasTyped: () => boolean };

type Props = {
  ref: Ref<GroupEditorHandle>;
  /** The values it opens with. */
  initial: GroupDraft;
  /** The stored group, or null for a new one. */
  stored: { name: string; price: number; currency?: string } | null;
  shows: { details: boolean; times: boolean };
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
  useImperativeHandle(ref, () => ({ hasTyped }));

  const settled = useRef(!takesOver);
  useEffect(() => {
    const timer = setTimeout(() => {
      settled.current = true;
    }, PRESS_PAUSE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, []);
  const isForThisForm = (): boolean => settled.current || hasTyped();

  // Focus on open, and only on open. No timeout, so nothing can steal focus
  // out from under a user — or a test — that starts typing immediately.
  useEffect(() => {
    if (nameInput.current !== null) nameInput.current.focus();
    else focusField(TIMES_ID, "participants");
  }, []);

  // A stored currency that is not one of the two stays in the list, so that the
  // select shows what she holds and lets her change it.
  const currencyOptions: readonly string[] = (
    SUPPORTED_CURRENCIES as readonly string[]
  ).includes(draft.currency)
    ? SUPPORTED_CURRENCIES
    : [draft.currency, ...SUPPORTED_CURRENCIES];

  const save = () => {
    if (!isForThisForm()) return;
    const name = draft.name.trim() || stored?.name || "Untitled Group";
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
          <div className={cx("field", styles.nameField)}>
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
                {currencyOptions.map((code) => (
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
