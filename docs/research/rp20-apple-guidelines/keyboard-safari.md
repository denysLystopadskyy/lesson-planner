# RP-20, area 2 — The keyboard, the visible part of the page, and dialogs in Safari

Part of [RP-20](rp20-apple-guidelines.md). Read on **2027-01-02**. Rules that come from this page: [UI-8 to UI-12](../../../.claude/context/ui-design.md#the-keyboard-and-the-edges-of-a-phone).

**What we had before.** One line in the [design system](../../superpowers/specs/2026-12-31-design-system.md): text in a field is 16 pixels, because an iPhone zooms in on smaller text. All the rest is new.

**How sure a line is.** "Open report" is a report in WebKit's tracker that is not closed. It is the word of the person who wrote it, not a statement of WebKit.

## The keyboard covers the page

A page has two heights. The **layout** is what the page is built for. The **visible part** is what she sees at the moment. WebKit calls them the layout viewport and the visual viewport.

- **By default the keyboard does not make the layout smaller.** It covers the lower part, only the visible part shrinks, and she can scroll further ([WebKit, Safari 27.3](https://webkit.org/blog/18661/webkit-features-for-safari-27-3/), [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Visual_Viewport_API)).
- **Our conclusion, not a source:** a fixed layer over the whole screen keeps its height. A dialog in the middle of it can have its buttons under the keyboard.
- **Apple asks** to keep the important parts visible while the keyboard is open ([Virtual keyboards](https://developer.apple.com/design/human-interface-guidelines/virtual-keyboards)).

| Tool | What it does | Safari on an iPhone |
| --- | --- | --- |
| `dvh`, `svh`, `lvh` | Follow the bars of the browser. By default they do **not** follow the keyboard; only with the next row, in 27.3, they get smaller too ([CSS Values](https://drafts.csswg.org/css-values-4/#viewport-relative-lengths)) | Since [15.4](https://developer.apple.com/documentation/safari-release-notes/safari-15_4-release-notes) |
| `interactive-widget=resizes-content` in the viewport tag | The layout gets smaller above the keyboard ([CSS Viewport](https://drafts.csswg.org/css-viewport/#interactive-widget-section)) | Since [27.3](https://developer.apple.com/documentation/safari-release-notes/safari-27_3-release-notes), 14 December 2026. Two open reports of a page that jumps: [332686](https://bugs.webkit.org/show_bug.cgi?id=332686), [336534](https://bugs.webkit.org/show_bug.cgi?id=336534) |
| `window.visualViewport` | Gives the height and the place of the visible part, with the events `resize` and `scroll` ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/VisualViewport)) | Since 13 ([MDN data](https://raw.githubusercontent.com/mdn/browser-compat-data/main/api/VisualViewport.json)). One open report: 50 pixels too short after the keyboard closes, in a Home Screen app ([329518](https://bugs.webkit.org/show_bug.cgi?id=329518)) |
| `navigator.virtualKeyboard`, `env(keyboard-inset-*)` | The same idea in Chromium | No ([MDN data](https://raw.githubusercontent.com/mdn/browser-compat-data/main/api/VirtualKeyboard.json)) |

**So no single tool reaches every iPhone.** The plan that needs none of them: a way out at the **top** of the dialog, outside of the part that scrolls. The payment message of today keeps its buttons in view at the **foot**, and its icon scrolls with the title. So on an iPhone with the keyboard open it still needs a test by hand.

## Focus and zoom

- `showModal()` gives the focus to the element with `autofocus`, and if there is none, to the first one that can take it. The standard asks for `autofocus` on the element that she uses first ([HTML](https://html.spec.whatwg.org/multipage/interactive-elements.html#the-dialog-element)).
- **Apple:** do not move the focus without an action of the person ([Focus and selection](https://developer.apple.com/design/human-interface-guidelines/focus-and-selection)). The opening of a dialog after her tap is such an action.
- **Does a script open the keyboard?** An Apple engineer wrote in 2019 that it should not. The same report says that it does when the focus comes from a touch ([195884](https://bugs.webkit.org/show_bug.cgi?id=195884), open). Not settled. It needs a test on a phone.
- **Text under 16 pixels in a field makes the page zoom in on focus.** Only third parties say so ([CSS-Tricks](https://css-tricks.com/16px-or-larger-text-prevents-ios-form-zoom/)). No page of Apple was found.
- **Never switch off zoom.** Since iOS 10 Safari lets her zoom every page, whatever the page asks for ([WebKit](https://webkit.org/blog/7367/new-interaction-behaviors-in-ios-10/)).

## The right keyboard

- Choose the keyboard that fits the content, and the word on its Return key ([Virtual keyboards](https://developer.apple.com/design/human-interface-guidelines/virtual-keyboards)).
- On the web: `inputmode` (since iOS 12.2), `enterkeyhint` (13.1), `autocapitalize` and `autocorrect` (14.1) ([MDN data](https://raw.githubusercontent.com/mdn/browser-compat-data/main/html/global_attributes.json)).

## The edges of the screen

- `viewport-fit=cover` lets the page use the whole screen. Then the page must keep its content clear of the round corners and the home line with `env(safe-area-inset-*)` ([WebKit](https://webkit.org/blog/7929/designing-websites-for-iphone-x/)). Our page has `cover` since batch 10.3.
- **Not found:** whether the lower inset changes while the keyboard is open.

## `<dialog>` in Safari

- It exists since [15.4](https://developer.apple.com/documentation/safari-release-notes/safari-15_4-release-notes). `closedby` and *close watchers* came with [27.3](https://developer.apple.com/documentation/safari-release-notes/safari-27_3-release-notes).
- **Close watchers can matter for us.** `app/src/Dialog.tsx` describes how Chromium, after some presses, no longer lets the page refuse to close. Whether Safari does the same since 27.3 was not found.
- Safari 27.3 also repaired the focus that did not go back to the right element after a dialog closed (the same notes).
- Open report: scrolling past the end of a modal dialog on an iPhone scrolls the page behind it ([313474](https://bugs.webkit.org/show_bug.cgi?id=313474)).

## A tap on a phone

- A tap sends `mousemove`, `mousedown`, `mouseup` and `click`. If the page changes its content on `mousemove`, the rest is not sent ([Apple, Handling events](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/HandlingEvents/HandlingEvents.html), an archived page).
- An old open report (iOS 8) says: the field loses the focus, the layout moves, and the click lands on another element ([136115](https://bugs.webkit.org/show_bug.cgi?id=136115)). **No current source** says that the first tap is lost while the keyboard is open.

The clipboard is on the page about [sites](sites.md#the-clipboard).

## Not verified

- Nothing here was tried on a real iPhone. A small browser window is **not** a keyboard: it makes the layout smaller, and the real keyboard does not.
