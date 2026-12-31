# RP-15 — A calendar for students, and changes in both places

Part of [RP-15](rp15-app-redesign.md). Researched on **2026-12-31**, after the first question to the owner. The owner's answers changed the purpose of the Google part: first "Changes can be done in both services", then a link "used to share with her students".

**[stated]** is what a page or a package says. **[ours]** is our conclusion. Nothing was tried with a Google account.

## Short answer

1. **Students can follow a group's calendar with a link**, in two ways: a link that our app makes, or a shared Google calendar.
2. **A public Google calendar needs one more permission, `calendar.acls`.** The narrow one (`calendar.app.created`) can make and fill a calendar but cannot share it.
3. **"Public" means public.** People can find such a calendar in search results. So it must not carry a name of a person.
4. **For changes in both places there is no ready library that fits.** It would be our own code.

## Ways to give students the lessons

| | A. Link from our app (iCalendar feed) | B. Shared Google calendar (**chosen**) | C. B, and changes in Google come back |
| --- | --- | --- | --- |
| She connects Google | No | Once | Once |
| Who can use it | Google, Apple, Outlook | Google; others through the public iCal address | The same |
| How fast | Slow. In Outlook it can take more than 24 hours ([Microsoft](https://support.microsoft.com/en-us/office/import-or-subscribe-to-a-calendar-in-outlook-com-or-outlook-on-the-web-cff1429c-5af6-41ec-a5b4-74f2c278e98c)). Google gives no time | Sooner for Google users [ours, not tried]. As slow as A for others | The same |
| Who can see it | Anyone with the secret link | Public, or only invited e-mail addresses | The same |
| Effort [ours] | About 1 batch | About 4 | About 6 |

## What Google says about sharing

- People can find a public calendar in search results ([share](https://support.google.com/calendar/answer/37082)). Another page limits this to calendars on a website that can be searched ([public calendars](https://support.google.com/calendar/answer/37083)).
- For Apple devices there is a second address in iCal format. It works only for a public calendar (second page).
- **On phones:** a person cannot subscribe in the Google Calendar app. It needs a browser on a computer ([subscribe](https://support.google.com/calendar/answer/37100)).
- On an iPhone, a tap on an iCalendar link is enough for Apple's Calendar ([iPhone guide](https://support.apple.com/guide/iphone/iph3d1110d4/ios)).
- The secret iCal address of a private calendar is not for sharing ([help](https://support.google.com/calendar/answer/37648)).

## The permission for sharing

| Request | Scopes that Google accepts [stated] |
| --- | --- |
| Make a calendar, write events | `calendar.app.created` is enough |
| Change who can see it (`acl.insert`) | `calendar` or `calendar.acls` only |

Source: the [Calendar API description](https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest), revision 20261216. `calendar.acls` lets the app see and change who can open the calendars that she owns ([scopes](https://developers.google.com/workspace/calendar/api/auth)): **all** her calendars, not only those of the app. So the design asks for it only at the moment of sharing and does not keep it. Whether Google handles the two permissions separately, as we need, must be tried.

## Changes in both places: what we found

The owner asked: "Research suitable library for it".

| Part | Finding |
| --- | --- |
| The screen | FullCalendar has a Google plugin, but only for a public calendar, with an API key ([documentation](https://fullcalendar.io/docs/google-calendar)). It only reads. For two directions the screen library does not matter: our server talks to Google, and the screen shows our own rows [ours] |
| Access from the server | [`google-auth-library`](https://www.npmjs.com/package/google-auth-library) 11.4.1 (Google's own; renews tokens) with a few requests of our own. Second choice: `@googleapis/calendar`, or the small `oauth4webapi`. The large `googleapis` gets no new features any more ([README](https://github.com/googleapis/google-api-nodejs-client)) and has 239 MB, near [Vercel's limit](https://vercel.com/docs/functions/limitations) of 250 MB |
| A ready sync engine | None fits. Keeper.sh is a whole product and works in one direction only ([issue 546](https://github.com/ridafkih/keeper.sh/issues/546)). The package of cal.com is not published. Two small packages belong to other calendars |
| A paid service | [Nylas](https://www.nylas.com/pricing/) is free for 5 accounts. [Cronofy](https://www.cronofy.com/api-pricing) starts at 819 dollars a month, [Unipile](https://www.unipile.com/pricing-api/) at 49 euros. Each one would read her calendar data, so each is a new processor |

If two directions come later [ours]: read each calendar when the page opens, compare it with our rows, let Google decide about times and the planner about states and money, and ask before anything that touches a given lesson. The hard points are repeating events, telling our own writes from hers, and never taking "missing" for "deleted".

## Not verified

- Nothing was tried with a Google account: sharing by the app, the speed of changes, adding the link on a phone.
- The exact addresses of a public calendar. Google's pages say where to copy them, not how they are built.
- How often Google reads an iCalendar link again. Its page gives no time.
- The terms of the paid services.
