# RP-20, area 6 — Entering data, and how Apple's Calendar treats an event

Part of [RP-20](rp20-apple-guidelines.md). Read on **2027-01-02**. Rules that come from this page: [UI-31 to UI-34](../../../.claude/context/ui-design.md#entering-data-and-the-calendar).

**What we had before.** RP-15 has one line: good defaults, choices, a check while typing. It says that Apple's Calendar was **not studied**. [RP-19](../rp19-calendar-like-lessons.md) studied repeating lessons in similar products. New here: the web side of dates and times, and Apple's Calendar from its user guide.

**"User guide" means:** from Apple's user guide, not from the app. Nobody opened the app for this page.

## Fields

- Do not ask for what the app can know. Fill in a good default ([Entering data](https://developer.apple.com/design/human-interface-guidelines/entering-data)).
- Offer a choice before you ask her to type (same page).
- Check a value early, and say at once how to correct it (same page). When exactly depends on the field: for an e-mail address, when she leaves it ([Text fields](https://developer.apple.com/design/human-interface-guidelines/text-fields)).
- Show which values are needed before she can go on ([Entering data](https://developer.apple.com/design/human-interface-guidelines/entering-data)).
- The width of a field fits what goes in. Fields stand one under the other ([Text fields](https://developer.apple.com/design/human-interface-guidelines/text-fields)).
- A short list is a menu or radio buttons, two to about five. A long one is a picker or a list ([Pickers](https://developer.apple.com/design/human-interface-guidelines/pickers), [Toggles](https://developer.apple.com/design/human-interface-guidelines/toggles)).

## Dates and times in Safari

- `<input type="date">` and `type="time"` work in iPhone Safari. The value is always `YYYY-MM-DD` and `HH:mm`. What she sees follows her own settings ([MDN, date](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/date), [MDN, time](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/time)).
- **The iPhone's picker does not stop at `min` and `max`** ([MDN data](https://bcd.developer.mozilla.org/bcd/api/v0/current/html.elements.input.json), open report [225639](https://bugs.webkit.org/show_bug.cgi?id=225639)).
- **It does not follow `step`** (open request [215090](https://bugs.webkit.org/show_bug.cgi?id=215090)). So a picker of 15 minutes cannot be built this way.
- So the app itself must check the value, and say the limit in words.

## Apple's Calendar on an iPhone

From the iPhone guide: [create and edit events](https://support.apple.com/guide/iphone/create-and-edit-events-in-calendar-iph3d110f84/ios), [views](https://support.apple.com/guide/iphone/change-how-you-view-events-iphfd1054569/ios), [settings](https://support.apple.com/guide/iphone/change-calendar-settings-iphc37be2016/ios), [time zones](https://support.apple.com/guide/iphone/schedule-display-events-a-time-zone-iph69525c028/ios).

| Step | How | In our approved design |
| --- | --- | --- |
| Add | A button with a plus, then a form, then **Done** | **+ Add lesson** |
| Open | A tap on the event shows its details | The same: a sheet with the details |
| Change | **Edit** in the details | The change stands in the sheet itself |
| Move | Hold the event, then drag it, in Day and Week | Batch 8.8c, and a button that does the same |
| Delete | **Delete Event** in the details. Since iOS 26 a second tap confirms it ([support article](https://support.apple.com/en-us/102444)) | No delete: a lesson is cancelled, and the question asks who and when |
| Length | One setting, "Duration for New Events" | The length of the group, with a default in Account |
| Month | Four densities. With **List**, a tap on a day shows its events under the month | The same: marks in the month, and the lessons of the day below |
| Time zone | One setting shows the whole calendar in a chosen zone | The time zone in Account |

**Our design fits what people know from Apple's Calendar.** The one difference with a cost is the drag on a phone. There the button is the main way.

## Apple's Calendar on a Mac

- Make an event with a drag over the hours or a double click ([guide](https://support.apple.com/guide/calendar/add-modify-or-delete-events-icalwr13-events/mac)).
- Keys: today is Command-T, one step back or forward is Command with an arrow, and Control-Option with an arrow moves an event by 15 minutes, a day or a week ([guide](https://support.apple.com/guide/calendar/keyboard-shortcuts-ical002/mac)). In a browser Command-T opens a new tab, so a web page must not copy these keys.
- When one of several repeated events is deleted, it offers **Delete Only This Event** and **Delete All Future Events** ([guide](https://support.apple.com/guide/calendar/set-up-all-day-multiday-or-repeating-events-icl1018/mac)). Our batch 8.13 asks the same: only this lesson, or this and all later ones.

## Dragging and gestures

From [Drag and drop](https://developer.apple.com/design/human-interface-guidelines/drag-and-drop) and [Gestures](https://developer.apple.com/design/human-interface-guidelines/gestures):

- A gesture is never the only way. There is a button or a menu too.
- A standard gesture keeps its meaning: a tap opens, a drag moves, holding shows more.
- While she drags, the picture of the thing moves along, and only a place that can take it is marked. A drop on a wrong place goes back.
- A drop can be undone. What was dropped stays selected.
- The page scrolls when the finger reaches its edge.

## Not found

- Undo inside Apple's Calendar, on any device.
- How it draws a cancelled event, or events at the same time.
- A "Today" button on the iPhone, in the guide.
- An Apple page with the words of the repeating question on an iPhone. Only other sites show them.
