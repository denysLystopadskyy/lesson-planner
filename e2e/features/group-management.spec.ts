import { faker } from "@faker-js/faker";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { buildGroup, pickCurrency } from "../ui/support/test-data";
import { expectAriaSnapshot } from "../ui/support/aria-snapshot";
import {
  addGroup,
  editGroupInfo,
  openGroup,
} from "../ui/screenplay/tasks/group-tasks";
import { openCalendar, openGroups } from "../ui/screenplay/tasks/place-tasks";
import { groupRowLessonCount } from "../ui/screenplay/questions/group-questions";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import {
  groupRowVisible,
  groupInfoUpdated,
} from "../ui/screenplay/assertions/group-assertions";
import { emptyStateVisible } from "../ui/screenplay/assertions/planner-assertions";

/**
 * ISTQB technique: state transition testing.
 *
 * A group moves through absent -> created -> edited -> deleted, and the planner
 * moves between the empty state and a populated list. Each test drives one
 * transition and asserts the state it lands in.
 *
 * Test data is generated at module scope after an explicit `faker.seed(...)`,
 * so it is identical on every run and on every worker. In-test faker calls are
 * reseeded per test from the title plus the worker index, so they vary by
 * worker — fine for values nothing asserts against a fixed expectation.
 */

const addGroupSeed = 1201;
faker.seed(addGroupSeed);
const addGroupData = {
  name: faker.company.name(),
  price: faker.number.int({ min: 50, max: 1200 }),
  currency: pickCurrency(),
};
const addGroupTest = configureTest();

addGroupTest.describe("Group management — state transition testing", () => {
  addGroupTest("A new group starts with no lessons", async ({ actor }) => {
    // Given an empty planner
    // When the user adds a group
    await addGroupTest.step("add a group", async () => {
      await actor.attemptsTo(
        addGroup({
          name: addGroupData.name,
          price: addGroupData.price,
          currency: addGroupData.currency,
        }),
      );
    });

    // Then its row appears on the page Groups, with no lessons yet.
    await actor.attemptsTo(openGroups());
    await expect(
      actor.abilityTo(BrowseTheWeb).planner.groupRow(addGroupData.name),
    ).toContainText("No lessons yet");
    await expect(
      await actor.asks(groupRowLessonCount(addGroupData.name)),
    ).toHaveText("in June");
  });
});

const editGroupSeed = 2202;
faker.seed(editGroupSeed);
const editGroupExisting = buildGroup();
const editGroupTest = configureTest({
  serverState: plannerState({
    groups: [editGroupExisting],
  }),
});

editGroupTest.describe("Group editing — state transition testing", () => {
  editGroupTest(
    "Editing name, price and currency updates both the page of the group and its row",
    async ({ actor }) => {
      // Given an existing group, opened
      await actor.attemptsTo(openGroup(editGroupExisting.name));

      // The structure of the page is checked once, as an accessibility smoke check.
      // The assertions that carry the meaning of this test come after it.
      //
      // The heading `/[A-Za-z]+ \d{4}/` matches the month row the app
      // always renders for the current month. It is month- and year-agnostic on
      // purpose: the seeded group has no lessons, so exactly one row renders and
      // this stays true across any month or year boundary without clock control.
      const section = actor.abilityTo(BrowseTheWeb).groupPage.section;
      await expectAriaSnapshot(
        section,
        `
- button "All groups"
- heading "${editGroupExisting.name}" [level=2]
- button "Edit group details"
- term: Default Price
- definition
- term: Participants
- definition: Not entered yet
- term: Usual times
- definition
- term: Usual length
- definition: 90 minutes
- region "Months":
  - heading "Months" [level=3]
  - button "Edit Schedule"
  - list:
    - listitem:
      - heading /[A-Za-z]+ \\d{4}/ [level=4]
      - paragraph: /Per lesson:\\s.*/
      - paragraph:
        - strong
        - text: each person, 0 lessons
- button "Delete Group"
`,
      );

      const updatedName = faker.company.name();
      const updatedPrice = faker.number.int({ min: 100, max: 1500 });
      const updatedCurrency = pickCurrency();

      // When all three fields change and are saved
      await actor.attemptsTo(
        editGroupInfo({
          name: updatedName,
          price: updatedPrice,
          currency: updatedCurrency,
        }),
      );

      // Then the page shows the new values
      await actor.verifies(
        groupInfoUpdated({
          name: updatedName,
          price: updatedPrice,
          currency: updatedCurrency,
        }),
      );

      // And the card behind it follows the rename.
      await actor.attemptsTo(openCalendar());
      await actor.abilityTo(BrowseTheWeb).places.openGroups();
      await actor.verifies(groupRowVisible(updatedName));
    },
  );
});

const deleteGroupSeed = 3303;
faker.seed(deleteGroupSeed);
const deleteGroupExisting = buildGroup();
const deleteGroupTest = configureTest({
  serverState: plannerState({
    groups: [deleteGroupExisting],
  }),
});

deleteGroupTest.describe("Group deletion — state transition testing", () => {
  deleteGroupTest(
    "Deleting the only group returns the planner to its empty state",
    async ({ actor }) => {
      // Given the only group, opened
      await actor.attemptsTo(openGroup(deleteGroupExisting.name));

      // When the user deletes it, the question names the group, so it cannot be
      // answered blind,
      const { groupPage, accountPage } = actor.abilityTo(BrowseTheWeb);
      await groupPage.deleteGroup();
      await expect(accountPage.question).toContainText(
        deleteGroupExisting.name,
      );
      // and she says yes.
      await accountPage.answer("Delete group");

      // Then the planner is empty again.
      await actor.verifies(
        emptyStateVisible("empty state should be visible after delete"),
      );
    },
  );
});
