import { expect, type Locator, type Page } from "@playwright/test";

/** One lesson as it is drawn: the date it stands on, and its name. */
export type DrawnLesson = [date: string, name: string];

/**
 * The page Calendar (batch 10.4): the period, the money, and the lessons of a
 * day, a week or a month. On a wide screen the calendar library draws them; on
 * a phone the week is a list and the month a small grid.
 */
export class CalendarPage {
  readonly page: Page;
  readonly section: Locator;
  /** "15–21 Jun 2026". */
  readonly title: Locator;
  /** What a screen reader hears when another period is shown. */
  readonly announcement: Locator;
  readonly previousButton: Locator;
  readonly nextButton: Locator;
  readonly todayButton: Locator;
  readonly addLessonButton: Locator;
  readonly money: Locator;
  readonly amounts: Locator;
  /** Every lesson on the page, in the order of the page. */
  readonly lessons: Locator;
  /** The days of the week on a phone. */
  readonly weekList: Locator;
  /** The month on a phone. */
  readonly monthGrid: Locator;
  /** The days, weeks and months that the calendar library draws. */
  readonly grid: Locator;
  /** The start time of one lesson, in the panel of that lesson. */
  readonly timeForm: Locator;
  readonly timeInput: Locator;
  readonly timeRefusal: Locator;
  readonly saveTimeButton: Locator;
  readonly cancelTimeButton: Locator;
  readonly changeTimeButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.section = page.locator("#calendarPage");
    this.title = page.getByTestId("period-title");
    this.announcement = this.section
      .getByRole("status")
      .and(page.locator(".sr-only"));
    this.previousButton = this.section.getByRole("button", {
      name: /^Previous (day|week|month)$/,
    });
    this.nextButton = this.section.getByRole("button", {
      name: /^Next (day|week|month)$/,
    });
    this.todayButton = this.section.getByRole("button", {
      name: "Today",
      exact: true,
    });
    this.addLessonButton = this.section.getByRole("button", {
      name: "Add lesson",
    });
    this.money = this.section.getByRole("region", { name: /^Money, / });
    this.amounts = this.money.getByTestId("money-amount");
    this.lessons = this.section
      .getByRole("button")
      .filter({ has: page.getByTestId("calendar-lesson") });
    this.weekList = this.section.getByRole("list", { name: "Days" });
    this.monthGrid = this.section.getByRole("table", { name: "Month" });
    this.grid = this.section
      .getByRole("table")
      .filter({ has: page.getByRole("columnheader") });
    this.timeInput = page.getByLabel("Start time", { exact: true });
    this.timeForm = page.locator("form").filter({ has: this.timeInput });
    this.timeRefusal = this.timeForm.getByRole("alert");
    this.saveTimeButton = this.timeForm.getByRole("button", { name: "Save" });
    this.cancelTimeButton = this.timeForm.getByRole("button", {
      name: "Cancel",
    });
    this.changeTimeButton = page.getByRole("button", {
      name: "Change the start time",
    });
  }

  /** Day, Week or Month: a radio of the view switch. */
  view(name: "Day" | "Week" | "Month"): Locator {
    return this.section.getByRole("radio", { name, exact: true });
  }

  async showView(name: "Day" | "Week" | "Month") {
    // The radio is drawn by its label, which takes the press.
    await this.section
      .getByRole("radiogroup", { name: "View" })
      .getByText(name, { exact: true })
      .click();
  }

  /** A lesson by its group and time: "Alpha, 17:00". */
  lesson(name: string): Locator {
    return this.lessons.filter({ hasText: name });
  }

  /** The lesson of a group on a day: "Alpha", "2026-06-17". */
  lessonOn(group: string, date: string): Locator {
    return this.section
      .locator(`[data-date="${date}"]`)
      .getByRole("button")
      .filter({ has: this.page.getByTestId("calendar-lesson") })
      .filter({ hasText: `${group}, ` });
  }

  /**
   * What opens from the calendar: a panel at the side of a wide screen, and a
   * sheet from below on a phone.
   */
  panel(name: string | RegExp): Locator {
    return this.page
      .getByRole("dialog", { name })
      .or(this.section.getByRole("complementary", { name }));
  }

  /** A sheet takes no press in its first half second (batch 10.4). */
  async settled() {
    await expect(this.page.locator("[data-too-early]")).toHaveCount(0);
  }

  /** The bar with **Undo**: what she did, and the way back. */
  get undoBar(): Locator {
    return this.page.locator("#undoBar");
  }

  get undoButton(): Locator {
    return this.undoBar.getByRole("button", { name: "Undo", exact: true });
  }

  /** Opens **Add lesson** and fills it. An empty text leaves a field alone. */
  async fillNewLesson({ group = "", day = "" }) {
    const panel = this.panel("Add lesson");
    await expect(panel).toBeVisible();
    await this.settled();
    if (group !== "") await panel.getByLabel("Group").selectOption(group);
    if (day !== "") await panel.getByLabel("Day").fill(day);
  }

  /**
   * Every lesson with the day that it stands on, read from the page and not
   * from the app's own data: the cell of the library, or the day of our lists.
   */
  async drawn(): Promise<DrawnLesson[]> {
    return this.lessons.evaluateAll((lessons) =>
      lessons.map((lesson): [string, string] => [
        lesson.closest<HTMLElement>("[data-date]")?.dataset["date"] ?? "",
        lesson.querySelector(".sr-only")?.textContent ?? "",
      ]),
    );
  }

  /** The day that the calendar marks as today, or "" when it is not shown. */
  async today(): Promise<string> {
    return this.section.evaluate(
      (section) =>
        section.querySelector<HTMLElement>('[data-date][aria-current="date"]')
          ?.dataset["date"] ?? "",
    );
  }

  /** The days that the calendar shows, in their order. */
  async days(): Promise<string[]> {
    return this.section.evaluate((section) => [
      ...new Set(
        [...section.querySelectorAll<HTMLElement>("[data-date]")].map(
          (day) => day.dataset["date"] ?? "",
        ),
      ),
    ]);
  }
}
