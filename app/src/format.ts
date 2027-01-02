/**
 * Currency formatting, matching the legacy app exactly.
 *
 * `en-US` is hardcoded there and hardcoded here on purpose: the output reaches
 * a parent in a payment message, and batch 1.11's golden test asserts it byte
 * for byte — including the non-breaking space `Intl` puts between the currency
 * code and the amount.
 */
export const formatCurrency = (amount: number, currency: string): string =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(
    amount,
  );

export const SUPPORTED_CURRENCIES = ["UAH", "PLN"] as const;

/**
 * What a select of currencies offers. A stored code that is not one of the two
 * stays in the list, so that the select shows what she holds.
 */
export const currencyChoices = (stored: string): readonly string[] =>
  (SUPPORTED_CURRENCIES as readonly string[]).includes(stored)
    ? SUPPORTED_CURRENCIES
    : [stored, ...SUPPORTED_CURRENCIES];

/**
 * An amount for the screen. It always starts with the three-letter code (the
 * owner, batch 10.1, call 8), also for an imported currency that has a sign:
 * "EUR 20.00". For UAH and PLN that is what `formatCurrency` gives.
 *
 * A stored code that `Intl` refuses is shown as text, so the page still opens
 * (DEF-045). The payment message keeps `formatCurrency`, which refuses to write
 * a message with such a code.
 */
export const showCurrency = (amount: number, currency: string): string => {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      currencyDisplay: "code",
    }).format(amount);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return `${currency}\u00a0${amount.toFixed(2)}`;
  }
};
