# RP-15 — A redesign of the whole app around a calendar

| Field | Value |
| ----- | ----- |
| Report id | RP-15 |
| Date | 2026-12-31 |
| Question | Can Google Calendar be the main page, with one calendar for each group? If not, what else can? Where does the rest of the app go? |
| Trigger | The owner's request of 2026-12-31 (below) |
| Method | Google's, Neon's and Better Auth's documentation; the settings of our Neon project (read only); throwaway trials outside the repository with invented data; help pages of similar products; our own code. Read on 2026-12-31 |
| Not done | No Google Cloud project, OAuth client or calendar was made. No product code was written. Nothing was tested with the teacher |
| Mock-ups | [Lesson Planner redesign flows](https://claude.ai/artifact/PMiGjxzZr22yTcyTSkd27s) in Claude design (private to the owner). Boxes and flow only, invented data |

## The request, word for word

- "In other thread do Ivestigation for UI/UX redisign of whole app. Investigate integration of google calendars in google account where each calendar represents group, if it is possible, then it will go instead of current section. This calendar should work like google calendar, show overview of diffrenet types, overlaps, etc. If google embed is not possible - investigate libs that can replace"
- "Main page have only calendar and money for period active on calendar - day, week, mont, etc."
- "Set up of all defaults should go under user aacount - default price, text, lesson duration, etc."

## Short answer

1. **A Google Calendar embed cannot be the main page.** The page cannot learn which day, week or month she looks at, there is no day view, she cannot act on a lesson in it, and a private calendar disappears without a message in some browsers. [Details](google-embed.md)
2. **One Google calendar for each group is possible, as a copy.** It needs a separate **Connect Google Calendar** button and one narrow permission. Google does not have to review the app for two people. [Details](google-access.md)
3. **The lessons should stay in the app's database.** Google has no place for "given", "postponed", the saved price or "still paid". [Details](ways-to-build.md)
4. **So the calendar on the main page is ours**, with day, week and month views, on the data that exists today. FullCalendar 7 is the library we recommend; an own grid is the better choice if dragging is not wanted. [Details](calendar-libraries.md)
5. **The rest of the app fits into two more places:** Groups and Account. The payment message gets closer, not further away: about half the taps for a month. [Details](whole-app.md)
6. **Similar products** show two figures, done and expected. She confirms by hand, so our page needs three: given, to confirm, still planned. [Details](similar-products.md)

## The options

| | What it is | For | Against |
| --- | --- | --- | --- |
| 0. Google embed | Google's calendar in a frame | Looks exactly like Google | **Ruled out** by the four reasons above |
| **1. Own calendar** | Our screen, our data, no Google | Smallest. Nothing leaves the app. All of it can be tested by automation | Lessons are not in her Google Calendar |
| **2. Own calendar, then a copy in Google** (recommended) | Option 1 first. Later one Google calendar for each group, written by the app | She sees her lessons on her phone beside her private life. The planner works without Google | About 3 more batches, a token to protect, a privacy text. Changes in Google do not come back |
| **3. Google holds the lessons** | Google events are the lessons, on our screen | She could change a lesson in Google | Overturns approved decisions and the move of 2026-12-31. No planner when the connection ends. About twice the work |

Which decisions and batches each one keeps or overturns: [Ways to build it](ways-to-build.md#what-each-option-keeps-and-overturns).

## The pages of this report

| Page | What it answers |
| --- | --- |
| [Google access](google-access.md) | Question A: sign-in, tokens, permissions, Google's review |
| [Google embed](google-embed.md) | Question B: the period on screen, private calendars, actions |
| [Ways to build it](ways-to-build.md) | The options, who holds the lessons, cost |
| [Calendar libraries](calendar-libraries.md) | Which library, or none |
| [Similar products](similar-products.md) | A calendar as the main page, money for the period, defaults |
| [The whole app](whole-app.md) | Where every feature goes, the defaults, the money figure |

## What the owner chose

Not chosen yet.

## What is not verified

Each page ends with its own list. The points that matter most:

- **How Google classifies the permission** (`calendar.app.created`). Only the Google Cloud Console shows it ([#135](https://github.com/denysLystopadskyy/lesson-planner/issues/135)). It decides whether she sees the "unverified app" warning. It does not decide whether option 2 is possible.
- **Nothing was tried with a signed-in Google account**: neither the embed with a private calendar nor the connection.
- **Nothing was tested with the teacher.** She has not seen the week on the main page either ([#141](https://github.com/denysLystopadskyy/lesson-planner/issues/141)).
- **Efforts are estimates.**
- The mock-ups show the flow. Colours and controls are the work of another session.
