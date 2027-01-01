# RP-16 — The Account page: defaults, files and deleting

| Field | Value |
| ----- | ----- |
| Report id | RP-16 |
| Date | 2027-01-01 |
| Question | How should the Account page show the defaults, explain what a changed default does, and place backup, import, export and **Clear All Data**? |
| Trigger | Batch 10.2 ([#177](https://github.com/denysLystopadskyy/lesson-planner/issues/177)). The owner's rule: research and a demo before screen code |
| Method | Public help pages and design guidance, read on 2027-01-01 through a tool that summarises a page. Check the wording on the page before you quote it. No account was made and no product was used |
| Demo | [Account and the defaults](https://claude.ai/artifact/5ASMhwn1v2Bf1DjBJmxtKi) in Claude design (private to the owner, invented data) |

It adds to [RP-15](rp15-app-redesign/rp15-app-redesign.md) only what the Account page needs.
**[stated]** is what a page says. **[ours]** is our conclusion.

## Short answer

1. **Say what a changed default does, on the page, beside the fields.** Products that say it, say it there.
2. **One Save button for each form.** Our page has two forms, because the defaults are for new groups and the message text is for all groups.
3. **Clear All Data goes to the end of the page,** apart from the backup buttons, and asks first. It does not ask her to type a word.
4. **Backup, import and export belong in settings,** together.
5. **Offer a backup in the question before the deletion.**

## Defaults

| Product | What its page says [stated] |
| --- | --- |
| [HubSpot, invoices](https://knowledge.hubspot.com/invoices/customize-invoice-presets) | The defaults are in the settings of invoices. Beside several of them the page says that invoices that already exist do not change |
| [Avaza, invoices](https://intercom.help/avaza/en/articles/6791323-invoice-and-bill-settings) | One settings page holds payment terms, number prefixes, tax, reminders and the message templates. New customers get the default. What happens to existing ones is not stated |
| [Google Calendar](https://support.google.com/calendar/answer/19029742?hl=en&co=GENIE.Platform%3DDesktop) | The default length of an event is in the settings of a calendar, from 15 to 120 minutes. What happens to existing events is not stated |
| SimplePractice, TutorBird, My Music Staff | Read for RP-15, see [Similar products](rp15-app-redesign/similar-products.md). Their pages did not open for this report |

**What we take from it [ours]:** the sentence "A change here is for groups that you add later. Your groups keep their values." stands under the title, before the fields. After a save, the page says it again: "Defaults saved. Your 3 groups keep their values." The message text is the opposite case, one text for all groups, so it says so too.

## Saving

- [Primer](https://primer.style/ui-patterns/saving) [stated]: one save button for each form, and not one for each section. Saving without a button is not for text fields. The button is not disabled when nothing changed.
- [Grafana](https://grafana.com/developers/saga/patterns/save/) [stated]: one button saves the page, and a page does not mix saving by itself with saving by a button. Saving a section on its own is possible.
- [Elastic](https://eui.elastic.co/docs/patterns/save-buttons/) [stated, partly read]: the word is "Save".

**Ours:** two forms, **Save defaults** and **Save text**. This is not what Primer and Grafana prefer for one page. The reason: the two changes have a different reach, and a wrong price must not stop her from saving the text. Leaving with something typed asks first, as the group dialog does today.

## Deleting

- [Nielsen Norman Group](https://www.nngroup.com/articles/confirmation-dialog/) [stated]: ask only before serious actions. Name the thing and what follows. The buttons say the outcome. The dangerous answer is never the default. Typing a word is for the most dangerous and rare actions.
- [Primer, delete](https://primer.style/product/scenario-patterns/delete) [stated]: a deletion with a large effect goes into an own area of the settings. Typing is for what cannot be undone **and** affects a whole organisation or repository.
- [Smashing Magazine](https://www.smashingmagazine.com/2024/09/how-manage-dangerous-actions-user-interfaces/) [stated]: such an area stands on a page of its own, or at the end of the settings, and describes each action.
- [Todoist](https://www.todoist.com/help/articles/delete-your-todoist-account-luq3xH) [stated]: the help page names the ways to export before it explains the deletion.
- [YNAB](https://support.ynab.com/en_us/plan-resets-and-fresh-starts-HkXYR_c0q.md) [stated]: starting again keeps the old plan as an archive that can be opened again.

**What we take from it [ours]:**

- **Clear All Data** stands in the last section with **Delete my account and data**. Each has one line that says what stays and what goes, because the two are easy to mix up.
- The question names the number of groups and lessons, the message text, the defaults, and what stays. It offers **Save a backup first**, and that button has the focus, as in the dialog that deletes the account.
- No typing: the planner belongs to one person, and the question with a backup is enough.
- YNAB's archive is the safer way. It is not part of this batch: **Clear All Data** has no undo today, and the design note says that this does not change.

## Files

- [Google Calendar](https://support.google.com/calendar/answer/37118?hl=en) [stated]: import is in the settings, under **Import & export**.
- [Toggl](https://support.toggl.com/en-us/article/i-want-to-delete-my-account-and-all-my-data-1iaio1e/) [stated]: export is in the settings, under **Data export**.
- [YNAB](https://support.ynab.com/en_us/how-to-export-plan-data-Sy_CouWA9.md) [stated]: export is in the menu beside the name of the plan, not in the settings.

**What we take from it [ours]:** one section, **Backup and files**, with two rows. Each row says what the file holds, because only the backup brings everything back. The question before an older backup says that the price and the length become 0 and 90 minutes: otherwise she would lose two values without a word.

## Not verified

- Nothing was tested with the teacher.
- No page was found that explains a default currency for new records.
- How a product shows a default that an older backup does not have: nothing was found.
