# RP-15 B — Can an embedded Google Calendar be the main page?

Part of [RP-15](rp15-app-redesign.md). Read and tried on **2026-12-31**.

**[stated]** is what a page says. **[tried]** is what we saw with a public holiday calendar in an automated Chromium 153, signed out, in a throwaway page outside the repository. **[ours]** is our conclusion. Google can change the embed without notice.

## Short answer: no

An embed is Google's calendar in a frame (`iframe`) inside our page. It cannot carry the main page that the owner described, for four reasons. Each one alone is enough.

1. **The page cannot learn which period she looks at.** So "money for the period on the calendar" would show a wrong figure without a warning.
2. **There is no day view.**
3. **She cannot act on a lesson in it.** No "given", no cancel, no move, and our page does not learn what she clicked.
4. **A private calendar needs a Google sign-in that the frame can see.** Safari and Firefox block or separate such cookies by default. When only some calendars are reachable, the others are missing **without any message**.

It also saves nothing on the Google side: the app would still need every permission in [Google access](google-access.md) to fill the calendars.

## 1. The period on screen

| Question | Answer |
| --- | --- |
| Does the embed tell the page when she goes to the next week? | No. No message, no new address, no event [tried]. We found no documented one |
| Can the page read the address of the frame? | No. The browser answers with a security error [tried]. "When two documents do not have the same origin, these references provide very limited access" ([MDN: same-origin policy](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy)) |
| Can the page set the period? | Yes, by loading the frame again with another address: `mode=WEEK`, `MONTH` or `AGENDA`, and `dates=` [tried]. Google's help names none of these parameters ([help](https://support.google.com/calendar/answer/41207)) |
| Is there a day view? | No. `mode=DAY` shows the month [tried] |
| Can our page hide Google's buttons and use its own? | Almost. With all of them hidden, the keys `n`, `p`, `m`, `w`, `a` and `t` still change the period or the view [tried]. Google says the same: without the buttons "people can only use keyboard shortcuts to navigate" ([help](https://support.google.com/calendar/answer/41207)) |
| Can the page switch those keys off? | Only by making the whole frame inactive (`inert`). Then she cannot open an event or scroll either [tried] |

## 2. Private calendars

- Google: "Your calendar is only visible to people you share it with" ([help](https://support.google.com/calendar/answer/41207)). Making the lessons of a teacher public is not an option [ours].
- Signed out, the frame shows "Sign in to your Google Account" instead of the calendar [tried].
- **One public and one unreachable calendar: the second is missing, and nothing says so** [tried with a calendar id that does not exist].
- The frame needs a cookie from another site ("third-party cookie"):

| Browser | Default [stated] |
| --- | --- |
| Safari | Blocks them all: "There are no exceptions to this blocking" ([WebKit](https://webkit.org/tracking-prevention/)) |
| Firefox | Gives each site its own store ([MDN](https://developer.mozilla.org/en-US/docs/Web/Privacy/Guides/Third-party_cookies)) |
| Chrome | Allows them, but not in Incognito or when a person switches them off (same page) |

- Google's frame has an "Allow cookies" step for this case. We saw it in the source of the page, not on the screen.

## 3. What she can do in it

- A click on an event opens a small window with **More details** and **Copy to my calendar**. Both open Google in a new tab [tried].
- Nothing can be moved or made in it while signed out [tried]. What the owner of the calendar sees was not tried.
- Our page cannot add a button to an event [tried: the content of the frame is closed to the page].
- Two overlapping events partly cover each other; they do not stand side by side [tried, with invented events].
- It works at phone width. In month view the titles are cut after about 7 letters [tried].

## 4. Our security policy

The policy in `vercel.json` allows no frame from another site, so it blocks the embed today. It would need `frame-src https://calendar.google.com`.

## 5. Other things that Google offers

- **Appointment schedules** can be embedded, but only for booking, and "Your booking page is always public" ([help](https://support.google.com/calendar/answer/10733297)).
- **Workspace add-ons** put a panel into Google Calendar, not a calendar into our page. They are not supported on phones ([documentation](https://developers.google.com/workspace/add-ons/calendar)).
- **The Calendar API** gives data only. We draw the calendar, and then we know the period ([overview](https://developers.google.com/workspace/calendar/api/guides/overview)).
- We found no official component that draws an interactive calendar in another site's page.

## Not verified

- Everything that needs a signed-in Google account: a private calendar in the frame, the cookie step, and what the owner of a calendar can do there.
- Safari, Firefox and a real phone. The test browsers did not block cookies as the real ones do.
- That no message to the page exists at all. We found none in the documentation, in searches or in the traffic.
