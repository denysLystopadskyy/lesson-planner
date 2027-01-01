import type { Locator, Page } from "@playwright/test";

/**
 * The start card on Groups (batch 8.7). Its button opens the form for one group
 * after another; the fields are on `GroupPage`.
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
