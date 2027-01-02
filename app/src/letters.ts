import { isStorableText } from "../../shared/planner/changes.ts";
import { lookOf } from "../../shared/planner/group-signs.ts";
import type { Id } from "../../shared/planner/types";
import { isGroupLetters } from "../../shared/limits.ts";

/**
 * The letters of a group as she types them in **Edit** (batch 10.4). The app
 * never makes the same letters twice, so it does not take them from her either.
 */

const RULE = "Type one or two letters or digits, for example TC.";

/** Capital letters, with no space at the ends. "ß" has no single capital. */
export const typedLetters = (text: string): string =>
  Array.from(text.trim())
    .map((letter) => {
      const capital = letter.toUpperCase();
      return Array.from(capital).length === 1 ? capital : letter;
    })
    .join("");

/** Why these letters cannot be saved, or `null`. */
export const lettersRefusal = (
  text: string,
  others: readonly { id: Id; name: string; letters: string }[],
): string | null => {
  const letters = typedLetters(text);
  if (!isGroupLetters(letters) || !isStorableText(letters)) return RULE;
  const same = others.find(
    (group) => lookOf(group.letters) === lookOf(letters),
  );
  return same === undefined
    ? null
    : `“${same.name}” has these letters. Choose others.`;
};
