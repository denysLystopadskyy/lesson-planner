# RP-17 — Three places, a list with one main action, and old links

| Field     | Value                                                                                                                                                                                                      |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Report id | RP-17                                                                                                                                                                                                      |
| Date      | 2027-01-01                                                                                                                                                                                                 |
| Question  | How does a small app move between three places on a phone and on a laptop, how does a row of a list carry one main action, and how do Back and old links keep working when a dialog becomes a page?          |
| Trigger   | Batch 10.3 ([#178](https://github.com/denysLystopadskyy/lesson-planner/issues/178)). The owner's rule: research and a demo before screen code                                                              |
| Method    | Public pages, read on 2027-01-01 through a tool that summarises a page. Check the wording on the page before you quote it. No product was used. The numbers about our app are measured on the demo's source |
| Demo      | [Three places and Groups](https://claude.ai/artifact/8xec6KFXcG13T2EJfiaiRw) in Claude design (private to the owner, invented data)                                                                         |

It adds to [RP-15](rp15-app-redesign/rp15-app-redesign.md) only what this batch needs.
**[stated]** is what a page says. **[ours]** is our conclusion.

## Short answer

1. **Three places fit a bar at the bottom of a phone.** It stays visible on every page. On a laptop the same three words stand in the header.
2. **The bar is for places, not for actions.** So **+ Add Group** goes to the page Groups.
3. **Copy message is a button with words in every row.** It is not in a menu and does not wait for the mouse to come near.
4. **A group is a page,** because it holds several steps and much detail. A question stays a dialog.
5. **Back closes what looks like a page** and returns her to the same row.

## Places

- [Apple, Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars) [stated]: the bar moves between the main parts of an app and keeps the state of each part. It has words, of one word where possible. It stays visible; only a dialog may cover it. It holds no actions. A place is not hidden or switched off when it is empty: the page explains why it is empty. The page gives **no number** of places. It says that fewer are easier.
- [Android, Navigation bar](https://developer.android.com/develop/ui/compose/components/navigation-bar) [stated]: three to five places of equal importance, on small windows.
- [WCAG 2.2, Focus not obscured](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html) [stated]: a control that has the focus must not be hidden completely by a bar that stays in place. The technique is [C43](https://www.w3.org/WAI/WCAG22/Techniques/css/C43), `scroll-padding`.
- [MDN, `env()`](https://developer.mozilla.org/en-US/docs/Web/CSS/env) [stated]: `safe-area-inset-bottom` is the part at the foot of a screen that the device uses itself.

**What we take from it [ours]:** the bar shows under 640 pixels, where the header changes already. Each place has a sign and a word. The place she is on has three signs: a line, a darker colour and a bolder word. The page ends with room for the bar, and `scroll-padding-bottom` keeps a focused control above it. With no groups, Calendar and Groups both say so and offer **Add your first group**.

## One main action in a row

- [Nielsen Norman Group, Contextual menus](https://www.nngroup.com/articles/contextual-menus-guidelines/) [stated]: a menu is for secondary actions. An action that is used often does not belong behind one more tap. One or two actions are shown directly.

**What we take from it [ours]:**

- The name opens the group, and **Copy message** is a button of its own at the same place in every row. The whole row is not one large button: a tap beside **Copy message** would then open the group.
- In a series of messages the rows look alike, so the review step names the group and the month.
- A month with no lessons has no message. Today the button is grey there. The page opens on the next month in the last ten days, so this is a usual case. **Edit Schedule** stands in its place and opens that month.

## Pages, Back and old links

- [Smashing Magazine, Modal or page](https://www.smashingmagazine.com/2026/03/modal-separate-page-ux-decision-tree/) [stated]: a page for several steps, full attention or much detail. A dialog for a short task, a question or a deletion.
- [Baymard, Back button](https://baymard.com/blog/back-button-expectations) [stated, 2020, shops]: people expect Back to return to what looked like the page before, also when it was technically no page. Coming back to a list, they expect their place in it. That `history.pushState` is the way to do it came from a summary of the page, not from text that we read.

**What we take from it [ours]:** the addresses do not change. What they open does. Batch 10.3 added the addresses of the
pages that change a group: with one address for a group and its form, Back would leave the group.

| Address                                  | Today                                                       | After batch 10.3                                   |
| ---------------------------------------- | ----------------------------------------------------------- | -------------------------------------------------- |
| `#/`, `#/week/<date>`, `#/lesson/<id>`   | The main page; the week; the time of a lesson over the week | The same, under the name Calendar                  |
| `#/groups`                               | Nothing (the main page)                                     | New: Groups                                        |
| `#/group/<id>`                           | The dialog over the main page                               | The page of the group                              |
| `#/group/<id>` of a group that is gone   | A dialog with no group                                      | Groups                                             |
| `#/group/<id>/edit`, `/details`, `/dates`, `/dates/<month>` | Nothing (the main page) | New: the form, the details and the lesson dates of a group |
| `#/group/new`, `#/setup`                 | The dialog over the main page                               | A page                                             |
| `#/setup` when no group needs details    | The main page                                               | Groups                                             |
| `#/account`, `#/account/time-zone`       | Account; the time zone over it                              | The same                                           |
| `#/template`                             | The text editor; with batch 10.2 the text on Account        | As batch 10.2 leaves it                            |
| `#/group/3` (a number, from before ids)  | The main page                                               | The same                                           |

Back with something not saved asks the same question as a tap on another place.

## Not verified

- Nothing was tested with the teacher.
- `viewport-fit=cover`: without it a browser gives the safe area as 0, so batch 10.3 set it, and the bar and the edges of the
  page keep clear of it. Nobody saw it on a real phone.
- How the bar behaves above the keyboard of a real phone.
