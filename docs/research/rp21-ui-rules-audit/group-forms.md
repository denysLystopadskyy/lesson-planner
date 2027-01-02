# RP-21 — The forms of a group

[RP-21](rp21-ui-rules-audit.md) · [The numbered rules](../../../.claude/context/ui-design.md#the-numbered-rules-2027-01-02) · [DEF registry](../../plan/def-registry.md)

Ticket: [#213](https://github.com/denysLystopadskyy/lesson-planner/issues/213).

## F-9. A refused price of a group leaves the focus on Save

- **Kind:** defect, [DEF-115](../../plan/def-registry.md)
- **Basis:** UI-24; the [design of the group editor](../../superpowers/specs/2026-12-31-group-editor-design.md), "Rules to keep": "the focus goes to the field"
- **Where:** the form of a group, every size
- **Steps:** 1. Open a group and press **Edit**. 2. Type -5 as the price. 3. Press **Save**.
- **Measured:** the focus stays on **Save**. At 320 × 568 the reason stands 431 pixels above the window, so nothing seems to happen. At 375 × 667 it is in view. A refused number of people or a refused default price does take the focus
- **Expected:** the focus goes to the price, and the reason is in view
- **Evidence:** measured in Chromium and WebKit; invented data
- **Severity (proposed):** medium: on a small phone **Save** seems to do nothing, the data is safe
- **Priority (proposed):** medium: same small fix in one form
- **Known as:** new; searched "price", "refused", "focus"

## F-10. Five number fields do not ask for the number keyboard

- **Kind:** defect, [DEF-117](../../plan/def-registry.md)
- **Basis:** UI-11; the [design system](../../superpowers/specs/2026-12-31-design-system.md) (approved 2026-12-31): "Whole numbers: a text input with `inputmode="numeric"`. Prices: `inputmode="decimal"`"
- **Where:** price, people and usual length of a group; price and year in **Lesson dates**
- **Steps:** 1. Read the fields.
- **Measured:** all five are `type="number"` with no `inputmode`. The default price on Account is right: text, `decimal`
- **Expected:** `decimal` for the two prices, `numeric` for the other three
- **Evidence:** read in the page. Which keyboard an iPhone shows was not checked; invented data
- **Severity (proposed):** low: she can type the number
- **Priority (proposed):** medium: she meets it each time she types a price
- **Known as:** new; searched "inputmode", "keyboard"

## F-11. The name "Untitled Group" is in the way

- **Kind:** improvement
- **Basis:** UI-31; RP-08, finding U4
- **Where:** **+ Add Group**, every size
- **Steps:** 1. Press **+ Add Group**. 2. Type "B2 Adults" at once.
- **Measured:** the field holds "Untitled GroupB2 Adults". She must delete 14 letters first
- **Expected:** an empty field, or a name that is selected, so that typing replaces it
- **Evidence:** measured in Chromium and WebKit; invented data
- **Severity (proposed):** none
- **Priority (proposed):** medium: each new group
- **Known as:** known in [RP-08](../rp08-ux-a11y-audit/rp08-ux-a11y-audit.md) since 2026-08-20 (U4, QW-6), with no row and no issue

## F-12. The round "Set up your groups" has no way back of its own

- **Kind:** improvement
- **Basis:** UI-36
- **Where:** Groups > **Start**
- **Steps:** 1. Press **Start**. 2. Look for a button that leaves.
- **Measured:** **Skip** and **Save and next** go on. Only the bar of the places or the browser's Back leaves. Both ask when something is typed
- **Expected:** one way back on the page, as "All groups" on the page of a group
- **Evidence:** measured in Chromium and WebKit; invented data
- **Severity (proposed):** none
- **Priority (proposed):** low: the round is done once
- **Known as:** new; searched "round", "setup", "skip"

## F-13. With the keyboard open, the main button of a form can be far away

- **Kind:** anomaly
- **Basis:** UI-8
- **Where:** at 375 × 300: Edit group, Add Group, details of a group, the round; **Save defaults** on Account
- **Steps:** 1. Open each form, and put the focus in the first field.
- **Measured:** the button starts at 788 in Edit group, 344 to 348 in the other three and 484 on Account. The window ends at 300, and the bar of places takes 58 of it. So Edit group and Account need more than one scroll
- **Expected:** the main button in view, or one scroll away
- **Evidence:** measured in both engines in the low window. **A try on a real phone settles it**; invented data
- **Severity (proposed):** none
- **Priority (proposed):** low until the try on a phone
- **Known as:** new; searched "keyboard"

## F-14. An empty time looks filled

- **Kind:** anomaly
- **Basis:** UI-24, UI-31
- **Where:** the start times of a group, in WebKit
- **Steps:** 1. Open a day with no time.
- **Measured:** the field shows a grey "12:30 PM"
- **Expected:** an empty time looks empty
- **Evidence:** measured in WebKit on a Mac. **A try on an iPhone settles it**; invented data
- **Severity (proposed):** none
- **Priority (proposed):** low until the try on a phone
- **Known as:** new; searched "time", "empty"
