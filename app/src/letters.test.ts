import { describe, expect, it } from "vitest";
import { lettersRefusal, typedLetters } from "./letters";

/** The letters that she types in **Edit** — plan batch 10.4, C26. */

const others = [
  { id: "b", name: "Tango Class", letters: "T2" },
  { id: "c", name: "Ранкова група", letters: "АВ" },
];

describe("C26 how many letters — 3-value boundary value analysis", () => {
  const RULE = "Type one or two letters or digits, for example TC.";
  it.each([
    ["", RULE],
    ["T", null],
    ["TC", null],
    ["TCL", RULE],
    // One sign of two units of UTF-16 is one letter.
    ["𝐓𝐂", null],
  ])("%j", (text, refusal) => {
    expect(lettersRefusal(text, others)).toBe(refusal);
  });
});

describe("C26 which letters — equivalence partitioning", () => {
  it.each([
    ["small letters become capital ones", "tc", "TC"],
    ["spaces at the ends go", " TC ", "TC"],
    ["Cyrillic", "рг", "РГ"],
    ["a letter that grows into two stays as it is", "ß", "ß"],
  ])("%s", (_, text, letters) => {
    expect(typedLetters(text)).toBe(letters);
    expect(lettersRefusal(text, others)).toBeNull();
  });

  it.each([
    ["a space between", "T C"],
    ["a sign that Postgres cannot store", "T\u0000"],
  ])("%s is refused", (_, text) => {
    expect(lettersRefusal(text, others)).not.toBeNull();
  });

  it.each([
    ["the same", "T2", "Tango Class"],
    ["the same in small letters", "t2", "Tango Class"],
    ["letters that look the same", "AB", "Ранкова група"],
  ])("%s as another group: refused, and it is named", (_, text, name) => {
    expect(lettersRefusal(text, others)).toBe(
      `“${name}” has these letters. Choose others.`,
    );
  });
});
