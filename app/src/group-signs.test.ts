import { describe, expect, it } from "vitest";

import { isGroupColor, isGroupLetters } from "../../shared/limits.ts";
import { isStorableText } from "../../shared/planner/changes.ts";
import {
  type GroupSign,
  type GroupToSign,
  lettersOf,
  withSigns,
} from "../../shared/planner/group-signs.ts";

/**
 * The colour and the two letters of a group (batch 10.4, C3 to C7). The test
 * basis is "Group colours" and "Group badge and chip" of the design system of
 * 2026-12-31, and the demo that the owner approved on 2027-01-01. The page is
 * docs/plan/p10-04-calendar.md.
 */

const groups = (...names: string[]): GroupToSign[] =>
  names.map((name, position) => ({ id: `id-${name}`, name, position }));

const signsById = (
  signed: readonly (GroupToSign & GroupSign)[],
): Record<string, string> =>
  Object.fromEntries(
    signed.map(({ id, color, letters }) => [id, `${String(color)} ${letters}`]),
  );
const letters = (signed: readonly GroupSign[]) =>
  signed.map((group) => group.letters);
const colors = (signed: readonly GroupSign[]) =>
  signed.map((group) => group.color);

describe("C3 the letters that a name gives — equivalence partitioning", () => {
  it.each([
    ["two words", "Teens Club", "TC"],
    ["more than two words", "Morning talk for adults", "MT"],
    ["one word", "Beginners", "BE"],
    ["one letter", "A", "A"],
    ["a word and a number", "Group 2", "G2"],
    ["a level", "B1", "B1"],
    ["small letters", "teens club", "TC"],
    ["a comma with no space", "Adults,evening", "AE"],
    ["spaces at the ends and a hard space", "  Teens\u00a0Club ", "TC"],
    ["a quote and brackets first", "«Teens» (club)", "TC"],
    ["a dash between two words", "Teens – club", "TC"],
    ["a hyphen inside one word", "Pre-teens", "PR"],
    ["two words in Cyrillic", "Ранкова група", "РГ"],
    ["one word in Cyrillic", "Їжачки", "ЇЖ"],
    ["a letter stored in two parts", "Йжак".normalize("NFD"), "ЙЖ"],
    ["a stress mark", "а\u0301нна о\u0301льга", "АО"],
    ["a letter whose capital is longer", "ßeta", "SS"],
    ["an emoji first", "🎸 Band", "BA"],
    ["a letter outside the first 65,536", "𝒜 𝒷", "𝒜𝒷"],
    ["no letter and no digit", "🎸 !", "??"],
  ])("%s", (_what, name, expected) => {
    expect(lettersOf(name)).toBe(expected);
    // Whatever the name is, the planner can store the letters.
    expect(isGroupLetters(lettersOf(name))).toBe(true);
    expect(isStorableText(lettersOf(name))).toBe(true);
  });
});

describe("C4 two groups never get the same letters — equivalence partitioning", () => {
  it("gives the later group a letter and a number", () => {
    const signed = withSigns(groups("Beginners", "Best friends", "Bella"));
    expect(letters(signed)).toEqual(["BE", "BF", "B2"]);
  });

  it("counts on: 2, then 3", () => {
    const signed = withSigns(groups("Teens Club", "Tall Cats", "Tiny Cups"));
    expect(letters(signed)).toEqual(["TC", "T2", "T3"]);
  });

  it("goes by the position of a group, not by its place in the list", () => {
    const [first, second] = groups("Teens Club", "Tall Cats");
    if (!first || !second) throw new Error("two groups");
    expect(letters(withSigns([second, first]))).toEqual(["T2", "TC"]);
  });

  it("goes by the id when two devices gave the same position", () => {
    const twins = [
      { id: "b", name: "Teens Club", position: 0 },
      { id: "a", name: "Tall Cats", position: 0 },
    ];
    expect(letters(withSigns(twins))).toEqual(["T2", "TC"]);
  });

  it("never takes letters that she gave to another group, also a later one", () => {
    const [first, second] = groups("Teens Club", "Adults");
    if (!first || !second) throw new Error("two groups");
    const signed = withSigns([first, { ...second, letters: "TC" }]);
    expect(letters(signed)).toEqual(["T2", "TC"]);
  });

  it("tells a Latin and a Cyrillic pair apart that look the same", () => {
    // The first is Latin A and B. The second is Cyrillic А and В.
    const signed = withSigns(groups("Anna B", "Анна В"));
    expect(letters(signed)).toEqual(["AB", "А2"]);
  });

  it("gives 20 groups of the same letters 20 different signs", () => {
    const names = Array.from({ length: 20 }, (_, n) => `Teens C${String(n)}`);
    const signed = withSigns(groups(...names));
    expect(new Set(letters(signed)).size).toBe(20);
    expect(letters(signed).every(isGroupLetters)).toBe(true);
  });
});

