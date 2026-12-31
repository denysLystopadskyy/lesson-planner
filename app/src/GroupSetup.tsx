import { useState } from "react";
import type { DateKey, Id } from "../../shared/planner/types";
import { GroupModal } from "./GroupModal";
import { inListOrder } from "./group-order";
import {
  groupsToSetUp,
  nextToSetUp,
  type SetupGroup,
  type TimesDraft,
} from "./times-draft";
import type { ScreenGroup } from "./planner-screen";
import type { Settings } from "./types";

/**
 * The first setup (`#/setup`, batch 8.7): the group dialog for one group after
 * another, in the order of the group list.
 *
 * The round lives in this state and not in the browser's history, so Back
 * closes the dialog at every group. The dialog stays open between two groups,
 * so the guard of `App` against a load covers the whole round.
 *
 * `App` opens it only while a group needs details. After the last group it
 * draws nothing, until the browser has gone back.
 */
type Props = {
  groups: readonly ScreenGroup[];
  /** The same groups, as the setup counts them. */
  setupGroups: readonly SetupGroup[];
  today: DateKey;
  settings: Settings;
  timeZone: string;
  onSave: (id: Id, times: TimesDraft) => void;
  onClose: () => void;
};

export const GroupSetup = ({
  groups,
  setupGroups,
  today,
  settings,
  timeZone,
  onSave,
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
  return (
    <GroupModal
      use="setup"
      progress={{ position: at.position, total }}
      group={group}
      times={ordered.find(({ id }) => id === at.id) ?? null}
      settings={settings}
      timeZone={timeZone}
      onSaveTimes={(times) => {
        onSave(group.id, times);
      }}
      onNextGroup={() => {
        const next = nextToSetUp(ordered, at.id, today);
        // The dialog goes at once: `onClose` is the browser's Back, which
        // comes later, and a second Save until then would go back twice
        // (DEF-068).
        setAt({ id: next?.id ?? null, position: at.position + 1 });
        if (next === null) onClose();
      }}
      onClose={onClose}
    />
  );
};
