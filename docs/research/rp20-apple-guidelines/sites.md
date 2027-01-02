# RP-20, area 7 — Sites in Safari and on the Home Screen

Part of [RP-20](rp20-apple-guidelines.md). Read on **2027-01-02**. The newest released Safari we saw is 27.3, of 14 December 2026; 27.4 was a beta. Rules that come from this page: [UI-35 to UI-38](../../../.claude/context/ui-design.md#safari-and-the-home-screen).

**What we had before.** Nothing. RP-15 and RP-08 did not look at Safari's own limits.

## The clipboard

- **The write must start inside the tap.** Outside of it, the promise is refused at once. The page must use `https` ([WebKit](https://webkit.org/blog/10855/async-clipboard-api/)).
- Any waiting step before the write can break it. An open report says so, and an engineer's advice there is to start the write in the handler itself ([222262](https://bugs.webkit.org/show_bug.cgi?id=222262)).
- **Two repaired defects of Safari:** before 27.2 a copy could fail on the **first** try ([27.2](https://developer.apple.com/documentation/safari-release-notes/safari-27_2-release-notes)). 27.3 repaired one more case ([27.3](https://developer.apple.com/documentation/safari-release-notes/safari-27_3-release-notes)). An older phone can still have both.
- **So the app must expect a refusal,** say it where she looks, and leave a second way: text that she can select.
- **Another way for a message is the share sheet** (`navigator.share`): in Safari since 12.1, also only inside a tap ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share)). It opens the list of her own apps, so she does not paste. Nobody decided on this. It is an idea for the audit.

## Dark colours that the app does not choose

- **Adaptive Dark Mode** is new in Safari 27.3. If her device is dark and she turns it on, Safari makes a light page dark, and the page cannot find out ([WebKit, 3 November 2026](https://webkit.org/blog/18541/introducing-adaptive-dark-mode/)).
- It leaves a page alone that declares a dark scheme of its own (`light dark`) or `light only`, or that is dark already. Ours is light and declares nothing.
- `<meta name="color-scheme" content="light only">` tells Safari to leave the page as it is (same page).
- **Why it matters here:** the owner approved a light theme only, and every contrast in the design system was calculated for those colours. In our app a colour says which group a lesson belongs to. The choice between "leave it to her" and "light only" is **not made**.

## What stays on the device

- Safari deletes what a script stored (`localStorage` and others) after **seven days of use of Safari without a tap or a key on the site** ([WebKit, tracking prevention](https://webkit.org/tracking-prevention/)). She uses the app about once a month. So what is kept only on the device, for example the last view of the calendar, can be gone. Her planner is in the account, so it is safe.
- A site on the Home Screen is free from that limit, and its data is separate from Safari's (same page).
- **The sign-in.** Safari refuses cookies of other sites by default ([WebKit](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/)). The session of our app is a cookie on Neon's address, not on ours ([security-auth.md](../../../.claude/context/security-auth.md)). So Safari may ask her to sign in again on a later visit. [Issue #147](https://github.com/denysLystopadskyy/lesson-planner/issues/147) holds that question, and this is a source for its first explanation. Nobody has measured it.

## The Home Screen

- Since iOS 26 every site that she adds to the Home Screen opens as a web app, with or without a manifest. She can switch that off ([WebKit, Safari 26](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/)).
- Then there is **no bar of the browser and no Back button** ([Apple, WWDC23](https://developer.apple.com/videos/play/wwdc2023/10120/)). So every page needs its own way back.
- The icon comes from `apple-touch-icon`, else from the manifest ([WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)). Apple's old examples use 152, 167 and 180 pixels ([archive](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/ConfiguringWebApplications/ConfiguringWebApplications.html)). Our page names none.
- Cookies are copied once when she adds the site. `localStorage` is not ([WebKit, 17.2](https://webkit.org/blog/14787/webkit-features-in-safari-17-2/)).
- **Not found:** how a sign-in with Google on a full page behaves inside such an app on an iPhone today.

## Back

- Always show a Back button, even where a swipe does the same ([Gestures](https://developer.apple.com/design/human-interface-guidelines/gestures)).
- The swipe from the edge of the screen works like the browser's Back. No source of Apple says that a page can or cannot stop it. So no own gesture may start at the left or the right edge.
- After Back, Safari can show the page as it was, without loading it again ([web.dev](https://web.dev/articles/bfcache), third party).

## The bars of Safari

- She chooses where the address bar stands: compact, at the bottom, or at the top ([iPhone guide](https://support.apple.com/guide/iphone/change-the-layout-ipha9ffea1a3/ios)). So a bar of ours at the foot of the page meets Safari's own bar.

## Not verified

- Nobody tried the app on the Home Screen, with Adaptive Dark Mode, or after seven days.
