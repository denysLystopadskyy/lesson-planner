import type { Locator, Page } from "@playwright/test";

/** "Participants and times": one form for all groups (batch 8.7). */
export class GroupSetup {
  readonly page: Page;
  readonly openButton: Locator;
  /** How many groups have no number of participants or no usual time. */
  readonly missingLine: Locator;
  readonly dialog: Locator;
  readonly refusal: Locator;
  readonly saveButton: Locator;
  readonly cancelButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.openButton = page
      .getByRole("region", { name: /^Week / })
      .getByRole("button", { name: "Participants and times" });
    this.missingLine = page.getByText(
      /no number of participants or no usual time/,
    );
    this.dialog = page.getByRole("dialog", { name: "Participants and times" });
    this.refusal = this.dialog.getByRole("alert");
    this.saveButton = this.dialog.getByRole("button", { name: "Save" });
    this.cancelButton = this.dialog.getByRole("button", { name: "Cancel" });
  }

  /** The fields of one group, by its name. */
  group(name: string): Locator {
    return this.dialog.getByRole("group", { name, exact: true });
  }
}
