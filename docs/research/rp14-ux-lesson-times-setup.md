# RP-14 — Setting up groups and lesson times: a simpler flow

| Field | Value |
| ----- | ----- |
| Report id | RP-14 |
| Date | 2026-12-31 |
| Question | How do similar services let a person set recurring lesson times, lesson lengths and group sizes, and show a week? What should we change so that the new screens of batch 8.7 are simpler? |
| Trigger | The owner saw the first pictures of batch 8.7: "UI looks too complex". The owner then asked to focus on the flow as a whole: it is not clear where to start or what to do first. |
| Method | Public help pages, documentation, public source code and published design guidance, read on 2026-12-31. No account was made and no product was tried. Our own screens were read from the branch of batch 8.7. |
| Not verified | No test with the teacher. See "What is not verified". |

## Short answer

1. The main problem is the flow: three places invite her to set times, and the one that sets all groups sits below the lessons of the week.
2. Give her **one start** above the week and **one form** that sets the values. Every other place only shows them or opens that form.
3. In that form, ask only for the weekdays on which the group already has lessons: 36 fields instead of 108 for 12 groups.
4. Both changes can go into batch 8.7. Neither changes a decision of the owner.
5. A step-by-step path, one group for each screen, is also possible. It changes the approved "one form for all groups".

## Method and sources

Four research agents each read one group of public pages on 2026-12-31: tutoring products, calendars, weekly-hours editors and design guidance. They made no account and typed no data. Our screens were read from the code and the pictures of the batch 8.7 branch. The form heights come from a static copy of the form in a headless browser.

