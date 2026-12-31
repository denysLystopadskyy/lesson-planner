# RP-15 — How similar products use a calendar as the main page

Part of [RP-15](rp15-app-redesign.md). It continues [RP-14](../rp14-ux-lesson-times-setup.md), which covers weekly times, lengths, group sizes and the first setup. All pages were read on **2026-12-31**. They are help pages and design guidance. No product was used and no account was made.

**[stated]** is what a page says. **[ours]** is our conclusion.

## Short answer

1. **A calendar as the main page is normal.** SimplePractice opens on it. Teachworks opens on a dashboard and lets a person choose the calendar.
2. **Money for the dates on screen exists**, in products for appointments (Setmore, MoeGo, ZenMaid). We found no tutoring product that does it.
3. **Two figures are usual: done and expected.** These products split them by the clock or by completion. She confirms by hand, so there is a third kind: past, not confirmed yet.
4. **The monthly job is the weak point.** Sending the payment messages is not an event on any day. Products that need such a job done show it with a name of its own.
5. **Defaults live in settings.** Good pages say what a change does to old records.

## What the products do

| Question | Who does what [stated] |
| --- | --- |
| First page | SimplePractice: the calendar, with an optional home page in test ([homepage](https://support.simplepractice.com/hc/en-us/articles/50087382772237-Using-the-homepage)). Teachworks: a dashboard, or the calendar by choice ([default page](https://intercom.help/teachworks-e2d272c6e669/en/articles/14124590-default-page)). TutorCruncher: a tutor sees lessons to complete and invoices to raise ([guide](https://help.tutorcruncher.com/en/articles/14182930-tutor-guide-navigating-your-dashboard)) |
| Money for the period | Setmore: "Confirmed income" and "Projected income" for the dates on screen ([help](https://support.setmore.com/en/articles/491011-view-your-income-stats-on-the-calendar)). MoeGo: "Earned Revenue" and "Expected Revenue" beside the calendar ([help](https://help.moego.pet/en/articles/14008213-grooming-calendar-view-desktop-overview)). ZenMaid: only the visible appointments count ([help](https://www.zenmaid.com/answers/en/articles/8717955-how-to-use-the-metric-view)). My Music Staff: a monthly figure, but on its Home page ([help](https://support.mymusicstaff.com/en/articles/953-what-s-included-in-the-projected-revenue-this-month)) |
| Several currencies | FreshBooks shows one at a time ([help](https://support.freshbooks.com/hc/en-us/articles/115015407988)). Acuity allows only one ([help](https://help.acuityscheduling.com/hc/en-us/articles/28050903111693-Choosing-a-currency)). No calendar with two was found |
| A click on a lesson | A panel at the side (Jane, Fresha) or a small window (TutorBird, Teachworks). The status comes first ([Jane](https://jane.app/guide/patient-arrivals-no-shows), [Fresha](https://www.fresha.com/help-center/knowledge-base/calendar/600-update-appointment-statuses)) |
| Past and not confirmed | My Music Staff shows no sign ([help](https://support.mymusicstaff.com/en/articles/76-how-can-i-see-the-attendance-on-the-calendar)). TutorCruncher has a name for it, "Awaiting Confirmation" ([help](https://help.tutorcruncher.com/en/articles/14183043-lesson-statuses)). Duet Partner lists them in a box ([help](https://intercom.help/duet-partner/en/articles/6070019-set-attendance-from-your-dashboard)) |
| Many at once | TutorBird marks a whole day ([help](https://support.tutorbird.com/en/articles/717-how-can-i-take-attendance-for-the-whole-day)) |
| Moving | Drag, and also a button or a form (Teachworks, Jane, Fresha). Jane asks after a drop ([help](https://jane.app/guide/booking-changing-or-moving-an-appointment-staff)). TutorBird locks a lesson with attendance ([help](https://support.tutorbird.com/en/articles/106-why-can-t-i-delete-or-move-some-calendar-events)) |
| Groups | Google Calendar and Acuity: a list with a tick box, a name and a colour ([Google](https://support.google.com/calendar/answer/37095?hl=en), [Acuity](https://help.acuityscheduling.com/hc/en-us/articles/16676934756109-Managing-your-schedule)) |
| Defaults | SimplePractice: a changed service does not change appointments already made, and the page says so ([help](https://support.simplepractice.com/hc/en-us/articles/41995621553037-Creating-and-using-service-codes)). TutorBird asks from which date a new price counts ([help](https://support.tutorbird.com/en/articles/680-how-do-i-change-the-default-price-and-duration-for-one-student)) |
| Phone | Setmore opens a list, SimplePractice on the iPhone opens one day ([Setmore](https://support.setmore.com/en/articles/490984-how-to-change-your-calendar-view), [SimplePractice](https://support.simplepractice.com/hc/en-us/articles/42046768665997-Customizing-your-calendar-on-iPhone-iPad)) |

## What we take from it

| Pattern | For this app [ours] | When it fails |
| --- | --- | --- |
| Money that follows the calendar | The period stands in the title: "Money, December 2026" | Days of the next month are visible in the month grid. They must not count |
| Say what a figure covers | If she hides a group, the title says "3 of 4 groups" | A sum changes and nobody knows why. SimplePractice says it when a figure ignores the dates |
| Split by her confirmation, not by the clock | Given, to confirm and still planned are three different things. The owner chose two figures, so the lessons to confirm get a line of their own | The word "confirmed" often means "the client said yes", so we do not use it for money |
| One line for each currency | UAH and PLN one under the other | Many currencies make the strip long on a phone |
| A sign for waiting lessons | Another edge **and** the words "To confirm" | Colour alone fails WCAG 1.4.1 ([use of colour](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)), and colour already means the group |
| Confirm many at once | The approved "Mark all as completed" | It includes a lesson that did not happen: show the list first, and offer Undo |
| Drag is an extra | Move is a button in the panel. Dragging can come later, on wide screens | WCAG 2.5.7 asks for a way without dragging ([dragging](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)). On a phone a scroll could move a lesson |
| A given lesson does not move | As approved: undo it first | — |
| Side panel on a wide screen, sheet on a phone | As drawn | Apple advises against popovers in narrow windows ([popovers](https://developer.apple.com/design/human-interface-guidelines/popovers)) |
| A few lessons in a month cell, then "more" | Rare for one teacher | A waiting lesson is hidden behind "more": the day needs a sign |
| Defaults with one line about old records | "A change here is for groups that you add later" | People seldom open settings, so a wrong default stays |
| The text is under the account, but close when needed | A link "Edit the text" in the review step | — |

## Is a calendar enough for someone who comes once a month?

We found no study that says yes or no. The signs are indirect. TutorCruncher and Duet Partner list the work that waits. SimplePractice opens on the calendar and is testing a home page with a list of things to do. Nielsen Norman Group counts as part of usability how fast people find their way again after a break ([usability](https://www.nngroup.com/articles/usability-101-introduction-to-usability/)), and asks to make functions visible ([recognition](https://www.nngroup.com/articles/recognition-and-recall/)).

**For this app [ours]:** the main page needs a button with the name **Payment messages**, in month view beside the money. The app should also open the view that she used last, so that a person who works by the month sees the month.

## Not verified

- No product was used. Pages can be older than the product (Duet Partner: 2021 and 2022).
- The first page of Jane, Fresha, Square, Acuity, Setmore and Calendly after sign-in.
- What an empty calendar shows in any product.
- That no tutoring product has money on its calendar: we did not find one, which is not proof.
- What happens right after a drag in Google Calendar.
- Apple's support pages refused our requests on that day.
