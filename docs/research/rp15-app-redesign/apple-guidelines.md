# RP-15 — Apple's design guidelines, applied to the planner

Part of [RP-15](rp15-app-redesign.md). The owner asked for it on 2026-12-31: "Analyze Apple UI UX rules / advice / instruction s and us enin project".

Read on **2026-12-31**: the [Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/) (HIG), 56 pages through the data files behind them. About 25 of them say something for a web planner. The rules below are in our own words.

**How we use them.** The planner is a web page, not an Apple app. We take the rules about flow, words, size and safety. We do not copy Apple's look, icons or fonts. The colours and controls are the work of the design system session, and the rows marked **DS** are for it.

## Short answer

1. **Apple's guidance supports the direction:** few places, the most important thing first, settings only for what seldom changes, no chart without a need.
2. **It changes seven things in the design** (below, "Changed").
3. **The biggest one: fewer questions, more Undo.** Apple asks to warn only before a loss that cannot be undone. Today the app asks with the browser's OK and Cancel, also where an Undo would do.

## What changed in the design because of it

| Rule of Apple | Page | What changes |
| --- | --- | --- |
| A tab bar leads to the main parts of an app, has words, and stays visible | [Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars) | **On a phone the three places are a bar at the bottom**: Calendar, Groups, Account. Before, they were links at the top |
| No warning for a common action that can be undone. A warning for a loss that cannot | [Alerts](https://developer.apple.com/design/human-interface-guidelines/alerts), [Feedback](https://developer.apple.com/design/human-interface-guidelines/feedback) | **Given, move and a new time happen at once**, with Undo. Questions stay for: cancel (it asks who and when), delete a group, stop sharing, import, Clear All, delete the account |
| Say what Undo will undo, and show the result. Do not let things disappear by a timer | [Undo and redo](https://developer.apple.com/design/human-interface-guidelines/undo-and-redo), [Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility) | **A bar names the last action**, "Group A moved to Fri 18 Dec", with **Undo**. It stays until the next action or until she closes it. Undo shows the day of the lesson |
| A button in a question says what it does. "OK" is unclear. The strongest style is never on a button that destroys something | [Alerts](https://developer.apple.com/design/human-interface-guidelines/alerts), [Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons) | **The browser's own questions go** where a screen changes: "Delete group" and "Keep it" instead of OK and Cancel |
| One sheet at a time, and no app inside a sheet | [Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets), [Modality](https://developer.apple.com/design/human-interface-guidelines/modality) | The cancel question and the review of a message **replace** the content of the panel, with **Back**. Nothing opens over a panel. On a phone the sheet covers half of the screen first, so the calendar stays visible |
| Ask for a permission when the need is clear, not before. A page before the system's question only leads to it | [Privacy](https://developer.apple.com/design/human-interface-guidelines/privacy) | **She does not connect Google in Account first.** The first **Share calendar** explains it and has the button **Continue to Google**. Account only shows the connection and ends it |
| Controls of 44 points by default on a phone, 28 at least, with space between them | [Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility) | **44 pixels on touch screens.** The approved 24 pixels stay as the lower limit elsewhere. A lesson in a month cell on a phone cannot be so large, so **the phone month shows marks, and a tap on a day lists its lessons below** |

## What the design had already

| Rule of Apple | Page | In the design |
| --- | --- | --- |
| Important things first, at the top; related things together; details on demand | [Layout](https://developer.apple.com/design/human-interface-guidelines/layout) | Period and money above the calendar; actions only after a tap on a lesson |
| Settings are few and seldom changed. Options of a task belong to the task | [Settings](https://developer.apple.com/design/human-interface-guidelines/settings) | Three defaults, the text and the time zone in Account. Hiding a group stays on the calendar. The review step has a link to the text |
| Open where the person left | [Launching](https://developer.apple.com/design/human-interface-guidelines/launching) | The last view comes back |
| Dragging needs another way, a visible sign where a drop is possible, and Undo | [Drag and drop](https://developer.apple.com/design/human-interface-guidelines/drag-and-drop) | **Move to another day…** does the same. Added: days that can take the lesson are marked, and a drop on another place goes back |
| Colour is never the only sign, and one colour has one meaning | [Color](https://developer.apple.com/design/human-interface-guidelines/color) | Colour means the group. The state has words or a sign. **DS:** no group colour looks like the colour of buttons or warnings |
| A switch between views: a few equal parts with nouns | [Segmented controls](https://developer.apple.com/design/human-interface-guidelines/segmented-controls) | Day, Week, Month |
| Fill in good defaults, offer choices, check while typing | [Entering data](https://developer.apple.com/design/human-interface-guidelines/entering-data) | Defaults from Account; usual times; the time zone from the browser |
| An empty screen says what to do next | [Writing](https://developer.apple.com/design/human-interface-guidelines/writing) | "Add your first group" |
| A chart only when it says more than a list | [Charting data](https://developer.apple.com/design/human-interface-guidelines/charting-data) | Counts in words, no charts |
| Small windows get no popover | [Popovers](https://developer.apple.com/design/human-interface-guidelines/popovers) | Panel on a wide screen, sheet on a phone |

## For the design system (DS)

- **Text:** Apple's body text is 17 points on a phone (at least 11) and 13 on a Mac (at least 10). It must grow with the person's own setting, to 200 percent ([Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)). For us: sizes in `rem`, no text below 13 pixels, and lesson blocks that may wrap.
- **Fonts:** Apple asks not to put its system fonts into an app ([Typography](https://developer.apple.com/design/human-interface-guidelines/typography)). `system-ui` uses the font of the device without copying it.
- **One prominent button** for each view, for the most likely action. The difference is the style, not the size. A warning colour for a button that destroys ([Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons)).
- **Every own button needs a pressed state** (same page).
- **Light and dark, and more contrast:** colours should work in all of them ([Color](https://developer.apple.com/design/human-interface-guidelines/color)). The planner has no dark mode today; the design system decides.

## Words

From [Writing](https://developer.apple.com/design/human-interface-guidelines/writing), and in line with our own rule of plain English: short, active, the same word for the same thing on every step, few "your" and "my", an error next to its field with a way out. "Share calendar" is therefore the name on the button, in the title and in Account.

## Rules that we do not follow, and why

| Rule of Apple | Why not |
| --- | --- |
| A page before a permission has one button and no way back | It is about Apple's own system questions. Our page is a form with a name to fill in, so it has **Cancel** |
| Several levels of Undo | One level for the last action. Every lesson also has its own Undo in the panel, as approved |
| Shake or a three-finger swipe for Undo | A web page does not get these gestures |
| Apple's glass material, symbols and controls | The app must look the same on Android and Windows |

One approved rule stays although Apple would not ask: **Mark all as completed** asks first, because it changes many amounts at once. Its Undo takes all of them back.

## Not verified

- The rules were read, not tested with the teacher. Which phone and computer she uses is not recorded.
- The guidelines have no page about calendars. How Apple's own Calendar app behaves was not studied here.
