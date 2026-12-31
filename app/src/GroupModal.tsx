import { useEffect, useRef, useState } from "react";
import { PencilIcon } from "./icons";
import { Dialog } from "./Dialog";
import { CalendarEditor } from "./CalendarEditor";
import { cx } from "./cx";
import styles from "./GroupModal.module.css";
import { MonthlyOverrides } from "./MonthlyOverrides";
import { showCurrency, SUPPORTED_CURRENCIES } from "./format";
import { currencyRefusal, priceRefusal, scheduleRefusal } from "./limits";
import {
  focusField,
  GroupTimesFields,
  unreadableField,
} from "./GroupTimesFields";
import { todayIn, type GroupTimes } from "./lesson-times";
import { commitSelection, isoDate, monthOf, overridesOf } from "./schedule";
import { currencyOf } from "./storage";
import {
  draftOfTimes,
  timesRefusal,
  usualTimesText,
  type TimesDraft,
  type TimesRefusal,
} from "./times-draft";
import {
  DEFAULT_CURRENCY,
  type DateKey,
  type Group,
  type MonthKey,
  type MonthOverride,
  type Settings,
} from "./types";

/**
 * The group dialog: read-only summary, an edit form behind the pencil, and
 * delete.
 *
 * Three legacy behaviours are deliberately **not** reproduced. Each is a pinned
 * defect against the legacy app, and each disappears here as a consequence of
 * the shape of the code rather than by being special-cased:
 *
 * - **DEF-008** — Cancel reverts the price as well as the name. The edit form
 *   holds a draft in local state and nothing reaches the group until Save, so
 *   there is nothing for Cancel to fail to undo.
 * - **DEF-009** — changing the price cannot wipe an unsaved name. Both are
 *   fields of the same draft; editing one does not re-render the other from
 *   stored data.
 * - **DEF-003** — a group with no currency still opens, because `currencyOf`
 *   falls back to the default instead of handing `undefined` to `Intl`.
 *
 * Since batch 8.2 the form and the calendar refuse a value that breaks a limit,
 * but only one that this edit would add: a stored one blocks nothing
 * (`limits.ts`).
 *
 * The dialog also focuses the name field synchronously on open. The legacy app
 * does it in a 100 ms `setTimeout`, which steals focus back mid-typing — the
 * cause of the suite-wide flake found in batch 1.10.
 */

export type GroupDraft = {
  name: string;
  price: string;
  currency: string;
  /** Participants, usual times and usual length (batch 8.7). */
  times: TimesDraft;
};

export const draftFromGroup = (
  group: Group,
  settings: Settings,
  times: GroupTimes | null,
): GroupDraft => ({
  name: group.name,
  price: String(group.price),
  currency: currencyOf(group, settings),
  times: draftOfTimes(times),
});

export const emptyDraft = (settings: Settings): GroupDraft => ({
  name: "Untitled Group",
  price: "0",
  currency: settings.defaultCurrency || DEFAULT_CURRENCY,
  times: draftOfTimes(null),
});

type Props = {
  /** The group being edited, or null when adding a new one. */
  group: Group | null;
  /** Its participants and usual times, or null when adding a new one. */
  times: GroupTimes | null;
  settings: Settings;
  /** The account's time zone: the calendar's today is the date there. */
  timeZone: string;
  startInEditMode: boolean;
  onSave: (draft: GroupDraft) => void;
  onDelete: () => void;
  onClose: () => void;
  /** Commits a schedule edit. Null group means the add flow, which has none. */
  onScheduleSave: (next: Group) => void;
  /** Asks for the payment message for one month; the review dialog is App's. */
  onCopyMessage: (monthKey: MonthKey) => void;
  /**
   * False while the review dialog is open on top of this one, so a single
   * Escape closes a single dialog. The legacy app closes the group dialog and
   * leaves the review dialog stranded over an empty backdrop.
   */
  escapeCloses: boolean;
};

/** The id of the fields of participants and times in the form. */
const TIMES_ID = "group-times";

