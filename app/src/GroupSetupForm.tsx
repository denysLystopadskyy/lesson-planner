import { useState } from "react";
import type { GroupItem, Id } from "../../shared/planner/types";
import { cx } from "./cx";
import { Dialog } from "./Dialog";
import styles from "./TimesDialog.module.css";
import {
  focusField,
  GroupTimesFields,
  unreadableField,
} from "./GroupTimesFields";
import type { GroupTimes } from "./lesson-times";
import {
  draftOfTimes,
  timesOfDraft,
  timesRefusal,
  type TimesDraft,
  type TimesRefusal,
} from "./times-draft";

/**
 * Participants and usual times of **all** groups in one form — plan batch 8.7
 * (the design, "The lessons from before this feature": "One form shows all
 * groups, so she does not open each group").
 *
 * One Save saves every group, or none: a refused value names its group, and
 * nothing is saved. What she typed is a copy (`drafts`), so the dialog counts
 * as an open editor in `App`: no load replaces the planner under it.
 *
 * The time zone is only shown. It has a dialog of its own on the account
 * page, because one Save of both would change three kinds of data at once
 * (state-management.md, trigger 4).
 */
type Props = {
  /** In the order of the screen. */
  groups: readonly GroupItem[];
  timeZone: string;
  onSave: (times: GroupTimes[]) => void;
  onClose: () => void;
};

const fieldsId = (id: Id): string => `setup-${id}`;

export const GroupSetupForm = ({
  groups,
  timeZone,
  onSave,
  onClose,
}: Props) => {
  const [first] = useState(
    () => new Map(groups.map((group) => [group.id, draftOfTimes(group)])),
  );
  const [drafts, setDrafts] = useState<ReadonlyMap<Id, TimesDraft>>(first);
  const [refusal, setRefusal] = useState<(TimesRefusal & { id: Id }) | null>(
    null,
  );

  const draftOf = (group: GroupItem): TimesDraft =>
    drafts.get(group.id) ?? draftOfTimes(group);

  /** Asks only when there is something to lose, as the calendar does. */
  const requestClose = () => {
    const typed = groups.some(
      (group) =>
        JSON.stringify(drafts.get(group.id)) !==
        JSON.stringify(first.get(group.id)),
    );
    if (
      typed &&
      !window.confirm("Discard what you typed? It has not been saved yet.")
    ) {
      return;
    }
    onClose();
  };

  const save = () => {
    for (const group of groups) {
      const refused = timesRefusal(
        group.name,
        draftOf(group),
        unreadableField(fieldsId(group.id)),
      );
      if (refused !== null) {
        setRefusal({ ...refused, id: group.id });
        focusField(fieldsId(group.id), refused.field);
        return;
      }
    }
    onSave(groups.map((group) => timesOfDraft(group.id, draftOf(group))));
  };

  return (
    <Dialog
      id="groupSetupModal"
      label="Participants and times"
      onClose={requestClose}
    >
      <form
        className={cx("modal", styles.dialog)}
        // The browser's own check cannot name the group (DEF-044).
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <h3>Participants and times</h3>
        <p>
          A new usual time or length also changes the planned lessons from today
          on. A lesson that you changed by hand stays as it is.
        </p>
        <p>
          All times are in the time zone {timeZone}. You can change it on the
          account page.
        </p>
        {groups.map((group) => (
          <GroupTimesFields
            key={group.id}
            id={fieldsId(group.id)}
            legend={group.name}
            draft={draftOf(group)}
            onChange={(next) => {
              setRefusal(null);
              setDrafts(new Map(drafts).set(group.id, next));
            }}
            refusal={refusal?.id === group.id ? refusal : null}
            reasonId="groupSetupError"
          />
        ))}
        <div className={cx("dialog-actions", styles.actions)}>
          <button type="button" onClick={requestClose}>
            Cancel
          </button>
          <button type="submit" className="primary">
            Save
          </button>
        </div>
      </form>
    </Dialog>
  );
};
