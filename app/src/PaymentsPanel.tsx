import { monthPriceMinor } from "../../shared/planner/lesson-life.ts";
import type { Id } from "../../shared/planner/types";
import { cx } from "./cx";
import { showCurrency } from "./format";
import { GroupBadge } from "./GroupBadge";
import { inListOrder } from "./group-order";
import { ClipboardIcon } from "./icons";
import { chargedLessons } from "./message";
import type { ShownGroup } from "./MoneyCard";
import styles from "./Panel.module.css";
import type { PlannerItems } from "./planner-sync";
import { MONTH_NAMES, monthOf } from "./schedule";
import { counted } from "./times-draft";
import type { MonthKey } from "./types";

/**
 * **Payment messages** of a month (batch 10.4): every group with a lesson that
 * is charged in it, also a group that **Show** hides. The numbers are those of
 * the message, `paymentMessageOf`.
 */
type Props = {
  items: PlannerItems;
  groups: readonly ShownGroup[];
  month: MonthKey;
  onCopyMessage: (groupId: Id) => void;
};

export const monthNameOf = (month: MonthKey): string =>
  MONTH_NAMES[monthOf(`${month}-01`).monthIndex] ?? "";

export const PaymentsPanel = ({
  items,
  groups,
  month,
  onCopyMessage,
}: Props) => {
  const rows = inListOrder(items.groups).flatMap((group) => {
    const count = chargedLessons(items.lessons, group.id, month).length;
    const sign = groups.find(({ id }) => id === group.id);
    return count === 0 || sign === undefined ? [] : [{ group, sign, count }];
  });
  if (rows.length === 0) {
    return (
      <p className={cx(styles.note)}>
        No lessons to pay for in {monthNameOf(month)}.
      </p>
    );
  }
  return (
    <ul className={cx(styles.list)}>
      {rows.map(({ group, sign, count }) => (
        <li key={group.id} className={cx(styles.message)}>
          <span className={cx(styles.group)}>
            <GroupBadge color={sign.color} letters={sign.letters} />
            <span>{group.name}</span>
          </span>
          <p>
            <strong>
              {showCurrency(
                (count * monthPriceMinor(group, month)) / 100,
                group.currency,
              )}
            </strong>{" "}
            <span className={cx(styles.about)}>
              each person, {counted(count, "lesson", "lessons")}
            </span>
          </p>
          <button
            type="button"
            aria-label={`Copy message: ${group.name}`}
            onClick={() => {
              onCopyMessage(group.id);
            }}
          >
            <ClipboardIcon /> Copy message
          </button>
        </li>
      ))}
    </ul>
  );
};
