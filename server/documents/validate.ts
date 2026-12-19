import type { DocumentKey } from "../../shared/documents.ts";
import {
  describeLimitBreak,
  groupLimitBreaks,
  newLimitBreaks,
  settingsLimitBreaks,
  type LimitBreak,
} from "../../shared/limits.ts";
import { isStorableText } from "../../shared/planner/changes.ts";

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

const isDateList = (value: unknown): boolean =>
  Array.isArray(value) &&
  value.every((date) => typeof date === "string" && DATE.test(date));

const isMonthRow = (value: unknown): boolean =>
  isRecord(value) &&
  isFiniteNumber(value["price"]) &&
  isDateList(value["dates"]);

const isGroup = (value: unknown): boolean => {
  if (!isRecord(value)) return false;
  const { name, price, currency, dates, monthlyOverrides } = value;
  if (typeof name !== "string" || name.trim() === "") return false;
  if (!isFiniteNumber(price) || !isDateList(dates)) return false;
  // Both are absent in data written by older versions (DEF-003).
  if (currency !== undefined && typeof currency !== "string") return false;
  if (monthlyOverrides === undefined) return true;
  return (
    isRecord(monthlyOverrides) &&
    Object.entries(monthlyOverrides).every(
      ([month, row]) => MONTH.test(month) && isMonthRow(row),
    )
  );
};

/**
 * Does any string in this value, or any property name, hold text Postgres
 * cannot store: U+0000 or a lone surrogate (DEF-049)?
 *
 * Postgres `jsonb` refuses both, so a body holding one would fail in the
 * database and answer 500, which the app repeats without end. Refusing it here
 * makes it a 400 (batch 6.1 review). The app's own loader keeps such strings
 * (storage-data-contract.md).
 */
const holdsUnstorableText = (value: unknown): boolean => {
  if (typeof value === "string") return !isStorableText(value);
  if (Array.isArray(value)) return value.some(holdsUnstorableText);
  if (isRecord(value)) {
    return Object.entries(value).some(
      ([name, item]) => !isStorableText(name) || holdsUnstorableText(item),
    );
  }
  return false;
};

/**
 * Is this a body the app could have stored under this key?
 *
 * The shapes are the storage contract's (storage-data-contract.md, "The three
 * keys"). The app's loader **mends** a bad value; this check **refuses** one,
 * because a server copy is what every device loads next, and a mend made here
 * would be made silently. Properties the contract does not name are allowed,
 * so that nothing the legacy app wrote is refused for an extra field.
 *
 * `api/validation-parity.test.ts` runs the app's fixtures through both this
 * and the app's loader, which is what keeps the two from drifting.
 */
export const validateDocument = (key: DocumentKey, body: unknown): boolean => {
  if (holdsUnstorableText(body)) return false;
  switch (key) {
    case "data":
      return Array.isArray(body) && body.every(isGroup);
    case "settings":
      return (
        isRecord(body) &&
        typeof body["defaultCurrency"] === "string" &&
        body["defaultCurrency"] !== ""
      );
    case "template":
      // `null` means "use the default template", as an absent key does.
      return body === null || typeof body === "string";
  }
};

const limitBreaksOf = (key: DocumentKey, body: unknown): LimitBreak[] => {
  if (key === "data") return groupLimitBreaks(body);
  return key === "settings" ? settingsLimitBreaks(body) : [];
};

/**
 * Why `body` may not replace `stored`, or null (batch 8.2). Only a break that
 * `body` adds is refused, so a value stored before the limits existed never
 * blocks a save. It is kept as sent. `stored` is `null` for a new document.
 */
export const limitRefusal = (
  key: DocumentKey,
  body: unknown,
  stored: unknown,
): string | null => {
  const [first] = newLimitBreaks(
    limitBreaksOf(key, stored),
    limitBreaksOf(key, body),
  );
  return first === undefined ? null : describeLimitBreak(first);
};
