import {
  DEFAULT_CURRENCY,
  type Group,
  type MonthKey,
  type MonthOverride,
  type Settings,
} from "./types";

/**
 * Checking the shape of the planner's stored values, and two small readings of
 * a group.
 *
 * **Until batch 7.5 this module also read and wrote the three `localStorage`
 * keys**, for the planner that worked signed out. That planner is gone (issue
 * #104, option B), and so is every read and write of `localStorage`: a planner
 * an old browser still holds is not read and not deleted (the design of batch
 * 7.5). Git history has the old module; storage-data-contract.md keeps the key
 * names and shapes.
 *
 * What stays is the shape check. Her account's documents pass through it on
 * the way to the screen (`remote-sync.ts`): the server refuses bad shapes on
 * the way in, but the screen must never trust a body more than its own checks.
 *
 * ## Why loading repairs rather than rejects
 *
 * A shape check can refuse the payload or mend it. This one mends it, and the
 * rule it follows is **never drop what the user can still use**: a missing list
 * becomes an empty list, a bad field is discarded on its own, and a whole group
 * goes only when it has no name to show it under. A group is irreplaceable and
 * a price is retypeable, so a group with a zero price beats no group at all.
 * This is DEF-021's fix: a value that was valid JSON and the wrong shape used
 * to reach the render and throw there.
 *
 * Every mend is reported in `repairs`, because quietly changing stored data is
 * the same sin as quietly failing to store it. Only a value with no group in it
 * — a value that is not a list — is refused outright.
 */

export type LoadResult<T> =
  | {
      ok: true;
      value: T;
      /**
       * What had to be mended to make the stored value usable. Absent on a
       * clean load, so a caller can treat it as "nothing to say".
       */
      repairs?: string[];
    }
  | { ok: false; raw: string; error: string };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/** A validated value, and the list of mends it took to get there. */
type Validated<T> = { value: T; repairs: string[] };

/** Mends one group's month rows. A month is never dropped, only emptied. */
const validateOverrides = (
  name: string,
  stored: Record<string, unknown>,
  repairs: string[],
): Record<MonthKey, MonthOverride> => {
  const overrides: Record<MonthKey, MonthOverride> = {};
  for (const [monthKey, value] of Object.entries(stored)) {
    if (!isRecord(value)) {
      repairs.push(`“${name}”, ${monthKey}: the stored month was not a month.`);
      continue;
    }
    const price = value["price"];
    const dates = value["dates"];
    if (!isNumber(price)) {
      repairs.push(
        `“${name}”, ${monthKey}: the stored price was not a number, so it now reads 0.`,
      );
    }
    if (!Array.isArray(dates)) {
      // The shape behind DEF-021: `monthsToRender` reads `.length` of this.
      repairs.push(
        `“${name}”, ${monthKey}: there was no list of dates, so the month starts empty.`,
      );
    }
    overrides[monthKey] = {
      price: isNumber(price) ? price : 0,
      dates: Array.isArray(dates)
        ? dates.filter((date): date is string => typeof date === "string")
        : [],
    };
  }
  return overrides;
};

/** Mends the list of groups, or refuses a value that holds no groups at all. */
const validateGroups = (parsed: unknown): Validated<Group[]> | null => {
  if (!Array.isArray(parsed)) return null;

  const repairs: string[] = [];
  const groups: Group[] = [];

  parsed.forEach((entry, index) => {
    const position = `entry ${String(index + 1)}`;
    if (!isRecord(entry)) {
      repairs.push(`Dropped ${position}: it was not a group.`);
      return;
    }

    const name = entry["name"];
    if (typeof name !== "string" || name.trim() === "") {
      // The one unrepairable case. A group with no name has nothing to show it
      // under and nothing to tell the user they have lost.
      repairs.push(`Dropped ${position}: it had no name.`);
      return;
    }

    const price = entry["price"];
    if (!isNumber(price)) {
      repairs.push(
        `“${name}”: the stored price was not a number, so it now reads 0.`,
      );
    }

    const group: Group = {
      name,
      price: isNumber(price) ? price : 0,
      dates: [],
    };

    const dates = entry["dates"];
    if (Array.isArray(dates)) {
      group.dates = dates.filter(
        (date): date is string => typeof date === "string",
      );
      const dropped = dates.length - group.dates.length;
      if (dropped > 0) {
        repairs.push(
          `“${name}”: dropped ${String(dropped)} stored date(s) that were not dates.`,
        );
      }
    } else {
      repairs.push(
        `“${name}”: there was no list of dates, so the group starts with none.`,
      );
    }

    // Both optional fields are left off entirely when unusable, rather than set
    // to undefined: `currency` absent is a documented state that falls back to
    // the app default (DEF-003), and an absent `monthlyOverrides` is what data
    // from an older version looks like.
    const currency = entry["currency"];
    if (typeof currency === "string") {
      group.currency = currency;
    } else if (currency !== undefined) {
      repairs.push(
        `“${name}”: the stored currency was not a currency code, so the default applies.`,
      );
    }

    const overrides = entry["monthlyOverrides"];
    if (isRecord(overrides)) {
      group.monthlyOverrides = validateOverrides(name, overrides, repairs);
    } else if (overrides !== undefined) {
      repairs.push(`“${name}”: the stored month rows were not month rows.`);
    }

    groups.push(group);
  });

  return { value: groups, repairs };
};

/**
 * Mends the settings, and never refuses them.
 *
 * Unlike the groups there is nothing here worth recovering by hand: the one
 * field has a sane default, and every screen works without knowing the stored
 * value was wrong. Falling back is the whole repair.
 */
const validateSettings = (parsed: unknown): Validated<Settings> => {
  const fallback: Settings = { defaultCurrency: DEFAULT_CURRENCY };
  if (!isRecord(parsed)) {
    return {
      value: fallback,
      repairs: [
        "The stored settings were not settings, so the defaults apply.",
      ],
    };
  }
  const currency = parsed["defaultCurrency"];
  if (typeof currency === "string" && currency !== "") {
    return { value: { defaultCurrency: currency }, repairs: [] };
  }
  return {
    value: fallback,
    repairs: [
      "The stored default currency was not a currency code, so the default applies.",
    ],
  };
};

/**
 * The checks, for a value from her account (plan batch 6.2). The server
 * refuses bad shapes on the way in, so a repair here is rare.
 */
const fromValue = <T>(
  value: unknown,
  validate: (parsed: unknown) => Validated<T> | null,
  refusal: string,
): LoadResult<T> => {
  const validated = validate(value);
  if (validated === null) {
    return { ok: false, raw: JSON.stringify(value), error: refusal };
  }
  return validated.repairs.length === 0
    ? { ok: true, value: validated.value }
    : { ok: true, value: validated.value, repairs: validated.repairs };
};

export const groupsFromValue = (value: unknown): LoadResult<Group[]> =>
  fromValue(value, validateGroups, "The saved data was not a list of groups.");

export const settingsFromValue = (value: unknown): LoadResult<Settings> =>
  fromValue(value, validateSettings, "The saved settings could not be read.");

/**
 * The effective currency for a group.
 *
 * A group written by an older version has no `currency`, and the legacy app
 * throws `Currency code is required with currency style.` when it formats one
 * (DEF-003). Falling back here is what stops the port inheriting that.
 */
export const currencyOf = (group: Group, settings: Settings): string =>
  group.currency ?? settings.defaultCurrency;

/** Total planned lessons, counted the way the legacy card counts them. */
export const lessonCountOf = (group: Group): number => group.dates.length;
