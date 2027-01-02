import { useState, type Ref } from "react";
import type { DateKey, Id } from "../../shared/planner/types";
import type { EditorHandle } from "./editor-handle";
import { GroupFormPage } from "./GroupFormPage";
import { inListOrder } from "./group-order";
import type { ScreenGroup } from "./planner-screen";
import {
  groupsToSetUp,
  nextToSetUp,
  type SetupGroup,
  type TimesDraft,
} from "./times-draft";
import type { Settings } from "./types";

/**
 * The first setup (`#/setup`, batch 8.7): the form of people and times for one
 * group after another, in the order of the group list. A page since batch 10.3.
 *
 * The round lives in this state and not in the browser's history, so Back
 * leaves it at every group. `App` counts the page as one that edits, so no load
 * replaces the planner between two groups.
 *
 * `App` opens it only while a group needs details. After the last group it
 * draws nothing, until the browser has gone back.
 */
type Props = {
  ref: Ref<EditorHandle>;
  groups: readonly ScreenGroup[];
  /** The same groups, as the setup counts them. */
  setupGroups: readonly SetupGroup[];
  today: DateKey;
  settings: Settings;
  timeZone: string;
  onSave: (id: Id, times: TimesDraft) => void;
  /** Asks first when something is typed, and then goes on. */
  onSkip: (next: () => void) => void;
  onClose: () => void;
};

export const GroupSetup = ({
  ref,
  groups,
  setupGroups,
  today,
  settings,
  timeZone,
  onSave,
  onSkip,
  onClose,
}: Props) => {
  const ordered = inListOrder(setupGroups);
  const [total] = useState(() => groupsToSetUp(ordered, today));
  const [at, setAt] = useState(() => ({
    id: nextToSetUp(ordered, null, today)?.id ?? null,
    position: 1,
  }));
  const group = groups.find(({ id }) => id === at.id);
  if (group === undefined) return null;

  const goOn = () => {
    const next = nextToSetUp(ordered, at.id, today);
    // The form goes at once: `onClose` is the browser's Back, which comes
    // later, and a second Save until then would go back twice (DEF-068).
    setAt({ id: next?.id ?? null, position: at.position + 1 });
    if (next === null) onClose();
  };
  return (
    <GroupFormPage
      ref={ref}
      use="round"
      progress={{ position: at.position, total }}
      group={group}
      times={ordered.find(({ id }) => id === at.id) ?? null}
      settings={settings}
      timeZone={timeZone}
      today={today}
      onSave={({ times }) => {
        onSave(group.id, times);
        goOn();
      }}
      onLeave={() => {
        onSkip(goOn);
      }}
    />
  );
};
