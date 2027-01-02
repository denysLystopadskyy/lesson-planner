# RP-21 — Account and the messages

[RP-21](rp21-ui-rules-audit.md) · [The numbered rules](../../../.claude/context/ui-design.md#the-numbered-rules-2027-01-02) · [DEF registry](../../plan/def-registry.md)

Ticket: [#215](https://github.com/denysLystopadskyy/lesson-planner/issues/215) for F-21 to F-23. F-24 is a comment on [#166](https://github.com/denysLystopadskyy/lesson-planner/issues/166) and F-25 a comment on [#128](https://github.com/denysLystopadskyy/lesson-planner/issues/128).

## F-21. Undo the import is 24 pixels high

- **Kind:** defect, [DEF-113](../../plan/def-registry.md)
- **Basis:** UI-13; the [design system](../../superpowers/specs/2026-12-31-design-system.md) (approved 2026-12-31): "Buttons and fields are 44 px high"
- **Where:** the line after an import, every page; and the link **Open the planner in a new tab** in the message of a refused save
- **Steps:** 1. Load a backup.
- **Measured:** 24 high, and the link 22
- **Expected:** 44 on a phone
- **Evidence:** measured in Chromium and WebKit; invented data
- **Severity (proposed):** low: it can be pressed, and it has space around it
- **Priority (proposed):** low
- **Known as:** new; searched "Undo the import", "44"

## F-22. Two messages say the opposite

- **Kind:** defect, [DEF-118](../../plan/def-registry.md)
- **Basis:** UI-21, UI-28; the words of the dialog of batch 8.6c
- **Where:** Account > **Load backup**, while another device saved first
- **Steps:** 1. Save something on another device. 2. Load a backup here, and answer **Replace my planner**.
- **Measured:** the dialog says "nothing was replaced". The page behind it says "The backup was loaded and everything here was replaced", with **Undo the import**
- **Expected:** one statement, and the true one: the offer comes only after the account has taken the import
- **Evidence:** measured in Chromium and WebKit; invented data
- **Severity (proposed):** low: the dialog on top is right, and **Reload** removes the wrong line
- **Priority (proposed):** low: needs two devices and an import
- **Known as:** new; searched "import", "replaced", "conflict"

## F-23. Sign out gives no answer while the server is slow

- **Kind:** improvement
- **Basis:** UI-22
- **Where:** Account > **Sign out** > **Sign out**
- **Steps:** 1. Let the server not answer. 2. Press again.
- **Measured:** the question closes, and then nothing changes. The button stays as it was, and a second try sends a second request
- **Expected:** a new word at the button, "Signing out…", and one request
- **Evidence:** measured in Chromium; invented data
- **Severity (proposed):** none
- **Priority (proposed):** low
- **Known as:** new; searched "sign out"

## F-24. Reload in "Changed on another device" gives no answer while it loads

- **Kind:** improvement
- **Basis:** UI-22
- **Where:** the conflict dialog
- **Steps:** 1. Press **Reload** with a slow server.
- **Measured:** nothing changes in the dialog
- **Expected:** the button says that it works
- **Evidence:** measured in Chromium; invented data
- **Severity (proposed):** none
- **Priority (proposed):** low
- **Known as:** belongs to [#166](https://github.com/denysLystopadskyy/lesson-planner/issues/166), which names **Reload** as one of its six operations

## F-25. One thing has two names

- **Kind:** improvement
- **Basis:** UI-23
- **Where:** all pages
- **Steps:** 1. Write down the buttons and titles.
- **Measured:** **Edit Schedule** opens "Lesson dates". "Payment template" in the deletion is "message text" on Account. "Default Price" of a group is "Price for each person" on Account. "How many people?" is "participants" in its error. **Save Backup** on Account is "Download a backup first" in the deletion
- **Expected:** one name for each
- **Evidence:** read on the screens; invented data
- **Severity (proposed):** none
- **Priority (proposed):** low
- **Known as:** new as a list; batch 8.10 ([#128](https://github.com/denysLystopadskyy/lesson-planner/issues/128)) goes through all words
