import {
  describeLimitBreak,
  groupLimitBreaks,
  isCurrencyCode,
  isLessonMinutes,
  isParticipants,
  isPrice,
  newLimitBreaks,
  PRICE_RULE,
  settingsLimitBreaks,
  type LimitBreak,
} from "../../shared/limits";
import { formatCurrency } from "./format";
import type { Group, Settings } from "./types";

/**
 * What only the app needs from the limits of batch 8.2: the check of a typed
 * price, and the message of each way in. The limits themselves are in
 * `shared/limits.ts`, where the server reads them too.
 *
 * Every check here refuses only what a change would add. A value she has not
 * touched, stored before the limits existed, blocks nothing.
 */

export type PriceCheck =
  { ok: true; price: number } | { ok: false; reason: string };

/** The part of the planner an import is compared with. */
export type LimitedPlanner = { groups: Group[]; settings: Settings };

const NOT_A_NUMBER = "Type a number, for example 250 or 250.50.";

/**
 * A price as typed. An empty text is 0, as the forms have always read it. Only
 * plain digits with a dot are a number here: `1e3` and `0x10` are refused.
 */
export const checkPrice = (text: string): PriceCheck => {
  const trimmed = text.trim();
  if (trimmed === "") return { ok: true, price: 0 };
  if (trimmed.includes(",")) {
    return { ok: false, reason: "Use a dot for decimals, for example 250.50." };
  }
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(trimmed)) {
    return { ok: false, reason: NOT_A_NUMBER };
  }
  const price = Number(trimmed);
  return isPrice(price)
    ? { ok: true, price }
    : { ok: false, reason: PRICE_RULE };
};

/**
 * What the group form says about its price field, or null when it may save.
 *
 * `unreadable` is the number field's `validity.badInput`: it hands the app an
 * empty text for what it cannot read, and saving that as 0 would be a silent
 * change.
 */
export const priceRefusal = (
  name: string,
  text: string,
  unreadable: boolean,
  stored: number | undefined,
): string | null => {
  if (unreadable) {
    return `“${name}”: that price is not a number. ${NOT_A_NUMBER}`;
  }
  if (stored !== undefined && text === String(stored)) return null;
  const result = checkPrice(text);
  return result.ok
    ? null
    : `“${name}”: the price ${text} is not allowed. ${result.reason}`;
};

/**
 * What the group form says about its currency, or null. A currency the group
 * already holds is not checked. One it would newly hold is, so a bad default
 * currency is not copied into a group.
 */
export const currencyRefusal = (
  name: string,
  currency: string,
  stored: string | undefined,
): string | null =>
  currency === stored || isCurrencyCode(currency)
    ? null
    : describeLimitBreak({ kind: "currency", group: name, value: currency });

/** What the calendar says about the group that Done would save, or null. */
export const scheduleRefusal = (before: Group, after: Group): string | null => {
  const [first] = newLimitBreaks(
    groupLimitBreaks([before]),
    groupLimitBreaks([after]),
  );
  return first === undefined ? null : describeLimitBreak(first);
};

const breaksOf = ({ groups, settings }: LimitedPlanner): LimitBreak[] => [
  ...groupLimitBreaks(groups),
  ...settingsLimitBreaks(settings),
];

/**
 * What an import of a CSV or backup file says, or null when it may load. The
 * file is compared with the planner on screen, so her own backup loads again.
 */
export const importRefusal = (
  current: LimitedPlanner,
  next: LimitedPlanner,
): string | null => {
  const [first] = newLimitBreaks(breaksOf(current), breaksOf(next));
  return first === undefined
    ? null
    : `${describeLimitBreak(first)} Nothing has been changed.`;
};

/**
 * Why no payment message is written for a group, or null (DEF-045). Only a
 * code the amount cannot be formatted with is refused. A stored `pln` breaks a
 * limit and still gives a correct message, so it must not stop her.
 */
export const messageRefusal = (
  name: string,
  currency: string,
): string | null => {
  try {
    formatCurrency(0, currency);
    return null;
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return describeLimitBreak({
      kind: "currency",
      group: name,
      value: currency,
    });
  }
};

const PARTICIPANTS_HELP =
  "Type a whole number from 1 to 500, or leave it empty.";
const MINUTES_HELP = "Type a whole number from 5 to 1440.";

/** Only plain digits are a whole number here, as in `checkPrice`. */
const wholeNumber = (text: string): number | null =>
  /^\d+$/.test(text.trim()) ? Number(text.trim()) : null;

/**
 * What a form says about the number of participants (batch 8.7), or null when
 * it may save. Empty means "not entered yet" and is allowed. `unreadable` is
 * the field's `validity.badInput`, as in `priceRefusal`.
 */
export const participantsRefusal = (
  name: string,
  text: string,
  unreadable: boolean,
): string | null => {
  if (unreadable) {
    return `“${name}”: the number of participants is not a number. ${PARTICIPANTS_HELP}`;
  }
  return text.trim() === "" || isParticipants(wholeNumber(text))
    ? null
    : `“${name}”: ${text} participants is not allowed. ${PARTICIPANTS_HELP}`;
};

/**
 * What the form of the defaults says about the lesson length (batch 10.2), or
 * null. It names no group, because there is none.
 */
export const defaultMinutesRefusal = (text: string): string | null => {
  const typed = text.trim();
  if (typed === "") return `The length is missing. ${MINUTES_HELP}`;
  return isLessonMinutes(wholeNumber(typed))
    ? null
    : `${typed} is not allowed. ${MINUTES_HELP}`;
};

/** What a form says about a length in minutes (batch 8.7), or null. */
export const minutesRefusal = (
  name: string,
  text: string,
  unreadable: boolean,
): string | null => {
  if (unreadable || text.trim() === "") {
    return `“${name}”: the length is missing. ${MINUTES_HELP}`;
  }
  return isLessonMinutes(wholeNumber(text))
    ? null
    : `“${name}”: a length of ${text} minutes is not allowed. ${MINUTES_HELP}`;
};
