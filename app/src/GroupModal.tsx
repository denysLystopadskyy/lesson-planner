import { useRef, useState } from "react";
import { PencilIcon } from "./icons";
import { Dialog } from "./Dialog";
import { CalendarEditor } from "./CalendarEditor";
import {
  GroupEditor,
  type GroupDraft,
  type GroupEditorHandle,
} from "./GroupEditor";
import { nextStep, type GroupAction, type GroupStep } from "./group-steps";
import styles from "./GroupModal.module.css";
import { MonthlyOverrides } from "./MonthlyOverrides";
import { showCurrency } from "./format";
import { priceRefusal, scheduleRefusal } from "./limits";
import { todayIn, type GroupTimes } from "./lesson-times";
import { commitSelection, isoDate, monthOf, overridesOf } from "./schedule";
import { currencyOf } from "./storage";
import {
  daysToShow,
  draftOfTimes,
  usualTimesText,
  type TimesDraft,
} from "./times-draft";
import {
  DEFAULT_CURRENCY,
  type DateKey,
  type Group,
  type MonthKey,
  type MonthOverride,
  type Settings,
} from "./types";
import { DEFAULT_USUAL_MINUTES } from "../../shared/planner/types";

/**
 * The group dialog: a summary with the months and their payment messages, the
 * group editor (`GroupEditor`), the calendar, and delete.
 *
 * **One dialog, three uses** (batch 8.7, the approved design). `open` shows a
 * group and edits it later; `add` goes from name and price to the calendar to
 * people and times; `setup` is the editor alone, for one group after another.
 * Which step follows which is a table of its own, `group-steps.ts`.
 *
 * Two legacy behaviours are deliberately **not** reproduced here; the form
 * names two more. **DEF-003** — a group with no currency still opens, because
 * `currencyOf` falls back to the default instead of handing `undefined` to
 * `Intl`. And no timer moves the focus: the legacy app's 100 ms `setTimeout`
 * stole it back mid-typing, the cause of the flake found in batch 1.10.
 */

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
  /** The group, or null when adding a new one that is not saved yet. */
  group: Group | null;
  /** Its participants and usual times, or null for a new one. */
  times: GroupTimes | null;
  settings: Settings;
  /** The account's time zone: the calendar's today is the date there. */
  timeZone: string;
  /** Saves people and times alone: the setup, and the last step of Add. */
  onSaveTimes: (times: TimesDraft) => void;
  onClose: () => void;
} & (
  | {
      use: "setup";
      /** "1 of 12". */
      progress: { position: number; total: number };
      /** After Save and next, and after Skip. */
      onNextGroup: () => void;
    }
  | {
      /** How it was opened. A new group stays `add` after it is saved. */
      use: "open" | "add";
      onSave: (draft: GroupDraft) => void;
      onDelete: () => void;
      /** Commits a schedule edit. */
      onScheduleSave: (next: Group) => void;
      /** Asks for the payment message for one month; the review dialog is App's. */
      onCopyMessage: (monthKey: MonthKey) => void;
      /**
       * False while the review dialog is open on top of this one, so a single
       * Escape closes a single dialog. The legacy app closes the group dialog
       * and leaves the review dialog stranded over an empty backdrop.
       */
      escapeCloses: boolean;
    }
);

const FIRST_STEP = {
  open: "summary",
  add: "details",
  setup: "editor",
} as const satisfies Record<Props["use"], GroupStep>;

