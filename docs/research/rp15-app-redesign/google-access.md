# RP-15 A — Can the app get into Google Calendar?

Part of [RP-15](rp15-app-redesign.md). All pages were read on **2026-12-31**. **[stated]** is what a page or the source code says. **[ours]** is our conclusion. Quotes were copied from the raw pages.

## Short answer

1. **The sign-in we have is not a proven way.** Better Auth, the library under Neon Auth, can ask Google for more permissions and hand out the token. Neon's own documentation of its managed version does not describe either for Google Calendar. One needed option is ignored by Neon, and today no long-lived Google token is stored.
2. **What works by the documentation:** a separate button, **Connect Google Calendar**, with our own server route, on the Google client that the owner already has.
3. **One permission fits "one calendar for each group"**: `calendar.app.created`. It covers only calendars that the app made.
4. **Google does not have to review the app** for one or two people whom the owner knows. They see an "unverified app" warning and can go on.
5. **In Google's "Testing" mode the access ends after 7 days.** The app must be "In production" on Google's side.
6. **Whether Google calls this permission "sensitive" is not on any public page.** Only the Google Cloud Console shows it ([#135](https://github.com/denysLystopadskyy/lesson-planner/issues/135) stays open).

## 1. Through the sign-in that we have

| Question | Answer | Source |
| --- | --- | --- |
| Which Google client does production use? | The owner's own client, not Neon's shared one | Neon project settings, read only; [security-auth.md](../../../.claude/context/security-auth.md) |
| Can Neon's settings add a Google permission? | No field for it. The settings take a client id and a client secret, nothing about scopes [stated] | [Set up OAuth](https://neon.com/docs/auth/guides/setup-oauth) (updated 2026-12-30), Neon's API reference |
| Can the app ask for one at sign-in? | Perhaps. Neon's client page lists a `scopes` parameter of `signIn.social()`, with no explanation [stated] | [Client reference](https://neon.com/docs/reference/javascript-sdk) |
| Can the app ask later, for a signed-in person? | In Better Auth, yes: `linkSocial` with `scopes` [stated]. Neon's pages do not mention it [stated: absence] | [Better Auth: Google](https://www.better-auth.com/docs/authentication/google), [OAuth](https://www.better-auth.com/docs/concepts/oauth) |
| Can the server get a fresh Google token? | In Better Auth, yes: `getAccessToken` renews an old one [stated]. It needs a **refresh token**, a long-lived key. Better Auth asks for one with `accessType: "offline"` in the server's options, or with `additionalParams` in the call [stated]. We cannot set the server's options, and Neon does not document the parameter | the same pages; [About Managed Better Auth](https://neon.com/docs/auth/about) |
| Can the app force Google to give the refresh token again? | No. "Managed Better Auth doesn't send `prompt` to Google, and it ignores a `prompt` value" [stated] | [Set up OAuth](https://neon.com/docs/auth/guides/setup-oauth) |
| Is there a refresh token today? | No. The sign-in records hold short-lived tokens and only the name, e-mail and profile permissions (counted on production, no token was read) | Neon, read only |

Neon says who should not use its managed version: "Self-host Better Auth if you need a plugin, hook, or option Managed Better Auth doesn't support yet" ([About](https://neon.com/docs/auth/about), updated 2026-12-18).

**Conclusion [ours]:** the way through sign-in depends on behaviour that Neon does not promise, and it would put a calendar permission in the way of opening the planner. Do not build on it.

## 2. A separate "Connect Google Calendar" button

This is the ordinary Google flow for a web server. Google supports asking later: "This feature lets you request scopes as they are needed" ([web server flow](https://developers.google.com/identity/protocols/oauth2/web-server), updated 2026-12-10).

What it needs:

- The Calendar API switched on in the owner's Google Cloud project, and the permission added to the consent page.
- One more redirect address on the Google client: a route of our own server. Google allows no wildcards there, so **previews cannot use it** [stated; the effect is ours].
- Two new server routes (start, callback), and the Google client id and secret as server variables.
- One new table for the refresh token, **encrypted** (rule DM-29 in [data-modeling.md](../../../.claude/context/data-modeling.md)). Google asks for the same: tokens "encrypted at rest" ([Workspace user data policy](https://developers.google.com/workspace/workspace-api-user-data-developer-policy)).
- A state for "the connection ended", with **Connect again**.
- A check of what she granted: a person can refuse one permission and accept the others [stated].

## 3. Which permission

| Permission (scope) | What Google says it allows | Fits "one calendar for each group"? |
| --- | --- | --- |
| `calendar.app.created` | "Make secondary Google calendars, and see, create, change, and delete events on them." | **Yes, and nothing more.** It cannot share a calendar |
| `calendar.events.owned` | "See, create, change, and delete events on Google calendars you own." | Reaches her private calendar too; cannot make calendars |
| `calendar.acls` | "See and change the sharing permissions of Google calendars you own." | Needed to make a calendar public. It reaches all her calendars ([A calendar for students](student-calendar.md)) |
| `calendar.calendars` | "See and change the properties of Google calendars you have access to, and create secondary calendars." | Makes calendars, no events |
| `calendar` | "See, edit, share, and permanently delete all the calendars you can access using Google Calendar." | Far too much |

Source: [Choose Calendar API scopes](https://developers.google.com/workspace/calendar/api/auth) (updated 2026-09-03) and the [Calendar API description](https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest) (revision 20261216), which lists the scopes that each method accepts.

- With `calendar.app.created` the app can also read events back and be told about changes: `events.list` and `events.watch` accept it [stated]. That this includes changes that she makes by hand in Google is our reading; no page says it in those words.
- It cannot list her other calendars, so we must store the id of each calendar we make.

## 4. How Google classifies it, and what follows

- The class of `calendar.app.created` is **not stated** on the pages we read. Google: "scope categories (non-sensitive, sensitive, or restricted) are indicated automatically in the Google Cloud Console" ([help](https://support.google.com/cloud/answer/13463073)).
- Google's example of a sensitive permission is "reading events stored in Google Calendar" ([sensitive scopes](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification), updated 2026-11-18). So plan for "sensitive" [ours].
- It is not "restricted": the [list of restricted scopes](https://support.google.com/cloud/answer/13464325) names no Calendar scope. So there is no yearly security audit [ours, from the absence].

| If it is sensitive | What Google says |
| --- | --- |
| Review | Not needed below 100 users: "you and your limited number of users can continue using the app without going through verification" ([help](https://support.google.com/cloud/answer/13464323)) |
| What she sees | An "unverified app" warning. "users will be allowed to click through" (same page). The exact buttons were not seen |
| The limit | "100 new users in total", for the life of the project ([help](https://support.google.com/cloud/answer/15549945)) |
| Testing mode | Access ends "seven days from the time of consent" (same page). The exception is only for name, e-mail and profile |
| In production | No fixed end is stated. The access ends if she revokes it, if it is "not used for six months", or in a few other cases ([OAuth 2.0](https://developers.google.com/identity/protocols/oauth2), updated 2026-11-19) |
| "Personal" mode | No warning and no limits, but only for one account, and the choice is final (same help page). Two people use this app, so it does not fit |

The six-month rule matters less than it seems: she opens the app about once a month [ours].

## 5. Limits, price and duties

- **Quota:** 10,000 requests a minute for the project and 600 for each user ([quotas](https://developers.google.com/workspace/calendar/api/guides/quotas), updated 2026-12-12). We need a few hundred a month [ours].
- **Price:** free on the standard tier: "never produces charges". Google announced new tiers from 2027-04-01 with a free allowance of 1,000,000 requests a day (same page).
- **Making calendars:** "Do not create more than 60 calendars in a short period" ([Workspace help](https://knowledge.workspace.google.com/admin/calendar/avoid-calendar-use-limits), written for companies).
- **Duties, also without a review:** a privacy policy, a clear text before she agrees, a way to delete the data, and use of the data only for what she sees ([user data policy](https://developers.google.com/terms/api-services-user-data-policy), [when the policy applies](https://support.google.com/cloud/answer/13464323)). The project has no privacy policy page today.

## 6. What an event can hold

- An event can carry our lesson id as its own id: lower-case letters a to v and digits, 5 to 1024 characters. So a repeated save cannot make a second event [stated: the id rule; ours: the effect].
- Google knows three states: confirmed, tentative, cancelled. "cancelled" means deleted. Our five states (planned, completed, cancelled, postponed, moved), the saved price and "still paid" have no place of their own. Private properties (text, up to 1024 characters each) could carry them, but Google's screen does not show them [stated: the limits; ours: the comparison].
- Every event has a version (`etag`), and a save can name the version it replaces (`412` when it is old). New events cannot be protected in this way.

Sources: [events](https://developers.google.com/workspace/calendar/api/v3/reference/events), [extended properties](https://developers.google.com/workspace/calendar/api/guides/extended-properties), [versions](https://developers.google.com/workspace/calendar/api/guides/version-resources), [synchronise](https://developers.google.com/workspace/calendar/api/guides/sync).

## Not verified

- The class of the permission in the Google Cloud Console ([#135](https://github.com/denysLystopadskyy/lesson-planner/issues/135)).
- Whether Neon passes `scopes` or offline access on to Google. We did not try it: a trial writes to the production sign-in.
- Whether the owner's Google client is "In production" or in "Testing" today. Sign-in works in both.
- That the app can read changes that she makes by hand in a calendar that the app created. One trial on a real account would show it.
- What the warning page looks like, and how long the access of an unverified app in production really lasts.
