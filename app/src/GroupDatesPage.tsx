import { useImperativeHandle, useRef, useState, type Ref } from "react";
import { CalendarEditor, type CalendarEditorHandle } from "./CalendarEditor";
import { cx } from "./cx";
import type { EditorHandle } from "./editor-handle";
import styles from "./GroupPage.module.css";
import { priceRefusal, scheduleRefusal } from "./limits";
import { commitSelection, monthOf, overridesOf } from "./schedule";
import { currencyOf } from "./storage";
import type {
  DateKey,
  Group,
  MonthKey,
  MonthOverride,
  Settings,
} from "./types";

/**
 * The lesson dates of a group as a page (`#/group/<id>/dates`, plan batch
 * 10.3). It holds the picked days and the prices of the months; nothing of it
 * touches the group until **Done**.
 */
type Props = {
  ref: Ref<EditorHandle>;
  group: Group;
  settings: Settings;
  /** The month that it opens at, or the current one. */
  month: MonthKey | null;
  /** The date in the account's time zone, asked for when it is needed. */
  getToday: () => DateKey;
  onSave: (next: Group) => void;
  onLeave: () => void;
};

const sameDays = (picked: ReadonlySet<DateKey>, stored: readonly DateKey[]) =>
  picked.size === new Set(stored).size &&
  stored.every((date) => picked.has(date));

export const GroupDatesPage = ({
  ref,
  group,
  settings,
  month,
  getToday,
  onSave,
  onLeave,
}: Props) => {
  const [shown, setShown] = useState(() =>
    monthOf(month === null ? getToday() : `${month}-01`),
  );
  const [picked, setPicked] = useState<Set<DateKey>>(
    () => new Set(group.dates),
  );
  const [stored] = useState(() => overridesOf(group));
  const [overrides, setOverrides] =
    useState<Record<MonthKey, MonthOverride>>(stored);
  /** Why the last Done was refused, or null. */
  const [refusal, setRefusal] = useState<string | null>(null);

  const calendar = useRef<CalendarEditorHandle>(null);
  const gone = useRef(false);
  useImperativeHandle(ref, () => ({
    hasTyped: () =>
      !gone.current &&
      (!sameDays(picked, group.dates) ||
        overrides !== stored ||
        calendar.current?.hasUnreadablePrice() === true),
    letGo: () => {
      gone.current = true;
    },
  }));

  const save = () => {
    if (gone.current) return;
    const next = commitSelection(group, picked, overrides);
    const refused =
      calendar.current?.hasUnreadablePrice() === true
        ? priceRefusal(group.name, "", true, undefined)
        : scheduleRefusal(group, next);
    setRefusal(refused);
    if (refused !== null) return;
    gone.current = true;
    onSave(next);
  };

  return (
    <section
      id="groupPage"
      className={cx(styles.narrow)}
      aria-labelledby="groupPageTitle"
    >
      <div className={cx(styles.head)}>
        <h2 id="groupPageTitle" tabIndex={-1}>
          {group.name}
        </h2>
        <span className={cx(styles.note)}>Lesson dates</span>
      </div>
      <CalendarEditor
        ref={calendar}
        year={shown.year}
        monthIndex={shown.monthIndex}
        onMonthChange={(year, monthIndex) => {
          setShown({ year, monthIndex });
        }}
        selected={picked}
        onSelectedChange={(next) => {
          setRefusal(null);
          setPicked(next);
        }}
        overrides={overrides}
        onOverridesChange={(next) => {
          setRefusal(null);
          setOverrides(next);
        }}
        groupPrice={group.price}
        currency={currencyOf(group, settings)}
        getToday={getToday}
        refusal={refusal}
        onDone={save}
        onCancel={() => {
          if (!gone.current) onLeave();
        }}
      />
    </section>
  );
};
