# RP-19 — Managing lessons the way a calendar does

| Field | Value |
| ----- | ----- |
| Report id | RP-19 |
| Date | 2027-01-02 |
| Question | How do calendars and lesson products change several repeating events at once, find a free time, and handle participants? What fits an app that stores each lesson and no repeating rule? |
| Trigger | The owner, 2027-01-01: "how to manage events/lessons similar way google calendar does : free slots - find time; moving of event is asking - if it is this only / all / future only; In future we will add participants - students; Etc." |
| Method | Public help pages and documentation, read on 2027-01-01 by a research agent through a tool that summarises a page. **Check the wording on the page before you quote it.** The options of the calendar library were also read in the type files of `@fullcalendar/react` 7.2.0. No account was made and no product was used |
| Used by | [Managing lessons like a calendar](../superpowers/specs/2027-01-02-calendar-like-lessons-design.md) |

**[read]** is what a page says, as the tool gave it. **[found]** is a search result only: the page was not opened, or its text did not load. **[types]** is the library's own type file. **[ours]** is our conclusion.

## Short answer

1. **Every product asks which events a change is for.** Two choices are enough for us: this lesson, or this and all later ones. "All" would also change lessons that were given.
2. **We need no repeating rule.** Its exceptions are the hard part in every calendar, and products disagree about what happens to them. With one row for each lesson, "later" is a list of rows.
3. **Find a time needs about 30 lines of our own code.** The library has no such function, but it can shade closed hours and draw the free places.
4. **Products warn about two lessons at one time.** Most do not block them.
5. **Students are a large step of their own.** Products keep attendance and payment for each student and lesson, and not for the group.

## One event or also the later ones

