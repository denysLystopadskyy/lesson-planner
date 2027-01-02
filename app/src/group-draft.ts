import type { GroupDraft } from "./GroupEditor";
import type { GroupTimes } from "./lesson-times";
import { fullSettings } from "./settings";
import { currencyOf } from "./storage";
import { draftOfTimes } from "./times-draft";
import type { Group, Settings } from "./types";

/**
 * What the form of a group opens with. **Her defaults are for a new group
 * only** (batch 10.2): an existing group keeps its own values.
 */

export const emptyDraft = (settings: Settings): GroupDraft => {
  const { defaultCurrency, defaultPriceMinor, defaultMinutes } =
    fullSettings(settings);
  return {
    name: "Untitled Group",
    price: String(defaultPriceMinor / 100),
    currency: defaultCurrency,
    letters: null,
    times: draftOfTimes(null, defaultMinutes),
  };
};

export const draftFromGroup = (
  group: Group,
  settings: Settings,
  times: GroupTimes | null,
  letters: string | null,
): GroupDraft => ({
  name: group.name,
  price: String(group.price),
  currency: currencyOf(group, settings),
  letters,
  times: draftOfTimes(times, fullSettings(settings).defaultMinutes),
});
