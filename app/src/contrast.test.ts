import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  WCAG_AA,
  contrastOf,
  contrastRatio,
  formatRatio,
  parseHex,
  relativeLuminance,
} from "./contrast";

/**
 * The colour tokens, checked against WCAG 2.2 AA — plan batch 3.6.
 *
 * ## Why the tokens are read from the stylesheet
 *
 * The batch asked for "computed ratios for all tokens recorded". Recording them
 * in a document produces a number that was true once. This reads
 * `styles.css` and computes them now, so changing `--accent` to something
 * illegible fails a build instead of a review.
 *
 * It runs under `npm run test:unit`, which CI already runs. That is deliberate:
 * a new npm script would have needed a workflow edit, and this session cannot
 * push one.
 *
 * ## What this cannot check
 *
 * Only pairs named below. A rule that puts an unnamed colour on an unnamed
 * ground is invisible here, which is why the axe scan in
 * `a11y.spec.ts` runs against the rendered page as well — it sees the pairs
 * that actually meet, including ones no token pair predicts.
 */

const STYLES = readFileSync(path.join(__dirname, "styles.css"), "utf-8");

/**
 * Reads one token out of `styles.css`, down to its colour. Since batch 10.1
 * there are two layers: a token by meaning (`--surface-page`) names a base
 * value (`--paper-100`), so a `var()` is followed.
 */
const token = (name: string): string => {
  const match = new RegExp(`--${name}:\\s*([^;]+);`).exec(STYLES);
  if (match?.[1] === undefined) {
    throw new Error(`No --${name} token in styles.css`);
  }
  const value = match[1].trim();
  const base = /^var\(--([\w-]+)\)$/.exec(value)?.[1];
  return base === undefined ? value : token(base);
};

type Pair = {
  what: string;
  fg: string;
  bg: string;
  min: number;
  /** The ratio that the design system records for this pair, if it has one. */
  recorded?: number;
};

const { text, nonText } = WCAG_AA;

/**
 * The table "Contrast" of the design system, row by row
 * (docs/superpowers/specs/2026-12-31-design-system.md).
 */
const SYSTEM: [string, string, string, number, number][] = [
  ["Text on the page", "text-strong", "surface-page", 14.35, text],
  ["Text on a panel", "text-strong", "surface-panel", 16.18, text],
  ["Text on shaded paper", "text-strong", "surface-sunken", 12.99, text],
  ["Muted text on the page", "text-muted", "surface-page", 6.16, text],
  ["Muted text on a panel", "text-muted", "surface-panel", 6.95, text],
  ["Muted text on shaded paper", "text-muted", "surface-sunken", 5.58, text],
  ["Muted text on the weekend", "text-muted", "surface-weekend", 6.16, text],
  ["Header text", "text-on-cover", "surface-cover", 9.96, text],
  ["Main button", "text-on-accent", "accent", 11.23, text],
  ["Main button, hover", "text-on-accent", "accent-hover", 8.07, text],
  ["Main button, pressed", "text-on-accent", "accent-pressed", 14.61, text],
  ["Quiet button on the page", "accent", "surface-page", 9.96, text],
  ["Quiet button, hover", "accent", "accent-surface", 8.99, text],
  ["Danger button", "danger", "surface-panel", 8.68, text],
  ["Danger button, hover", "danger", "danger-surface", 6.98, text],
  ["Danger, solid", "text-on-accent", "danger", 8.68, text],
  ["Error text on the page", "danger", "surface-page", 7.69, text],
  ["Warning message", "warn", "warn-surface", 6.43, text],
  ["Information message", "info", "info-surface", 7.5, text],
  ["Control edge on a panel", "border-control", "surface-panel", 4.18, nonText],
  ["Control edge on the page", "border-control", "surface-page", 3.71, nonText],
  ["Accent edge on the weekend", "accent", "surface-weekend", 9.96, nonText],
  ["Focus ring on the page", "focus", "surface-page", 14.35, nonText],
  ["Focus ring on a panel", "focus", "surface-panel", 16.18, nonText],
  ["Focus ring on shaded paper", "focus", "surface-sunken", 12.99, nonText],
  ["Focus ring gap, main button", "focus-gap", "accent", 11.23, nonText],
  ["Focus ring, header", "focus-on-cover", "surface-cover", 11.23, nonText],
  ["Chosen part of a switch", "surface-panel", "text-strong", 16.18, text],
];

