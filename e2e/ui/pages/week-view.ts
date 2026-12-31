import type { Locator, Page } from "@playwright/test";

/** The week section on the main page: one week of lessons, and the time of each. */
export class WeekView {
  readonly page: Page;
  readonly section: Locator;
  readonly title: Locator;
  /** A polite live region inside the section. DEF-039: there is none yet. */
  readonly announcement: Locator;
  readonly previousButton: Locator;
  readonly thisWeekButton: Locator;
  readonly nextButton: Locator;
  readonly lessons: Locator;
  readonly emptySentence: Locator;
  /** The dialog for the start time of one lesson (batch 8.7). */
  readonly timeDialog: Locator;
  readonly timeInput: Locator;
  readonly timeRefusal: Locator;
  readonly saveTimeButton: Locator;
  readonly cancelTimeButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.section = page.getByRole("region", { name: /^Week / });
    this.title = page.getByTestId("week-title");
    this.announcement = this.section.getByRole("status");
    this.previousButton = page.getByRole("button", {
      name: "Previous week",
      exact: true,
    });
    this.thisWeekButton = page.getByRole("button", {
      name: "This week",
      exact: true,
    });
    this.nextButton = page.getByRole("button", {
      name: "Next week",
      exact: true,
    });
    this.lessons = page.getByTestId("week-lesson");
    this.emptySentence = page.getByText("No lessons this week.");
    this.timeDialog = page.getByRole("dialog", { name: "Change time" });
    this.timeInput = this.timeDialog.getByLabel("Start time");
    this.timeRefusal = this.timeDialog.getByRole("alert");
    this.saveTimeButton = this.timeDialog.getByRole("button", { name: "Save" });
    this.cancelTimeButton = this.timeDialog.getByRole("button", {
      name: "Cancel",
    });
  }

  /**
   * The time of one lesson, by its group and day, such as "Wed 17 Jun". Its
   * name starts with the time that it shows (WCAG 2.5.3).
   */
  changeTimeButton(group: string, day: string): Locator {
    return this.section.getByRole("button", {
      name: new RegExp(
        `^(\\d\\d:\\d\\d|no time), change time: ${group}, ${day}$`,
      ),
    });
  }

  /** Every time that is a button. */
  timeButtons(): Locator {
    return this.section.getByRole("button", { name: /change time: / });
  }
}
