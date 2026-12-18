/**
 * The limits on stored values (batch 8.2), used by the app and by the server.
 *
 * Code in `shared/` runs in the browser and on the server, so it imports
 * nothing from either side.
 */

/** One stored value that breaks a limit. */
export type LimitBreak = {
  kind: "price" | "month price" | "currency" | "default currency" | "date";
  value: unknown;
  /** The group it is in; absent for the default currency. */
  group?: string;
  /** The month row it is in, "YYYY-MM"; absent for the group itself. */
  month?: string;
};

const todo = (): never => {
  throw new Error("not implemented");
};

export const isPrice: (value: unknown) => boolean = todo;
export const isCurrencyCode: (value: unknown) => boolean = todo;
export const groupLimitBreaks: (groups: unknown) => LimitBreak[] = todo;
export const settingsLimitBreaks: (settings: unknown) => LimitBreak[] = todo;
export const newLimitBreaks: (
  stored: readonly LimitBreak[],
  next: readonly LimitBreak[],
) => LimitBreak[] = todo;
export const describeLimitBreak: (found: LimitBreak) => string = todo;
