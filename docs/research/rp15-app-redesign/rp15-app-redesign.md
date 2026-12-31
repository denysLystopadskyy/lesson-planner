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
2. **One Google calendar for each group is possible, as a copy.** It needs its own permission page, apart from the sign-in. A narrow permission is enough to make and fill the calendars. Sharing them, as the owner chose, needs a wider one. Google does not have to review the app for two people. [Details](google-access.md)
3. **The lessons should stay in the app's database.** Google has no place for "given", "postponed", the saved price or "still paid". [Details](ways-to-build.md)
4. **So the calendar on the main page is ours**, with day, week and month views, on the data that exists today. FullCalendar 7 is the library we recommend; an own grid is the better choice if dragging is not wanted. [Details](calendar-libraries.md)
5. **The rest of the app fits into two more places:** Groups and Account. The payment message gets closer, not further away: about half the taps for a month. [Details](whole-app.md)
6. **Similar products** show two figures, done and expected. She confirms by hand, so a third kind exists: past, not confirmed. We recommended three figures; the owner chose two, with a line for the lessons that wait. [Details](similar-products.md)

## The options

This is the first round, as it was shown to the owner. The answers led to a second round, below.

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
| [A calendar for students](student-calendar.md) | Sharing with a link, and libraries for changes in both places |
| [Similar products](similar-products.md) | A calendar as the main page, money for the period, defaults |
| [Apple's guidelines, applied](apple-guidelines.md) | Which rules of Apple's Human Interface Guidelines change the design |
| [The whole app](whole-app.md) | Where every feature goes, the defaults, the money figure |

## What the owner chose

The owner chose on question cards on 2026-12-31, in this order. The words are the owner's; the teacher's name is replaced by [the teacher], because this repository is public.

1. **Direction.** Offered: options 1, 2 and 3 above. Answer: "We display info fron google calendar linked to geoupes. Changes can be done in both services. Research suitable library for it"
2. **Where the Google calendars come from.** Answer: "Both ways" (made by the app, or her own ones linked).
3. **What to do with a change made in Google.** Answer, which changed the direction: "Google can hold schedule, service hold earnings and state of lesson ask when event is deleted, we should keep track of canceled event for statistics. Brainstorm the idea of [the teacher] making schedule in our application, making events in our application, and tracking the statuses, the reschedules, cancels, completed on the client. And Google Calendar link is used to share with her students, and they should be able to import that calendar link and use it in their personal calendars."
4. **Money for the period.** Answer: "Two figures" (given, and the total if every lesson is given).
5. **Groups.** Answer: "On their own page (Recommended)".
6. **The link for students.** Offered: A, a link from our app; B, a shared Google calendar that the app fills, edited only in the planner; C, B with edits from Google. Answer: "B: shared Google calendar".
7. **Who can open it.** Answer: "Anyone with the link (Recommended)".
8. **Who switches sharing on.** Answer: "The app, with one button (Recommended)".
9. **Linking a calendar of her own.** Answer: "No, the app makes them (Recommended)". It replaces answer 2, which was given when edits in Google still counted.

10. **The design note, first reading.** Answer: "Analyze Apple UI UX rules / advice / instruction s and us enin project". The result: [Apple's guidelines, applied](apple-guidelines.md).
11. **The design note, second reading.** Answer: "Approve as written".

So the chosen direction is **option 2 with another purpose**: our own calendar, edited only in the planner, and one Google calendar for each group, for her students. Edits in Google do not come back. [A calendar for students](student-calendar.md) has the facts behind answers 3 and 6 to 9.

**Batch 8.8a keeps its base.** Lesson states, saved prices and history stay in the app database. What each option would do to 8.8a: [The ways to build it](ways-to-build.md#what-happens-to-batch-88a).

The design: [The planner around a calendar](../../superpowers/specs/2026-12-31-app-redesign-design.md).

## What is not verified

Each page ends with its own list. The points that matter most:

- **How Google classifies the permission** (`calendar.app.created`). Only the Google Cloud Console shows it ([#135](https://github.com/denysLystopadskyy/lesson-planner/issues/135)). It decides whether she sees the "unverified app" warning. It does not decide whether option 2 is possible.
- **Nothing was tried with a signed-in Google account**: neither the embed with a private calendar nor the connection.
- **Nothing was tested with the teacher.** She has not seen the week on the main page either ([#141](https://github.com/denysLystopadskyy/lesson-planner/issues/141)).
- **Efforts are estimates.**
- The mock-ups show the flow. Colours and controls are the work of another session.
