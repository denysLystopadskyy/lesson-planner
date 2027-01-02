# RP-21 — Lesson dates

[RP-21](rp21-ui-rules-audit.md) · [The numbered rules](../../../.claude/context/ui-design.md#the-numbered-rules-2027-01-02) · [DEF registry](../../plan/def-registry.md)

Ticket: [#214](https://github.com/denysLystopadskyy/lesson-planner/issues/214). The keyboard of its price and its year is [F-10](group-forms.md).

## F-15. A refused price in Lesson dates is not marked at its field

- **Kind:** defect, [DEF-116](../../plan/def-registry.md)
- **Basis:** UI-24; the [design system](../../superpowers/specs/2026-12-31-design-system.md) (approved 2026-12-31): "An error has three signs: a thicker red edge, an icon and words. Set `aria-invalid` and `aria-describedby`"
- **Where:** **Lesson dates** of a group, every size
- **Steps:** 1. Type -5 in "Set price for selected dates". 2. Press **Done**.
- **Measured:** the reason is there in words. The field has no `aria-invalid`, no `aria-describedby` and no red edge, and the focus stays on **Done**
- **Expected:** the same signs as in the form of a group
- **Evidence:** measured in Chromium and WebKit; invented data
- **Severity (proposed):** low: the reason is told in words
- **Priority (proposed):** low
- **Known as:** new; searched "aria-describedby", "price"

## F-16. A year outside of the limit is dropped without a word

- **Kind:** improvement
- **Basis:** UI-32
- **Where:** **Lesson dates**, the field for the year
- **Steps:** 1. Type 1800. 2. Press Tab.
- **Measured:** the field goes back to 2026, and nothing says why
- **Expected:** the limit in words, or a list to choose from
- **Evidence:** measured in Chromium; invented data
- **Severity (proposed):** none
- **Priority (proposed):** low
- **Known as:** new; searched "year". DEF-002 was about a wrong key and is fixed

## F-17. Clear Month stands 4 pixels from Today

- **Kind:** improvement
- **Basis:** UI-14
- **Where:** **Lesson dates**, 375 × 667
- **Steps:** 1. Measure the toolbar.
- **Measured:** 4 pixels between all controls of the toolbar and between the days. **Clear Month** takes out every lesson of the month, and **Done** is still needed after it
- **Expected:** 8 or more between buttons. For the days 8 cannot be met: seven of 44 need the width
- **Evidence:** measured in both engines; invented data
- **Severity (proposed):** none
- **Priority (proposed):** low
- **Known as:** new; searched "gap", "Clear Month"

## F-18. On a tablet controls have the sizes of a laptop

- **Kind:** improvement
- **Basis:** UI-13
- **Where:** 768 × 1024, touch: the days of **Lesson dates**, the headings of the weekdays, the places in the header
- **Steps:** 1. Measure each control.
- **Measured:** 34, 32 and 40 high
- **Expected:** 44 on a touch screen. The approval of batch 10.3 names the 44 for the phone only
- **Evidence:** measured in both engines; invented data
- **Severity (proposed):** none
- **Priority (proposed):** low: no use on a tablet is known
- **Known as:** new; searched "44", "touch", "tablet"

## F-19. With very large text Lesson dates scrolls sideways

- **Kind:** improvement
- **Basis:** UI-18 ("Text grows with her setting")
- **Where:** 375 × 667, the text at 200 %
- **Steps:** 1. Set the root text size to 200 %.
- **Measured:** 71 pixels sideways. With the zoom of the browser at 200 % at 1280 × 800 nothing scrolls sideways and nothing is cut, which is the check of UI-18. Calendar on `main` has 65, and the one of batch 10.4 has 0
- **Expected:** no sideways scroll
- **Evidence:** measured in Chromium; invented data
- **Severity (proposed):** none
- **Priority (proposed):** low
- **Known as:** new; searched "200", "zoom"

## F-20. A look for the mouse has no guard

- **Kind:** improvement
- **Basis:** UI-38
- **Where:** `CalendarEditor.module.css:131`, `.dow div:hover`, and `GroupRows.module.css`, `.row .name button:hover`
- **Steps:** 1. Read the styles.
- **Measured:** no `@media (hover: hover)` around the two rules. On a phone the last heading that she tapped can stay darker
- **Expected:** the guard, as in `PlacesBar.module.css`
- **Evidence:** read in the code, not seen on a phone; invented data
- **Severity (proposed):** none
- **Priority (proposed):** low
- **Known as:** new; searched "hover"
