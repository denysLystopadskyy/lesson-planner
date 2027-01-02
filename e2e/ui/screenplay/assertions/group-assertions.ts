import { expect } from "@playwright/test";
import { formatCurrency } from "../../support/formatters";
import { BrowseTheWeb } from "../abilities/browse-the-web";
import type { Assertion } from "../actor";

export const groupRowVisible =
  (name: string): Assertion =>
  async (actor) => {
    const web = actor.abilityTo(BrowseTheWeb);
    await expect(
      web.planner.groupRow(name),
      "the row of the group should be visible",
    ).toBeVisible();
  };

export const groupInfoUpdated =
  ({
    name,
    price,
    currency,
  }: {
    name: string;
    price: number;
    currency: string;
  }): Assertion =>
  async (actor) => {
    const web = actor.abilityTo(BrowseTheWeb);
    await expect(
      web.groupPage.title,
      "updated group name should be visible",
    ).toHaveText(name);
    await expect(
      web.groupPage.priceDisplay,
      "updated group price and currency should be visible",
    ).toHaveText(formatCurrency(price, currency));
  };
