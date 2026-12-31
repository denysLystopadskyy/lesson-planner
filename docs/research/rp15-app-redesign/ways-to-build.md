# RP-15 — The ways to build it, and who holds the lessons

Part of [RP-15](rp15-app-redesign.md). Batch 8.8 was split on the same day: 8.8a has the rules, 8.8b the screens ([#126](https://github.com/denysLystopadskyy/lesson-planner/issues/126), [#173](https://github.com/denysLystopadskyy/lesson-planner/issues/173)). What each option does to 8.8a: [below](#what-happens-to-batch-88a). Written on 2026-12-31 from [Google access](google-access.md), [Google embed](google-embed.md), the approved designs and the code. Efforts are estimates [ours]. A **batch** is one pull request of the size of batches 8.1 to 8.7.

> **After the owner's answers (2026-12-31):** option 2 was chosen with another purpose. The Google calendars are public and for her students, not a private copy for herself. That adds a permission and about one batch: [A calendar for students](student-calendar.md).

## The options

| | What it is | Result |
| --- | --- | --- |
| **0. Google embed** | Google's calendar in a frame on our page | **Dropped.** Four reasons in [Google embed](google-embed.md) |
| **1. Own calendar** | Our own day, week and month view on the app's data. No Google | Possible |
| **2. Own calendar, and a copy in Google** | Option 1. Later, the app also writes one Google calendar for each group. Changes in Google do not come back | Possible |
| **3. Google holds the lessons** | Events in Google are the lessons. Our screen reads and writes them through the Calendar API | Possible, but it works against approved decisions |

**We recommend option 2, built in two steps:** first everything of option 1, then the copy in Google. The first step is complete without the second. It is also the order that was approved on 2026-12-17: Phase 9 (Google Calendar) after Phase 8.

In all three options **the screen is ours**. Google offers nothing that draws an interactive calendar inside another page. So the owner's second path applies: "If google embed is not possible - investigate libs that can replace". The libraries are in [Calendar libraries](calendar-libraries.md).

## What each option keeps and overturns

| Approved decision or batch | 1. Own | 2. Own + copy | 3. Google holds the lessons |
| --- | --- | --- | --- |
| Groups, not single students; price for each person | keeps | keeps | keeps |
| Earned means lessons given; she confirms by hand | keeps | keeps | keeps in the app. Google cannot show it |
| Five states of a lesson, with Undo | keeps | keeps | **strained**: Google has three states, and "cancelled" there means deleted |
| Lessons in Postgres, with history (DM-3, DM-18, DM-21) | keeps | keeps | **overturns**, or keeps two copies that can differ |
| "Keep our own record and store the other system's id beside it" (DM-26) | — | keeps | **overturns** |
| Google Calendar: the app writes, and reads nothing back in the first version | — | keeps | **overturns** |
| 24-hour rule, "still paid", month of payment | keeps | keeps | keeps in the app, invisible in Google |
| 8.8a: the rules to confirm, cancel, postpone, move and undo | keeps | keeps | **strained**: the rules stay, but the lessons that they work on are in Google ([below](#what-happens-to-batch-88a)) |
| 8.8b: the screens of those rules | **places change**: the lesson panel and a list that opens from the money | same as 1 | same as 1, and each action is also a write to Google |
| 8.9: amounts | rules keep, **grows** from a week to day, week and month | same as 1 | same as 1 |
| 8.10: neutral words | keeps | keeps | keeps |
| 7.7: backups | keeps | keeps, and the connection is not part of a backup | **changes**: a backup would have to restore Google too |
| "The week stands above the list of groups" (design of 2026-12-17) | **overturns** (the owner's request) | **overturns** | **overturns** |
| The setup card above the week (group editor, 2026-12-31) | **moves** to the Groups page; the editor keeps | same | same |
| Phase 9 after Phase 8 | keeps | keeps | **overturns**: Google comes first |

## Source of truth: what happens if lessons live in Google

**Source of truth** means the one place that is right when two places disagree.

| Question | The app database holds the lessons (1, 2) | Google holds the lessons (3) |
| --- | --- | --- |
| Status, saved price, still paid, moved to | Columns with checks in the database | Hidden text in the event, or a second record in our database |
| She deletes a **given** lesson in Google | Nothing happens to the money. The next copy puts the event back | The money of a past month changes, or the app must ask |
| She drags a lesson to another week in Google | Nothing comes back. The next copy corrects it | Moved or postponed? In which month is it charged? The app must ask |
| Undo | As approved | Two systems must both go back. If the second fails, they differ |
| Two devices at the same time | A version for each item and `409`, as built in 8.4 to 8.6c | Google also has versions (`etag`), but not for new events, and not for several events at once |
| "All or nothing" for a move (two lessons change) | One transaction | Not possible across two events: two requests |
| Google ends the connection | The planner works. The copy in Google stands still until she connects again | **The planner has no lessons to show** |
| The app without a connection to Google | Works | Does not work |
| Going back | Switch the copy off | A second move of all her data |

This is the main reason against option 3: it brings back the risks of the move of 2026-12-31 and gives her nothing that she can see on our page.

## What happens to batch 8.8a

Batch 8.8a ([#126](https://github.com/denysLystopadskyy/lesson-planner/issues/126)) builds the rules in shared code and the API, on the lessons table in Postgres. The question for each option: do lesson states, saved prices and history stay in the app database?

| Option | Do the rules of 8.8a survive as they are? | Does anything move to Google? |
| --- | --- | --- |
| 1. Own calendar | **Yes** | Nothing |
| 2. Own calendar, and a copy in Google (**chosen**) | **Yes** | Nothing moves. Google gets a copy of dates, times and a title |
| 3. Google holds the lessons | **No.** The list of allowed steps could stay, but a move is no longer one transaction | Day and time move. States and prices become hidden text in the event, or a second record in our database |
| A. Link from our app | **Yes** | Nothing |
| B. Shared Google calendar (**chosen**) | **Yes** | The same copy as in option 2, but public |
| C. B, and changes in Google come back | **Yes**, with more on top: a change in Google must go through the same rules, and a deleted event needs a question | Nothing moves. Day and time can also be changed from Google |

A, B and C are the ways to give students the lessons ([A calendar for students](student-calendar.md)).

**So the database is the right base for 8.8a.** The chosen design needs no new rule from it: its `move` step already takes a new start time, and dragging needs that. Two points are for the screens (8.8b):

- The Undo of a new start time or of an added lesson is not the `undo` step of the rules. It is a second change of the time, or a removal.
- The approved Undo of a move gives a **planned** lesson, also when the lesson was postponed before the move.

## What option 3 has that option 2 has not

She could change a lesson **in Google Calendar**, for example on her phone, and the planner would know. If that is important to the owner, there is a middle way later: read changes back and show them as a question ("Google says this lesson moved. Take it over?"). It builds on option 2, and nothing of option 2 is lost.

## A cheaper copy without a Google permission

The app could give each group a secret calendar link (an iCalendar feed). She adds it in Google Calendar once: "Other calendars", **From URL** ([Google help](https://support.google.com/calendar/answer/37100), read 2026-12-31).

- **For:** no Google permission, no token to keep, no warning page, about one batch.
- **Against:** she adds each group by hand and on a computer. Google decides when it reads the link again; its help page gives no time, so the copy can be old. Whoever has the link can read the times and the group names.

It is a fallback if the connection turns out to be difficult.

## Cost

| | 1. Own | 2. Own + copy | 3. Google holds the lessons |
| --- | --- | --- | --- |
| **Screens** | Page with three places; Groups; calendar with three views and phone list; defaults under Account: about 4 batches. Batch 8.8a stays as it is. Batches 8.8b, 8.9 and 8.10 stay, planned again | Option 1, plus about 3 batches: connect and token; write and repair the copy; disconnect, delete, error states | Option 1, plus about 7 or more: connect, a new data model, a second move, reading changes back, conflicts, "connection ended", backup |
| **Data model** | Two more fields in the settings document (default price, length). Perhaps a colour for each group | Also: a table for the token (encrypted), the Google calendar id of each group, and what was last written for each lesson | Lessons leave Postgres, or are stored twice |
| **Personal data** ([security-auth.md](../../../.claude/context/security-auth.md)) | No new processor | Google gets group names and lesson times. No prices. A privacy policy page and a clear text before the button are needed. **Delete my account** must also end the permission and offer to delete the calendars | The same, and Google holds the only copy |
| **Previews** | No change | Every preview copies the production database, so it would copy the token too. **[#102](https://github.com/denysLystopadskyy/lesson-planner/issues/102) comes first**, or the key that opens the token must not exist on previews | The same |
| **Security policy** | No change with the right library | No change: our server talks to Google, not the browser | No change |
| **Testing** | All of it by automation, as today | Our half by automation, against a stand-in for Google. The real connection only by a person on production: Google refused a browser that Playwright started ([RP-13](../rp13-google-sign-in-testing/rp13-google-sign-in-testing.md)), and previews cannot use the redirect address | The same, but the untested part is the core of the app |
| **Quota and fees** | None | Free, far below the limits | Free. Each opening reads Google |
| **Owner's steps** | None | Google Cloud Console: switch the API on, add the permission and the redirect address, look at the class ([#135](https://github.com/denysLystopadskyy/lesson-planner/issues/135)), set "In production" | The same |

## Order, if option 2 is chosen

1. The page with three places, **Groups** with the copy buttons, and **Account** with the defaults. It changes no data and brings the payment message closer.
2. The calendar with day, week and month, with the lesson panel (start time only, as today).
3. 8.8b in the panel (8.8a can be built before all of this), then 8.9 for any period, then 8.10.
4. 7.7 (backups), #102, #135.
5. The copy in Google.

Only the order inside this list is our proposal. The orchestrating session plans the batches again.

## Not verified

- The efforts. They are estimates from the size of earlier batches.
- How often Google reads a calendar link again.
- How long one save takes when it also writes to Google.
