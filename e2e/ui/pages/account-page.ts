import { expect, type Locator, type Page } from "@playwright/test";

/**
 * The page Account (batch 10.2): the defaults, the text of the payment
 * message, the files, and the questions it asks. Also the time zone dialog
 * that it opens (batch 8.7).
 */
export class AccountPage {
  readonly page: Page;
  /** "Account", one of the three places. */
  readonly link: Locator;
  readonly section: Locator;

  readonly defaults: Locator;
  readonly priceInput: Locator;
  readonly currencySelect: Locator;
  readonly minutesInput: Locator;
  readonly saveDefaultsButton: Locator;

  readonly message: Locator;
  readonly textInput: Locator;
  readonly saveTextButton: Locator;
  readonly backToMessageButton: Locator;
  /** "Replace <recipient> and <account> with your payment details." */
  readonly placeholderHelp: Locator;

  readonly saveBackupButton: Locator;
  readonly loadBackupButton: Locator;
  readonly saveCsvButton: Locator;
  readonly loadCsvButton: Locator;
  readonly signOutButton: Locator;
  readonly clearDataButton: Locator;

  /** Any question that the page asks. */
  readonly question: Locator;

  readonly changeTimeZoneButton: Locator;
  readonly timeZoneDialog: Locator;
  readonly timeZoneSelect: Locator;
  readonly saveTimeZoneButton: Locator;
  readonly cancelTimeZoneButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.link = page.getByTestId("account-link");
    this.section = page.getByRole("region", { name: "Account", exact: true });

    this.defaults = this.section.getByRole("region", {
      name: "Defaults for new groups",
    });
    this.priceInput = this.defaults.getByLabel("Price for each person");
    this.currencySelect = this.defaults.getByLabel("Currency");
    this.minutesInput = this.defaults.getByLabel("Lesson length (minutes)");
    this.saveDefaultsButton = this.defaults.getByRole("button", {
      name: "Save defaults",
    });

    this.message = this.section.getByRole("region", {
      name: "Payment message",
    });
    this.textInput = this.message.getByRole("textbox", { name: "Text" });
    this.saveTextButton = this.message.getByRole("button", {
      name: "Save text",
    });
    this.backToMessageButton = this.message.getByRole("button", {
      name: "Back to the message",
    });
    this.placeholderHelp = page.locator("#templatePlaceholderHelp");

    this.saveBackupButton = page.locator("#saveBackupBtn");
    this.loadBackupButton = page.locator("#loadBackupBtn");
    this.saveCsvButton = page.locator("#saveCsvBtn");
    this.loadCsvButton = page.locator("#loadCsvBtn");
    this.signOutButton = this.section.getByRole("button", { name: "Sign out" });
    this.clearDataButton = page.locator("#clearDataBtn");

    this.question = page.getByRole("alertdialog");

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

  async open() {
    await this.link.click();
    await expect(this.section).toBeVisible();
  }

  /** Away from Account, to Calendar. */
  async backToPlanner() {
    await this.page
      .getByRole("navigation", { name: "Places" })
      .getByRole("button", { name: "Calendar", exact: true })
      .click();
    await expect(this.section).toBeHidden();
  }

  /**
   * A question takes no press in its first half second (test condition C22), so
   * a spec that presses a button, or Enter on it, waits for this.
   */
  async questionTakesAnswers() {
    await expect(this.question).toBeVisible();
    await expect(this.question).not.toHaveAttribute("data-too-early");
  }

  /** Presses a button of the open question. */
  async answer(button: string) {
    await this.questionTakesAnswers();
    await this.question.getByRole("button", { name: button }).click();
  }

  /** The whole way out: the button, and yes to the question. */
  async signOut() {
    await this.signOutButton.click();
    await this.answer("Sign out");
  }

  /** Goes through the real button, not straight to the hidden input. */
  async chooseBackup(filePath: string) {
    const chooser = this.page.waitForEvent("filechooser");
    await this.loadBackupButton.click();
    await (await chooser).setFiles(filePath);
  }

  async chooseCsv(filePath: string) {
    const chooser = this.page.waitForEvent("filechooser");
    await this.loadCsvButton.click();
    await (await chooser).setFiles(filePath);
  }
}