/**
 * The table "Group colours": the text on the colour, then the three ratios:
 * text on it, the colour on a panel, the colour on the page and the weekend.
 */
const GROUPS: [string, string, number, number, number][] = [
  ["group-sea", "paper-50", 6.43, 6.43, 5.7],
  ["group-copper", "ink-900", 4.71, 3.44, 3.05],
  ["group-aubergine", "paper-50", 13.22, 13.22, 11.73],
  ["group-olive", "paper-50", 6.26, 6.26, 5.55],
  ["group-lavender", "ink-900", 4.72, 3.43, 3.04],
  ["group-teal", "ink-900", 4.72, 3.43, 3.04],
  ["group-navy", "paper-50", 12.88, 12.88, 11.42],
  ["group-rosewood", "paper-50", 5.09, 5.09, 4.52],
];

/** Pairs that today's screens show and the design system does not measure. */
const SCREENS: [string, string, string, number][] = [
  // DEF-024: a selected day in the calendar has the accent as its fill.
  ["Selected day on shaded paper", "accent", "surface-sunken", nonText],
  ["Muted text on a hovered month", "text-muted", "surface-sunken-hover", text],
  ["Text on a pressed button", "text-strong", "surface-sunken-hover", text],
  ["The word today, on a panel", "accent", "surface-panel", text],
  // DEF-025, on the third ground that a control stands on.
  ["Control edge on shaded paper", "border-control", "surface-sunken", nonText],
  ["Error text on shaded paper", "danger", "surface-sunken", text],
  ["Danger button, pressed", "danger-pressed", "danger-surface", text],
  ["Danger, solid, pressed", "text-on-accent", "danger-pressed", text],
  ["Warning text on the page", "warn", "surface-page", text],
  ["Problem label on the header", "warn-surface", "surface-cover", nonText],
];

/**
 * Every pair that has to clear a threshold, and which one.
 *
 * The list is the record. A pair that is not here is not checked, so adding a
 * coloured rule means adding a row — and the axe scan is the backstop for the
 * ones nobody thinks to add.
 *
 * A function, so that a token that is missing fails the test of its own pair
 * and not the whole file.
 */
const PAIRS: [string, () => Pair][] = [
  ...SYSTEM.map(([what, fg, bg, recorded, min]): [string, () => Pair] => [
    what,
    () => ({ what, fg: token(fg), bg: token(bg), min, recorded }),
  ]),
  ...GROUPS.flatMap(([group, on, textRatio, panel, page]) =>
    (
      [
        [`Text on ${group}`, on, group, textRatio, text],
        [`${group} on a panel`, group, "surface-panel", panel, nonText],
        [`${group} on the page`, group, "surface-page", page, nonText],
      ] as const
    ).map(([what, fg, bg, recorded, min]): [string, () => Pair] => [
      what,
      () => ({ what, fg: token(fg), bg: token(bg), min, recorded }),
    ]),
  ),
  ...SCREENS.map(([what, fg, bg, min]): [string, () => Pair] => [
    what,
    () => ({ what, fg: token(fg), bg: token(bg), min }),
  ]),
];

/** Every token that a pair above names. */
const PAIRED = new Set([
  ...SYSTEM.flatMap(([, fg, bg]) => [fg, bg]),
  ...SCREENS.flatMap(([, fg, bg]) => [fg, bg]),
  ...GROUPS.flatMap(([group, on]) => [group, on]),
]);

