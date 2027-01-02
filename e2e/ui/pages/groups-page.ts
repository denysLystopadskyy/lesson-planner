import type { Locator, Page } from "@playwright/test";

/** The page Groups (batch 10.3): one month, and a row for each group. */
export class GroupsPage {
  readonly page: Page;
  readonly section: Locator;
  readonly heading: Locator;
  /** "June 2026", and the small words under it. */
  readonly month: Locator;
  readonly previousMonthButton: Locator;
  readonly nextMonthButton: Locator;
  readonly rows: Locator;
  readonly addFirstGroupButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.section = page.locator("#groupsPage");
    this.heading = this.section.getByRole("heading", {
      name: "Groups",
      exact: true,
    });
    const month = this.section.getByRole("group", {
      name: "Month of the messages",
    });
    this.month = month.getByRole("status");
    this.previousMonthButton = month.getByRole("button", {
      name: "Previous month",
    });
    this.nextMonthButton = month.getByRole("button", { name: "Next month" });
    this.rows = this.section.locator("[data-group-name]");
    this.addFirstGroupButton = page.getByRole("button", {
      name: "Add your first group",
    });
  }

  row(name: string): Locator {
    return this.section.locator(`[data-group-name=${JSON.stringify(name)}]`);
  }

  nameButton(name: string): Locator {
    return this.row(name).getByRole("button", { name, exact: true });
  }

  copyButton(name: string): Locator {
    return this.row(name).getByRole("button", { name: /^Copy message/ });
  }

  editScheduleButton(name: string): Locator {
    return this.row(name).getByRole("button", { name: /^Edit Schedule/ });
  }

  enterDetailsButton(name: string): Locator {
    return this.row(name).getByRole("button", { name: /^Enter details/ });
  }
}
