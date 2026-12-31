import { expect, type Locator, type Page } from "@playwright/test";

export class GroupModal {
  readonly page: Page;
  readonly modal: Locator;
  /**
   * The dialog panel inside the overlay.
   *
   * Structure assertions anchor here rather than on the overlay. The React port
   * marks the overlay `role="dialog" aria-modal="true"`, which the legacy
   * markup does not, so an accessibility snapshot taken at the overlay differs
   * between the two apps by a wrapper node and nothing else. Taken at the panel
   * it is the same tree for both — and the port keeps the role, which is the
   * behaviour worth having.
   */
  readonly panel: Locator;
  readonly groupNameInput: Locator;
  readonly groupPriceInput: Locator;
  readonly groupCurrencySelect: Locator;
  readonly saveButton: Locator;
  readonly cancelButton: Locator;
  readonly editInfoButton: Locator;
  readonly deleteButton: Locator;
  readonly editScheduleButton: Locator;
  readonly monthlySection: Locator;
  readonly nameDisplay: Locator;
  readonly priceDisplay: Locator;
  readonly currencyDisplay: Locator;
  /** Why the form refused the price (batch 8.2). */
  readonly priceError: Locator;
  /** The dialog's heading: the group's name in the setup and for a new group. */
  readonly title: Locator;
  /** "1 of 12", only in the setup (batch 8.7). */
  readonly counter: Locator;
  readonly skipButton: Locator;
  readonly participantsInput: Locator;
  /** Every start time that the editor shows. */
  readonly dayInputs: Locator;
  readonly addDayButton: Locator;
  /** The length as one line, until she presses Change. */
  readonly lengthLine: Locator;
  readonly changeLengthButton: Locator;
  readonly lengthInput: Locator;
  /** Why the form refused one of them. */
  readonly timesError: Locator;
  readonly participantsDisplay: Locator;
  readonly usualTimesDisplay: Locator;
  readonly usualMinutesDisplay: Locator;

  constructor(page: Page) {
    this.page = page;
    this.modal = page.locator("#groupModal");
    this.panel = page.locator("#groupModal .modal");
    this.groupNameInput = page.locator("#groupNameInput");
    this.groupPriceInput = page.locator("#groupPriceInput");
    this.groupCurrencySelect = page.locator("#groupCurrencyInput");
    this.saveButton = page.locator("#saveGroupBtn");
    this.cancelButton = page.locator("#cancelGroupBtn");
    this.editInfoButton = page.locator("#editGroupInfoBtn");
    this.deleteButton = page.locator("#deleteGroupBtn");
    this.editScheduleButton = page.locator("#editScheduleBtn");
    this.monthlySection = page.locator("#monthlySection");
    this.nameDisplay = page.locator("#groupNameDisplay");
    this.priceDisplay = page.locator("#groupPriceDisplay");
    this.currencyDisplay = page.locator("#groupCurrencyDisplay");
    this.priceError = page.locator("#groupPriceError");
    this.title = page.locator("#groupModalTitle");
    this.counter = page.locator("#groupSetupCounter");
    this.skipButton = this.panel.getByRole("button", { name: "Skip" });
    this.participantsInput = this.panel.getByLabel("How many people?");
    this.dayInputs = this.panel.getByLabel(/ starts at$/);
    this.addDayButton = this.panel.getByRole("button", { name: "Add a day" });
    this.lengthLine = page.locator("#groupLengthLine");
    this.changeLengthButton = this.panel.getByRole("button", {
      name: "Change the usual length",
    });
    this.lengthInput = this.panel.getByLabel("Usual length (minutes)");
    this.timesError = page.locator("#groupTimesError");
    this.participantsDisplay = page.locator("#groupParticipantsDisplay");
    this.usualTimesDisplay = page.locator("#groupUsualTimesDisplay");
    this.usualMinutesDisplay = page.locator("#groupUsualMinutesDisplay");
  }

  /** The start time of one weekday, by its full name. */
  dayInput(day: string): Locator {
    return this.panel.getByLabel(`${day} starts at`);
  }

  /** Shows a weekday that the editor does not show by itself. */
  async addDay(day: string) {
    await this.addDayButton.click();
    await this.panel.getByRole("button", { name: day, exact: true }).click();
  }

  /**
   * Opens the edit form and waits until it is safe to type into.
   *
   * The wait is not padding. `enterGroupInfoEdit` ends with
   * `setTimeout(() => groupNameInput.focus(), 0)`, so the app takes focus back a
   * tick after the form appears. Under load that tick can land inside a
   * `fill()` of another field: the value is set, but the field never ends up
   * focused, so it never blurs, so its `change` never fires — and
   * `updateDefaultPrice`, which is bound to that event, silently does not run.
   * It cost one failure in six full-suite repeats before this wait existed.
   *
   * Same shape as `PlannerPage.openAddGroupModal`, and for the same reason.
   */
  async enterEditMode() {
    await this.editInfoButton.click();
    await expect(this.groupNameInput).toBeFocused();
  }

  /**
   * The field order here is load-bearing, not stylistic. `groupPriceInput`'s
   * `onchange` calls `updateDefaultPrice()`, which re-renders the group info and
   * overwrites an unsaved name edit — that is DEF-009. Filling the name first
   * would therefore lose it and the tests would fail. Keep price first until
   * DEF-009 is fixed in plan batch 3.4a.
   */
  async fillGroupInfo({
    name,
    price,
    currency,
  }: {
    name: string;
    price: number;
    currency: string;
  }) {
    await this.groupPriceInput.fill(String(price));
    await this.groupNameInput.fill(name);
    await this.groupCurrencySelect.selectOption(currency);
  }

  async saveGroup() {
    await this.saveButton.click();
  }

  async cancelGroupEdit() {
    await this.cancelButton.click();
  }

  async deleteGroup() {
    await this.deleteButton.click();
  }

  async openScheduleEditor() {
    await this.editScheduleButton.click();
  }

  async displayedName() {
    return this.nameDisplay.textContent();
  }

  async displayedPrice() {
    return this.priceDisplay.textContent();
  }

  async displayedCurrency() {
    return this.currencyDisplay.textContent();
  }
}
