import type { Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import {
  demoGroups,
  LAPTOP,
  openWith,
  PHONE,
} from "../ui/support/calendar-data";
import { plannerState } from "../ui/support/planner-state";
import {
  giveDetails,
  giveUsualTimes,
  tokenOf,
} from "../ui/support/server-state";
import { buildGroup, buildTaughtGroup } from "../ui/support/test-data";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import {
  openAccount,
  openTimeZoneDialog,
  saveDefaults,
  typeDefaults,
} from "../ui/screenplay/tasks/account-tasks";
import {
  startGroupSetup,
  typeTimes,
} from "../ui/screenplay/tasks/group-setup-tasks";
import { openLessonTime } from "../ui/screenplay/tasks/week-tasks";
import { addGroup, openGroup } from "../ui/screenplay/tasks/group-tasks";
import {
  openScheduleEditor,
  saveDateChanges,
  selectCalendarDays,
} from "../ui/screenplay/tasks/schedule-tasks";
import { askToClearAllData } from "../ui/screenplay/tasks/data-reset-tasks";
import { openPaymentMessageForMonth } from "../ui/screenplay/tasks/payment-tasks";
import { openGroups } from "../ui/screenplay/tasks/place-tasks";
import { expectAriaSnapshot } from "../ui/support/aria-snapshot";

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
  // The last click leaves the mouse on a button, which then has its hover look.
  await page.mouse.move(0, 0);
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
  mainScreen("Calendar", async ({ actor, page }) => {
    const { planner, places } = actor.abilityTo(BrowseTheWeb);

    // The places share the title's row, and Account ends that row at the right
    // margin. This is the assertion the 2a.3e layout bug would have failed: the
    // buttons sat on their own row, 46 px below the title.
    const title = await planner.pageTitle.boundingBox();
    const calendarPlace = await places.calendarButton.boundingBox();
    const account = await places.accountButton.boundingBox();
    const saved = await page.locator("#syncIndicator").boundingBox();
    const week = await page.getByTestId("period-title").boundingBox();
    const viewport = page.viewportSize();
    expect(title).not.toBeNull();
    expect(calendarPlace).not.toBeNull();
    expect(account).not.toBeNull();
    expect(saved).not.toBeNull();
    expect(week).not.toBeNull();
    expect(viewport).not.toBeNull();
    if (
      title === null ||
      calendarPlace === null ||
      account === null ||
      saved === null ||
      week === null ||
      viewport === null
    ) {
      return;
    }

    const rowOf = (box: { y: number; height: number }) =>
      box.y + box.height / 2;
    // Same row as the title, within half a button's height.
    expect(Math.abs(rowOf(calendarPlace) - rowOf(title))).toBeLessThan(
      calendarPlace.height / 2,
    );
    expect(Math.abs(rowOf(account) - rowOf(calendarPlace))).toBeLessThan(2);
    // The last control in the banner reaches the right margin: 16 px of padding.
    expect(viewport.width - (account.x + account.width)).toBeLessThan(30);
    // The saved line stands between the two places and Account.
    expect(calendarPlace.x + calendarPlace.width).toBeLessThan(saved.x);
    expect(saved.x + saved.width).toBeLessThanOrEqual(account.x);
    // The page starts below the header, not beside or behind it.
    expect(week.y).toBeGreaterThan(title.y + title.height);

    await pinSavedTime(page);
    await expect(page).toHaveScreenshot("main-screen.png");
  });
});

/**
 * Batch 10.4: the calendar with the planner of the approved demo in shape, on a
 * laptop, on a phone, and at the width between them that batch 10.3 missed.
 */
const calendarPictures = configureTest({ serverState: plannerState() });

calendarPictures.describe("Visual layout — state transition testing", () => {
  const TABLET = { width: 768, height: 1024 };
  for (const [name, size, view, picture] of [
    ["A week on a laptop", LAPTOP, "Week", "calendar-week.png"],
    ["A month on a laptop", LAPTOP, "Month", "calendar-month.png"],
    ["A week at 768 pixels", TABLET, "Week", "calendar-week-tablet.png"],
    ["A day on a phone", PHONE, "Day", "calendar-day-phone.png"],
    ["A week on a phone", PHONE, "Week", "calendar-week-phone.png"],
    ["A month on a phone", PHONE, "Month", "calendar-month-phone.png"],
  ] as const) {
    calendarPictures(name, async ({ page, request, sessionToken }) => {
      const calendar = await openWith(demoGroups(), {
        page,
        request,
        sessionToken,
        size,
      });
      await calendar.showView(view);
      await expect(calendar.view(view)).toBeChecked();
      await pinSavedTime(page);
      await expect(page).toHaveScreenshot(picture);
    });
  }

  for (const [name, size, picture] of [
    ["A lesson beside the calendar", LAPTOP, "lesson-panel.png"],
    ["A lesson on a phone", PHONE, "lesson-sheet.png"],
  ] as const) {
    calendarPictures(name, async ({ page, request, sessionToken }) => {
      const calendar = await openWith(demoGroups(), {
        page,
        request,
        sessionToken,
        size,
      });
      await calendar.lessonOn("Beginners A", "2026-06-17").click();
      await expect(calendar.panel("Beginners A, Wed 17 Jun")).toBeVisible();
      await calendar.settled();
      await pinSavedTime(page);
      await expect(page).toHaveScreenshot(picture);
    });
  }
});

