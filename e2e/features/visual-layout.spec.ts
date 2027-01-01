import type { Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { giveUsualTimes, tokenOf } from "../ui/support/server-state";
import { buildGroup } from "../ui/support/test-data";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import {
  openAccount,
  openTimeZoneDialog,
} from "../ui/screenplay/tasks/account-tasks";
import {
  startGroupSetup,
  typeTimes,
} from "../ui/screenplay/tasks/group-setup-tasks";
import { openLessonTime } from "../ui/screenplay/tasks/week-tasks";
import { addGroup, openGroupCard } from "../ui/screenplay/tasks/group-tasks";
import {
  openScheduleEditor,
  saveDateChanges,
  selectCalendarDays,
} from "../ui/screenplay/tasks/schedule-tasks";
import { openTemplateEditor } from "../ui/screenplay/tasks/template-tasks";
import { openPaymentMessageForMonth } from "../ui/screenplay/tasks/payment-tasks";
import { expectAriaSnapshot } from "../ui/support/aria-snapshot";
import { E2E_EMAIL } from "../ui/support/sign-in";

/**
 * What the app looks like, as opposed to what it does.
 *
 * Every other spec in this suite is behavioural, and that is exactly how the
 * React port reached batch 2a.3e with **no stylesheet at all** and a green
 * suite: nothing asked. Then 2a.3e added the stylesheet and the toolbar still
 * rendered on its own row under the title, because the copied rules position it
 * through markup the port deliberately does not have — and again, nothing
 * asked. Both were found by a person looking at the screen.
 *
 * ISTQB technique: state transition testing over the screens. Each state the
 * app can be looking at gets one check of its structure and one of its layout.
 *
 * Three levels, weakest to strongest:
 *
 * 1. **Accessibility snapshots** — the roles and names, in order. They catch a
 *    control that vanished or changed its name, and they run everywhere.
 * 2. **Geometry** — relationships between boxes: same row, right-aligned,
 *    stacked, centred. Resolution- and platform-independent, so these run in CI
 *    too, and they are what would have failed on the toolbar bug.
 * 3. **Pixels** — `toHaveScreenshot` against committed baselines. The strongest
 *    and the most environment-bound: a screenshot records one renderer and one
 *    font inventory. There are two baseline sets, macOS and Linux, and
 *    Playwright puts the platform in the filename so each compares against its
 *    own. CI runs in an image pinned by digest; `.github/workflows/baselines.yml`
 *    makes the Linux set in that same image. Regenerating them is a reviewed
 *    step, not a command anyone runs to make a red run green — the loop is in
 *    .claude/context/testing.md.
 */

const MONTH = "2026-06";
const TEMPLATE = "Lessons for {{month}}: {{lessons}} at {{total}}.";

const populated = () =>
  plannerState({
    groups: [
      buildGroup({
        name: "Monday Beginners",
        price: 250,
        currency: "UAH",
        monthlyOverrides: {
          [MONTH]: {
            price: 250,
            dates: ["2026-06-01", "2026-06-08", "2026-06-15"],
          },
        },
      }),
      buildGroup({ name: "Wednesday Advanced", price: 300, currency: "UAH" }),
    ],
    template: TEMPLATE,
  });

/* ---------- The main screen ---------- */

/**
 * Batch 7.5: the screens are signed in, so the toolbar shows the save
 * indicator, "Saved hh:mm". That time is when the local server stored the
 * seeded account: the wall clock, not the pinned clock of the browser. So it
 * changes every minute, and with it the width of the indicator and the place
 * of every toolbar button after it. Just before a screenshot the indicator's
 * text is set to one fixed time, of the same form. Nothing else on the page is
 * touched, and the geometry and accessibility checks run before this.
 */
const pinSavedTime = async (page: Page): Promise<void> => {
  // A picture without the app's fonts is of another page (batch 10.1). The
  // fixture waits once; a reload or a new letter loads a file again.
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  // Every pictured account holds data, so the indicator reads "Saved hh:mm"
  // once the account is loaded. Wait for that first: a pin made before it
  // would be overwritten by the real time (seen on Linux in batch 7.5).
  const indicator = page.locator("#syncIndicator");
  await expect(indicator).toHaveText(/^Saved \d\d:\d\d$/);
  await indicator.evaluate((element) => {
    element.textContent = "Saved 12:00";
  });
  await expect(indicator).toHaveText("Saved 12:00");
};

const mainScreen = configureTest({ serverState: populated() });

mainScreen.describe("Visual layout — state transition testing", () => {
  mainScreen("The main screen", async ({ actor, page }) => {
    const { planner } = actor.abilityTo(BrowseTheWeb);

    // The toolbar shares the title's row and ends at the right margin. This is
    // the assertion the 2a.3e layout bug would have failed: the buttons sat on
    // their own row, 46 px below the title.
    const title = await planner.pageTitle.boundingBox();
    const addGroup = await planner.addGroupButton.boundingBox();
    const clearData = await planner.clearDataButton.boundingBox();
    const list = await page.locator("#groupList").boundingBox();
    expect(title).not.toBeNull();
    expect(addGroup).not.toBeNull();
    expect(clearData).not.toBeNull();
    expect(list).not.toBeNull();
    if (
      title === null ||
      addGroup === null ||
      clearData === null ||
      list === null
    ) {
      return;
    }

    const rowOf = (box: { y: number; height: number }) =>
      box.y + box.height / 2;
    // Same row as the title, within half a button's height.
    expect(Math.abs(rowOf(addGroup) - rowOf(title))).toBeLessThan(
      addGroup.height / 2,
    );
    expect(Math.abs(rowOf(clearData) - rowOf(addGroup))).toBeLessThan(2);
    // The last control in the banner reaches the right margin: 20 px of body
    // padding. Until batch 6.4 that was "Clear All Data", because seven buttons
    // filled the row and pushed the account button onto a second line. With the
    // four backup buttons under one Backup menu the toolbar is narrower, the
    // account button fits on the title's row, and it is the one at the margin.
    // Signed in, that button carries her address.
    // "Clear All Data" must then end before it, on the same row: that is what
    // this assertion guarded — the destructive button is not pushed away from
    // the others by a status message or a stray control.
    const account = await page
      .getByRole("button", { name: E2E_EMAIL })
      .boundingBox();
    expect(account).not.toBeNull();
    const viewport = page.viewportSize();
    expect(viewport).not.toBeNull();
    if (viewport !== null && account !== null) {
      expect(viewport.width - (account.x + account.width)).toBeLessThan(30);
      expect(clearData.x + clearData.width).toBeLessThanOrEqual(account.x);
      expect(Math.abs(rowOf(account) - rowOf(clearData))).toBeLessThan(
        clearData.height,
      );
    }
    // The group list starts below the header, not beside or behind it.
    expect(list.y).toBeGreaterThan(title.y + title.height);

    await pinSavedTime(page);
    await expect(page).toHaveScreenshot("main-screen.png");
  });
});

/**
 * The header's structure.
 *
 * This could not be asserted against the legacy page: it put the five buttons
 * **inside** the `<h1>`, so the heading's accessible name was "📅 Group Lesson
 * Planner + Add Group Edit Template Load CSV Save CSV Clear All Data" and
 * there was no banner landmark at all — DEF-019, closed by deleting the page.
 *
 * Asserting the shape below is what stops batch 2b.2 putting the buttons back
 * inside the heading to shorten a stylesheet.
 */
const headerStructure = configureTest({
  serverState: populated(),
});

headerStructure.describe("Visual layout — state transition testing", () => {
  headerStructure(
    "The header is a landmark and the heading is only the heading",
    async ({ page }) => {
      await expectAriaSnapshot(
        page.locator("body"),
        `
- banner:
  - heading "Group Lesson Planner" [level=1]
  - button "+ Add Group"
  - button "Edit Template"
  - button "Backup"
  - button "Clear All Data"
  - button "${E2E_EMAIL}"
- region "Set up your groups":
  - heading "Set up your groups" [level=2]
  - paragraph: 2 to go
  - button "Start"
- region "Week 15–21 Jun 2026":
  - heading "Week 15–21 Jun 2026" [level=2]
  - button "Previous week"
  - button "This week"
  - button "Next week"
  - list:
    - listitem: Mon 15 Jun no time Monday Beginners today
- heading "Monday Beginners" [level=2]
- text: 3 planned lessons
- heading "Wednesday Advanced" [level=2]
- text: 0 planned lessons
`,
      );
    },
  );
});

const emptyScreen = configureTest({
  serverState: plannerState({ groups: [], template: TEMPLATE }),
});

emptyScreen.describe("Visual layout — state transition testing", () => {
  emptyScreen("The empty state", async ({ actor, page }) => {
    const { planner } = actor.abilityTo(BrowseTheWeb);
    await expect(planner.emptyState).toBeVisible();

    // The empty message is centred in the page, not tucked against the left.
    const message = await planner.emptyState.boundingBox();
    const viewport = page.viewportSize();
    expect(message).not.toBeNull();
    expect(viewport).not.toBeNull();
    if (message !== null && viewport !== null) {
      const centre = message.x + message.width / 2;
      expect(Math.abs(centre - viewport.width / 2)).toBeLessThan(40);
    }

    await pinSavedTime(page);
    await expect(page).toHaveScreenshot("empty-state.png");
  });
});

/* ---------- The dialogs ---------- */

const dialog = configureTest({ serverState: populated() });

dialog.describe("Visual layout — state transition testing", () => {
  dialog("The group dialog", async ({ actor, page }) => {
    const { groupModal } = actor.abilityTo(BrowseTheWeb);
    await actor.attemptsTo(openGroupCard("Monday Beginners"));

    const panel = await groupModal.panel.boundingBox();
    const viewport = page.viewportSize();
    expect(panel).not.toBeNull();
    expect(viewport).not.toBeNull();
    if (panel !== null && viewport !== null) {
      // Centred horizontally, and not wider than the window.
      const centre = panel.x + panel.width / 2;
      expect(Math.abs(centre - viewport.width / 2)).toBeLessThan(10);
      expect(panel.width).toBeLessThanOrEqual(viewport.width);
      // The backdrop covers the window — this is what makes a click outside the
      // panel close the dialog, and it is what the port lacked before 2a.3e.
      const overlay = await groupModal.modal.boundingBox();
      expect(overlay?.width).toBeGreaterThanOrEqual(viewport.width - 1);
      expect(overlay?.height).toBeGreaterThanOrEqual(viewport.height - 1);
    }

    await pinSavedTime(page);
    await expect(page).toHaveScreenshot("group-dialog.png");
  });
});

const editForm = configureTest({ serverState: populated() });

editForm.describe("Visual layout — state transition testing", () => {
  editForm("The group edit form", async ({ actor, page }) => {
    const { groupModal } = actor.abilityTo(BrowseTheWeb);
    await actor.attemptsTo(openGroupCard("Monday Beginners"));
    await groupModal.enterEditMode();

    await expectAriaSnapshot(
      groupModal.panel,
      `
- heading "Edit Group" [level=3]
- text: Group Name
- textbox
- text: Default Price
- spinbutton
- text: Currency
- combobox
- group "Monday Beginners":
  - text: How many people?
  - spinbutton "How many people?"
  - text: Monday starts at
  - textbox "Monday starts at"
  - text: 90 minutes
  - button "Change the usual length": Change
  - button "Add a day"
  - paragraph: /Times are in UTC/
- button "Cancel"
- button "Save"
- heading "Monthly Overrides & Schedule" [level=4]
`,
    );

    // The pencil is gone while the form is open, as it is in the legacy page.
    await expect(groupModal.editInfoButton).toBeHidden();

    await pinSavedTime(page);
    await expect(page).toHaveScreenshot("group-edit-form.png");
  });
});

/* Batch 8.7: the group editor in the setup and for a new group, and two dialogs. */

const setupForm = configureTest({ serverState: populated() });

setupForm.describe("Visual layout — state transition testing", () => {
  setupForm("The editor in the first setup", async ({ actor, page }) => {
    const { groupModal } = actor.abilityTo(BrowseTheWeb);
    await actor.attemptsTo(
      startGroupSetup(),
      typeTimes({
        participants: "4",
        times: { Monday: "17:00", Thursday: "18:30" },
      }),
    );

    await expectAriaSnapshot(
      groupModal.panel,
      `
- heading "Monday Beginners" [level=3]
- text: 1 of 2
- group "Monday Beginners":
  - spinbutton "How many people?": "4"
  - textbox "Monday starts at": 17:00
  - textbox "Thursday starts at": 18:30
- button "Skip"
- button "Save and next"
`,
    );
    // On a wide screen the number and the times stand side by side.
    const people = await groupModal.participantsInput.boundingBox();
    const monday = await groupModal.dayInput("Monday").boundingBox();
    expect(people).not.toBeNull();
    expect(monday).not.toBeNull();
    if (people !== null && monday !== null) {
      expect(Math.abs(people.y - monday.y)).toBeLessThan(1);
      expect(monday.x).toBeGreaterThan(people.x + people.width);
    }

    await pinSavedTime(page);
    await expect(page).toHaveScreenshot("group-setup.png");
  });
});

const newGroup = configureTest({ serverState: populated() });

newGroup.describe("Visual layout — state transition testing", () => {
  newGroup("The editor of a new group", async ({ actor, page }) => {
    const { groupModal } = actor.abilityTo(BrowseTheWeb);
    await actor.attemptsTo(
      addGroup({ name: "Friday Juniors", price: 250, currency: "UAH" }),
      selectCalendarDays(2026, 5, [16, 19]),
      saveDateChanges(),
    );
    await expect(groupModal.dayInputs).toHaveCount(2);

    await pinSavedTime(page);
    await expect(page).toHaveScreenshot("new-group-times.png");
  });
});

const lessonTime = configureTest({ serverState: populated() });

lessonTime.describe("Visual layout — state transition testing", () => {
  lessonTime(
    "The time of one lesson",
    async ({ actor, page, request, sessionToken }) => {
      const { weekView } = actor.abilityTo(BrowseTheWeb);
      await giveUsualTimes(request, tokenOf(sessionToken), "Monday Beginners", {
        "1": "17:00",
      });
      await page.reload();
      await actor.attemptsTo(openLessonTime("Monday Beginners", "Mon 15 Jun"));
      await expect(weekView.timeInput).toBeVisible();

      await pinSavedTime(page);
      await expect(page).toHaveScreenshot("lesson-time.png");
    },
  );
});

const timeZone = configureTest({
  serverState: populated(),
  accountTimeZone: "Europe/Warsaw",
});

timeZone.describe("Visual layout — state transition testing", () => {
  timeZone(
    "The time zone dialog, over the account page",
    async ({ actor, page }) => {
      const { accountPage } = actor.abilityTo(BrowseTheWeb);
      await actor.attemptsTo(openAccount(), openTimeZoneDialog());
      await expect(accountPage.timeZoneSelect).toHaveValue("Europe/Warsaw");

      await pinSavedTime(page);
      await expect(page).toHaveScreenshot("time-zone-dialog.png");
    },
  );
});

const calendar = configureTest({ serverState: populated() });

calendar.describe("Visual layout — state transition testing", () => {
  calendar("The calendar editor", async ({ actor, page }) => {
    const { calendarEditor, groupModal } = actor.abilityTo(BrowseTheWeb);
    await actor.attemptsTo(
      openGroupCard("Monday Beginners"),
      openScheduleEditor(),
    );

    // Seven columns, and the grid sits under its weekday header rather than
    // beside it.
    const dow = await page.locator("#calendar-dow").boundingBox();
    const grid = await page.locator("#calendar").boundingBox();
    expect(dow).not.toBeNull();
    expect(grid).not.toBeNull();
    if (dow !== null && grid !== null) {
      expect(grid.y).toBeGreaterThan(dow.y);
      expect(Math.abs(grid.x - dow.x)).toBeLessThan(2);
      expect(Math.abs(grid.width - dow.width)).toBeLessThan(2);
    }
    // Every day cell is inside the grid.
    const firstDay = await calendarEditor.dayCell(2026, 5, 1).boundingBox();
    if (firstDay !== null && grid !== null) {
      expect(firstDay.x).toBeGreaterThanOrEqual(grid.x - 1);
      expect(firstDay.y).toBeGreaterThanOrEqual(grid.y - 1);
    }
    // The pencil is hidden here too — `renderGroupInfo` hides it whenever
    // either editor is open.
    await expect(groupModal.editInfoButton).toBeHidden();

    await pinSavedTime(page);
    await expect(page).toHaveScreenshot("calendar-editor.png");
  });
});

const templateModal = configureTest({
  serverState: populated(),
});

templateModal.describe("Visual layout — state transition testing", () => {
  templateModal("The template editor", async ({ actor, page }) => {
    const { templateModal: modal } = actor.abilityTo(BrowseTheWeb);
    await actor.attemptsTo(openTemplateEditor());

    await expectAriaSnapshot(
      modal.panel,
      `
- heading "Edit Payment Message Template" [level=3]
- paragraph: /You can use/
- textbox
- button "Cancel"
- button "Save"
`,
    );

    await pinSavedTime(page);
    await expect(page).toHaveScreenshot("template-editor.png");
  });
});

const reviewModal = configureTest({ serverState: populated() });

reviewModal.describe("Visual layout — state transition testing", () => {
  reviewModal("The review dialog", async ({ actor, page }) => {
    const { reviewModal: modal } = actor.abilityTo(BrowseTheWeb);
    await actor.attemptsTo(
      openGroupCard("Monday Beginners"),
      openPaymentMessageForMonth(MONTH),
    );

    await expectAriaSnapshot(
      modal.panel,
      `
- heading "Review Payment Message" [level=3]
- textbox
- button "Cancel"
- button "Copy & Close"
`,
    );

    await pinSavedTime(page);
    await expect(page).toHaveScreenshot("review-dialog.png");
  });
});

/**
 * Batch 7.5: the screen shown when sign-in cannot be reached. It is new, and
 * its words are the owner's to approve, so it has a picture. The session
 * request fails with a 500; nothing else is on the page.
 */
const signedOut = configureTest({ signedIn: false });

signedOut.describe("Visual layout — state transition testing", () => {
  signedOut("Sign-in cannot be reached", async ({ page }) => {
    await page.route(/\/(get-session|session)(\?|$)/, (route) =>
      route.fulfill({ status: 500, body: "Internal Server Error" }),
    );
    await page.reload();
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();

    await expect(page).toHaveScreenshot("cannot-reach-sign-in.png");
  });
});
