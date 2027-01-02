# RP-20, area 5 — Accessibility in Safari and VoiceOver

Part of [RP-20](rp20-apple-guidelines.md). Read on **2027-01-02**. Rules that come from this page: [UI-26 to UI-30](../../../.claude/context/ui-design.md#accessibility).

**What we had before.** [RP-08](../rp08-ux-a11y-audit/rp08-ux-a11y-audit.md) checked the old app against WCAG (Web Content Accessibility Guidelines). The project's goal is WCAG 2.2, level AA. RP-15 has Apple's sizes and "colour is never the only sign". New here: where Apple and WCAG differ, what VoiceOver (Apple's screen reader) needs, and what Safari can and cannot do.

## Apple and WCAG side by side

| Subject | Apple | WCAG 2.2 | We use |
| --- | --- | --- | --- |
| Size of a control on a phone | 44 pt, at least 28 ([Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)) | 24 px, with exceptions such as enough space around it or a link in a sentence ([2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html), AA). 44 px is level AAA ([2.5.5](https://www.w3.org/TR/WCAG22/)) | **44** on a touch screen, **24** at least with a mouse |
| Contrast of text | 4.5 : 1 up to 17 pt. 3 : 1 from 18 pt, and for **all** bold text | 3 : 1 only from 18 pt, or from 14 pt if bold ([1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)) | **WCAG**, because it is stricter for small bold text |
| Larger text | Ideally at least 200 percent | 200 percent ([1.4.4](https://www.w3.org/TR/WCAG22/)) | 200 percent |
| A narrow screen | Be ready for every size | No sideways scroll at 320 px, except for what needs two directions, such as a data table ([1.4.10](https://www.w3.org/TR/WCAG22/)) | 320 px |
| A drag | Another way to do the same ([Drag and drop](https://developer.apple.com/design/human-interface-guidelines/drag-and-drop)) | Another way with one pointer. The keyboard alone is not enough ([2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)) | A button |
| A message with a timer | Avoid it | Allowed if the same is available another way ([2.2.1](https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html)) | No timer on a problem or on an action |

## Names

- Every control has a name that says what it does. A picture without meaning is hidden from VoiceOver ([VoiceOver](https://developer.apple.com/design/human-interface-guidelines/voiceover)).
- **The name begins with the words on the button** ([WCAG 2.5.3](https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html)). Else a person who speaks "tap Copy" gets nothing.
- `aria-label` on a button **replaces** the words in it. Real text and a real `<label>` are better ([W3C](https://www.w3.org/WAI/ARIA/apg/practices/names-and-descriptions/)).
- VoiceOver jumps by headings, landmarks, lists and form fields ([Apple](https://support.apple.com/en-us/111796)). So each page needs a heading, and each page has one `main`.

## Focus

- The focus is always visible ([WCAG 2.4.7](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html)), and no fixed bar hides it completely ([2.4.11](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html)).
- In a dialog the focus goes in, stays in, and goes back to the button that opened it. Before a loss it stands on the safe answer. W3C strongly recommends a **visible** button that closes the dialog ([W3C, dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)).
- **On a Mac, Tab in Safari reaches fields and menus, but not links.** Option-Tab reaches the links too. Buttons depend on a setting of the Mac ([Apple](https://support.apple.com/guide/safari/keyboard-shortcuts-and-gestures-cpsh003/mac)). So a keyboard test on a Mac names these settings. Else a good page looks broken.

## Messages

- A message that appears is announced without taking the focus ([WCAG 4.1.3](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)): `role="status"` for news, `role="alert"` for a problem.
- The element should be in the page **before** the text comes into it ([MDN](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions)).
- **A trap in VoiceOver:** it read nothing from `aria-describedby` when the element there had a role such as `alert` or `status`. WebKit repaired it after a report of 11 December 2026. The Safari version with the repair was not found ([335681](https://bugs.webkit.org/show_bug.cgi?id=335681)). Our lines under a field have `role="alert"`, so that they are announced when they appear. Whether VoiceOver reads them again when she comes back to the field needs a test on a device.

## Text size, movement, contrast

- **The text size that she sets on her iPhone does not reach a web page by itself** (an open report: [260880](https://bugs.webkit.org/show_bug.cgi?id=260880)). She can use Safari's Page Zoom ([iPhone guide](https://support.apple.com/guide/iphone/iphb3100d149/ios)). So the page must work when it is zoomed.
- `prefers-reduced-motion` and `prefers-contrast` work in Safari. `prefers-reduced-transparency` does not ([MDN data](https://raw.githubusercontent.com/mdn/browser-compat-data/main/css/at-rules/media.json)).
- With less motion, a fade replaces a movement ([Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)).

## Forms

- An error names the field and says in words what is wrong and how to correct it (WCAG 3.3.1 and 3.3.3).
- A step that changes or deletes her data can be taken back, or is checked or confirmed first (3.3.4).
- What she gave once in a task is not asked again (3.3.7).
- Sign-in with Google needs no password or puzzle from us (3.3.8).

All five are in [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

## Not verified

- Nobody tested with VoiceOver, or on a device, for this page.
- No source says that one point of Apple is one CSS pixel. We read them as the same.
