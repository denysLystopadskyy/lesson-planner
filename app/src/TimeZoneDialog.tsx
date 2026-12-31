import { useState } from "react";
import { cx } from "./cx";
import { Dialog } from "./Dialog";
import styles from "./TimesDialog.module.css";

/**
 * The time zone of the account — plan batch 8.7.
 *
 * It decides which day is "today", and it is written on every planned lesson
 * from today on (`withTimeZone`). It has a dialog of its own and not a field
 * in the group editor: one Save of both would change three kinds of data at
 * once, which is trigger 4 of state-management.md.
 */

/**
 * The zones to choose from: the browser's list, `UTC`, and the stored one.
 * The lists differ between browsers (one says Europe/Kiev, another
 * Europe/Kyiv, some leave UTC out), so the stored name is always added, and
 * names are never compared to decide anything else.
 */
const zonesWith = (stored: string): string[] =>
  [...new Set([...Intl.supportedValuesOf("timeZone"), "UTC", stored])].sort();

type Props = {
  /** The stored zone. */
  timeZone: string;
  onSave: (timeZone: string) => void;
  onClose: () => void;
};

export const TimeZoneDialog = ({ timeZone, onSave, onClose }: Props) => {
  const [chosen, setChosen] = useState(timeZone);
  const [zones] = useState(() => zonesWith(timeZone));
  return (
    <Dialog
      id="timeZoneModal"
      label="Time zone"
      describedBy="timeZoneHelp"
      onClose={onClose}
    >
      <form
        className={cx("modal", styles.dialog)}
        onSubmit={(event) => {
          event.preventDefault();
          onSave(chosen);
        }}
      >
        <h3>Time zone</h3>
        <p id="timeZoneHelp">
          “Today” is the date in this time zone, also when you travel. Your
          planned lessons from today on move to it with the same start times:
          17:00 stays 17:00.
        </p>
        <div className="field">
          <label htmlFor="timeZoneSelect">Time zone</label>
          <select
            id="timeZoneSelect"
            value={chosen}
            onChange={(event) => {
              setChosen(event.target.value);
            }}
          >
            {zones.map((zone) => (
              <option key={zone} value={zone}>
                {zone}
              </option>
            ))}
          </select>
        </div>
        <div className={cx("dialog-actions", styles.actions)}>
          <button type="button" onClick={onClose}>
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
