# RP-18 — FullCalendar 7, proved before batch 10.4 is designed

| Field        | Value                                                                                                                                                                                                                            |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Report id    | RP-18                                                                                                                                                                                                                            |
| Date         | 2027-01-01                                                                                                                                                                                                                       |
| Question     | Can batch 10.4 use the calendar library that the design note names, under our security policy, and what are its limits?                                                                                                            |
| Builds on    | [Calendar libraries for React 19](rp15-app-redesign/calendar-libraries.md) (RP-15), which compared four libraries on 2026-12-31. This page does not compare again. It repeats the key tests on a new page and closes open points. |
| Method       | Package, documentation and issue tracker, read on 2027-01-01, and a throwaway page with invented data. Nothing was installed in the project.                                                                                      |
| Not verified | See the last section. The main gaps: no real screen reader, no real phone.                                                                                                                                                       |

**[tried]** is what we measured. **[stated]** is what a page or a package says. **[ours]** is our conclusion.

## Verdict

**Use FullCalendar 7, as the design note says, with seven named limits.** Nothing that the owner approved changes: the library, the views and the security policy stay.

| #   | Limit                                                                                       | What batch 10.4 (or 8.8c) does                                                                                                        |
| --- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | The end of its range does not belong to the range                                           | The app keeps the view and one date. Title, money and lists come from `periodOf`. The library is told where to go and is never asked    |
| 2   | A lesson that ends after midnight is also drawn on the next day, in the next week           | Give the library an end of 23:59:59 on the lesson's own day. Else Monday shows a lesson that the money of that week does not count      |
| 3   | On a phone, its week is unreadable and its list leaves out the empty days                   | The week on a phone is our own list (`WeekView.tsx` exists), and the month a small grid of our own. Both are what the note describes    |
| 4   | The focus is lost when a lesson moves to another day                                        | The app puts the focus back after an action. Without a move (a lesson becomes "given") the focus stays                                 |
| 5   | An empty day cannot be reached with the keyboard                                            | **Add lesson** is a button and asks for the day. The click on an empty day is an extra, and it needs the same part of the library as dragging                                                |
| 6   | Dragging has no keyboard form, and **Escape does not stop a drag**                          | The panel can do the same (approved), and the bar with **Undo** takes a drop back. A drop outside the calendar or on a refused day also |
| 7   | With five lessons at the same time, each is 34 pixels wide in a week on a laptop            | `eventMaxStack` shows some and a button "+3". The demo decides how many                                                                |

## Is version 7 ready?

