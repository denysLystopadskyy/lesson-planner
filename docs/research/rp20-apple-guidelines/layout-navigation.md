# RP-20, area 3 — Layout, navigation, sizes

Part of [RP-20](rp20-apple-guidelines.md). Read on **2027-01-02**. Rules that come from this page: [UI-13 to UI-18](../../../.claude/context/ui-design.md#layout-and-sizes).

**What we had before.** RP-15 has: the bar of three places, 44 points for a control, text in `rem`, one prominent button. New here: what decides the layout, the space between controls, the exact numbers, and where a hand reaches.

## What decides the layout

- **The space decides, not the device and not its direction.** Apple sorts a window into compact or regular, in width and in height ([Layout](https://developer.apple.com/design/human-interface-guidelines/layout)). For us: media queries on width, and a check with little **height** too.
- **The functions stay the same at every size.** Only how much is visible at once may change (same page).
- **People expect the same app after they turn the device** or change the window (same page).
- **Check the smallest and the largest layout first** (same page).
- **Keep out of the unsafe parts** of the screen: the camera, the home line, the bars (same page). The web form is on the [keyboard page](keyboard-safari.md).
- **Do not put important controls at the lower edge of a window on a Mac.** People move windows half out of the screen (same page). Our bar of places is at the top from 640 pixels on, so this is met.

## Order and weight

- The most important things stand at the top and at the start of the line ([Layout](https://developer.apple.com/design/human-interface-guidelines/layout)).
- One or two prominent buttons in a view, not more. Two buttons beside each other have the **same size**. The style shows which one is preferred ([Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons)).
- On an iPhone the middle and the lower part of the screen are easier to reach ([Designing for iOS](https://developer.apple.com/design/human-interface-guidelines/designing-for-ios)).
- Few controls on the screen. Details and seldom actions are one tap away (same page).
- On an iPad, use the space, with few dialogs and few changes of the whole screen ([Designing for iPadOS](https://developer.apple.com/design/human-interface-guidelines/designing-for-ipados)).

## The bar of places

From [Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars):

- It leads to places. It holds no action.
- It stays visible on every page. Only a dialog may cover it.
- A place is never hidden or switched off. An empty place says why it is empty.
- Each place has a word, one word if possible.
- On an iPad the bar stands near the top.

## Lists

From [Lists and tables](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables) and [Scroll views](https://developer.apple.com/design/human-interface-guidelines/scroll-views):

- Short text in a row. A long name must still be readable and recognisable when the row is narrow.
- Show that there is more to scroll: a part of the next row at the edge is enough.
- **No scroll area inside another one of the same direction.** In our app a long text field inside a dialog that scrolls is such a case.
- When something is chosen or changed out of view, scroll to it, and only as far as needed.

## Numbers

| What | iPhone and iPad | Mac | Page |
| --- | --- | --- | --- |
| Control, default | 44 × 44 pt | 28 × 28 pt | [Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility) |
| Control, smallest | 28 × 28 pt | 20 × 20 pt | the same |
| Space around a control with an edge | about 12 pt | about 12 pt | the same |
| Space around a control without an edge | about 24 pt | about 24 pt | the same |
| Text, default | 17 pt | 13 pt | [Typography](https://developer.apple.com/design/human-interface-guidelines/typography) |
| Text, smallest | 11 pt | 10 pt | the same |

[Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons) asks for a touch area of at least 44 × 44 pt as a general rule. So Apple has two numbers for a phone: 44 is the goal and 28 is the floor.

**A point is not always a CSS pixel.** For a page with `width=device-width` and no zoom we treat them as the same. That is our reading, not a sentence of Apple.

## Not verified

- The numbers are for native apps. Apple has no page with sizes for a web page.
