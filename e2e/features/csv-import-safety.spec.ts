import { promises as fs } from "fs";
import type { Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { plannerState } from "../ui/support/planner-state";
import { buildGroup } from "../ui/support/test-data";
import { BrowseTheWeb } from "../ui/screenplay/abilities/browse-the-web";
import {
  answerQuestion,
  backToPlanner,
} from "../ui/screenplay/tasks/account-tasks";
import { chooseCsv } from "../ui/screenplay/tasks/csv-tasks";
import type { Actor } from "../ui/screenplay/actor";
import { expectAccountKeeps } from "../ui/support/account-oracle";
import { serverGroupNames, tokenOf } from "../ui/support/server-state";

/**
 * Importing a CSV, and what it costs when the file is wrong.
 *
 * ISTQB technique: equivalence partitioning on the file. A file is either a
 * valid export, or rejected, or — the partition that matters — accepted while
 * being nonsense. The last one is where the data goes.
 *
 * Import always replaces. There is no merge, so every case here starts with
 * groups already present and asks what is left afterwards.
 *
 * Assertions read the account's copy rather than the cards, so they are in
 * **insertion** order. The alphabetical sort is a rendering step and does not
 * reach the stored array. A refused file is checked on the cards as well
 * (`expectAccountKeeps`): the save is debounced, so the server alone could
 * not show that a wrong write was on its way.
 */

const HEADER = "Name,Default Price,Currency,Month,Month Price,Dates";
const VALID_ROW = '"Imported","5","PLN","2026-07","5","2026-07-06"';

const existing = () =>
  plannerState({
    groups: [
      buildGroup({ name: "KeepMe", price: 10, currency: "UAH" }),
      buildGroup({ name: "AlsoKeep", price: 20, currency: "UAH" }),
    ],
  });

/** Writes `content` to a file and chooses it on Account. */
const chooseText = async (
  actor: Actor,
  outputPath: string,
  content: string,
) => {
  await fs.writeFile(outputPath, content, "utf-8");
  await actor.attemptsTo(chooseCsv(outputPath));
};

/**
 * The same for a file that the app refuses. Gives the words of the browser's
 * message, and leaves her on the planner. The message is the signal to wait
 * for: the file is read in a task of its own.
 */
const refusalOf = async (
  actor: Actor,
  page: Page,
  outputPath: string,
  content: string,
): Promise<string> => {
  const told = page.waitForEvent("dialog");
  const chosen = chooseText(actor, outputPath, content);
  const alert = await told;
  const words = alert.message();
  expect(alert.type()).toBe("alert");
  await alert.accept();
  await chosen;
  await actor.attemptsTo(backToPlanner());
  return words;
};

const REJECTED = [
  { label: "an empty file", content: "" },
  { label: "a file with the wrong header", content: "Foo,Bar\r\n1,2" },
  { label: "text that is not CSV at all", content: "just some prose" },
  {
    label: "a row with an unbalanced quote",
    content: `${HEADER}\r\nAb"cd,5,UAH,2026-07,5,2026-07-06`,
  },
  // DEF-020, both shapes a spreadsheet writes. These used to be *accepted*:
  // `Number("250,50")` is NaN, and the fallback turned it into 0, so the file
  // replaced every group and the next payment message asked a parent for
  // nothing. They belong in this list because refusing is the fix — and
  // because the assertion that comes with it, that the existing data survives,
  // is the half that actually mattered.
  {
    label: "a price written with a decimal comma",
    content: `${HEADER}\r\n"Kids","250,50","UAH","","",""`,
  },
  {
    label: "a price written with a thousands separator",
    content: `${HEADER}\r\n"Kids","1 200","UAH","2026-07","300","2026-07-06"`,
  },
];

for (const bad of REJECTED) {
  const rejectTest = configureTest({ serverState: existing() });

  rejectTest.describe("CSV import — equivalence partitioning", () => {
    rejectTest(
      `Importing ${bad.label} is refused and keeps the existing data`,
      async ({ actor, page, request, sessionToken }, testInfo) => {
        const refusal = await refusalOf(
          actor,
          page,
          testInfo.outputPath("bad.csv"),
          bad.content,
        );

        expect(refusal).toContain("Unable to load CSV:");
        await expectAccountKeeps(page, request, tokenOf(sessionToken), [
          "KeepMe",
          "AlsoKeep",
        ]);
      },
    );
  });
}

const unreadablePrice = configureTest({
  serverState: existing(),
});

unreadablePrice.describe("CSV import — equivalence partitioning", () => {
  unreadablePrice(
    "A refused price says which cell it is and what a price looks like",
    async ({ actor, page }, testInfo) => {
      // "Unable to load CSV" alone leaves the teacher opening a spreadsheet and
      // hunting. The row number is the one she can see in her own editor, and
      // the example is the difference between knowing something is wrong and
      // knowing what to change.
      const message = await refusalOf(
        actor,
        page,
        testInfo.outputPath("comma-price.csv"),
        `${HEADER}\r\n"Kids","300","UAH","2026-07","250,50","2026-07-06"`,
      );

      expect(message).toContain("Row 2");
      expect(message).toContain("Month Price");
      expect(message).toContain("250,50");
      expect(message).toContain("250.50");
    },
  );
});

const validImport = configureTest({ serverState: existing() });

validImport.describe("CSV import — equivalence partitioning", () => {
  validImport(
    "A valid file replaces everything that was there, once confirmed",
    async ({ actor, request, sessionToken }, testInfo) => {
      await chooseText(
        actor,
        testInfo.outputPath("ok.csv"),
        `${HEADER}\r\n${VALID_ROW}`,
      );

      // Before batch 3.4b nothing was asked at all: the file picker was the
      // only step between a mis-click and losing every group (DEF-004). Now the
      // replacement happens, but only after the question. This is the "yes"
      // branch of the pair.
      await actor.attemptsTo(answerQuestion("Replace my planner"));
      // Polled: the save to her account leaves after the answer.
      await expect
        .poll(() => serverGroupNames(request, tokenOf(sessionToken)))
        .toEqual(["Imported"]);
    },
  );
});

const confirmBeforeReplace = configureTest({
  serverState: existing(),
});

confirmBeforeReplace.describe("CSV import — equivalence partitioning", () => {
  confirmBeforeReplace(
    "The question names everything that a CSV does not hold",
    async ({ actor }, testInfo) => {
      confirmBeforeReplace.fixme(
        true,
        "DEF-075: usual times and the usual length are not named",
      );
      await chooseText(
        actor,
        testInfo.outputPath("named.csv"),
        `${HEADER}\r\n${VALID_ROW}`,
      );
      const { question } = actor.abilityTo(BrowseTheWeb).accountPage;
      await expect(question).toContainText("number of people");
      await expect(question).toContainText("usual times");
      await expect(question).toContainText("usual length");
    },
  );

  confirmBeforeReplace(
    "Importing over existing data asks first",
    async ({ actor, page, request, sessionToken }, testInfo) => {
      await chooseText(
        actor,
        testInfo.outputPath("ok.csv"),
        `${HEADER}\r\n${VALID_ROW}`,
      );

      // Before batch 3.4b nothing was asked at all and the replacement was
      // immediate: the file picker was the only step between a mis-click and
      // losing every group (DEF-004).
      await expect(
        actor.abilityTo(BrowseTheWeb).accountPage.question,
      ).toHaveAccessibleName("Replace your planner with this CSV file?");
      await actor.attemptsTo(
        answerQuestion("Keep my planner"),
        backToPlanner(),
      );

      // And dismissing keeps them. The absence of a write has no event to wait
      // for, so the screen is the oracle and the server confirms.
      await expectAccountKeeps(page, request, tokenOf(sessionToken), [
        "KeepMe",
        "AlsoKeep",
      ]);
    },
  );
});

const balancedQuote = configureTest({
  serverState: existing(),
});

balancedQuote.describe("CSV import — equivalence partitioning", () => {
  balancedQuote(
    "A mis-quoted field is refused rather than silently accepted",
    async ({ actor, page, request, sessionToken }, testInfo) => {
      const refusal = await refusalOf(
        actor,
        page,
        testInfo.outputPath("evil.csv"),
        // Four quotes, so the parser's "unmatched quote" check is satisfied,
        // but the field is still nonsense.
        `${HEADER}\r\n"a"b"c",5,UAH,2026-07,5,2026-07-06`,
      );

      // Then the file is rejected and the data survives.
      //
      // Today: no dialog, and both groups are replaced by a single group named
      // `abc`. This is the worst defect in the registry — it is silent, it is
      // total, and the only copy of the data is the one it just overwrote. The
      // parser rejects a quote left open at end of file and nothing else.
      // Fixed in plan batch 3.4b.
      expect(refusal).toContain("Unable to load CSV:");
      await expectAccountKeeps(page, request, tokenOf(sessionToken), [
        "KeepMe",
        "AlsoKeep",
      ]);
    },
  );
});
