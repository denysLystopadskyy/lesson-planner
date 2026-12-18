import type { Group, Settings } from "./types";

/**
 * What only the app needs from the limits of batch 8.2: the check of a typed
 * price, and the message of each way in. The limits themselves are in
 * `shared/limits.ts`, where the server reads them too.
 */

export type PriceCheck =
  { ok: true; price: number } | { ok: false; reason: string };

/** The part of the planner an import is compared with. */
export type LimitedPlanner = { groups: Group[]; settings: Settings };

const todo = (): never => {
  throw new Error("not implemented");
};

export const checkPrice: (text: string) => PriceCheck = todo;

/** What the group form says about its price field, or null when it may save. */
export const priceRefusal: (
  name: string,
  text: string,
  unreadable: boolean,
  stored: number | undefined,
) => string | null = todo;

/**
 * What the group form says about its currency, or null. A currency the group
 * already holds is not checked. One it would newly hold is, so a bad default
 * currency is not copied into a group.
 */
export const currencyRefusal: (
  name: string,
  currency: string,
  stored: string | undefined,
) => string | null = todo;

/** What the calendar says about the group that Done would save, or null. */
export const scheduleRefusal: (before: Group, after: Group) => string | null =
  todo;

/** What an import of a CSV or backup file says, or null when it may load. */
export const importRefusal: (
  current: LimitedPlanner,
  next: LimitedPlanner,
) => string | null = todo;
