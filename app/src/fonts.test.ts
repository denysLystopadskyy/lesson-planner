import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { build } from "vite";
import { beforeAll, describe, expect, it } from "vitest";

/**
 * The two fonts in the CSS that ships — plan batch 10.1.
 *
 * The security policy has no `font-src`, so a font falls under
 * `default-src 'self'`: a file of the app loads, a font from another company
 * or inside a `data:` address does not. Vite turns a small file into a `data:`
 * address by itself, so this reads the CSS that Vite writes, not the source.
 */

const FONTS = path.join(__dirname, "fonts");

type Face = { family: string; urls: string[]; ranges: [number, number][] };

let css = "";
let assets = new Map<string, Uint8Array>();
let faces: Face[] = [];

const rangesOf = (value: string): [number, number][] =>
  value.split(",").map((part) => {
    // The minifier writes U+0000-00FF as U+??: each `?` is any digit.
    const [from = "", to = from] = part.trim().replace(/^U\+/i, "").split("-");
    return [
      parseInt(from.replaceAll("?", "0"), 16),
      parseInt(to.replaceAll("?", "F"), 16),
    ];
  });

const facesIn = (sheet: string): Face[] =>
  [...sheet.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((match) => {
    const body = match[1] ?? "";
    const value = (name: string): string =>
      new RegExp(`${name}:\\s*([^;}]+)`).exec(body)?.[1]?.trim() ?? "";
    return {
      family: value("font-family").replace(/["']/g, ""),
      urls: [...body.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)].map(
        (url) => url[1] ?? "",
      ),
      ranges: rangesOf(value("unicode-range")),
    };
  });

/** The font file of the app that an address names, or why it is none. */
const kindOf = (
  url: string,
): "own file" | "data:" | "elsewhere" | "missing" => {
  if (url.startsWith("data:")) return "data:";
  if (!/^\/(?!\/)/.test(url)) return "elsewhere";
  const bytes = assets.get(url.slice(1));
  return bytes !== undefined &&
    Buffer.from(bytes.subarray(0, 4)).toString("latin1") === "wOF2"
    ? "own file"
    : "missing";
};

beforeAll(async () => {
  const result = await build({
    configFile: path.join(__dirname, "../vite.config.ts"),
    logLevel: "silent",
    build: { write: false },
  });
  if (!("output" in result)) throw new Error("Vite gave no single build");
  assets = new Map(
    result.output.flatMap((file) =>
      file.type === "asset"
        ? [[file.fileName, Buffer.from(file.source)] as const]
        : [],
    ),
  );
  css = [...assets]
    .filter(([name]) => name.endsWith(".css"))
    .map(([, source]) => Buffer.from(source).toString("utf-8"))
    .join("\n");
  faces = facesIn(css);
}, 60_000);

describe("Where the fonts come from — equivalence partitioning", () => {
  it("The built CSS has both fonts", () => {
    expect([...new Set(faces.map((face) => face.family))].sort()).toEqual([
      "EB Garamond",
      "Source Sans 3",
    ]);
  });

  it("Every font is a file of the app itself", () => {
    const addresses = faces.flatMap((face) => face.urls);
    expect(addresses.length).toBeGreaterThanOrEqual(2);
    expect(addresses.map((url) => [url.slice(0, 60), kindOf(url)])).toEqual(
      addresses.map((url) => [url.slice(0, 60), "own file"]),
    );
  });

  it("The CSS imports no other stylesheet", () => {
    // `@import` of a font service brings `@font-face` rules that this file
    // would never see.
    expect(css).not.toMatch(/@import/);
  });

  it.each([
    ["data:font/woff2;base64,d09GMgAB", "data:"],
    ["https://fonts.gstatic.com/s/font.woff2", "elsewhere"],
    ["//fonts.gstatic.com/s/font.woff2", "elsewhere"],
    ["/assets/no-such-file.woff2", "missing"],
  ])("The check itself refuses %s", (url, kind) => {
    expect(kindOf(url)).toBe(kind);
  });
});

describe("Which letters the fonts have — equivalence partitioning", () => {
  const LETTERS = [
    ["basic Latin", "Agz09"],
    ["Ukrainian", "АяІіЇїЄєҐґ"],
    ["Polish", "ĄąĆćĘęŁłŃńÓóŚśŹźŻż"],
    ["the signs of money", "€₴"],
    ["the marks that the app writes", "–—…“”’"],
  ] as const;

  it.each(
    ["EB Garamond", "Source Sans 3"].flatMap((family) =>
      LETTERS.map(([what, letters]) => [family, what, letters] as const),
    ),
  )("%s has %s", (family, _, letters) => {
    const ranges = faces
      .filter((face) => face.family === family)
      .flatMap((face) => face.ranges);
    const without = Array.from(letters).filter((letter) => {
      const code = letter.codePointAt(0) ?? 0;
      return !ranges.some(([from, to]) => code >= from && code <= to);
    });
    expect(without).toEqual([]);
  });
});

describe("The licences of the fonts — checklist-based testing", () => {
  it.each([
    ["eb-garamond-OFL.txt", "The EB Garamond Project Authors"],
    ["source-sans-3-OFL.txt", "Adobe"],
  ])("%s stands beside the font files", (file, owner) => {
    const place = path.join(FONTS, file);
    expect(existsSync(place), `${file} is missing`).toBe(true);
    const text = readFileSync(place, "utf-8");
    expect(text).toContain(owner);
    expect(text).toContain("SIL OPEN FONT LICENSE Version 1.1");
  });
});
