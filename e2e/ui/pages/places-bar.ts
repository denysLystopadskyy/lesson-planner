import { expect, type Locator, type Page } from "@playwright/test";

/**
 * The three places of the app (batch 10.3): at the bottom of a phone, and in
 * the header of a laptop. It is on every page.
 */
export class PlacesBar {
  readonly page: Page;
  readonly bar: Locator;
  readonly calendarButton: Locator;
  readonly groupsButton: Locator;
  readonly accountButton: Locator;
  /** The one that is marked as the place she is on. */
  readonly current: Locator;

  constructor(page: Page) {
    this.page = page;
    this.bar = page.getByRole("navigation", { name: "Places" });
    const place = (name: string) =>
      this.bar.getByRole("button", { name, exact: true });
    this.calendarButton = place("Calendar");
    this.groupsButton = place("Groups");
    this.accountButton = place("Account");
    this.current = this.bar.locator('[aria-current="page"]');
  }

  /** From any page with nothing typed on it. */
  async openCalendar() {
    await this.calendarButton.click();
    await expect(this.current).toHaveText("Calendar");
  }

  async openGroups() {
    await this.groupsButton.click();
    await expect(this.page.locator("#groupsPage")).toBeVisible();
  }
}
