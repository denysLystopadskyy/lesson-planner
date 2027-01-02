import type { GroupSign } from "../../shared/planner/group-signs.ts";
import { cx } from "./cx";
import { GroupBadge } from "./GroupBadge";
import { showCurrency } from "./format";
import { ChevronLeftIcon, PencilIcon } from "./icons";
import type { GroupTimes } from "./lesson-times";
import { MonthlyOverrides } from "./MonthlyOverrides";
import styles from "./GroupPage.module.css";
import { monthKeyOf, overridesOf } from "./schedule";
import { currencyOf } from "./storage";
import { usualTimesText } from "./times-draft";
import type { DateKey, Group, MonthKey, Settings } from "./types";
import { DEFAULT_USUAL_MINUTES } from "../../shared/planner/types";

/**
 * The page of a group (`#/group/<id>`, plan batch 10.3): what it is, and its
 * months with their payment messages. Until then it was the first step of a
 * dialog. It holds no copy, so a load from another device is drawn here. What
 * she changes has a page of its own: `GroupFormPage` and `GroupDatesPage`.
 */
type Props = {
  group: Group;
  times: GroupTimes | null;
  /** Its colour and its letters on the calendar (batch 10.4). */
  sign: GroupSign | null;
  /** How many lessons the payment message of a month counts. */
  chargedIn: (month: MonthKey) => number;
  settings: Settings;
  today: DateKey;
  onAllGroups: () => void;
  onEdit: () => void;
  /** The lesson dates, at a month or at the current one. */
  onOpenDates: (month: MonthKey | null) => void;
  onCopyMessage: (month: MonthKey) => void;
  onDelete: () => void;
};

export const GroupPage = ({
  group,
  times,
  sign,
  chargedIn,
  settings,
  today,
  onAllGroups,
  onEdit,
  onOpenDates,
  onCopyMessage,
  onDelete,
}: Props) => {
  const currency = currencyOf(group, settings);
  return (
    <section id="groupPage" aria-labelledby="groupPageTitle">
      <button
        type="button"
        className={cx("quiet", styles.back)}
        onClick={onAllGroups}
      >
        <ChevronLeftIcon />
        <span>All groups</span>
      </button>
      <div className={cx(styles.head)}>
        <div className={cx(styles.title)}>
          {sign !== null && <GroupBadge {...sign} />}
          <h2 id="groupPageTitle" tabIndex={-1}>
            {group.name}
          </h2>
        </div>
        <button
          id="editGroupInfoBtn"
          type="button"
          aria-label="Edit group details"
          onClick={onEdit}
        >
          Edit
        </button>
      </div>
      <dl id="groupInfoDisplay" className={cx(styles.facts)}>
        <div>
          <dt>Default Price</dt>
          <dd id="groupPriceDisplay">{showCurrency(group.price, currency)}</dd>
        </div>
        <div>
          <dt>Participants</dt>
          <dd id="groupParticipantsDisplay">
            {times?.participants ?? "Not entered yet"}
          </dd>
        </div>
        <div>
          <dt>Usual times</dt>
          <dd id="groupUsualTimesDisplay">{usualTimesText(times)}</dd>
        </div>
        <div>
          <dt>Usual length</dt>
          {/* The stored value, not the one the editor proposes. */}
          <dd id="groupUsualMinutesDisplay">
            {times?.usualMinutes ?? DEFAULT_USUAL_MINUTES} minutes
          </dd>
        </div>
      </dl>
      <section id="monthlySection" aria-labelledby="months-heading">
        <div className={cx(styles.head)}>
          <h3 id="months-heading">Months</h3>
          <button
            id="editScheduleBtn"
            type="button"
            onClick={() => {
              onOpenDates(null);
            }}
          >
            <PencilIcon /> Edit Schedule
          </button>
        </div>
        <MonthlyOverrides
          overrides={overridesOf(group)}
          chargedIn={chargedIn}
          currentMonthKey={monthKeyOf(today)}
          groupPrice={group.price}
          currency={currency}
          onOpenMonth={onOpenDates}
          onCopyMessage={onCopyMessage}
        />
      </section>
      <button
        id="deleteGroupBtn"
        type="button"
        className={cx("danger", styles.delete)}
        onClick={onDelete}
      >
        Delete Group
      </button>
    </section>
  );
};