// The database gives `null` for an empty column (review of pull request 192).
describe("C34 an empty value of the database is no sign — equivalence partitioning", () => {
  const [group] = groups("Anna B");
  if (!group) throw new Error("one group");

  it.each([
    ["both are empty", { color: null, letters: null }, "1 AB"],
    ["the letters are empty", { color: 3, letters: null }, "3 AB"],
    ["the colour is empty", { color: null, letters: "XX" }, "1 XX"],
    ["there is only a colour", { color: 3 }, "3 AB"],
    ["there are only letters", { letters: "XX" }, "1 XX"],
  ])("%s", (_what, stored, expected) => {
    const signed = withSigns([{ ...group, ...stored }]);
    expect(signsById(signed)).toEqual({ [group.id]: expected });
  });

  it("compares by the look also with letters that are saved already", () => {
    const [saved, added] = groups("Вечір", "Anna B");
    if (!saved || !added) throw new Error("two groups");
    // Saved: Cyrillic А and В.
    const signed = withSigns([{ ...saved, letters: "\u0410\u0412" }, added]);
    expect(letters(signed)).toEqual(["\u0410\u0412", "A2"]);
  });

  // Each Cyrillic capital is written as its code, so that the table shows
  // which of the two letters is which.
  it.each([
    ["\u0410", "A"],
    ["\u0412", "B"],
    ["\u0415", "E"],
    ["\u0406", "I"],
    ["\u041a", "K"],
    ["\u041c", "M"],
    ["\u041d", "H"],
    ["\u041e", "O"],
    ["\u0420", "P"],
    ["\u0421", "C"],
    ["\u0422", "T"],
    ["\u0423", "Y"],
    ["\u0425", "X"],
  ])("the Cyrillic %s looks like the Latin %s", (cyrillic, latin) => {
    const [saved, added] = groups("Saved", `${cyrillic} Q`);
    if (!saved || !added) throw new Error("two groups");
    const signed = withSigns([{ ...saved, letters: `${latin}Q` }, added]);
    expect(letters(signed)).toEqual([`${latin}Q`, `${cyrillic}2`]);
  });

  // Accepted: the plain letters, 2 to 9 and A to Z are 34 signs for one letter.
  it("gives 34 groups of the same letters 34 signs, and the next one the plain letters again", () => {
    const names = Array.from({ length: 35 }, (_, n) => `Teens C${String(n)}`);
    const signed = letters(withSigns(groups(...names)));
    expect(new Set(signed.slice(0, 34)).size).toBe(34);
    expect(signed[34]).toBe("TC");
  });
});

