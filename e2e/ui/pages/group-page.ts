import { expect, type Locator, type Page } from "@playwright/test";

export class GroupPage {
  readonly page: Page;
  /**
   * The page of a group, and each page that changes one: the form, the lesson
   * dates, a new group and the round of the setup. Until batch 10.3 all of them
   * were steps of one dialog.
   */
  readonly section: Locator;
  /** "All groups", on the page of a group only. */
  readonly allGroupsButton: Locator;
  readonly groupNameInput: Locator;
  readonly groupPriceInput: Locator;
  readonly groupCurrencySelect: Locator;
  readonly saveButton: Locator;
  readonly cancelButton: Locator;
  readonly editInfoButton: Locator;
  readonly deleteButton: Locator;
  readonly editScheduleButton: Locator;
  readonly monthlySection: Locator;
  readonly priceDisplay: Locator;
  /** Why the form refused the price (batch 8.2). */
  readonly priceError: Locator;
  /** The name of the group, or "Add Group". */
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
    this.section = page.locator("#groupPage");
    this.allGroupsButton = this.section.getByRole("button", {
      name: "All groups",
    });
    this.groupNameInput = page.locator("#groupNameInput");
    this.groupPriceInput = page.locator("#groupPriceInput");
    this.groupCurrencySelect = page.locator("#groupCurrencyInput");
    this.saveButton = page.locator("#saveGroupBtn");
    this.cancelButton = page.locator("#cancelGroupBtn");
    this.editInfoButton = page.locator("#editGroupInfoBtn");
    this.deleteButton = page.locator("#deleteGroupBtn");
    this.editScheduleButton = page.locator("#editScheduleBtn");
    this.monthlySection = page.locator("#monthlySection");
    this.priceDisplay = page.locator("#groupPriceDisplay");
    this.priceError = page.locator("#groupPriceError");
    this.title = page.locator("#groupPageTitle");
    this.counter = page.locator("#groupSetupCounter");
    this.skipButton = this.section.getByRole("button", { name: "Skip" });
    this.participantsInput = this.section.getByLabel("How many people?");
    this.dayInputs = this.section.getByLabel(/ starts at$/);
    this.addDayButton = this.section.getByRole("button", { name: "Add a day" });
    this.lengthLine = page.locator("#groupLengthLine");
    this.changeLengthButton = this.section.getByRole("button", {
      name: "Change the usual length",
    });
    this.lengthInput = this.section.getByLabel("Usual length (minutes)");
    this.timesError = page.locator("#groupTimesError");
    this.participantsDisplay = page.locator("#groupParticipantsDisplay");
    this.usualTimesDisplay = page.locator("#groupUsualTimesDisplay");
    this.usualMinutesDisplay = page.locator("#groupUsualMinutesDisplay");
  }

  /** The start time of one weekday, by its full name. */
  dayInput(day: string): Locator {
    return this.section.getByLabel(`${day} starts at`);
  }

  /** Shows a weekday that the editor does not show by itself. */
  async addDay(day: string) {
    await this.addDayButton.click();
    await this.section.getByRole("button", { name: day, exact: true }).click();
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
   * Same shape as `PlannerPage.openAddGroup`, and for the same reason.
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
}
