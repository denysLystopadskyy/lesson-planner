import type { APIRequestContext, Page } from "@playwright/test";
import { configureTest, expect } from "../ui/fixtures/test";
import { buildGroup, type Group } from "../ui/support/test-data";
import { seedStored, tokenOf } from "../ui/support/server-state";

/**
 * A stored value that breaks a limit, at the move (batch 8.6b; batch 8.2
 * wrote the first version of this spec, risk R15).
 *
 * Until the switch, her planner could hold a value written before the limits
 * existed, and she could work around it (batch 8.2: seven scenarios). **The
 * move refuses such a value** (`refusalsOf` in `shared/planner/convert.ts`):
 * the tables cannot hold it. So since batch 8.6b the scenario is "the move
 * fails and says so": the old documents stay as they are, she sees "Your
 * planner could not be opened in the new version. Nothing was changed.", and
 * she can download a backup of the old documents. On production the count of
 * such values is read on release day before the switch
 * (`db/runbooks/count-limit-breaks.sql`, all six rows 0).
 *
 * ISTQB technique: equivalence partitioning, one case for each kind of value
 * that batch 8.2 seeded (a price, a currency, a date stored twice).
 */

/** Two groups, one of them holding `bad`. Names are made up. */
const stored = (bad: Partial<Group>): Group[] => [
  {
    ...buildGroup({ name: "Kunze", price: 100, currency: "UAH", dates: [] }),
    ...bad,
  },
  buildGroup({ name: "Fine", price: 100, currency: "UAH", dates: [] }),
];

const auth = (token: string) => ({ authorization: `Bearer ${token}` });

/**
 * Puts `groups` into an account that has not moved, as they are, and loads
 * the page again. The fixture's first page load moved the empty account, so
 * its planner is deleted first (`DELETE /api/planner`).
 */
const openWithStored = async (
  page: Page,
  request: APIRequestContext,
  token: string,
  groups: Group[],
): Promise<void> => {
  const deleted = await request.delete("/api/planner", {
    headers: auth(token),
  });
  expect(deleted.ok()).toBe(true);
  await seedStored(request, token, "data", groups);
  await seedStored(request, token, "settings", { defaultCurrency: "UAH" });
  await page.reload();
};

const cases: [string, Partial<Group>][] = [
  ["a negative price", { price: -5 }],
  ["a currency that is not a code", { currency: "zł" }],
  ["a date stored twice", { dates: ["2026-06-01", "2026-06-01"] }],
];

const failedMove = configureTest();

failedMove.describe(
  "A stored value that breaks a limit makes the move fail — equivalence partitioning",
  () => {
    for (const [title, bad] of cases) {
      failedMove(
        `With ${title}: nothing was changed, and the backup holds the old planner`,
        async ({ page, request, sessionToken }) => {
          const token = tokenOf(sessionToken);
          const groups = stored(bad);
          await openWithStored(page, request, token, groups);

          // Then she is told, and has no planner to edit,
          await expect(page.getByRole("alert")).toContainText(
            "Your planner could not be opened in the new version. Nothing was changed.",
          );
          await expect(
            page.getByRole("navigation", { name: "Places" }),
          ).toHaveCount(0);

          // and the account has not moved: the old documents are as they were.
          const documents = await request.get("/api/documents", {
            headers: auth(token),
          });
          expect(documents.status()).toBe(200);
          const { documents: body } = (await documents.json()) as {
            documents: { data: { body: unknown } | null };
          };
          expect(body.data?.body).toEqual(groups);

          // and the backup holds her groups as they are stored.
          const download = page.waitForEvent("download");
          await page.getByRole("button", { name: "Download a backup" }).click();
          const stream = await (await download).createReadStream();
          const chunks: Buffer[] = [];
          for await (const chunk of stream) chunks.push(chunk as Buffer);
          const backup = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
            data: { groupLessonPlannerData: { name: string }[] };
          };
          expect(
            backup.data.groupLessonPlannerData.map((group) => group.name),
          ).toEqual(["Kunze", "Fine"]);
        },
      );
    }
  },
);

failedMove.describe(
  "A planner the old app cannot read — equivalence partitioning",
  () => {
    // Scoped review 1 of 8.6b, finding 8: the screen of a failed move says
    // when the file holds the documents as stored, not a backup.
    failedMove(
      "The file holds the planner as stored, and the screen says so",
      async ({ page, request, sessionToken }) => {
        const token = tokenOf(sessionToken);
        const deleted = await request.delete("/api/planner", {
          headers: auth(token),
        });
        expect(deleted.ok()).toBe(true);
        await seedStored(request, token, "data", { not: "a list" });
        await page.reload();

        await expect(page.getByRole("alert")).toContainText(
          "Your planner could not be opened in the new version.",
        );
        const download = page.waitForEvent("download");
        await page.getByRole("button", { name: "Download a backup" }).click();
        const file = await download;
        expect(file.suggestedFilename()).toMatch(
          /^lesson-planner-stored-documents-/,
        );
        const stream = await file.createReadStream();
        const chunks: Buffer[] = [];
        for await (const chunk of stream) chunks.push(chunk as Buffer);
        const contents = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
          documents: { data: unknown };
        };
        expect(contents.documents.data).toEqual({ not: "a list" });
        await expect(page.getByRole("alert")).toContainText(
          "The file holds your planner exactly as it was stored.",
        );
      },
    );
  },
);
