# RP-15 — The whole app around the calendar

Part of [RP-15](rp15-app-redesign.md). Read from the code on `main` at `4eba791` on 2026-12-31. The mock-ups have the same numbers as this page. Everything here is a proposal [ours], unless it says "today" or "approved". It was written before the owner chose. **The owner then chose two figures (Y) and layout P**; the [design](../../superpowers/specs/2026-12-31-app-redesign-design.md) wins where it differs.

The owner's words: "Main page have only calendar and money for period active on calendar - day, week, mont, etc." and "Set up of all defaults should go under user aacount - default price, text, lesson duration, etc."

## Three places instead of one long page

```text
 Calendar                    Groups                     Account
 the main page               all groups                 defaults, message text,
 calendar + money            one group: details,        time zone, your data,
   |                         months, lesson dates       sign out
   |-- a lesson    -> panel: given, cancel, move, time
   |-- "to confirm" -> panel: every lesson that waits
   |-- month view  -> panel: payment messages of the month
```

## Where every feature goes

| Today | Where it goes | What changes |
| --- | --- | --- |
| Week list with "Previous / This / Next week" | Calendar, week view. On a phone the week stays a list | Day and month views are new |
| "Set up your groups" card above the week | Leaves the main page. A line under the money says which group has no number of people, with a link. **Groups** marks each group that needs details | The approved card and its round "Save and next" move to **Groups** |
| Group cards | **Groups**, one row for each group | The row also shows the usual lesson and this month's message |
| Group dialog: details, months, **Copy Payment Message** | **Groups**, one group | A page or a dialog: left to the design note |
| Group editor (approved on 2026-12-31) | The same editor, opened from **Groups** | No change of its fields. New values start from the account's defaults |
| Ticking lesson dates, month price | "Lesson dates" in the group, as today | Also **Add lesson** on the calendar for one date |
| Start time of one lesson | The lesson panel | — |
| **Edit Template** in the toolbar | Account, "Payment message" | — |
| Review step before copying | Stays | — |
| Save / Load Backup, Save / Load CSV | Account, "Your data" | — |
| **Clear All Data** | Account, "Your data" | It leaves the top of every page |
| Undo after an import | Stays a bar at the top of every page | — |
| Saved time and save errors | Stay in the header, on every page | — |
| Conflict dialog | Stays a dialog over every page | — |
| Account: time zone, sign out, delete | Account | — |
| First run: "No groups yet" | An empty calendar with one box: **Add your first group** | The three steps of a new group stay |
| Lists of batch 8.8b: "Lessons to confirm", "To reschedule" | A panel that opens from the money | Approved: a section above the week. **This overturns the place, not the rule** |
| Amounts of batch 8.9 | The money above the calendar | Approved for a week. Day and month are new |

## The payment message must not get further away

It is the one thing she uses the app for today, and an approved anti-goal forbids "a new step between her and **Copy Payment Message**" ([group editor design](../../superpowers/specs/2026-12-31-group-editor-design.md)). Taps from the opened app:

| Way | First group | Each next group |
| --- | --- | --- |
| Today: group card, Copy Payment Message, Copy & Close | 3 | 4 (close the dialog first) |
| New, from **Groups**: Groups, Copy December message, Copy & Close | 3 | 2 |
| New, from the calendar: Month, Payment messages, Copy message, Copy & Close | 4 | 2 |

So the new flow keeps 3 for the first message and halves the rest, if **Groups** has the copy button in each row. With 10 groups: 39 taps today, 21 through Groups [ours, counted from the code and the mock-ups]. RP-08 asked for the same short cut (finding U7).

A calendar does not say "it is time to send the messages". The button **Payment messages** in month view is the only sign on the main page.

## Which defaults move under the account

| Default | Today | Under the account |
| --- | --- | --- |
| Price for each person | None: a new group starts at 0 | New. A new group starts with it |
| Currency | Stored as the default currency, but **set by accident**: the currency of the group she saved last becomes the default | An own field. Saving a group no longer changes it |
| Lesson length | 90 minutes, fixed in the code | New field, 90 at first |
| Message text | One text, edited from the toolbar | The same text |
| Time zone | Account | No change |
| Number of people | None | Not proposed: a wrong guess would give wrong earnings |

- **A changed default touches only groups that she adds later.** Her groups keep their price, currency and length, and the page says so. The message text is different: there is one text, so a change reaches every message.
- **The data model changes little.** Settings are one small document (`{ defaultCurrency }`), and it can carry two more fields. No table changes. The server check, the backup file and Clear All need the new fields.

## Which money figure

The same invented week in three forms (last page of the canvas):

| | Given | To confirm | Still planned |
| --- | --- | --- | --- |
| **X: three figures** (approved for the week in the design of 2026-12-17) | UAH 2,600 | UAH 2,000 | UAH 600, PLN 360 |
| **Y: two figures** | UAH 2,600 | — | "If every lesson is given": UAH 5,200, PLN 360 |
| **Z: one figure** | UAH 2,600 | — | — |

- **X** never hides anything: a week that she did not confirm shows a large "To confirm", not a small "Given". It also gives the list of lessons to confirm its place on the main page.
- **Y** answers "how much will this month bring?" at once, but a lesson she forgot to confirm is not visible.
- **Z** is the calmest. A week in the future always shows 0.
- **Two currencies are never added together.** Each figure shows one line for each currency, as approved.
- **Which lessons belong to the period?** Those whose own date lies in it. In month view the calendar also draws days of the months before and after; they do not count. A moved lesson counts where it takes place, as approved for the week.
- **The month's money is not the month's payment message.** The money is by the date of the lesson. The message counts by the month in which a lesson was first planned (approved rule). After a move over the end of a month the two differ. The page must name them differently.

## A calendar with groups beside it, or not?

Google Calendar has a list of calendars at the side, with colours and tick boxes. The owner asked for "only calendar and money".

- **Layout P:** no list. One line of group names under the money explains the colours and hides or shows a group. Groups have their own page.
- **Layout Q:** a list of groups at the left, always visible. One tap less to a group. The calendar is narrower, and on a phone the list must go somewhere else.

We recommend P: it follows the owner's words and works on a phone.

## Not verified

- The taps were counted in the code and on the mock-ups. Nobody has used the new flow.
- That a teacher finds the messages under **Groups** or **Payment messages** without help.
- How often she adds a group, and so how much the defaults save.
