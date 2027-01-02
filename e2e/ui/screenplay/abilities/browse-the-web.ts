import type { Page } from "@playwright/test";
import { AccountPage } from "../../pages/account-page";
import { PlannerPage } from "../../pages/planner-page";
import { GroupSetup } from "../../pages/group-setup";
import { GroupPage } from "../../pages/group-page";
import { GroupsPage } from "../../pages/groups-page";
import { PlacesBar } from "../../pages/places-bar";
import { CalendarEditor } from "../../pages/calendar-editor";
import { CalendarPage } from "../../pages/calendar-page";
import { MonthlyOverrides } from "../../pages/monthly-overrides";
import { ReviewModal } from "../../pages/review-modal";
import { WeekView } from "../../pages/week-view";

export class BrowseTheWeb {
  readonly page: Page;
  readonly planner: PlannerPage;
  readonly places: PlacesBar;
  readonly groupsPage: GroupsPage;
  readonly groupPage: GroupPage;
  readonly calendarEditor: CalendarEditor;
  readonly monthlyOverrides: MonthlyOverrides;
  readonly reviewModal: ReviewModal;
  readonly weekView: WeekView;
  readonly calendarPage: CalendarPage;
  readonly accountPage: AccountPage;
  readonly groupSetup: GroupSetup;

  constructor(page: Page) {
    this.page = page;
    this.planner = new PlannerPage(page);
    this.places = new PlacesBar(page);
    this.groupsPage = new GroupsPage(page);
    this.groupPage = new GroupPage(page);
    this.calendarEditor = new CalendarEditor(page);
    this.monthlyOverrides = new MonthlyOverrides(page);
    this.reviewModal = new ReviewModal(page);
    this.weekView = new WeekView(page);
    this.calendarPage = new CalendarPage(page);
    this.accountPage = new AccountPage(page);
    this.groupSetup = new GroupSetup(page);
  }

  static using(page: Page) {
    return new BrowseTheWeb(page);
  }
}