export const GroupModal = (props: Props) => {
  const { group, times, settings, timeZone, onSaveTimes, onClose } = props;
  // The first value stays: once a new group is saved, its route is that of an
  // open group, and the dialog must still go on to the calendar.
  const [use] = useState(props.use);
  const [step, setStep] = useState<GroupStep>(FIRST_STEP[use]);
  const editor = useRef<GroupEditorHandle>(null);
  /** Why the calendar refused the last Done, or null. */
  const [calendarRefusal, setCalendarRefusal] = useState<string | null>(null);

  // Schedule editing state. Nothing here touches the group until Done.
  const getToday = () => todayIn(new Date(), timeZone);
  const isEditingDates = step === "calendar";
  const [calYear, setCalYear] = useState(() => monthOf(getToday()).year);
  const [calMonth, setCalMonth] = useState(
    () => monthOf(getToday()).monthIndex,
  );
  const [pendingDates, setPendingDates] = useState<Set<DateKey>>(new Set());
  const [pendingOverrides, setPendingOverrides] = useState<
    Record<MonthKey, MonthOverride>
  >({});

  /** Goes where the table says; `group-steps.ts` has every step. */
  const go = (action: GroupAction) => {
    const next = nextStep(use, step, action);
    if (next === "closed") onClose();
    else if (next === "next group") {
      if (props.use === "setup") props.onNextGroup();
    } else setStep(next);
  };

  const startEditingDates = (monthKey?: MonthKey) => {
    setPendingDates(new Set(group?.dates));
    setPendingOverrides(
      group === null ? {} : structuredClone(overridesOf(group)),
    );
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
  };

  const activeOverrides = isEditingDates
    ? pendingOverrides
    : overridesOf(group ?? { name: "", price: 0, dates: [] });
  const currentMonthKey: MonthKey = isoDate(calYear, calMonth, 1).slice(0, 7);

  const displayCurrency =
    group === null ? settings.defaultCurrency : currencyOf(group, settings);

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
   * dismiss without reading. Since batch 8.7 the editor asks too, by the same
   * rule: `hasTyped` is false when no editor is on screen.
   */
  const mayLeave = (): boolean => {
    const hasPendingWork =
      isEditingDates &&
      (pendingDates.size > 0 || Object.keys(pendingOverrides).length > 0);
    if (hasPendingWork) {
      return window.confirm(
        "Discard the dates you have picked? They have not been saved yet.",
      );
    }
    return (
      editor.current?.hasTyped() !== true ||
      window.confirm("Discard what you typed? It has not been saved yet.")
    );
  };
  const requestClose = () => {
    if (mayLeave()) onClose();
  };
  /**
   * The schedule of an open group, at this month or at the month given. The
   * months stay on screen under an open editor, which gives way to it.
   */
  const openCalendar = (monthKey?: MonthKey) => {
    if (!mayLeave()) return;
    startEditingDates(monthKey);
    go("schedule");
  };
  /**
   * Cancel asks only where it closes the dialog. Back to the summary it says
   * what it does, and it discards as it always did (DEF-008).
   */
  const cancel = () => {
    if (nextStep(use, step, "cancel") !== "closed" || mayLeave()) go("cancel");
  };

  const saveEditor = (draft: GroupDraft) => {
    if (step === "details" || use === "open") {
      if (props.use !== "setup") props.onSave(draft);
    } else {
      onSaveTimes(draft.times);
    }
    if (nextStep(use, step, "done") === "calendar") startEditingDates();
    go("done");
  };

  const saveSchedule = (priceUnreadable: boolean) => {
    if (group === null || props.use === "setup") return;
    const next = commitSelection(group, pendingDates, pendingOverrides);
    const refused = priceUnreadable
      ? priceRefusal(group.name, "", true, undefined)
      : scheduleRefusal(group, next);
    setCalendarRefusal(refused);
    if (refused !== null) return;
    props.onScheduleSave(next);
    go("done");
  };

  const saveLabel = (): string => {
    if (props.use === "setup") {
      const { position, total } = props.progress;
      return position < total ? "Save and next" : "Save";
    }
    return step === "details" ? "Next" : "Save";
  };
  // The setup and the later steps of a new group are about one group, and
  // nothing else on them says which.
  const title =
    group !== null && use !== "open" && step !== "details"
      ? group.name
      : group === null
        ? "Add Group"
        : "Edit Group";

  return (
    <Dialog
      id="groupModal"
      label={title}
      onClose={requestClose}
      escapeCloses={props.use === "setup" || props.escapeCloses}
    >
      <div className="modal">
        <div className={styles.titleRow}>
          <h3 id="groupModalTitle">{title}</h3>
          {props.use === "setup" && (
            <span id="groupSetupCounter" className={styles.counter}>
              {props.progress.position} of {props.progress.total}
            </span>
          )}
        </div>

        {(step === "editor" || step === "details") && (
          <GroupEditor
            // Another group, or another step, is another form: it opens with
            // its own values and takes the focus. The dialog stays as it is.
            key={`${times?.id ?? "new"} ${step}`}
            ref={editor}
            initial={
              group === null
                ? emptyDraft(settings)
                : draftFromGroup(group, settings, times)
            }
            stored={group}
            shows={{
              details: step === "details" || use === "open",
              times: step === "editor",
            }}
            takesOver={props.use === "setup" && props.progress.position > 1}
            days={daysToShow(
              {
                dates: group?.dates ?? [],
                usualTimes: times?.usualTimes ?? {},
              },
              getToday(),
            )}
            timeZone={timeZone}
            saveLabel={saveLabel()}
            other={
              use === "setup"
                ? {
                    id: "skipGroupBtn",
                    label: "Skip",
                    onClick: () => {
                      if (mayLeave()) go("skip");
                    },
                  }
                : { id: "cancelGroupBtn", label: "Cancel", onClick: cancel }
            }
            onSave={saveEditor}
          />
        )}

        {use === "open" && (step === "summary" || step === "calendar") && (
          <div className={styles.infoContainer}>
            <div className={styles.infoWrapper}>
              <div id="groupInfoDisplay" className={styles.infoDisplay}>
                {/* One field per row, label then value, with the space between
                them that the legacy markup gets from its indentation. Without
                it the flattened text reads "Group NameKunze Group", which is
                what a screen reader would announce. */}
                <div className="field">
                  <label>Group Name</label>{" "}
                  <div className="field-value" id="groupNameDisplay">
                    {group?.name ?? "Untitled Group"}
                  </div>
                </div>{" "}
                <div className="field">
                  <label>Default Price</label>{" "}
                  <div className="field-value" id="groupPriceDisplay">
                    {showCurrency(group?.price ?? 0, displayCurrency)}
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
                  {/* The stored value, not the one the editor proposes. */}
                  <div className="field-value" id="groupUsualMinutesDisplay">
                    {times?.usualMinutes ?? DEFAULT_USUAL_MINUTES} minutes
                  </div>
                </div>
              </div>
            </div>
            {step === "summary" && (
              <button
                id="editGroupInfoBtn"
                type="button"
                className={styles.edit}
                aria-label="Edit group details"
                onClick={() => {
                  go("edit");
                }}
              >
                Edit
              </button>
            )}
          </div>
        )}

        {group !== null && props.use !== "setup" && use === "open" && (
          // Hidden while the calendar is open, exactly as the legacy app
          // hides it — which is what makes DEF-017 observable: the inline
          // price inputs below are rendered into a section nobody can see.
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
                  openCalendar();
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
              onOpenMonth={openCalendar}
              onCopyMessage={props.onCopyMessage}
            />
          </div>
        )}

        {group !== null && isEditingDates && (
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
            onCancel={cancel}
          />
        )}

        {group !== null && props.use !== "setup" && use === "open" && (
          <div className={styles.footer}>
            <button
              id="deleteGroupBtn"
              type="button"
              className="danger"
              onClick={props.onDelete}
            >
              Delete Group
            </button>
          </div>
        )}
      </div>
    </Dialog>
  );
};
