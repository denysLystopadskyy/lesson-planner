import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The names and sizes of the design system — plan batch 10.1.
 *
 * The colours are in `contrast.test.ts`, which compares each with the ratio
 * that the design system records. This file has the rest, and one rule for
 * every stylesheet: use a name that exists, and no colour of your own.
 */

const read = (file: string): string =>
  readFileSync(path.join(__dirname, file), "utf-8").replace(
    /\/\*[\s\S]*?\*\//g,
    "",
  );

const SHEETS = readdirSync(__dirname).filter((file) => file.endsWith(".css"));

/** Every custom property of the token blocks: its name and its value. */
const TOKENS = new Map(
  [...read("styles.css").matchAll(/^\s*--([\w-]+):\s*([^;]+);/gm)].map(
    (match) => [match[1] ?? "", (match[2] ?? "").trim()],
  ),
);

/** The tables of "Space, corners, depth, size, time" in the design system. */
const SIZES: [string, string][] = [
  ["space-1", "2px"],
  ["space-2", "4px"],
  ["space-3", "8px"],
  ["space-4", "12px"],
  ["space-5", "16px"],
  ["space-6", "24px"],
  ["space-7", "32px"],
  ["space-8", "48px"],
  ["radius-sm", "2px"],
  ["radius-md", "3px"],
  ["radius-round", "999px"],
  ["shadow-menu", "0 4px 12px rgba(33, 31, 26, 0.16)"],
  ["shadow-dialog", "0 12px 40px rgba(33, 31, 26, 0.28)"],
  ["control-height", "44px"],
  ["control-height-compact", "32px"],
  ["target-min", "24px"],
  ["badge-height", "18px"],
  ["dialog-width", "600px"],
  ["duration-fast", "100ms"],
  ["duration-normal", "200ms"],
];

/** The table "Type": weight, size, line and font of each step. */
const TYPE: [string, string][] = [
  ["type-title-page", "500 2.125rem/2.5rem var(--font-serif)"],
  ["type-title-section", "500 1.75rem/2.125rem var(--font-serif)"],
  ["type-title-card", "500 1.375rem/1.75rem var(--font-serif)"],
  ["type-money-total", "500 2.5rem/2.875rem var(--font-serif)"],
  ["type-money-figure", "500 1.75rem/2.125rem var(--font-serif)"],
  ["type-body", "400 1rem/1.5rem var(--font-sans)"],
  ["type-body-strong", "600 1rem/1.5rem var(--font-sans)"],
  ["type-caption", "400 0.875rem/1.25rem var(--font-sans)"],
  ["type-small", "600 0.8125rem/1rem var(--font-sans)"],
];

describe("Type steps of the design system — checklist-based testing", () => {
  it.each(TYPE)("--%s is %s", (name, value) => {
    expect(TOKENS.get(name)).toBe(value);
  });
});

describe("Size tokens of the design system — checklist-based testing", () => {
  it.each(SIZES)("--%s is %s", (name, value) => {
    expect(TOKENS.get(name)).toBe(value);
  });
});

/** The named colours of CSS Color Module Level 4. */
const NAMED = `aliceblue antiquewhite aqua aquamarine azure beige bisque black
  blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate
  coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod
  darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange
  darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray
  darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey
  dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold
  goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory
  khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral
  lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink
  lightsalmon lightseagreen lightskyblue lightslategray lightslategrey
  lightsteelblue lightyellow lime limegreen linen magenta maroon
  mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen
  mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue
  mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange
  orangered orchid palegoldenrod palegreen paleturquoise palevioletred
  papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red
  rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna
  silver skyblue slateblue slategray slategrey snow springgreen steelblue tan
  teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen`
  .split(/\s+/)
  .join("|");

/** A colour written out: a hex value, a colour function or a named colour. */
const OWN_COLOUR = new RegExp(
  `#[0-9a-f]{3,8}\\b|\\b(rgb|hsl|hwb|lab|lch|oklab|oklch|color|color-mix)a?\\(|(?<![\\w-])(${NAMED})(?![\\w-])`,
  "i",
);

describe("What a stylesheet may use — equivalence partitioning", () => {
  it("Finds the stylesheets", () => {
    // A guard for the two tests below: no file, no finding.
    expect(SHEETS).toContain("styles.css");
    expect(SHEETS.length).toBeGreaterThan(10);
  });

  it("Every name that a stylesheet uses exists", () => {
    // The account page used four names that no sheet declares, so its card had
    // no edge and no background, and nothing said so.
    const unknown = SHEETS.flatMap((file) =>
      [...read(file).matchAll(/var\(--([\w-]+)/g)]
        .map((match) => match[1] ?? "")
        .filter((name) => !TOKENS.has(name))
        .map((name) => `${file}: --${name}`),
    );

    expect([...new Set(unknown)]).toEqual([]);
  });

  it("No token is a named colour", () => {
    // `contrast.test.ts` reads hex values and colour functions, so a token
    // written as `navy` would be in no pair and nobody would know.
    const named = [...TOKENS].filter(([, value]) =>
      new RegExp(`(?<![\\w-])(${NAMED})(?![\\w-])`, "i").test(
        value.replace(/var\([^)]*\)/g, ""),
      ),
    );

    expect(named).toEqual([]);
  });

  it("No rule has a colour of its own", () => {
    const own = SHEETS.flatMap((file) =>
      [...read(file).matchAll(/([\w-]+)\s*:\s*([^;{}]+)[;}]/g)]
        // The tokens of the global sheet are the one place for a value.
        .filter(
          ([, name = ""]) => !(file === "styles.css" && name.startsWith("--")),
        )
        // A name inside `var()` or an address is no colour.
        .filter(([, , value = ""]) =>
          OWN_COLOUR.test(value.replace(/(var|url)\([^)]*\)/g, "")),
        )
        .map(([declaration]) => `${file}: ${declaration}`),
    );

    expect(own).toEqual([]);
  });
});
