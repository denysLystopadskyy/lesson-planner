import { expect } from "@playwright/test";
import { BrowseTheWeb } from "../abilities/browse-the-web";
import type { Assertion } from "../actor";

export const noPaymentMessageToCopy =
  (monthKey: string): Assertion =>
  async (actor) => {
    const web = actor.abilityTo(BrowseTheWeb);
    // The month has a row, and the row has no button for a message.
    await expect(web.monthlyOverrides.rowByMonthKey(monthKey)).toBeVisible();
    await expect(
      web.monthlyOverrides.copyButton(monthKey),
      "a month with no lessons has no payment message",
    ).toHaveCount(0);
  };
