import type { Locator, Page } from "@playwright/test";

/**
 * The start card above the week (batch 8.7). Its button opens the group dialog
 * for one group after another; the fields are on `GroupModal`.
 */
export class GroupSetup {
  readonly page: Page;
  readonly card: Locator;
  readonly startButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.card = page.getByRole("region", { name: "Set up your groups" });
    this.startButton = this.card.getByRole("button", { name: "Start" });
  }
}