export const GroupModal = ({
  group,
  times,
  settings,
  timeZone,
  startInEditMode,
  onSave,
  onDelete,
  onClose,
  onScheduleSave,
  onCopyMessage,
  escapeCloses,
}: Props) => {
  /** The form as it opens: the stored values, or those of a new group. */
  const freshDraft = (): GroupDraft =>
    group === null
      ? emptyDraft(settings)
      : draftFromGroup(group, settings, times);
  const [isEditing, setIsEditing] = useState(startInEditMode);
  const [draft, setDraft] = useState<GroupDraft>(() => freshDraft());
  const nameInput = useRef<HTMLInputElement>(null);
  const priceInput = useRef<HTMLInputElement>(null);
  /** Why the form refused the last Save, or null. */
  const [formRefusal, setFormRefusal] = useState<string | null>(null);
  /** Which of participants, length and times it refused, or null. */
  const [timesRefused, setTimesRefused] = useState<TimesRefusal | null>(null);
  /** Why the calendar refused the last Done, or null. */
  const [calendarRefusal, setCalendarRefusal] = useState<string | null>(null);

  // Schedule editing state. Nothing here touches the group until Done.
  const getToday = () => todayIn(new Date(), timeZone);
  const [isEditingDates, setIsEditingDates] = useState(false);
  const [calYear, setCalYear] = useState(() => monthOf(getToday()).year);
  const [calMonth, setCalMonth] = useState(
    () => monthOf(getToday()).monthIndex,
  );
  const [pendingDates, setPendingDates] = useState<Set<DateKey>>(new Set());
  const [pendingOverrides, setPendingOverrides] = useState<
    Record<MonthKey, MonthOverride>
  >({});

  const startEditingDates = (monthKey?: MonthKey) => {
    if (group === null) return;
    setPendingDates(new Set(group.dates));
    setPendingOverrides(structuredClone(overridesOf(group)));
    if (monthKey !== undefined) {
      const [year, month] = monthKey.split("-");
      setCalYear(Number(year));
      setCalMonth(Number(month) - 1);
    } else {
      const now = monthOf(getToday());
      setCalYear(now.year);
      setCalMonth(now.monthIndex);
    }
    setCalendarRefusal(null);
    setIsEditingDates(true);
  };

  const activeOverrides = isEditingDates
    ? pendingOverrides
    : overridesOf(group ?? { name: "", price: 0, dates: [] });
  const currentMonthKey: MonthKey = isoDate(calYear, calMonth, 1).slice(0, 7);

  // Focus on open, and only on open. No timeout, so nothing can steal focus
  // out from under a user — or a test — that starts typing immediately.
  useEffect(() => {
    if (isEditing) nameInput.current?.focus();
  }, [isEditing]);

  const displayCurrency =
    group === null ? draft.currency : currencyOf(group, settings);
  const displayPrice = group === null ? Number(draft.price) || 0 : group.price;

  /**
   * What Escape does — DEF-012, fixed in plan batch 3.4a.
   *
   * Escape used to close the whole group dialog while the calendar was open,
   * taking an unsaved selection with it and saying nothing. Picking a month of
   * lesson dates is several minutes of work and one keystroke is a plausible
   * accident, so the discard is now asked for rather than assumed.
   *
   * Only when there is something to lose. A calendar opened and not touched has
   * nothing to confirm, and a confirm that always fires is one people learn to
   * dismiss without reading.
   */
  const requestClose = () => {
    const hasPendingWork =
      isEditingDates &&
      (pendingDates.size > 0 || Object.keys(pendingOverrides).length > 0);
    if (
      hasPendingWork &&
      !window.confirm(
        "Discard the dates you have picked? They have not been saved yet.",
      )
    ) {
      return;
    }
    onClose();
  };

  // A stored currency that is not one of the two stays in the list, so that the
  // select shows what she holds and lets her change it.
  const currencyOptions: readonly string[] = (
    SUPPORTED_CURRENCIES as readonly string[]
  ).includes(draft.currency)
    ? SUPPORTED_CURRENCIES
    : [draft.currency, ...SUPPORTED_CURRENCIES];

  const saveForm = () => {
    const name = draft.name.trim() || group?.name || "Untitled Group";
    const refused =
      priceRefusal(
        name,
        draft.price,
        priceInput.current?.validity.badInput ?? false,
        group?.price,
      ) ?? currencyRefusal(name, draft.currency, group?.currency);
    setFormRefusal(refused);
    const refusedTimes =
      refused === null
        ? timesRefusal(name, draft.times, unreadableField(TIMES_ID))
        : null;
    setTimesRefused(refusedTimes);
    if (refusedTimes !== null) focusField(TIMES_ID, refusedTimes.field);
    if (refused !== null || refusedTimes !== null) return;
    onSave(draft);
    setIsEditing(false);
  };

  const saveSchedule = (priceUnreadable: boolean) => {
    if (group === null) return;
    const next = commitSelection(group, pendingDates, pendingOverrides);
    const refused = priceUnreadable
      ? priceRefusal(group.name, "", true, undefined)
      : scheduleRefusal(group, next);
    setCalendarRefusal(refused);
    if (refused !== null) return;
    onScheduleSave(next);
    setIsEditingDates(false);
  };

  return (
    <Dialog
      id="groupModal"
      label={group === null ? "Add Group" : "Edit Group"}
      onClose={requestClose}
      escapeCloses={escapeCloses}
    >
      <div className="modal">
        <h3 id="groupModalTitle">
          {group === null ? "Add Group" : "Edit Group"}
        </h3>

        <div className={styles.infoContainer}>
          <div className={styles.infoWrapper}>
            {isEditing ? (
              <form
                id="groupInfoForm"
                className={styles.infoForm}
                // The browser's own check cannot name the group, and it
                // refused 19.99 on Enter (DEF-044). `saveForm` checks instead.
                noValidate
                onSubmit={(event) => {
                  event.preventDefault();
                  saveForm();
                }}
              >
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

                {formRefusal !== null && (
                  <p
                    id="groupPriceError"
                    role="alert"
                    className={styles.refusal}
                  >
                    {formRefusal}
                  </p>
                )}

                <div className={styles.timesFields}>
                  <GroupTimesFields
                    id={TIMES_ID}
                    legend="Participants and times"
                    draft={draft.times}
                    onChange={(next) => {
                      setTimesRefused(null);
                      setDraft({ ...draft, times: next });
                    }}
                    refusal={timesRefused}
                    reasonId="groupTimesError"
                  />
                </div>

                <div className={styles.formActions}>
                  <button
                    id="cancelGroupBtn"
                    type="button"
                    onClick={() => {
                      // Discards the whole draft — price included. That is DEF-008
                      // not happening.
                      setDraft(freshDraft());
                      setFormRefusal(null);
                      setTimesRefused(null);
                      if (group === null) onClose();
                      else setIsEditing(false);
                    }}
                  >
                    Cancel
                  </button>
                  <button id="saveGroupBtn" className="primary" type="submit">
                    Save
                  </button>
                </div>
              </form>
            ) : (
              <div id="groupInfoDisplay" className={styles.infoDisplay}>
                {/* One field per row, label then value, with the space between
                them that the legacy markup gets from its indentation. Without
                it the flattened text reads "Group NameKunze Group", which is
                what a screen reader would announce. */}
                <div className="field">
                  <label>Group Name</label>{" "}
                  <div className="field-value" id="groupNameDisplay">
                    {group?.name ?? draft.name}
                  </div>
                </div>{" "}
                <div className="field">
                  <label>Default Price</label>{" "}
                  <div className="field-value" id="groupPriceDisplay">
                    {showCurrency(displayPrice, displayCurrency)}
                  </div>
                </div>{" "}
                <div className="field">
                  <label>Currency</label>{" "}
                  <div className="field-value" id="groupCurrencyDisplay">
                    {displayCurrency}
                  </div>
                </div>{" "}
                <div className="field">
                  <label>Participants</label>{" "}
                  <div className="field-value" id="groupParticipantsDisplay">
                    {times?.participants ?? "Not entered yet"}
                  </div>
                </div>{" "}
                <div className="field">
                  <label>Usual times</label>{" "}
                  <div className="field-value" id="groupUsualTimesDisplay">
                    {usualTimesText(times)}
                  </div>
                </div>{" "}
                <div className="field">
                  <label>Usual length</label>{" "}
                  <div className="field-value" id="groupUsualMinutesDisplay">
                    {draftOfTimes(times).minutes} minutes
                  </div>
                </div>
              </div>
            )}
          </div>
          {/* Hidden while either editor is open, exactly as `renderGroupInfo`
              hides it: `isEditingInfo || isAdding || App.state.isEditing`. */}
          {!isEditing && !isEditingDates && (
            <button
              id="editGroupInfoBtn"
              type="button"
              className="icon-button"
              title="Edit group details"
              aria-label="Edit group details"
              onClick={() => {
                setDraft(freshDraft());
                setIsEditing(true);
              }}
            >
              <PencilIcon />
            </button>
          )}
        </div>

        {group !== null && (
          <>
            {/* Hidden while the calendar is open, exactly as the legacy app
                hides it — which is what makes DEF-017 observable: the inline
                price inputs below are rendered into a section nobody can see. */}
            <div
              id="monthlySection"
              style={{ display: isEditingDates ? "none" : "block" }}
            >
              <hr className={styles.monthlyRule} />
              <div className={styles.monthlyHeader}>
                <h4>Monthly Overrides &amp; Schedule</h4>
                <button
                  id="editScheduleBtn"
                  type="button"
                  onClick={() => {
                    startEditingDates();
                  }}
                >
                  <PencilIcon /> Edit Schedule
                </button>
              </div>
              <MonthlyOverrides
                overrides={activeOverrides}
                currentMonthKey={currentMonthKey}
                groupPrice={group.price}
                currency={currencyOf(group, settings)}
                onOpenMonth={(monthKey) => {
                  startEditingDates(monthKey);
                }}
                onCopyMessage={onCopyMessage}
              />
            </div>

            {isEditingDates && (
              <CalendarEditor
                year={calYear}
                monthIndex={calMonth}
                onMonthChange={(year, monthIndex) => {
                  setCalYear(year);
                  setCalMonth(monthIndex);
                }}
                selected={pendingDates}
                onSelectedChange={(next) => {
                  setCalendarRefusal(null);
                  setPendingDates(next);
                }}
                overrides={pendingOverrides}
                onOverridesChange={(next) => {
                  setCalendarRefusal(null);
                  setPendingOverrides(next);
                }}
                groupPrice={group.price}
                currency={currencyOf(group, settings)}
                getToday={getToday}
                refusal={calendarRefusal}
                onDone={saveSchedule}
                onCancel={() => {
                  setIsEditingDates(false);
                }}
              />
            )}
          </>
        )}

        {group !== null && (
          <div className={styles.footer}>
            <button
              id="deleteGroupBtn"
              type="button"
              className="danger"
              onClick={onDelete}
            >
              Delete Group
            </button>
          </div>
        )}
      </div>
    </Dialog>
  );
};
