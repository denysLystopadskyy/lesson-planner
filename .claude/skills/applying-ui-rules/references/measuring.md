# Measuring a screen

## The build

- `npm run serve` builds the app and serves it on `http://localhost:4173`, with an empty database in memory and
  a local test sign-in: press **Sign in with Google**. Make the groups and lessons by hand, with invented names
  and round prices. **Stop the server when you are done,** or the test suite will use it.
- A demo or a trial page opens with `file://`.
- The size under 640 pixels needs `hasTouch: true`, and 768 × 1024 needs it too, or the smaller buttons of a
  mouse are measured.

## The script

Copy it to your scratch folder: the pictures go beside it. Run it from a project folder that has `node_modules`
(`npm ci` in a new worktree). It prints numbers, not verdicts: look at each line before you call it a finding.
For typed text, Back, a refused copy and timers, write your own steps.

```js
// node measure.mjs <name of the state> <url> [selector to click ...]
import { createRequire } from "node:module";
const require = createRequire(process.cwd() + "/package.json"); // run it in the project folder
const { chromium } = require("@playwright/test");

const [state, url, ...clicks] = process.argv.slice(2);
const SIZES = [
  [320, 568],
  [375, 667],
  [375, 812],
  [768, 1024],
  [1280, 800],
  [375, 300],
];

const measure = (least) => {
  const top = [...document.querySelectorAll("dialog[open]")].at(-1) ?? document;
  const shown = (e) => e.checkVisibility() && e.getClientRects().length > 0;
  const name = (e) =>
    (
      e.getAttribute("aria-label") ??
      e.labels?.[0]?.textContent ??
      e.textContent ??
      ""
    ).trim();
  const controls = [
    ...top.querySelectorAll("button, a[href], input, select, textarea"),
  ].filter(shown);
  const box = (e) => e.getBoundingClientRect();
  const line = (e) => {
    const b = box(e);
    return `${name(e) || "NO NAME <" + e.tagName.toLowerCase() + ">"} ${Math.round(b.width)}x${Math.round(b.height)} y ${Math.round(b.top)}-${Math.round(b.bottom)}`;
  };
  return {
    "scrolls sideways by": document.documentElement.scrollWidth - innerWidth,
    "too small": controls
      .filter((e) => box(e).width < least || box(e).height < least)
      .map(line),
    "no name": controls.filter((e) => !name(e)).map(line),
    "field text under 16": controls
      .filter(
        (e) =>
          e.matches("input, select, textarea") &&
          parseFloat(getComputedStyle(e).fontSize) < 16,
      )
      .map(line),
    "not fully in the window": controls
      .filter((e) => box(e).top < 0 || box(e).bottom > innerHeight + 1)
      .map(line),
    "open dialogs": document.querySelectorAll("dialog[open]").length,
  };
};

const browser = await chromium.launch();
for (const [width, height] of SIZES) {
  const hasTouch = width < 1280;
  const page = await browser.newPage({ viewport: { width, height }, hasTouch });
  await page.goto(url);
  for (const selector of clicks) await page.click(selector);
  console.log(
    `\n${width} x ${height}`,
    await page.evaluate(measure, hasTouch ? 44 : 24),
  );
  await page.screenshot({
    path: `${import.meta.dirname}/${state}-${width}x${height}.png`,
  });
  await page.close();
}
await browser.close();
```

## What the script does not see

- **Chromium is not Safari,** and a small window is not a keyboard.
- The gap between two controls, an error far from its field, a message that goes away by a timer, two names for
  one thing, and what Escape or Back does to typed text. Try these by hand or write a step for each.
- A control with a larger touch area than its box, for example a link in a sentence: read its style.