| Product | The choices | What else the page says |
| ------- | ----------- | ----------------------- |
| [Google Calendar](https://support.google.com/calendar/answer/37115?hl=en&co=GENIE.Platform%3DDesktop) [read] | "This event", "This and following events", "All events" | The middle one is there from the second event on. "All events" also changes past ones |
| [Apple Calendar on a Mac](https://support.apple.com/guide/calendar/set-up-or-delete-a-repeating-event-icl1018/mac) [read] | Only this event, or all future events. "All" comes only on the first event | The iPhone has the same two choices [found] |
| [Outlook](https://support.microsoft.com/en-us/outlook/calendar/change-an-appointment-meeting-or-event-in-outlook) [read] | One event, this and the following, or the series. Classic Outlook has no "following" | — |
| [TutorCruncher](https://help.tutorcruncher.com/en/articles/14183039-creating-managing-a-series-of-repeating-lessons) [read] | This lesson, this and all later ones, **this and the later lessons of the same weekday**, or lessons that she picks | A new time moves each lesson by the same amount |
| [TutorBird](https://support.tutorbird.com/en/articles/115-how-do-i-edit-the-details-or-attendees-of-an-existing-lesson-or-event) [found] | This event, or this and the future ones | A lesson with attendance is locked |
| [Teachworks](https://intercom.help/teachworks-e2d272c6e669/en/articles/11472105-editing-lessons) [found; the page now answers 404] | One lesson, or the current and future ones | — |

**What happens to an event that was changed alone** is where calendars differ:

- Google says that since 2013 single changes are often kept, but not always ([post](https://developers.googleblog.com/en/changes-to-all-following-behavior-in-google-calendar/)) [read].
- Outlook drops all exceptions when the rule changes ([note](https://learn.microsoft.com/en-us/openspecs/exchange_standards/ms-stanoical/1c70d4c6-ba39-4965-8090-3020358bae34)) [read].

**For us [ours]:** the weekday is the natural group, as in TutorCruncher, because our group has one usual time for each weekday. A lesson that she placed by hand stays where it is, and the app shows it before she confirms.

**This replaces one line of [RP-14](rp14-ux-lesson-times-setup.md)** (S7: "we do not need the question"). That page looked only at a new usual time. A new weekday did not come up there.

## The standard behind repeating events

- iCalendar ([RFC 5545](https://datatracker.ietf.org/doc/html/rfc5545#section-3.8.4.4)) has a rule (`RRULE`), days that are added (`RDATE`) and taken out (`EXDATE`), and a changed event that names its original start (`RECURRENCE-ID`). "This and following" is `RANGE=THISANDFUTURE` [read].
- **Programs support that last part badly.** Outlook does not read it or write it (the note above) [read]. Thunderbird has an old [defect](https://bugzilla.mozilla.org/show_bug.cgi?id=851041) about it [found].
- In Google's programming interface a changed event is an exception with its own id ([guide](https://developers.google.com/workspace/calendar/api/guides/recurringevents)) [read]. "This and following" takes two requests there: end the old series, start a new one [found].
- **For us [ours]:** Phase 9 writes each lesson as a single event, with the lesson's id. So no rule has to fit Google's rule, and a lesson that gets a new day is one changed event.

## Find a time

- **Google:** "Find a time" compares the calendars of the guests ([help](https://support.google.com/calendar/answer/6294878?hl=en)) [read]. "Suggested times" needs a paid work account ([help](https://support.google.com/calendar/answer/16690875?hl=en)) [read]. Working hours are for work and school accounts ([help](https://support.google.com/calendar/answer/7638168?hl=en&co=GENIE.Platform%3DDesktop)) [read]. So a teacher with a private account and no guests gets little from it [ours].
- **Google's interface** has a request that returns the busy times of a calendar, not the free ones ([freeBusy](https://developers.google.com/workspace/calendar/api/v3/reference/freebusy/query)) [read]. It would need a wider permission than Phase 9 asks for [ours].
- **Conflicts:** TutorCruncher warns and does not block when a tutor is busy ([help](https://help.tutorcruncher.com/en/articles/14183039-creating-managing-a-series-of-repeating-lessons)) [read]. Teachworks has a button that checks, and a setting that blocks or allows ([post](https://blog.teachworks.com/2022/04/avoid-scheduling-clashes-with-the-conflict-checker/)) [read].
- **List or grid:** Nielsen Norman Group advises a list when few dates are possible ([article](https://www.nngroup.com/articles/date-input/)) [found]. We found no study that compares a list of free times with a grid.
- **For us [ours]:** both at once. The week shows the free places, and a short list has one proposal for each day.

## The calendar library, version 7.2.0

| Need | What is there |
| ---- | ------------- |
| Shade the hours outside her teaching hours | `businessHours`, with a class of our own for the look (`nonBusinessHoursClass`) [types] |
| Draw a free place | A background event, or our own button on the day [read: [background events](https://fullcalendar.io/docs/background-events)] |
| Ask after a drop, and take it back on **Back** | `eventDrop` gives `oldEvent`, `delta` and `revert()` [types] |
| Refuse a day | `eventAllow` [types; tried in [RP-18](rp18-calendar-library.md)] |
| Let two lessons overlap | `eventOverlap` is a choice of the app [types] |
| Repeating events | `daysOfWeek`, and a plugin for `RRULE` ([page](https://fullcalendar.io/docs/rrule-plugin)) [read]. **Not needed:** we give it stored lessons |
| Free and busy times | Nothing in the list of its documentation or in the type file |

Nothing here is in the paid parts ([list](https://fullcalendar.io/docs/plugin-index)) [read].

## Free places: a library or our own code

- **The task:** take the teaching hours of a day, subtract the lessons, and keep the gaps that are long enough. Sorting and one pass do it: about 30 lines [ours].
- [Luxon](https://moment.github.io/luxon/api-docs/index.html#interval) has `Interval.merge` and `difference` [read]. It is a whole date library for one subtraction.
- [rrule.js](https://github.com/jkbrzt/rrule) is in maintenance mode and names a successor [read]. We have no rules to expand.
- **So: our own function** [ours]. It compares local dates and times of one account, so no time zone is converted.

## Filling a period

- Calendars and lesson products make a repeating event once and go on by themselves ([RP-14](rp14-ux-lesson-times-setup.md), F4).
- **For us [ours]:** a month costs what is planned in it. Lessons that go on by themselves would give August a price before she has thought about her holidays. So she plans each month on purpose, for all groups in one step.

## Participants, for later

- **Google:** up to 200 guests by email address, who answer yes, no or maybe ([help](https://support.google.com/calendar/answer/37161?hl=en&co=GENIE.Platform%3DDesktop)) [read].
- **TutorCruncher** marks each student of a lesson: attended, absent and not charged, or absent and charged ([help](https://help.tutorcruncher.com/en/articles/14183041-marking-lesson-attendance)) [read].
- **TutorBird and My Music Staff** give a student a credit for a missed lesson, and a slot that only students with a credit can book ([attendance](https://support.mymusicstaff.com/en/articles/1293-how-do-i-take-attendance), [slots](https://support.tutorbird.com/en/articles/111-how-can-i-create-make-up-lesson-slots)) [found].
- **For us [ours]:** our cancel rule is about the group, and these products decide for each student. When students come, that rule needs a new look.

## Not verified

- What "Find a time" shows one person with several calendars of their own.
- How Google treats earlier single changes today when "All events" is chosen.
- The labels on the iPhone, and everything marked [found].
- Acuity refused the request. What Cal.com does with one booking of a series: the sources disagree.
- How any product proposes a time for a lesson that must be made up.
- Nobody asked the teacher how she finds a free time today.
