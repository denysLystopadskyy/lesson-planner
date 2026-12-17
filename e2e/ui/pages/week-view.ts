import type { Locator, Page } from "@playwright/test";

/** The week section on the main page: a read-only list of one week's lessons. */
export class WeekView {
  readonly page: Page;
  readonly title: Locator;
  readonly previousButton: Locator;
  readonly thisWeekButton: Locator;
  readonly nextButton: Locator;
  readonly lessons: Locator;
  readonly emptySentence: Locator;

  constructor(page: Page) {
    this.page = page;
    this.title = page.getByTestId("week-title");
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
  }
}
