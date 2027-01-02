import { expect, type Locator, type Page } from "@playwright/test";
import { PlacesBar } from "./places-bar";

export class PlannerPage {
  readonly page: Page;
  readonly addGroupButton: Locator;
  readonly addFirstGroupButton: Locator;
  readonly backupIndicator: Locator;
  readonly undoImportButton: Locator;
  /** Owned by the form of a group; held here only to wait for it to take focus. */
  readonly groupNameInput: Locator;
  readonly emptyState: Locator;
  /** The page title. Held for layout checks — see visual-layout.spec.ts. */
  readonly pageTitle: Locator;

  constructor(page: Page) {
    this.page = page;
    this.addGroupButton = page.locator("#addGroupBtn");
    this.addFirstGroupButton = page.getByRole("button", {
      name: "Add your first group",
    });
    this.backupIndicator = page.locator("#backupIndicator");
    this.undoImportButton = page.locator("#undoImportBtn");
    this.groupNameInput = page.locator("#groupNameInput");
    // Located by its user-facing text, not the .empty-state styling class:
    // testing.md prefers role and text locators, and this keeps index.html
    // unchanged rather than expanding the frozen testid contract.
    this.emptyState = page.getByText("No groups yet");
    this.pageTitle = page.getByRole("heading", { level: 1 });
  }

  /** The row of a group on the page Groups. */
  groupRow(name: string) {
    return this.page.locator(`[data-group-name=${JSON.stringify(name)}]`);
  }

  /** The name in a row, which opens the page of the group. */
  groupNameButton(name: string) {
    return this.groupRow(name).getByRole("button", { name, exact: true });
  }

  /**
   * Presses Tab until the name of the group holds focus, then stops.
   *
   * Focus must arrive by Tab and never by `locator.focus()`: Chromium does not
   * match `:focus-visible` on programmatic focus, so a ring assertion after
   * `.focus()` would fail against a correct implementation.
   */
  async tabToGroup(name: string, limit = 16) {
    for (let step = 0; step < limit; step += 1) {
      await this.page.keyboard.press("Tab");
      if (
        await this.groupNameButton(name).evaluate(
          (el) => el === document.activeElement,
        )
      ) {
        return;
      }
    }
    throw new Error(
      `Tab never reached the group "${name}" within ${String(limit)} stops`,
    );
  }

  /** The accessible names of the first `limit` tab stops, in order. */
  async tabOrderNames(limit = 12) {
    const names: string[] = [];
    for (let step = 0; step < limit; step += 1) {
      await this.page.keyboard.press("Tab");
      const name = await this.page.evaluate(() => {
        const el = document.activeElement;
        if (el === null || el === document.body) return null;
        return el.textContent.trim();
      });
      if (name === null) break;
      names.push(name);
    }
    return names;
  }

  /** "each person, 4 lessons", for the month of the page. */
  groupRowLessonCount(name: string) {
    return this.groupRow(name).getByTestId("group-card-lesson-count");
  }

  /** Every action on groups starts on the page Groups (batch 10.3). */
  private async goToGroups() {
    await new PlacesBar(this.page).openGroups();
  }

  /** Opens **Add Group**, which is on the page Groups. */
  async openAddGroup() {
    await this.goToGroups();
    // A planner with no groups has one button for it, with other words.
    await this.addGroupButton.or(this.addFirstGroupButton).click();
    await expect(this.groupNameInput).toBeFocused();
  }

  async openGroup(name: string) {
    await this.goToGroups();
    await this.groupNameButton(name).click();
  }

  async undoImport() {
    await this.undoImportButton.click();
  }
}
