import {
  DEFAULT_CURRENCY,
  DEFAULT_USUAL_MINUTES,
  type Settings,
} from "../../shared/planner/types";

/**
 * What a new group starts with (batch 10.2).
 *
 * A document from before that batch has no price and no length, and that means
 * 0 and 90. **Read them through `fullSettings` only.** The store keeps the
 * document as it came: a filled copy would differ from the saved one, so every
 * account would show an unsaved change, and an older backup file would no
 * longer match its checksum (docs/plan/p10-02-account.md).
 */

/** Settings with every value there. */
export type FullSettings = Required<Settings>;

/** What an account starts with, and what Clear All Data goes back to. */
export const FIRST_SETTINGS: FullSettings = {
  defaultCurrency: DEFAULT_CURRENCY,
  defaultPriceMinor: 0,
  defaultMinutes: DEFAULT_USUAL_MINUTES,
};

export const fullSettings = (settings: Settings): FullSettings => ({
  ...FIRST_SETTINGS,
  ...settings,
});