| Product or guide | Links | Read | What could be seen |
| ---------------- | ----- | ---- | ------------------ |
| **Tutoring products** | | | |
| TutorBird | [weekly lesson](https://support.tutorbird.com/en/articles/748-how-can-i-schedule-semi-weekly-lessons-twice-a-week), [group](https://support.tutorbird.com/en/articles/739-how-do-i-schedule-a-group-lesson), [length](https://support.tutorbird.com/en/articles/695-how-do-i-change-the-default-lesson-duration), [edit](https://support.tutorbird.com/en/articles/115-how-do-i-edit-the-details-or-attendees-of-an-existing-lesson-or-event), [first steps](https://support.tutorbird.com/en/articles/542-getting-started-guide-single-tutor), [length, second article](https://support.tutorbird.com/en/articles/676-how-do-i-change-the-default-lesson-length), [signup](https://www.tutorbird.com/join-free/) | 2026-12-31 | Help pages |
| My Music Staff | [weekly lesson](https://support.mymusicstaff.com/en/articles/1224-how-do-i-schedule-a-private-lesson), [group](https://support.mymusicstaff.com/en/articles/1219-how-do-i-schedule-a-group-lesson), [length](https://support.mymusicstaff.com/en/articles/975-how-do-i-change-the-default-lesson-length), [first steps](https://support.mymusicstaff.com/en/articles/1301-getting-started-guide-single-teacher) | 2026-12-31 | Help pages |
| Teachworks | [repeating lesson](https://intercom.help/teachworks-e2d272c6e669/en/articles/15362050-adding-a-repeating-lesson), [group](https://intercom.help/teachworks-e2d272c6e669/en/articles/16006447-group-lessons), [edit](https://intercom.help/teachworks-e2d272c6e669/en/articles/14855985-editing-lessons), [calendar settings](https://intercom.help/teachworks-e2d272c6e669/en/articles/14692794-calendar-settings) | 2026-12-31 | Help pages |
| TutorCruncher | [series](https://help.tutorcruncher.com/en/articles/14183039-creating-managing-a-series-of-repeating-lessons), [defaults](https://help.tutorcruncher.com/en/articles/14182826-default-settings-for-job-lesson-creation), [group size](https://help.tutorcruncher.com/en/articles/14184478-available-spaces-and-max-students), [calendar](https://help.tutorcruncher.com/en/articles/14183116-calendar) | 2026-12-31 | Help pages |
| Fons (now MakeMusic Studio) | [first steps](https://help.fons.com/en/articles/4413186-getting-started-with-makemusic-studio), [appointment](https://help.fons.com/en/articles/2059799-schedule-create-an-appointment-how-to), [group class](https://help.fons.com/en/articles/3181815-how-to-create-a-group-class) | 2026-12-31 | Help pages |
| Duet Partner | [first steps](https://intercom.help/duet-partner/en/articles/5997743-read-me-first-information-to-have-handy), [repeating group lesson](https://intercom.help/duet-partner/en/articles/6163783-create-a-group-lesson-that-repeats-regularly) | 2026-12-31 | Help pages, over 4 years old |
| TutorWeek | [product page](https://makelesson.com/tutor-scheduling-software) | 2026-12-31 | A marketing page only |
| **Calendars** | | | |
| Google Calendar | [repeating events](https://support.google.com/calendar/answer/37115?hl=en), [default length](https://support.google.com/calendar/answer/19029742?hl=en&co=GENIE.Platform%3DDesktop), [views on a phone](https://support.google.com/calendar/answer/6110849?hl=en&co=GENIE.Platform%3DiOS), [lost single changes](https://support.google.com/calendar/answer/18712272?hl=en) | 2026-12-31 | Help pages |
| Outlook | [create and change](https://support.microsoft.com/en-us/outlook/create-modify-or-delete-a-meeting-request-or-appointment-in-outlook-on-the-web), [phone views](https://support.microsoft.com/en-US/Outlook/how-do-i-switch-to-month-view), [different times, community thread](https://techcommunity.microsoft.com/discussions/microsoftteams/allow-custom-recurring-meetings-with-different-times-on-different-days/4401286) | 2026-12-31 | Help pages and a thread |
| Apple Calendar | [repeating events](https://support.apple.com/guide/calendar/icl1018/mac), [settings](https://support.apple.com/guide/iphone/iphc37be2016/ios), [views](https://support.apple.com/guide/iphone/iphfd1054569/ios) | 2026-12-31 | User guides; the repeat steps on the iPhone were not seen |
| **Weekly-hours editors** | | | |
| Cal.com | [editor source code](https://github.com/calcom/cal.diy/blob/main/packages/features/schedules/components/ScheduleComponent.tsx), [help](https://cal.com/help/availabilities/availability-dashboard-overview.md), [newer first run, third party](https://www.saasframe.io/md/blog/cal-com-scheduling-ux-teardown) | 2026-12-31 | Source code of the open repository and help; the hosted product may differ |
| Calendly | [weekly hours](https://calendly.com/help/how-to-set-your-availability), [first run, third party](https://www.saasframe.io/examples/calendly-onboarding-availability) | 2026-12-31 | Help pages; the first run only from a third party |
| Acuity | [repeating hours](https://acuityscheduling.com/learn/setting-repeating-hours) | 2026-12-31 | One article; the help centre refused the request |
| Google appointment schedules | [help](https://support.google.com/calendar/answer/10729749) | 2026-12-31 | Help page |
| Microsoft Bookings | [first run](https://learn.microsoft.com/en-us/microsoft-365/bookings/enter-business-information), [staff hours](https://learn.microsoft.com/en-us/microsoft-365/bookings/employee-hours) | 2026-12-31 | Documentation |
| Square, TidyCal, Zeeg | [Square](https://squareup.com/help/us/en/article/8443-manage-staff-schedules-and-availability-with-square-appointments), [TidyCal](https://help.tidycal.com/article/720-default-availability), [Zeeg](https://zeeg.me/en/help/articles/12582790) | 2026-12-31 | One help page each |
| **Guidance** | | | |
| Nielsen Norman Group | [wizards](https://www.nngroup.com/articles/wizards/), [empty states](https://www.nngroup.com/articles/empty-state-interface-design/), [modals](https://www.nngroup.com/articles/modal-nonmodal-dialog/), [duplicated functions](https://www.nngroup.com/articles/flexibility-efficiency-heuristic/), [duplicate links](https://www.nngroup.com/articles/duplicate-links/), [defaults](https://www.nngroup.com/articles/eas-framework-simplify-forms/), [Save buttons](https://www.nngroup.com/articles/efficiency-vs-expectations/) | 2026-12-31 | Public articles |
| GOV.UK Design System and Service Manual | [start page](https://design-system.service.gov.uk/patterns/start-using-a-service/), [check answers](https://design-system.service.gov.uk/patterns/check-answers/), [task list](https://design-system.service.gov.uk/components/task-list/), [checkboxes](https://design-system.service.gov.uk/components/checkboxes/), [one thing per page](https://www.gov.uk/service-manual/design/form-structure), [question pages](https://design-system.service.gov.uk/patterns/question-pages/), [accordion](https://design-system.service.gov.uk/components/accordion/) | 2026-12-31 | Full pages |
| Apple Human Interface Guidelines | [onboarding](https://developer.apple.com/design/human-interface-guidelines/onboarding), [entering data](https://developer.apple.com/design/human-interface-guidelines/entering-data), [pickers](https://developer.apple.com/design/human-interface-guidelines/pickers) | 2026-12-31 | The data files behind the pages |
| Baymard Institute | [number of fields](https://baymard.com/research-articles/checkout-flow-average-form-fields) | 2026-12-31 | Public articles, about checkout |
| W3C Web Accessibility Initiative | [long forms](https://www.w3.org/WAI/tutorials/forms/multi-page/), [redundant entry](https://www.w3.org/WAI/WCAG22/Understanding/redundant-entry.html) | 2026-12-31 | Full pages |
| Material Design | [Android time picker](https://developer.android.com/develop/ui/compose/components/time-pickers) | 2026-12-31 | Developer pages only; the guideline pages did not load |

## Patterns we found

**[source]** marks what a page says. **[ours]** marks our own conclusion. Flow patterns come first.

### F1 — One named start, shown where something is missing

- **What:** one button that names the task. An empty or unfinished area says what is missing and leads there.
- **Who:** the GOV.UK Design System (start pages, task lists); Nielsen Norman Group on empty states [source].
- **Why it lowers effort:** there is nothing to choose before she begins.
- **When it fails:** the prompt stays after she has decided to skip it. Two links to the same place make people ask if they differ [source].

### F2 — One home for each value; other places show it and link to it

- **What:** a value can be seen in many places, but one screen changes it.
- **Who:** GOV.UK "check answers" pages show the values with a **Change** link back to the question. In Cal.com an event type picks a schedule and links to the one editor of its hours [source: its code]. In Google Calendar the default length is set in the settings [source]; we saw no second place for the repeat rule than the event [ours].
- **Why it lowers effort:** she learns one editor. She never has to ask which value wins.
- **When it fails:** exceptions need a second place. Several scheduling products layer hours (business, staff, service, day), and then a person cannot tell which one applies [ours].
- **Note:** no source that we read states this rule in these words. Nielsen Norman Group says that copies of one function make a system harder to learn [source].

### F3 — A short guided first run, with values filled in

- **What:** a few steps, shown once, that the person can skip and change later.
- **Who:** Calendly and the older first run of Cal.com ask for weekly hours with a working week filled in; Microsoft Bookings has a wizard of four steps [source; the Calendly account is from a third-party page]. The newer first run of Cal.com has no step for hours and starts from a default [a third-party page and its code].
- **Why it lowers effort:** she confirms instead of typing. Each step has one subject.
- **When it fails:** values that she does not read are saved. Nielsen Norman Group: wizards suit rare setup by new users. They do not suit repeated work, and many similar records are slower one by one than in a table [source].

### F4 — Start from the thing, add the pattern later

- **What:** in the calendars you make an event first. "Repeats weekly" is one property of it.
- **Who:** Google Calendar, Outlook and Apple Calendar [source].
- **Why it lowers effort:** one-off and weekly events share one short form.
- **When it fails:** when the weekly plan is the main thing, as for a teaching group, it has no screen of its own [ours]. We found no official page that offers different times on different weekdays in one series; people make two series [source: a community thread; ours for the rest].

### S1 — Show only what applies

- **What:** ask for weekdays first, or show only the used ones, then ask for their times.
- **Who:** weekly-hours editors have a switch for each day (Cal.com, Zeeg); calendars have weekday buttons; the GOV.UK checkbox component reveals a follow-up question [source].
- **Why it lowers effort:** a group that meets twice has two time fields, not seven.
- **When it fails:** a day she needs is hidden. There must be **Add a day**.

### S2 — A default that she can see and change

- **What:** the usual value is filled in or written as text, with a way to change it.
- **Who:** default event length (Google, Apple); length set once on a service or class (scheduling products) [source].
- **Why it lowers effort:** no question for the normal case. WCAG (Web Content Accessibility Guidelines) 3.3.7 also asks not to make a person type the same thing twice in one process [source].
- **When it fails:** people seldom change defaults, so a wrong default stays [source].

### S3 — Copy to other days

- **What:** enter one day, then copy it to others.
- **Who:** Cal.com (choose the days), Google appointment schedules (all days) [source].
- **Why it lowers effort:** one entry for many days.
- **When it fails:** it overwrites days [source]. It saves little when a group meets on only two days [ours].

### S4 — Splitting a long form

- **What:** one subject for each page, with progress, save and resume.
- **Who:** GOV.UK and the W3C (World Wide Web Consortium) tutorials [source].
- **Why it lowers effort:** each screen is small, and little is lost on a break.
- **When it fails:** more clicks. GOV.UK says that people who repeat a task can have more on one page. The sources disagree about accordions (panels that open and close) [source].

### S5 — Time entry

- **What:** the device's own time picker, or a list of quarter hours that also accepts typing.
- **Who:** Cal.com uses a list in steps of 15 minutes with typing [source]. Apple allows larger minute steps in its pickers [source].
- **Why it lowers effort:** no format to remember.
- **When it fails:** long lists are slow. The guidance we named says nothing about the web time field, so the current `type="time"` field should be tried on her phone [ours].

### S6 — A week: a list on a phone, a grid on a laptop

- **What:** a day-by-day list when the screen is narrow, a grid of days when it is wide.
- **Who:** Google Calendar "Schedule", Outlook "Agenda", the Apple Calendar list; the iPhone shows its week grid only when turned sideways [source].
- **Why it lowers effort:** a list reads well on a narrow screen with no sideways scrolling.
- **When it fails:** free time is hard to see in a list [ours].
- **For us:** our week is a list, which fits the phone. Its weak point is the button on every row [ours].

### S7 — "Only this one, or also the later ones?"

- **What:** a question when a change could reach more than one lesson.
- **Who:** all three calendars and the lesson products [source].
- **Why it helps:** past lessons and single changes are protected.
- **When it fails:** it is asked often, the words are abstract, and Google warns that single changes can still be lost [source].
- **For us:** we do not need the question. A new usual time changes only planned lessons from today on that she did not change by hand. Keep it so. **Changed on 2027-01-02:** a new weekday does need it, see [RP-19](rp19-calendar-like-lessons.md).

## What lesson products do

These products are the closest to our app. All points are from their help pages [source], unless marked.

| Question | What they do |
| -------- | ------------ |
| Where does a new user start? | A written guide or a few setup steps: students first, then the calendar, then money. Fons has seven steps and a mode in which nothing is sent until she says so. TutorBird and My Music Staff ask one business question at signup |
| A weekly lesson | Make a lesson on the calendar, then switch on "repeats" |
| The length | A default fills the field, and the lesson can differ. The default has two or three homes: account, student, lesson. TutorBird's own help names two different screens for one of them |
| The size of a group | Pick the students on each lesson. A size limit is optional. Some products save a named group |
| Different times on two weekdays | The weekday boxes share one time. Two times usually need two series (TutorBird says so; for the others it is our conclusion) |
| One lesson or the series | "This" or "this and future" |
| The week | A switch between month, week and day |

- **The weekly time has one home** in every product we read: the repeating series. None keeps it on the student or the group.
- **The length has no single home** in any product we read that shows its defaults. The person has to know which level wins.
- **Things that must exist first cause friction:** a rate package (Duet Partner), a service and a location (Teachworks), a "Job" (TutorCruncher).
- **Our model is simpler than all of them** [ours]: a group is a name, a price, a number and its times. There are no student records. We saw no product that sets a time for each weekday in one place.

## Our screens against these patterns

Read from branch `claude/p8-07-lesson-times-7a8dc4` of pull request
[#170](https://github.com/denysLystopadskyy/lesson-planner/pull/170) at head `7b9ef18`,
with its macOS pictures. That branch is not merged.

### Today's flow, as a map

```text
Main page
 |
 |-- Week: one row for each lesson ................... SEE the time, or "no time"
 |     [Change time] on each planned row ------------> Lesson dialog
 |                                                      SET the start time of ONE lesson
 |                                                      SEE the length
 |
 |-- Below the last lesson of the week:
 |     "N groups have no number of participants or no usual time."
 |     [Participants and times] ----------------------> All-groups form
 |                                                      SET participants, length, 7 times, per group
 |                                                      SEE the time zone (as text)
 |
 |-- Group cards (name, number of lessons)
 |     click ----------------------------------------> Group dialog
 |                                                      SEE participants, usual times, length
 |       pencil -------------------------------------> Group form
 |                                                      SET the same three values again
 |       [Edit Schedule] ----------------------------> Calendar
 |                                                      a new date takes the usual time, silently
 |
 |-- [+ Add Group] ----------------------------------> Group form: SET all values
 |
 '-- [her address] -> Account page: SEE the time zone
                        [Change time zone] ----------> Time zone dialog: SET the zone
```

### Where each value can be set and seen

| Value | Places to set it | Places that only show it |
| ----- | ---------------- | ------------------------ |
| Participants | 2: all-groups form, group form (edit and add) | group dialog |
| Usual start times | 2: all-groups form, group form. The lesson dialog looks like a third, but it changes one lesson | group dialog, week rows |
| Usual length | 2: all-groups form, group form | group dialog, lesson dialog |
| Time zone | 1: time zone dialog | account page, all-groups form |

### The order in which she meets them

On the first visit after this batch, the first thing she sees about times is a row that
says "no time", with **Change time** beside it. That button is the most repeated control on
the page: one for each planned lesson. It sets one lesson only. The next week says "no
time" again. The control that solves the whole problem, **Participants and times**, comes
after the last lesson of the week. With 12 groups that teach twice a week, that is after 24
rows. So the screen invites her to start in the wrong place (inferred from the layout; not
tested with her).

### The task "give every group its participants and its times", today

Assumptions, made up for the count: 12 groups, each with lessons on two weekdays, and
every group keeps the length of 90 minutes.

| Measure | All-groups form | Group dialog, group by group |
| ------- | --------------- | ---------------------------- |
| Input fields she sees | 108 (9 for each group) | 144 over 12 dialogs (12 in each form) |
| Values she enters | 36 (12 numbers, 24 times) | 36 |
| Steps | 38 (open, 36 entries, Save) | 84 (open, pencil, 3 entries, Save, close, for each group) |
| Saves | 1 | 12 |
| Height at 375 x 667 pixels | about 8 screens | 12 dialogs |
| Height at 1280 x 720 pixels | about 5 screens | 12 dialogs |

A **step** is one click or tap that opens or saves something, or one value entered. Moving
with the Tab key and scrolling are not counted. The heights were measured on a static copy
of the form, built from the branch's style sheets. They were not measured in the app or on
a phone.

Four things that the counts do not show:

- **The form does not say on which days a group meets.** The app knows: she has ticked the
  dates. She has to remember it for each group, or leave the form and open the calendar.
- 72 of the 108 fields are ones she leaves alone: 12 lengths that are filled in already,
  and 60 weekdays without a lesson.
- She reads four sentences before the first field. Two of them are about the time zone,
  which she cannot change there.
- The form shows every group each time, also the groups that are already complete.

## Proposals, ranked

The same task is used for every count: 12 groups, two weekdays each, 90 minutes. Today: 108 fields, 38 steps, three places to start, two places that set each value. Effort: **small** is a day of agent work or less with no new screen; **medium** adds a screen or a path; **large** needs new data or server work. These are estimates [ours]. The order is by how much each one helps the flow.

### P1 — One start, one home (flow)

```text
+--------------------------------+   +--------------------------------+
| Set up your groups             |   | Group A                        |
| 12 to go.            [ Start ] |   | UAH 250 for each lesson        |
+--------------------------------+   | 4 participants                 |
| Week 15-21 Jun                 |   | Mon 17:00, Thu 18:30, 90 min   |
| Mon 15  no time  Group A       |   |                     [ Change ] |
| Mon 15  no time  Group B       |   | ... schedule, messages ...     |
+--------------------------------+   +--------------------------------+
  main page                            group dialog
```

- **What changes:** the prompt moves above the week and is the only start. It goes away when nothing is missing. The setup form is the only editor of participants, usual times and length. The group dialog shows them, and **Change** opens the same form for that one group. The group form keeps name, price and currency. A row of a group that is not set up has no button. In a group that is set up, the time itself opens the dialog for one lesson.
- **Fields and steps:** 108 fields and 38 steps, as today. One place to start, one place to set each value.
- **Files:** `WeekView.tsx` and its style sheet, `App.tsx`, `route.ts`, `GroupModal.tsx`, `GroupSetupForm.tsx` (it already takes a list of groups, so one group is possible), `route.test.ts`, `group-setup.spec.ts` (the group dialog case C14 changes), `lesson-times.spec.ts`, `a11y.spec.ts`, page objects, pictures. Decision 5 of the batch page changes.
- **Effort:** small to medium. It mostly removes and moves.
- **Risks:** a button that shows "17:00" needs an accessible name that contains "17:00" (WCAG 2.5.3). An underlined time may not look like a button.
- **Decisions touched:** none of the owner's. The dialog for one lesson stays, but she cannot reach it for a group that is not set up yet.
- **A side gain:** with the recommended answer to question 4 of the batch page, a rename in the group form writes 90 minutes too. P1 takes the length out of that form, so this no longer happens.

### P2 — Ask only for the days she teaches (screen)

```text
| Group A                                 |
| Participants [ 4 ]   Monday [17:00]     |
| Thursday [--:--]                        |
| 90 minutes [Change]        [Add a day]  |
```

- **What changes:** time fields only for weekdays on which the group has a lesson in the last eight weeks or later, and for days that already have a usual time. **Add a day** shows another. The length is one line until she opens it. The two paragraphs become one sentence and one short line, "Times are in Europe/Warsaw". The line stays because the approved design shows the time zone with the usual times.
- **On a laptop:** each group is one row of the same form, so the groups read as a table. The dialog must be wider than the 600 pixels of today.
- **Fields and steps:** **36 fields** instead of 108. 38 steps. She no longer has to remember the days. In our static copy the form for 12 groups was about 4 phone screens instead of 8. With one row for each group it was 677 pixels high at 1280 by 720, which fits one screen, instead of about 5.
- **Files:** `times-draft.ts` (which days to show), `lesson-times.ts` (the weekday of a date), `GroupTimesFields.tsx` and its style sheet (the row layout too), `TimesDialog.module.css` (the wider dialog), `GroupSetupForm.tsx`, `GroupModal.tsx` (not needed after P1), `App.tsx`, `times-draft.test.ts`, `group-setup.spec.ts`, its page object, pictures.
- **Effort:** small. The draft still holds all seven days, so a hidden value cannot be lost.
- **Risks:** a group with no dates shows only **Add a day**. A group that changed its weekday shows the old and the new day. The window of eight weeks is our choice.
- **Decisions touched:** none. The recommended way to move from 60 to 90 minutes (question 4 of the batch page) still works, but she then sees the new number as text, not in a field.

### P3 — A new group: dates first, then times (flow)

```text
[1 Name, price] -> [2 Pick dates] -> [3 People and times] -> week
                                      "Your dates are on Mon and Thu."
```

- **What changes:** **Add Group** asks for name, price and currency. Then the calendar opens. After **Done**, the setup form opens for this group, with its days already chosen.
- **Fields and steps:** one new group today: 12 fields on the first screen. With P3: 3 fields, the calendar, then 3 fields.
- **Files:** `App.tsx`, `GroupModal.tsx`, tests of the add path, pictures. Needs P1.
- **Effort:** small to medium.
- **Risks:** she closes the path early. The prompt of P1 then counts the group.
- **Decisions touched:** none.

### P4 — A guided path, one group for each screen (flow)

```text
| Group 3 of 12    [====            ]  |
| Group C                              |
| Lessons on Tuesdays and Fridays      |
| How many people?  [   ]              |
| Tuesday starts at [--:--]            |
| Friday starts at  [--:--]            |
| 90 minutes - Change                  |
| [ Save and next ]   [ Skip ]         |
```

- **What changes:** **Start** of P1 opens group 1. Each screen saves its group. She can stop and come back.
- **Fields and steps:** 3 fields on a screen, 12 screens, **49 steps** (one more for each group).
- **Files:** a new component or a mode of `GroupSetupForm.tsx`, `App.tsx`, `route.ts`, tests, pictures. Uses P2.
- **Effort:** medium.
- **Risks:** more taps; a long path for 20 groups; a second editor beside the all-groups form, unless it replaces it.
- **Decisions touched:** the approved design says "One form shows all groups", and issue [#125](https://github.com/denysLystopadskyy/lesson-planner/issues/125) says "one form sets all groups". **The owner must change that first.**

### Recommendation

**P2 and P1 in batch 8.7**, in this order, because P2 is the smaller one and can stand alone. P3 next, in 8.7 if there is room, or in 8.8. P4 only if the form of P2 is still too much for her.

### What the owner chose

On 2026-12-31, after seeing the flows, the owner liked P4 for the groups she has and P3 for a new group, but found a path of its own too much work for what an edit can do. The owner then chose **one group editor with three uses**: the first setup, a later edit and a new group. It replaces the form for all groups. The design is in [One group editor, three uses](../superpowers/specs/2026-12-31-group-editor-design.md). Where it differs from the recommendation above, the design wins.

### Considered and not recommended

| Idea | Why not |
| ---- | ------- |
| A tick box "every Monday" in the dialog for one lesson | A second home for usual times |
| Copy one group's time to the next group | One teacher cannot teach two groups at once, so the copy is nearly always wrong [ours] |
| Fill in a guessed start time | A guess that she does not read becomes data |
| All groups as panels that open and close | The guidance disagrees, and one group for each screen is clearer |
| Save by itself, with no Save button | People expect a Save button [source], and a half-typed time would move lessons [ours] |

## For a later redesign, not for this round

- The setup as a page of its own, not a dialog. Guidance says that long, many-step work fits a page better [source].
- A week drawn as days or a grid.
- Our own time picker.
- Group cards that show participants and usual times.
- A wider pass on the words of all screens (plan batch 8.10 has neutral words).

## What is not verified

- Nothing was tested with the teacher or the owner. That the current screens invite her to start in the wrong place is read from the layout.
- No product was used. First-run screens, checklists, preselected values, pickers and phone layouts behind an account were not seen.
- Pages were read through a tool that summarises them. Quotes inside its answers were not checked against the raw pages.
- The counts come from the code of the branch. The heights come from a static copy, not from the app or a phone.
- Effort sizes are estimates.