describe("C5 the colour of a group — boundary value analysis around eight groups", () => {
  const many = (count: number) =>
    groups(...Array.from({ length: count }, (_, n) => `Group ${String(n)}`));

  it.each([
    [0, []],
    [1, [1]],
    [7, [1, 2, 3, 4, 5, 6, 7]],
    [8, [1, 2, 3, 4, 5, 6, 7, 8]],
    [9, [1, 2, 3, 4, 5, 6, 7, 8, 1]],
    [17, [1, 2, 3, 4, 5, 6, 7, 8, 1, 2, 3, 4, 5, 6, 7, 8, 1]],
  ])("%i groups", (count, expected) => {
    expect(colors(withSigns(many(count)))).toEqual(expected);
  });

  it("tells group 1 and group 9 apart by the letters, when their names start the same", () => {
    const names = Array.from({ length: 9 }, (_, n) => `Teens C${String(n)}`);
    const signed = withSigns(groups(...names));
    expect(signed[8]?.color).toBe(signed[0]?.color);
    expect(signed[8]?.letters).not.toBe(signed[0]?.letters);
  });

  it("gives a new group the first colour that no group has", () => {
    const [a, b, c] = groups("A", "B", "C");
    if (!a || !b || !c) throw new Error("three groups");
    const signed = withSigns([{ ...a, color: 1 }, { ...b, color: 3 }, c]);
    expect(colors(signed)).toEqual([1, 3, 2]);
  });

  it("gives the colour that the fewest groups have, when all eight are taken", () => {
    const taken = many(9).map((group, n) => ({
      ...group,
      color: n === 8 ? 1 : n + 1,
    }));
    const signed = withSigns([...taken, { id: "new", name: "N", position: 9 }]);
    expect(signed[9]?.color).toBe(2);
  });

  // The database refuses such a colour, but a file of an import can hold it.
  it.each([0, 9, 10, 1.5])(
    "gives a new group a real colour beside a stored %d",
    (color) => {
      const [first, second] = groups("A", "B");
      if (!first || !second) throw new Error("two groups");
      const signed = withSigns([{ ...first, color }, second]);
      expect(signed[1]?.color).toBe(1);
    },
  );
});

describe("C6 a group keeps its sign for life — metamorphic testing", () => {
  // Two groups with the same letters, one with letters of her own, and nine
  // groups, so that a colour is there twice.
  const start: GroupToSign[] = groups(
    ...["Teens Club", "Tall Cats", "Adults", "Beginners", "Bella"],
    ...["Ранкова група", "Ранкові гості", "Evening", "Exam course"],
  ).map((group, n) => (n === 2 ? { ...group, letters: "XX" } : group));
  const signed = withSignsOrNone(start);
  const before = signsById(signed);

  it("has nine groups with different signs", () => {
    expect(new Set(Object.values(before)).size).toBe(9);
  });

  it.each(start.map((group) => group.id))(
    "deleting %s changes no other group",
    (gone) => {
      const left = signed.filter((group) => group.id !== gone);
      const expected = { ...before };
      Reflect.deleteProperty(expected, gone);
      expect(signsById(withSigns(left))).toEqual(expected);
    },
  );

  it("another order changes none", () => {
    const turned = signed.map((group) => ({
      ...group,
      position: 8 - group.position,
    }));
    expect(signsById(withSigns(turned))).toEqual(before);
  });

  it("a new name changes none", () => {
    const renamed = signed.map((group) => ({ ...group, name: "Teens Club" }));
    expect(signsById(withSigns(renamed))).toEqual(before);
  });

  it("a new group changes none, also in the first place", () => {
    const added = { id: "new", name: "Teens Club", position: -1 };
    expect(signsById(withSigns([added, ...signed]))).toMatchObject(before);
  });

  it("gives back the same object for a group that has both", () => {
    const again = withSigns(signed);
    expect(again.every((group, n) => group === signed[n])).toBe(true);
  });

  it("does not change what it is given", () => {
    const frozen = start.map((group) => Object.freeze({ ...group }));
    withSigns(Object.freeze(frozen));
    expect(frozen).toEqual(start);
  });
});

/** So that a stub fails each test of C6, and not the whole file. */
function withSignsOrNone(
  from: readonly GroupToSign[],
): (GroupToSign & GroupSign)[] {
  try {
    return withSigns(from);
  } catch {
    return [];
  }
}

describe("C7 the limits of a colour and of the letters — 3-value boundary value analysis", () => {
  it.each<[unknown, boolean]>([
    [0, false],
    [1, true],
    [2, true],
    [7, true],
    [8, true],
    [9, false],
    [1.5, false],
    ["1", false],
    [null, false],
  ])("the colour %j: %s", (value, expected) => {
    expect(isGroupColor(value)).toBe(expected);
  });

  it.each<[unknown, boolean]>([
    ["", false],
    ["A", true],
    ["AB", true],
    ["ABC", false],
    ["ЇЖ", true],
    ["B2", true],
    // Two characters, and four units of UTF-16.
    ["𝒜𝒷", true],
    ["𝒜𝒷C", false],
    [" ", false],
    ["A ", false],
    ["A\u00a0", false],
    [12, false],
    [null, false],
  ])("the letters %j: %s", (value, expected) => {
    expect(isGroupLetters(value)).toBe(expected);
  });
});
