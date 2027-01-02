import type { Ref } from "react";
import type { Id } from "../../shared/planner/types";
import { cx } from "./cx";
import type { EditorHandle } from "./editor-handle";
import { draftFromGroup, emptyDraft } from "./group-draft";
import { GroupEditor, type GroupDraft } from "./GroupEditor";
import styles from "./GroupPage.module.css";
import type { GroupTimes } from "./lesson-times";
import { lettersRefusal } from "./letters";
import { daysToShow } from "./times-draft";
import type { DateKey, Group, Settings } from "./types";

/**
 * The form of a group as a page (plan batch 10.3). **One form, four uses**, as
 * batch 8.7 made it for the dialog:
 *
 * - `edit`: every field of a group;
 * - `new`: name, price and currency, the first step of Add Group;
 * - `details`: people and times. **Enter details** on Groups, and the last step
 *   of Add Group;
 * - `round`: the same for one group after another (`GroupSetup`).
 */
type Props = {
  ref: Ref<EditorHandle>;
  use: "edit" | "new" | "details" | "round";
  /** The group, or null for a new one. */
  group: Group | null;
  times: GroupTimes | null;
  settings: Settings;
  timeZone: string;
  today: DateKey;
  /** All groups with their signs, for the letters in `edit` (batch 10.4). */
  signs?: readonly { id: Id; name: string; letters: string }[];
  /** "1 of 12", in the round. */
  progress?: { position: number; total: number };
  onSave: (draft: GroupDraft) => void;
  /** **Cancel**, and **Skip** in the round. */
  onLeave: () => void;
};

export const GroupFormPage = ({
  ref,
  use,
  group,
  times,
  settings,
  timeZone,
  today,
  signs = [],
  progress,
  onSave,
  onLeave,
}: Props) => (
  <section
    id="groupPage"
    className={cx(styles.narrow)}
    aria-labelledby="groupPageTitle"
  >
    <div className={cx(styles.head)}>
      <h2 id="groupPageTitle" tabIndex={-1}>
        {group?.name ?? "Add Group"}
      </h2>
      {progress !== undefined && (
        <span id="groupSetupCounter" className={cx(styles.note)}>
          {progress.position} of {progress.total}
        </span>
      )}
    </div>
    <div className={cx(styles.card)}>
      <GroupEditor
        // Another group is another form: it opens with its own values and takes
        // the focus. The page stays as it is.
        key={times?.id ?? "new"}
        ref={ref}
        initial={
          group === null
            ? emptyDraft(settings)
            : draftFromGroup(
                group,
                settings,
                times,
                use === "edit"
                  ? (signs.find(({ id }) => id === times?.id)?.letters ?? null)
                  : null,
              )
        }
        stored={group}
        lettersRefusal={(letters) =>
          lettersRefusal(
            letters,
            signs.filter(({ id }) => id !== times?.id),
          )
        }
        shows={{
          details: use === "edit" || use === "new",
          times: use !== "new",
        }}
        takesOver={progress !== undefined && progress.position > 1}
        days={daysToShow(
          { dates: group?.dates ?? [], usualTimes: times?.usualTimes ?? {} },
          today,
        )}
        timeZone={timeZone}
        saveLabel={
          use === "new"
            ? "Next"
            : progress !== undefined && progress.position < progress.total
              ? "Save and next"
              : "Save"
        }
        other={
          use === "round"
            ? { id: "skipGroupBtn", label: "Skip", onClick: onLeave }
            : { id: "cancelGroupBtn", label: "Cancel", onClick: onLeave }
        }
        onSave={onSave}
      />
    </div>
  </section>
);
