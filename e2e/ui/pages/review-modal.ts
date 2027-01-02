import type { Locator, Page } from "@playwright/test";

export class ReviewModal {
  readonly page: Page;
  readonly modal: Locator;
  readonly panel: Locator;
  readonly textarea: Locator;
  readonly copyButton: Locator;
  readonly placeholderWarning: Locator;
  readonly cancelButton: Locator;
  /** The cross beside the title: the same way out as Cancel (DEF-102). */
  readonly closeButton: Locator;
  readonly title: Locator;
  /** Says that the copy failed, and why. */
  readonly copyError: Locator;
  /** The way to the text for all groups, on Account (batch 10.2). */
  readonly editTextButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.modal = page.locator("#reviewModal");
    this.panel = page.locator("#reviewModal .modal");
    this.textarea = page.locator("#reviewTextarea");
    this.copyButton = page.locator("#copyAndCloseBtn");
    this.placeholderWarning = page.locator("#reviewPlaceholderWarning");
    this.cancelButton = page.locator("#cancelReviewBtn");
    this.closeButton = this.panel.getByRole("button", {
      name: "Close",
      exact: true,
    });
    this.title = this.panel.getByRole("heading", { name: "Payment message" });
    this.copyError = page.locator("#copyError");
    this.editTextButton = this.panel.getByRole("button", {
      name: "Edit the text",
    });
  }

  async messageValue() {
    return this.textarea.inputValue();
  }

  async copyAndClose() {
    await this.copyButton.click();
  }

  async cancel() {
    await this.cancelButton.click();
  }
}
