import type { Settings } from "../../shared/planner/types";
import { checkPrice, defaultMinutesRefusal } from "./limits";
import { fullSettings, type FullSettings } from "./settings";

/**
 * What the form of the defaults holds while she types (batch 10.2). Every
 * field is the text of its input, as in `times-draft.ts`.
 */
export type DefaultsDraft = {
  price: string;
  currency: string;
  minutes: string;
};

/** Why each field was refused, or null. Both can be wrong at once. */
export type DefaultsRefusal = { price: string | null; minutes: string | null };

export const draftOfDefaults = (settings: Settings): DefaultsDraft => {
  const { defaultCurrency, defaultPriceMinor, defaultMinutes } =
    fullSettings(settings);
  return {
    price: String(defaultPriceMinor / 100),
    currency: defaultCurrency,
    minutes: String(defaultMinutes),
  };
};

export const defaultsRefusal = (draft: DefaultsDraft): DefaultsRefusal => {
  const price = checkPrice(draft.price);
  return {
    price: price.ok ? null : price.reason,
    minutes: defaultMinutesRefusal(draft.minutes),
  };
};

/**
 * The refusals to show: of what she **tried** to save, and only while the field
 * still holds it. So a reason goes when she types, and also when the planner
 * under the form is replaced and the field shows another value.
 */
export const shownRefusal = (
  tried: DefaultsDraft | null,
  draft: DefaultsDraft,
): DefaultsRefusal => {
  if (tried === null) return { price: null, minutes: null };
  const refusal = defaultsRefusal(tried);
  return {
    price: tried.price === draft.price ? refusal.price : null,
    minutes: tried.minutes === draft.minutes ? refusal.minutes : null,
  };
};

/**
 * What the form saves. Call it only after `defaultsRefusal` refused nothing.
 * An empty price is 0.
 */
export const settingsOfDraft = (draft: DefaultsDraft): FullSettings => ({
  defaultCurrency: draft.currency,
  // Rounded: 0.29 * 100 is a hair under 29 for the computer.
  defaultPriceMinor: Math.round(Number(draft.price) * 100),
  defaultMinutes: Number(draft.minutes),
});
