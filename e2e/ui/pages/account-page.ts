import type { Locator, Page } from "@playwright/test";

/** The account page, and the time zone dialog it opens (batch 8.7). */
export class AccountPage {
  readonly page: Page;
  readonly section: Locator;
  readonly changeTimeZoneButton: Locator;
  readonly timeZoneDialog: Locator;
  readonly timeZoneSelect: Locator;
  readonly saveTimeZoneButton: Locator;
  readonly cancelTimeZoneButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.section = page.getByRole("region", { name: "Account" });
    this.changeTimeZoneButton = this.section.getByRole("button", {
      name: "Change time zone",
    });
    this.timeZoneDialog = page.getByRole("dialog", { name: "Time zone" });
    this.timeZoneSelect = this.timeZoneDialog.getByRole("combobox", {
      name: "Time zone",
    });
    this.saveTimeZoneButton = this.timeZoneDialog.getByRole("button", {
      name: "Save",
    });
    this.cancelTimeZoneButton = this.timeZoneDialog.getByRole("button", {
      name: "Cancel",
    });
  }
}
