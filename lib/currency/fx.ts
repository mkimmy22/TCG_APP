/**
 * Currency conversion to MYR.
 *
 * SAMPLE_FX_RATES are fixed reference rates for development only. They are
 * not live. Replace with the `fx_rates` table populated by a scheduled job
 * (e.g. from Bank Negara Malaysia's published rates) before launch.
 */
export const SAMPLE_FX_RATES: Readonly<Record<string, number>> = {
  MYR: 1,
  USD: 4.2,
  EUR: 4.85,
  JPY: 0.028,
  SGD: 3.25,
};

export const SAMPLE_FX_AS_OF = "2026-12-01";

export class UnsupportedCurrencyError extends Error {
  constructor(currency: string) {
    super(`No FX rate for ${currency}`);
    this.name = "UnsupportedCurrencyError";
  }
}

export function toMyr(
  amount: number,
  currency: string,
  rates: Readonly<Record<string, number>> = SAMPLE_FX_RATES,
): number {
  const rate = rates[currency.toUpperCase()];
  if (rate === undefined) throw new UnsupportedCurrencyError(currency);
  return amount * rate;
}
