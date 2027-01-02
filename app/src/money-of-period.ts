import { amountsOf, periodOf } from "../../shared/planner/amounts.ts";
import type { Id } from "../../shared/planner/types";
import { showCurrency } from "./format";
import { inListOrder } from "./group-order";
import { periodName, type Shown } from "./period";
import type { PlannerItems } from "./planner-sync";

/**
 * The money of the period on screen, in words (batch 10.4). Which lesson counts
 * and for how much is `amountsOf`. Until batch 8.8b there is one figure, "If
 * every lesson is given", because no screen can say that a lesson was given.
 */
export type MoneyOfPeriod = {
  /** "Money, 15–21 Jun", and ", 3 of 4 groups" when she hides one. */
  title: string;
  /** One line for each currency, hers first. */
  amounts: string[];
  /** The groups whose lessons are in no amount, or `null`. */
  withoutNumber: { text: string; why: string; groups: Id[] } | null;
};

export const moneyOfPeriod = (
  {
    groups,
    lessons,
    settings: { defaultCurrency },
  }: Pick<PlannerItems, "groups" | "lessons" | "settings">,
  hidden: ReadonlySet<Id>,
  shown: Shown,
): MoneyOfPeriod => {
  const visible = groups.filter((group) => !hidden.has(group.id));
  const { byCurrency, groupsWithoutNumber } = amountsOf(
    { groups: visible, lessons },
    periodOf(shown.kind, shown.date),
  );
  const unknown = inListOrder(
    visible.filter((group) => groupsWithoutNumber.includes(group.id)),
  );
  const codes = Object.keys(byCurrency).sort(
    (a, b) =>
      Number(b === defaultCurrency) - Number(a === defaultCurrency) ||
      a.localeCompare(b),
  );
  const amounts = codes.map((code) =>
    showCurrency((byCurrency[code]?.ifAllGivenMinor ?? 0) / 100, code),
  );
  const [first] = unknown;
  return {
    title: `Money, ${periodName(shown)}${
      visible.length === groups.length
        ? ""
        : `, ${String(visible.length)} of ${String(groups.length)} groups`
    }`,
    // No lesson is 0. Only lessons of unknown value are words, never 0.
    amounts:
      amounts.length === 0 && first === undefined
        ? [showCurrency(0, defaultCurrency)]
        : amounts,
    withoutNumber:
      first === undefined
        ? null
        : {
            text:
              unknown.length === 1
                ? `${first.name} has no number of people`
                : `${String(unknown.length)} groups have no number of people`,
            why:
              unknown.length === 1
                ? ", so it is not in this amount"
                : ", so they are not in this amount",
            groups: unknown.map((group) => group.id),
          },
  };
};
