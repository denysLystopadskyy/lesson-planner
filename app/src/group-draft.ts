import type { GroupDraft } from "./GroupEditor";
import type { GroupTimes } from "./lesson-times";
import type { Group, Settings } from "./types";

export const emptyDraft = (_settings: Settings): GroupDraft => {
  throw new Error("not implemented");
};

export const draftFromGroup = (
  _group: Group,
  _settings: Settings,
  _times: GroupTimes | null,
): GroupDraft => {
  throw new Error("not implemented");
};