/**
 * Batch 10.3: Groups as a table on a laptop and as blocks on a phone, where the
 * places are a bar. The first pictures of a phone in this file.
 */
const groupsPage = configureTest({ serverState: populated() });

groupsPage.describe("Visual layout — state transition testing", () => {
  for (const [name, viewport, picture] of [
    ["a laptop", { width: 1280, height: 720 }, "groups.png"],
    ["a phone", { width: 375, height: 667 }, "groups-phone.png"],
  ] as const) {
    groupsPage(
      `Groups on ${name}`,
      async ({ actor, page, request, sessionToken }) => {
        // One group with its details and one without
        await giveDetails(request, tokenOf(sessionToken), "Monday Beginners");
        await page.reload();
        await page.setViewportSize(viewport);
        await actor.attemptsTo(openGroups());
        await pinSavedTime(page);
        await expect(page).toHaveScreenshot(picture);
      },
    );
  }

  groupsPage("The page of a group on a phone", async ({ actor, page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await actor.attemptsTo(openGroup("Monday Beginners"));
    await pinSavedTime(page);
    await expect(page).toHaveScreenshot("group-phone.png");
  });
});

/**
 * Fix round 1 of batch 10.3: the width between the two others. Long names, full
 * amounts, and a row with **Enter details** beside one without it.
 */
const tablet = configureTest({
  serverState: plannerState({
    groups: [
      "Wednesday Conversation",
      "Monday Beginners",
      "Intermediate Preparation",
    ].map((name) =>
      buildTaughtGroup({
        name,
        price: 2500,
        currency: "UAH",
        dates: ["2026-06-15", "2026-06-16", "2026-06-17", "2026-06-18"],
      }),
    ),
    template: TEMPLATE,
  }),
});

tablet.describe("Visual layout — state transition testing", () => {
  tablet(
    "Groups at 768 pixels",
    async ({ actor, page, request, sessionToken }) => {
      await giveDetails(request, tokenOf(sessionToken), "Monday Beginners");
      await page.reload();
      await page.setViewportSize({ width: 768, height: 1024 });
      await actor.attemptsTo(openGroups());
      await pinSavedTime(page);
      await expect(page).toHaveScreenshot("groups-tablet.png");
    },
  );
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
  - navigation "Places":
    - button "Calendar"
    - button "Groups"
    - button "Account"
- main:
  - region "15–21 Jun 2026":
    - button "Previous week"
    - button "Today"
    - button "Next week"
    - heading "15–21 Jun 2026" [level=2]
    - radiogroup "View"
    - button "Add lesson"
    - region "Money, 15–21 Jun"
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

/* ---------- The pages of a group ---------- */

const groupPages = configureTest({ serverState: populated() });

groupPages.describe("Visual layout — state transition testing", () => {
  groupPages("The page of a group", async ({ actor, page }) => {
    const { groupPage } = actor.abilityTo(BrowseTheWeb);
    await actor.attemptsTo(openGroup("Monday Beginners"));
    await expectAriaSnapshot(
      groupPage.section,
      `
- button "All groups"
- heading "Monday Beginners" [level=2]
- button "Edit group details": Edit
- term: Default Price
- term: Participants
- term: Usual times
- term: Usual length
- region "Months":
  - heading "Months" [level=3]
  - button "Edit Schedule"
  - list:
    - listitem:
      - heading "June 2026" [level=4]:
        - button "June 2026"
      - paragraph
      - paragraph
      - 'button "Copy message: June 2026"'
- button "Delete Group"
`,
    );

    await pinSavedTime(page);
    await expect(page).toHaveScreenshot("group-page.png");
  });

  groupPages("The question before a group is deleted", async ({ actor }) => {
    const { groupPage, accountPage, page } = actor.abilityTo(BrowseTheWeb);
    await actor.attemptsTo(openGroup("Monday Beginners"));
    await groupPage.deleteGroup();
    await accountPage.questionTakesAnswers();
    await pinSavedTime(page);
    await expect(page).toHaveScreenshot("delete-group.png");
  });
});

const editForm = configureTest({ serverState: populated() });

editForm.describe("Visual layout — state transition testing", () => {
  editForm("The group edit form", async ({ actor, page }) => {
    const { groupPage } = actor.abilityTo(BrowseTheWeb);
    await actor.attemptsTo(openGroup("Monday Beginners"));
    await groupPage.enterEditMode();

    await expectAriaSnapshot(
      groupPage.section,
      `
- heading "Monday Beginners" [level=2]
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
`,
    );

    await pinSavedTime(page);
    await expect(page).toHaveScreenshot("group-edit-form.png");
  });
});

/* Batch 8.7: people and times in the setup and for a new group, and two dialogs. */

const setupForm = configureTest({ serverState: populated() });

setupForm.describe("Visual layout — state transition testing", () => {
  setupForm("The editor in the first setup", async ({ actor, page }) => {
    const { groupPage } = actor.abilityTo(BrowseTheWeb);
    await actor.attemptsTo(
      startGroupSetup(),
      typeTimes({
        participants: "4",
        times: { Monday: "17:00", Thursday: "18:30" },
      }),
    );

    await expectAriaSnapshot(
      groupPage.section,
      `
- heading "Monday Beginners" [level=2]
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
    const people = await groupPage.participantsInput.boundingBox();
    const monday = await groupPage.dayInput("Monday").boundingBox();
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
    const { groupPage } = actor.abilityTo(BrowseTheWeb);
    await actor.attemptsTo(
      addGroup({ name: "Friday Juniors", price: 250, currency: "UAH" }),
      selectCalendarDays(2026, 5, [16, 19]),
      saveDateChanges(),
    );
    await expect(groupPage.dayInputs).toHaveCount(2);

    await pinSavedTime(page);
    await expect(page).toHaveScreenshot("new-group-times.png");
  });
});

const lessonTime = configureTest({ serverState: populated() });

lessonTime.describe("Visual layout — state transition testing", () => {
  lessonTime(
    "The time of one lesson",
    async ({ actor, page, request, sessionToken }) => {
      const { calendarPage } = actor.abilityTo(BrowseTheWeb);
      await giveUsualTimes(request, tokenOf(sessionToken), "Monday Beginners", {
        "1": "17:00",
      });
      await page.reload();
      await actor.attemptsTo(openLessonTime("Monday Beginners", "2026-06-15"));
      await expect(calendarPage.timeInput).toBeVisible();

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
    const { calendarEditor } = actor.abilityTo(BrowseTheWeb);
    await actor.attemptsTo(openGroup("Monday Beginners"), openScheduleEditor());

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
    await pinSavedTime(page);
    await expect(page).toHaveScreenshot("calendar-editor.png");
  });
});

/** Batch 10.2: the page Account whole, and the two states that matter most. */
const account = configureTest({ serverState: populated() });

account.describe("Visual layout — state transition testing", () => {
  account("The page Account", async ({ actor, page }) => {
    await actor.attemptsTo(openAccount());
    await pinSavedTime(page);
    await expect(page).toHaveScreenshot("account.png", { fullPage: true });
  });

  account("The defaults, refused", async ({ actor }) => {
    const { accountPage } = actor.abilityTo(BrowseTheWeb);
    await actor.attemptsTo(
      openAccount(),
      typeDefaults({ price: "1,5", minutes: "4" }),
      saveDefaults(),
    );
    await expect(accountPage.defaults).toHaveScreenshot(
      "account-defaults-refused.png",
    );
  });

  account("The question before Clear All Data", async ({ actor, page }) => {
    await actor.attemptsTo(askToClearAllData());
    await pinSavedTime(page);
    await expect(page).toHaveScreenshot("clear-all-data.png");
  });
});

const reviewModal = configureTest({ serverState: populated() });

reviewModal.describe("Visual layout — state transition testing", () => {
  reviewModal("The review dialog", async ({ actor, page }) => {
    const { reviewModal: modal } = actor.abilityTo(BrowseTheWeb);
    await actor.attemptsTo(
      openGroup("Monday Beginners"),
      openPaymentMessageForMonth(MONTH),
    );

    await expectAriaSnapshot(
      modal.panel,
      `
- button "Close"
- heading "Payment message" [level=3]
- paragraph: Monday Beginners, June 2026
- textbox
- paragraph:
  - text: "A change here is for this message only. For all groups:"
  - button "Edit the text"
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
