import { GROUP_COLORS, isGroupColor } from "../limits.ts";
import type { GroupItem } from "./types.ts";

/**
 * The sign of a group on the calendar: its colour and its letters (batch 10.4).
 * The rules are "Group colours" and "Group badge and chip" of the design system
 * of 2026-12-31; docs/plan/p10-04-calendar.md names the choices made here.
 *
 * **A group keeps its sign for life, so a sign must be saved.** What these
 * functions work out for a group without one depends on the other groups: it can
 * change when one of them goes. So every edit of the planner takes the groups
 * through `withSigns` first and saves what it gives.
 */

export type GroupSign = {
  /** 1 to 8: the place in the list of the design system, "Group colours". */
  color: number;
  /** One or two characters, such as "TC", "B2" or "РГ". */
  letters: string;
};

/**
 * A group from before this batch has no sign, or only a part of one. The
 * database gives `null` for an empty column, and a saved item lacks the field.
 */
export type GroupToSign = Pick<GroupItem, "id" | "name" | "position"> & {
  [Part in keyof GroupSign]?: GroupSign[Part] | null;
};

/**
 * The first letters of two words, or the first two letters of one. Accents that
 * are not part of a letter go (a stress mark), and "??" stands for a name with
 * no letter and no digit.
 */
export const lettersOf = (name: string): string => {
  const words = name
    .normalize("NFC")
    .toUpperCase()
    .split(/[\s,]+/)
    .map((word) => word.match(/[\p{L}\p{N}]/gu) ?? [])
    .filter((word) => word.length > 0);
  const [first = ["?", "?"], second] = words;
  return (
    second === undefined ? first.slice(0, 2) : [first[0], second[0]]
  ).join("");
};

/** Cyrillic capitals that look like a Latin one, and that Latin one. */
const CYRILLIC = "АВЕІКМНОРСТУХ";
const LATIN = "ABEIKMHOPCTYX";
/** The same text for two pairs of letters that look the same on a badge. */
export const lookOf = (letters: string): string =>
  letters.replace(/./gu, (letter) => {
    const at = CYRILLIC.indexOf(letter);
    return at === -1 ? letter : LATIN.charAt(at);
  });

/** What follows the first letter when the two letters are taken. */
const NEXT = Array.from("23456789ABCDEFGHIJKLMNOPQRSTUVWXYZ");

/** Letters for a name that no group has yet; they become taken. */
const takeLetters = (name: string, taken: Set<string>): string => {
  const plain = lettersOf(name);
  const [first = ""] = plain;
  const free = [plain, ...NEXT.map((next) => first + next)].find(
    (letters) => !taken.has(lookOf(letters)),
  );
  // More than 34 groups with one first letter: two of them look the same.
  const letters = free ?? plain;
  taken.add(lookOf(letters));
  return letters;
};

/** The first of the colours that the fewest groups have; it gets one more. */
const takeColor = (uses: number[]): number => {
  const index = uses.indexOf(Math.min(...uses));
  uses[index] = (uses[index] ?? 0) + 1;
  return index + 1;
};

/** The order on every screen (`screenGroupsOf`). */
const byPlace = (a: GroupToSign, b: GroupToSign): number =>
  a.position - b.position || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

const hasSign = <T extends GroupToSign>(group: T): group is T & GroupSign =>
  group.color != null && group.letters != null;

/**
 * The groups after an edit, each with its sign (batch 10.4, C14). A group that
 * was there before keeps the sign that the screen showed then, also when the
 * edit takes away a group that it depended on. Only then do new groups get one.
 */
export const withSignsOfBefore = <T extends GroupToSign>(
  before: readonly T[],
  after: readonly T[],
): (T & GroupSign)[] => {
  const shown = new Map(withSigns(before).map((group) => [group.id, group]));
  return withSigns(
    after.map((group) => {
      const was = shown.get(group.id);
      return was === undefined || hasSign(group)
        ? group
        : {
            ...group,
            color: group.color ?? was.color,
            letters: group.letters ?? was.letters,
          };
    }),
  );
};

/**
 * The groups, in the order given, each with a colour and letters. What a group
 * has already is never changed, and a group that has both stays the same object.
 */
export const withSigns = <T extends GroupToSign>(
  groups: readonly T[],
): (T & GroupSign)[] => {
  const taken = new Set<string>();
  const uses = Array.from({ length: GROUP_COLORS }, () => 0);
  for (const { color, letters } of groups) {
    if (isGroupColor(color)) uses[color - 1] = (uses[color - 1] ?? 0) + 1;
    if (letters != null) taken.add(lookOf(letters));
  }
  const signed = new Array<T & GroupSign>(groups.length);
  const places = [...groups.entries()].sort(([, a], [, b]) => byPlace(a, b));
  for (const [index, group] of places) {
    signed[index] = hasSign(group)
      ? group
      : {
          ...group,
          color: group.color ?? takeColor(uses),
          letters: group.letters ?? takeLetters(group.name, taken),
        };
  }
  return signed;
};