describe("Colour tokens against WCAG 2.2 AA — checklist-based testing", () => {
  it.each(PAIRS)("%s", (_, pairOf) => {
    const { fg, bg, min, recorded } = pairOf();
    const ratio = contrastOf(fg, bg);
    // The message carries the numbers, because a bare "expected 2.8 to be at
    // least 3" does not say which colours to change.
    expect(
      ratio,
      `${fg} on ${bg} is ${formatRatio(ratio)}, and WCAG 2.2 AA asks for ${String(min)}:1`,
    ).toBeGreaterThanOrEqual(min);
    // The value is the one that the owner approved, not only a legible one.
    if (recorded !== undefined) expect(ratio).toBeCloseTo(recorded, 2);
  });
});

/**
 * Colours that are in no pair above, and why that is correct.
 *
 * 1.4.11 covers a boundary that **carries meaning** — the edge that says where a
 * control ends. A rule drawn purely to separate two blocks of content carries
 * none: remove it and nothing becomes ambiguous, only plainer. Listing the
 * exemption rather than omitting the token is the point, because the next
 * reader needs to see that it was considered.
 */
const EXEMPT: { token: string; why: string }[] = [
  {
    token: "border-subtle",
    why: "a decorative divider between sections, not the edge of a control",
  },
  {
    token: "cover-line",
    why: "the brass line at the foot of the header, which is decoration only",
  },
  {
    token: "scrim",
    why: "half-clear ink between the page and a dialog; nothing is read on it",
  },
  {
    token: "group",
    why: "the colour of one group: each class below names a measured one (GROUPS)",
  },
  {
    token: "on-group",
    why: "the text on that colour: the next test holds it to the measured pair",
  },
];

describe("Colour tokens: none is left out — checklist-based testing", () => {
  it("Every colour token is in a pair or has a written exemption", () => {
    // The completeness guard testing.md asks a frozen list to carry: collect
    // what is in the stylesheet, and fail on anything the list above forgot.
    // Without it a new token could be added, used, and never checked.
    //
    // It compares names, not values. Since batch 10.1 a token by meaning has
    // the value of a base colour, so a new one with an old value would look
    // checked: `--text-hint: var(--paper-300)` passed until the review.
    const declared = [
      ...STYLES.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(
        /^\s*--([\w-]+):\s*([^;]+);/gm,
      ),
    ].map((match) => ({ name: match[1] ?? "", value: match[2] ?? "" }));
    const colours = declared.filter(({ name }) =>
      /^(#[0-9a-f]{3,8}|(rgb|hsl|hwb|lab|lch|oklab|oklch|color)a?\(.*\))$/i.test(
        token(name),
      ),
    );
    // A filter that matches nothing would pass the check below.
    expect(colours.length).toBeGreaterThan(40);

    // A base value needs no pair of its own: it is checked through the tokens
    // by meaning that name it. One that no token names is not.
    const named = new Set(
      declared.map(({ value }) => /^var\(--([\w-]+)\)$/.exec(value)?.[1]),
    );
    const exempt = new Set(EXEMPT.map((entry) => entry.token));
    const unchecked = colours
      .map(({ name }) => name)
      .filter(
        (name) => !PAIRED.has(name) && !exempt.has(name) && !named.has(name),
      );

    expect(
      unchecked,
      `these colour tokens are in no checked pair and have no exemption: ${unchecked.join(", ")}`,
    ).toEqual([]);
  });

  it("Records a reason for every exemption", () => {
    // An exemption list with a blank reason is a way to make this file pass
    // without thinking, which is the failure mode it exists to prevent.
    for (const entry of EXEMPT) {
      expect(entry.why.length, `${entry.token} needs a reason`).toBeGreaterThan(
        20,
      );
    }
  });
});

