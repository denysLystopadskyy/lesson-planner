# RP-15 — Calendar libraries for React 19

Part of [RP-15](rp15-app-redesign.md). Read and tried on **2026-12-31**. The trials were **throwaway pages outside the repository**, with invented data. Nothing was installed in the project.

**[tried]** is what we saw or measured. **[stated]** is what a page or a package says. **[ours]** is our conclusion.

## Short answer

**Use [FullCalendar](https://fullcalendar.io/) 7** (`@fullcalendar/react` 7.2.0, MIT licence), if she must be able to drag a lesson as in Google Calendar. The second choice is EventCalendar. **If dragging is not needed, an own grid is smaller and easier to use without a mouse.** The owner's words "should work like google calendar" speak for dragging, so we recommend FullCalendar.

A new library is a decision for the context files. The batch that installs it records it there.

## What the calendar must do here

1. Day, week and month views; lessons that overlap; one colour for each group.
2. Tell the page which dates it shows, because the money follows them.
3. Work under our strict security policy. `style-src 'self'` allows CSS files and forbids `<style>` tags that a script adds. This rules out many libraries.
4. Follow the time zone of the **account**, not of the browser.
5. Show lessons that have **no start time**.
6. Work at phone width, and without dragging (WCAG 2.5.7).

## The four that we tried

Test page: production build with Vite 8 and React 19.2, the four parts of our security policy for scripts, styles, images and everything else (production has a few more), browser zone Los Angeles, account zone Warsaw, 1280 and 375 pixels wide.

| | FullCalendar 7.2.0 | EventCalendar 5.25.0 | Schedule-X 4.9.2 | react-big-calendar 1.20.0 |
| --- | --- | --- | --- | --- |
| Our security policy | No violation [tried] | No violation [tried] | No violation [tried] | No violation [tried] |
| Account time zone | One option [tried] | One option [tried] | One option, with a date library [tried] | Through a date library [tried] |
| Lessons with no time | Row "All-day" [tried] | Row "All-day" [tried] | Own row; the list says "12:00 AM" [tried] | Row, agenda "all day" [tried] |
| Overlap | Partly covered, or side by side with [one option](https://fullcalendar.io/docs/slotEventOverlap) | Partly covered [tried] | Not compared | Partly covered [tried] |
| Tells the page the dates | Yes, also at the start [tried] | Yes, also at the start [tried] | Not at the start [tried] | Not at the start [tried] |
| Phone | List view [tried] | List view [tried] | One day; no arrows [tried] | Table [tried] |
| Drag with a mouse / on touch | Yes / yes [tried] | Yes / yes [tried] | **Paid** since version 4 ([blog](https://schedule-x.dev/blog/schedule-x-v4)) | Yes / **no** [tried] |
| Keyboard: Tab reaches every lesson, Enter opens it | Yes [tried] | Yes [tried] | Yes [tried] | No [tried] |
| Automatic accessibility check (axe) | Week and list clean; month: contrast and target size [tried] | **Critical** errors in the structure [tried] | Errors [tried] | **Critical** errors [tried] |
| Licence of what we need | MIT ([pricing](https://fullcalendar.io/pricing)) | MIT | MIT, without drag | MIT |
| Added size (compressed) | 88 kB [tried] | 50 kB [tried] | 79 kB [tried] | 92 kB [tried] |
| Last release | 2026-12-17 ([npm](https://registry.npmjs.org/@fullcalendar/react)) | 2026-12-30 ([npm](https://registry.npmjs.org/@event-calendar/core)) | 2026-11-25 ([npm](https://registry.npmjs.org/@schedule-x/calendar)) | 2026-06-01 ([npm](https://registry.npmjs.org/react-big-calendar)) |
| Releases in 12 months | 12 | 56 | 21 | 2 |
| Downloads a week | 2.4 million | 146,000 | 246,000 | 1.2 million |

The app itself is about 141 kB compressed today (measured on a local build). FullCalendar would add more than half of that.

## Why FullCalendar

- It passed every point of the list above. It is the only one of the four whose week and phone list had no finding in the accessibility check.
- It is the most used and the longest maintained.

What it costs:

- **Only version 7 fits.** Version 6 adds `<style>` tags while it runs ([version 6 documentation](https://fullcalendar.io/docs/content-security-policy)). Version 7 is six months old. Some packages of version 6 still have the label "latest" on npm, so the names must be checked at the installation.
- **It has no keyboard form of dragging** ([issue 2535](https://github.com/fullcalendar/fullcalendar/issues/2535), open since 2015). The button **Move to another day** in our panel is needed with every library.
- Its colours for days of another month fail the contrast check. Our own CSS must replace them.
- One main maintainer.
- In month view the callback names all six weeks on screen. The money must use the start and end of the month itself.

We would use its grid and draw our own buttons, title and money around it. So the design system of the other session covers everything except the grid.

## Without a library: our own grid

| Part | Our estimate | Risk |
| --- | --- | --- |
| Phone list | Exists: `WeekView.tsx` is a week list | Low |
| Day and week grid | About 150 lines | Low |
| Overlapping lessons side by side | A pure function of about 40 lines, good for test-driven development | Low |
| Month grid with "+N more" | About 100 lines | Low to medium |
| Dragging, with mouse and touch | 150 to 300 lines more | **High**: a finger that scrolls must not move a lesson |

- **For:** a few kilobytes, real buttons in the order of the day, no new dependency, no surprise in a new version.
- **Against:** every refinement of a calendar is our own work and our own defect.
- A lesson keeps its own date, time and zone, so nothing has to be converted to draw it.

**Dragging decides.** It is worth asking what dragging gives her: she comes about once a month, and the panel can move a lesson in three taps.

## Dropped early

| Library | Why |
| --- | --- |
| DayPilot Lite | The page stays empty under our security policy [tried] |
| TOAST UI Calendar | The project was archived on 2026-09-02 ([GitHub](https://github.com/nhn/tui.calendar)) |
| MUI X Scheduler | Beta, needs the whole MUI toolkit, which adds `<style>` tags ([guide](https://mui.com/material-ui/guides/content-security-policy/)); not tried |
| ilamy Calendar | Needs Tailwind and Radix; Radix dialogs add `<style>` tags; not tried |
| Planby | A TV-guide layout; own licence, all rights reserved ([licence](https://raw.githubusercontent.com/karolkozer/planby/master/LICENSE)) |
| Bryntum Calendar Community | 670 kB; loads a font from another site, which our policy blocks [tried] |
| Mobiscroll, Syncfusion, DHTMLX | Paid, or free only under conditions that do not fit a public free app ([Mobiscroll](https://mobiscroll.com/pricing), [Syncfusion](https://www.syncfusion.com/products/communitylicense), [DHTMLX](https://dhtmlx.com/docs/products/dhtmlxScheduler/)) |
| React Aria `useCalendar` | It picks a date. It shows no lessons |

## Not verified

- No screen reader and no real phone. Touch was simulated in Chromium. Safari was not tried.
- Days on which the clocks change, and "today" when the account and the browser have different dates.
- A real load of 30 lessons a week, and more than two lessons at the same time on a phone.
- Dragging a lesson with no time into the hours of a day.
- FullCalendar's side-by-side option was read, not tried.
- The line counts for our own grid are estimates.