- **Released and stable.** 7.0.0 came on 2026-06-19, and 7.2.0 on 2026-12-17. There were 10 releases of version 7 in six months ([npm](https://registry.npmjs.org/@fullcalendar/react), [releases](https://github.com/fullcalendar/fullcalendar/releases)). On npm the label `latest` of `@fullcalendar/react` is 7.2.0 [tried].
- **Two packages to add:** `@fullcalendar/react` 7.2.0 and `temporal-polyfill` 1.0.9. Day, week, month, list and dragging are parts of the first one ([README](https://unpkg.com/@fullcalendar/react@7.2.0/README.md)) [stated]. **Do not install** `@fullcalendar/daygrid` and the other old names: they are version 6, which adds `<style>` elements ([documentation](https://fullcalendar.io/docs/content-security-policy)).
- **Licence:** MIT for both. The packages that they bring are MIT too, except `temporal-spec` (Apache-2.0), which holds types [tried: read in the installed packages]. The paid parts (timeline, resources) are not needed ([pricing](https://fullcalendar.io/pricing)).
- **React 19:** allowed by the package (`^17 || ^18 || ^19`), and the trial runs on React 19.2.8 [tried].

## The security policy

The trial server reads its header from our `vercel.json`, so the policy is the real one, with every part. A style element and a style attribute were added on purpose first: the detector saw both. So a zero below means something.

| What was opened                                                                               | Chromium        | WebKit (Safari's engine) | Firefox      |
| --------------------------------------------------------------------------------------------- | --------------- | ------------------------ | ------------ |
| Day, week, month, list; month and list at 375 pixels                                          | 0 violations    | 0, see below             | 0 violations |
| Week and day at 375 pixels; the window behind "+2 more"; one minute of the "now" line         | 0 violations    | not tried                | not tried    |
| A lesson dragged in the week                                                                  | 0 violations    | 0, see below             | 0 violations |
| A lesson dragged in the month; a lesson with no time dragged in its row and into the hours     | 0 violations    | not tried                | not tried    |

- **Why it passes** [tried]: the page has 0 `<style>` elements and 0 constructed style sheets. The library sets up to 212 inline styles, but from script, through the DOM. `style-src` forbids inline styles in HTML text, not this. Its CSS is a normal file, `skeleton.css`.
- **No policy change, no nonce, no extra cost.**
- **A false alarm, for the tests of this batch:** WebKit reported one violation in every view. It comes from **Playwright's own screenshot**, which adds a style. A blank page with no script and no CSS gives the same message after a screenshot, and none before. So a test that counts violations must not take a screenshot first.

## The look

The library has a mode with no theme: only `skeleton.css` (9 kB before compression), and our own classes for each part (the theming guide is inside the package: `skills/fullcalendar-react-theming`). The trial used it with the approved colours, and today, weekend, outlined and filled lessons all worked [tried]. So there is no theme to fight with, and the contrast problem of RP-15 (days of another month) goes away with the theme.

## Size

Compressed (`gzip -9`), against a page with React only, built the same way [tried].

| What                          | Added     |
| ----------------------------- | --------- |
| Everything, with our own look | **82 kB** |
| Without the list view         | 81 kB     |
| Without dragging              | 73 kB     |
| Without both                  | 71 kB     |

- RP-15 measured 88 kB, because it included a theme.
- The app on `main` (`93d9819`) is **145.6 kB** of JavaScript and CSS, without fonts. So 10.4 makes it about **56 percent bigger**.
- **Batch 10.4 adds about 81 kB** [ours]: it needs no list view, but it does need the part for dragging (`@fullcalendar/react/interaction`), because **the click on an empty day comes from that part too**. Without it six clicks on empty days did nothing; with it all six gave the right day [tried]. Batch 8.8c then adds only its own code.

## The period on screen and `periodOf`

- The library gives `currentStart` and `currentEnd`. The end is the first moment **after** the period. `Period.last` belongs to the period.
- **The right mapping:** `first = todayIn(currentStart, zone)` and `last = todayIn(currentEnd − 1 ms, zone)`. It fits `periodOf` in all **5,976** cases that we tried: day, week and month over 800 days, four account zones and two browser zones, with the clock changes in them [tried].
- **The easy mapping is wrong:** one day less than the end, read in UTC, was wrong in 4,482 of the same cases.
- In month view, `startStr` and `endStr` name the whole grid (28 December to 31 January), not the month.
- **So the app does not read the range at all** [ours]. It keeps `{ view, date }` and calls `periodOf(view, date)` for the title, the money and the phone list. Previous and next change the date; the library follows. A test compares `periodOf` with ranges that were recorded from version 7.2.0 (`app/src/calendar-range.recorded.json`). **That file is fixed, so it cannot notice a new version of the library.** A test with the live library must come with the screens of batch 10.4 (test condition C16).

## Time

| Case                                                                            | Result [tried]                                                                                                      |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Monday first                                                                    | `firstDay={1}`. Right in week and month                                                                             |
| A lesson at 17:00, the account in Warsaw, the browser in Los Angeles             | Drawn at 17:00. We pass the stored date and time with no zone, and nothing is converted                             |
| "Today" one minute before and after midnight in Warsaw                          | Follows the account. It also changes while the page stays open                                                      |
| The days when the clocks change (28 March 2027, 25 October 2026)                | 24 hours, and a lesson at 02:30 stands at 02:30, also on the day when that time does not exist                      |
| A lesson with no time                                                           | In the row **No time** (`allDay`, `allDayText`). In the month it has no hour                                        |
| A lesson on Sunday at 23:30, 90 minutes long                                    | **Drawn again on Monday of the next week.** With the end cut at 23:59:59 it is drawn once (limit 2)                 |

**A trap for our tests:** with Playwright's fake clock, one hour label shows the time now in place of its own hour ("12" at 01:00). `Intl.DateTimeFormat.format(0)` of the fake clock answers "now", and 01:00 in Warsaw in winter is the moment 0. Without the fake clock the label is right. It is not a defect of the library. Draw the hours with our own text, or start them after 01:00.

## Lessons at the same time

`slotEventOverlap={false}` puts them side by side; nothing is covered. In a week 1,280 pixels wide, a day has about 170 pixels: two lessons get 84 each, three get 56, five get 34. The system says what a narrow lesson leaves out first: the name, then the words of the state. With `eventMaxStack={2}` five lessons became two and a button "+3" [tried]. That button was 19 pixels wide, so our CSS must give it 24.

## Keyboard and screen reader

- **Tab** reaches every lesson in the order of the days, and **Enter** and **Space** open it, in all views [tried]. Lessons that overlap were in order of their start here. An open issue says that this can fail ([6943](https://github.com/fullcalendar/fullcalendar/issues/6943)).
- **What the accessibility tree holds** [tried]:

| View      | Structure                                                                                                                                                                                                       |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Day, week | A table with the name of the month. Column heads are full dates ("4 January 2027"). Two rows, "No time" and "Timed". In each cell a list of buttons: "17:00 Group A, given"                                        |
| Month     | A table. Rows are weeks ("Week 1"), and each cell starts with its full date. Buttons for lessons and "+2 more"                                                                                                   |
| List      | A list of days with lists of buttons. Days with no lesson are missing                                                                                                                                            |

- The table of a day has the name of the date, and the table of a week only the name of the month. Our own title beside it must say the period.
- "Timed" is the library's word. The option for it was not looked for.
- **Automatic check (axe, WCAG A and AA and best practice):** no finding in the structure of any view. The findings were in our trial's own CSS (light text on copper, and rows lower than 24 pixels), and the approved system already has the right values.

## Dragging (for batch 8.8c)

All in Chromium [tried]. Only planned lessons had permission to move.

| Drag                                   | What the app is told                     |
| -------------------------------------- | ---------------------------------------- |
| To another day in the week             | The new day, the same time               |
| To another day in the month            | The new day, the same time               |
| A lesson with no time, in its row      | The new day, still no time               |
| A lesson with no time, into the hours  | A day **and a time**. 8.8c must refuse it for a group with no usual time (rule of 8.7) |
| A given lesson                         | Nothing. It does not move                |
| To a day that `eventAllow` refuses     | Nothing. It goes back                    |
| Escape while dragging, then let go     | **The drop still counts** (limit 6)      |

## A phone 375 pixels wide

- **Week:** seven columns of 40 pixels. Two lessons at the same time are 13 pixels wide, and no word fits. Not usable. The page does not scroll sideways.
- **Month:** the cells are 49 pixels wide. Full lessons make the rows very tall. Marks need our own drawing.
- **Day:** works.
- **List:** works, but leaves out empty days, so she cannot see that Wednesday is free.
- **So on a phone** [ours]: our own list for the week and our own small grid for the month, where each day is one button with its date and its number of lessons as the name. The library draws the day view there, and all three views on a wide screen. This is what the note asks for ("the week is a list", "a mark for each lesson").

## Speed

60 lessons, a processor made six times slower: 56 to 164 milliseconds to change the view [tried].

## Not verified

- No real screen reader (VoiceOver, NVDA). Only the tree that one would read.
- No real phone, and no iPhone. WebKit was the desktop build of Playwright 1.58.2.
- Dragging on a touch laptop or a tablet.
- Text at 200 percent, and forced colours.
- The library together with the app's own code. That is batch 10.4.

## Sources

Read on 2027-01-01: [npm, @fullcalendar/react](https://registry.npmjs.org/@fullcalendar/react), [npm, temporal-polyfill](https://registry.npmjs.org/temporal-polyfill), [releases](https://github.com/fullcalendar/fullcalendar/releases), and the README, type files and theming guide inside the package 7.2.0. Open issues: [2535](https://github.com/fullcalendar/fullcalendar/issues/2535) (no dragging with the keyboard), [6943](https://github.com/fullcalendar/fullcalendar/issues/6943) (Tab order), [8095](https://github.com/fullcalendar/fullcalendar/issues/8095) (no cell for each hour), [7645](https://github.com/fullcalendar/fullcalendar/issues/7645) (the weekday in the list is hidden from screen readers; in our trial it was not hidden), [8005](https://github.com/fullcalendar/fullcalendar/issues/8005) (Trusted Types, which we do not use). Read in RP-15 on 2026-12-31 and not again: the pricing page and the page on version 6 and the security policy.