describe("10.4 The class of each group colour — checklist-based testing", () => {
  it.each(GROUPS.map(([name, text], at) => [at + 1, name, text] as const))(
    "group-color-%i has %s and the text that was measured on it, %s",
    (place, name, text) => {
      const rule = new RegExp(
        `\\.group-color-${String(place)} \\{([^}]*)\\}`,
      ).exec(STYLES)?.[1];
      expect(rule).toContain(`--group: var(--${name});`);
      const onIt = /--on-group: var\(--([\w-]+)\);/.exec(rule ?? "")?.[1];
      expect(token(onIt ?? "")).toBe(token(text));
    },
  );
});

/**
 * The arithmetic itself. Technique: boundary value analysis on the two ends of
 * the scale, plus published values so a refactor cannot quietly change the
 * formula.
 */
describe("Contrast arithmetic — boundary value analysis", () => {
  it("Black on white is the maximum, 21:1", () => {
    expect(contrastOf("#000000", "#ffffff")).toBeCloseTo(21, 5);
  });

  it("A colour against itself is the minimum, 1:1", () => {
    expect(contrastOf("#2e7d32", "#2e7d32")).toBeCloseTo(1, 5);
  });

  it("Reads the same whichever way round the pair is written", () => {
    expect(contrastOf("#2e7d32", "#ffffff")).toBeCloseTo(
      contrastOf("#ffffff", "#2e7d32"),
      10,
    );
  });

  it("Agrees with the ratio batch 2b.7 recorded for the accent", () => {
    // 5.13:1, from that batch's own results table. A formula that drifts would
    // silently re-bless colours an earlier batch measured and fixed.
    expect(formatRatio(contrastOf("#ffffff", "#2e7d32"))).toBe("5.13:1");
  });

  it("Agrees with the ratios DEF-025 was registered with", () => {
    // #ccc measured 1.61:1 on a panel and 1.53:1 on the page. The registry and
    // batch 2b.7 both quote those, and they are what made the row worth having.
    expect(formatRatio(contrastOf("#cccccc", "#ffffff"))).toBe("1.61:1");
    expect(formatRatio(contrastOf("#cccccc", "#f8fafc"))).toBe("1.53:1");
  });

  it("Uses the linear segment below the sRGB threshold", () => {
    // Very dark channels take `c / 12.92`, not the power curve. A rewrite that
    // dropped the branch would be wrong only for near-black, which is exactly
    // where a focus ring lives.
    expect(relativeLuminance({ r: 0, g: 0, b: 0 })).toBe(0);
    expect(relativeLuminance({ r: 255, g: 255, b: 255 })).toBeCloseTo(1, 10);
  });
});

describe("Reading a hex colour — equivalence partitioning", () => {
  it("Reads the six-digit form", () => {
    expect(parseHex("#2e7d32")).toEqual({ r: 46, g: 125, b: 50 });
  });

  it("Reads the three-digit form by doubling each digit", () => {
    expect(parseHex("#ccc")).toEqual({ r: 204, g: 204, b: 204 });
  });

  it("Reads a value with no hash and surrounding space", () => {
    expect(parseHex("  fff  ")).toEqual({ r: 255, g: 255, b: 255 });
  });

  it("Refuses anything that is not hex", () => {
    // `--scrim` is `rgba(...)` and `transparent` appears in the reset. Neither
    // is a contrast pair, and both must fail loudly rather than parse to black.
    expect(parseHex("rgba(0, 0, 0, 0.4)")).toBeNull();
    expect(parseHex("transparent")).toBeNull();
    expect(parseHex("#12345")).toBeNull();
  });

  it("Says which colour it could not read", () => {
    expect(() => contrastOf("#fff", "transparent")).toThrow(/transparent/);
  });
});

describe("The contrast ratio of two colours", () => {
  it("Is computed from relative luminance, not from the hex values", () => {
    // Green is far brighter than blue at the same channel value: the
    // coefficients are the whole point of the formula.
    const green = contrastRatio({ r: 0, g: 255, b: 0 }, { r: 0, g: 0, b: 0 });
    const blue = contrastRatio({ r: 0, g: 0, b: 255 }, { r: 0, g: 0, b: 0 });

    expect(green).toBeGreaterThan(blue);
  });
});
