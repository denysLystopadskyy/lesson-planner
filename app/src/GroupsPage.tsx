import type { ReactNode } from "react";
import type { GroupSign } from "../../shared/planner/group-signs.ts";
import type { Id } from "../../shared/planner/types";
import { cx } from "./cx";
import { GroupBadge } from "./GroupBadge";
import { groupRow } from "./group-row";
import { inListOrder } from "./group-order";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ClipboardIcon,
  PencilIcon,
} from "./icons";
import type { GroupTimes } from "./lesson-times";
import { monthBeside, monthNote } from "./message-month";
import type { ScreenGroup } from "./planner-screen";
import rows from "./GroupRows.module.css";
import { NoGroups } from "./NoGroups";
import { MONTH_NAMES, monthLabel, monthOf } from "./schedule";
import { currencyOf } from "./storage";
import styles from "./GroupsPage.module.css";
import type { DateKey, MonthKey, Settings } from "./types";

/**
 * The page Groups (plan batch 10.3, the approved demo): one month for all rows,
 * and **Copy message** in each row. The name opens the page of the group.
 *
 * The order on the screen is a rendering step and never reaches storage: the
 * stored array stays in insertion order, which is why `data-group-index` carries
 * the array position. Several specs assert stored order and screen order
 * separately, and they differ on purpose.
 *
 * The state is `App`'s. The month outlives this page while she looks at a group
 * (`keepsMonth`).
 */
type Props = {
  groups: readonly ScreenGroup[];
  timesOf: (id: Id) => GroupTimes | null;
  /** Its colour and its letters on the calendar (batch 10.4). */
  signOf: (id: Id) => GroupSign | null;
  /** How many lessons the payment message of the month counts. */
  chargedIn: (id: Id, month: MonthKey) => number;
  /** The start card counts it, so its row offers **Enter details**. */
  needsDetails: (id: Id) => boolean;
  settings: Settings;
  month: MonthKey;
  today: DateKey;
  onMonth: (month: MonthKey) => void;
  onAdd: () => void;
  onOpen: (id: Id) => void;
  onCopyMessage: (id: Id) => void;
  onOpenDates: (id: Id) => void;
  onEnterDetails: (id: Id) => void;
  /** The start card, above the rows. */
  children: ReactNode;
};

export const GroupsPage = ({
  groups,
  timesOf,
  signOf,
  chargedIn,
  needsDetails,
  settings,
  month,
  today,
  onMonth,
  onAdd,
  onOpen,
  onCopyMessage,
  onOpenDates,
  onEnterDetails,
  children,
}: Props) => {
  if (groups.length === 0) {
    return (
      <section id="groupsPage" aria-labelledby="groups-heading">
        <div className={cx(styles.head)}>
          <h2 id="groups-heading" tabIndex={-1}>
            Groups
          </h2>
        </div>
        <NoGroups onAdd={onAdd}>
          Add a group, pick its lesson dates, and copy its payment message here.
        </NoGroups>
      </section>
    );
  }
  const monthName = MONTH_NAMES[monthOf(`${month}-01`).monthIndex] ?? "";
  return (
    <section id="groupsPage" aria-labelledby="groups-heading">
      <div className={cx(styles.head)}>
        <h2 id="groups-heading" tabIndex={-1}>
          Groups
        </h2>
        <div
          className={cx(styles.month)}
          role="group"
          aria-label="Month of the messages"
        >
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => {
              onMonth(monthBeside(month, -1));
            }}
          >
            <ChevronLeftIcon size="18px" />
          </button>
          <div role="status">
            <strong>{monthLabel(month)}</strong>
            <span>{monthNote(month, today)}</span>
          </div>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => {
              onMonth(monthBeside(month, 1));
            }}
          >
            <ChevronRightIcon size="18px" />
          </button>
        </div>
        <button
          id="addGroupBtn"
          type="button"
          className="primary"
          onClick={onAdd}
        >
          + Add Group
        </button>
      </div>

      {children}

      <div className={cx(rows.rows)}>
        {/* The names of the columns, on a laptop. Each row says itself what it
            shows, so a screen reader does not need them. */}
        <div className={cx(rows.columns)} aria-hidden="true">
          <span>Group</span>
          <span>Usual lesson</span>
          <span>{monthName}</span>
        </div>
        <ul id="groupList">
          {inListOrder(
            groups.map((group, index) => ({ name: group.name, group, index })),
          ).map(({ group, index }) => {
            const { id, name } = group;
            const sign = signOf(id);
            const row = groupRow(
              group,
              timesOf(id),
              settings,
              month,
              chargedIn(id, month),
            );
            const needs = needsDetails(id);
            return (
              <li
                // By id: a row keeps its node when its group gets another name.
                key={id}
                className={cx(rows.row, needs && rows.withDetails)}
                data-group-name={name}
                data-group-index={String(index)}
                data-row-id={id}
                data-currency={currencyOf(group, settings)}
              >
                <div className={cx(rows.name)}>
                  {sign !== null && <GroupBadge {...sign} />}
                  <h3 data-testid="group-card-name">
                    <button
                      type="button"
                      data-part="name"
                      onClick={() => {
                        onOpen(id);
                      }}
                    >
                      {name}
                    </button>
                  </h3>
                </div>
                {needs && (
                  <button
                    type="button"
                    className={cx(rows.details)}
                    data-part="details"
                    aria-label={`Enter details: ${name}`}
                    onClick={() => {
                      onEnterDetails(id);
                    }}
                  >
                    Enter details
                  </button>
                )}
                <p className={cx(rows.usual)}>
                  {row.missing === null ? (
                    <>
                      <span>{row.lesson}</span>
                      <span className={cx(rows.dot)}> · </span>
                      <span>
                        {row.people} · {row.price}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className={cx(needs && rows.needed)}>
                        {row.missing}
                      </span>
                      <span className={cx(rows.dot)}> · </span>
                      <span>{row.price}</span>
                    </>
                  )}
                </p>
                <p className={cx(rows.sum)}>
                  <strong>{row.total}</strong>{" "}
                  <span data-testid="group-card-lesson-count">{row.about}</span>
                </p>
                {row.lessons > 0 ? (
                  <button
                    type="button"
                    className={cx(rows.action)}
                    data-testid="copy-payment-message"
                    data-part="action"
                    aria-label={`Copy message: ${name}`}
                    onClick={() => {
                      onCopyMessage(id);
                    }}
                  >
                    <ClipboardIcon /> Copy message
                  </button>
                ) : (
                  <button
                    type="button"
                    className={cx(rows.action)}
                    data-part="action"
                    aria-label={`Edit Schedule: ${name}`}
                    onClick={() => {
                      onOpenDates(id);
                    }}
                  >
                    <PencilIcon /> Edit Schedule
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
};
