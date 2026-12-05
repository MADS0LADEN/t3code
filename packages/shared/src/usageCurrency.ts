/**
 * Usage is priced in USD; every other currency is a display-time conversion at reference rates.
 * Pure and clock-free so the same arithmetic serves the web app and the server.
 */

/** The currency every cost is priced in, and the fallback whenever a rate is missing. */
export const USAGE_BASE_CURRENCY = "USD";

/** Every currency the rate provider (frankfurter.dev, ECB reference rates) publishes, plus USD. */
const USAGE_CURRENCY_CODES = [
  "AUD",
  "BRL",
  "CAD",
  "CHF",
  "CNY",
  "CZK",
  "DKK",
  "EUR",
  "GBP",
  "HKD",
  "HUF",
  "IDR",
  "ILS",
  "INR",
  "ISK",
  "JPY",
  "KRW",
  "MXN",
  "MYR",
  "NOK",
  "NZD",
  "PHP",
  "PLN",
  "RON",
  "SEK",
  "SGD",
  "THB",
  "TRY",
  "USD",
  "ZAR",
] as const;

export type UsageCurrencyCode = (typeof USAGE_CURRENCY_CODES)[number];

// USD and DKK lead the picker; everything else follows alphabetically.
const PINNED_CODES: readonly UsageCurrencyCode[] = ["USD", "DKK"];

export const USAGE_CURRENCIES: readonly UsageCurrencyCode[] = [
  ...PINNED_CODES,
  ...USAGE_CURRENCY_CODES.filter((code) => !PINNED_CODES.includes(code)),
];

const CODES: ReadonlySet<string> = new Set(USAGE_CURRENCIES);

export function isUsageCurrencyCode(value: unknown): value is UsageCurrencyCode {
  return typeof value === "string" && CODES.has(value);
}

/**
 * One value for the whole rate load: `idle` before a fetch, then `loading` until it settles as
 * either `ready` with usable rates or `error`. Later statuses never coexist with earlier ones.
 */
export type UsageExchangeRateState =
  | { readonly status: "idle" }
  | { readonly status: "loading" }
  | {
      readonly status: "ready";
      /** The publication date of the rates, as reported by the rate provider. */
      readonly asOf: string;
      /** When this client fetched them, in epoch milliseconds. */
      readonly fetchedAt: number;
      readonly rates: Readonly<Record<string, number>>;
    }
  | { readonly status: "error" };

export type UsageExchangeRateStatus = UsageExchangeRateState["status"];

export interface UsageCurrencyDisplay {
  /** What the user picked. */
  readonly selected: UsageCurrencyCode;
  /** What is actually shown: USD while the picked currency has no rate. */
  readonly code: UsageCurrencyCode;
  /** USD → `code` multiplier. */
  readonly rate: number;
  /** The publication date of the rates in use, when they came from the provider. */
  readonly asOf: string | null;
}

/**
 * Resolves the picker selection into what the page can show. A missing, non-finite or
 * non-positive rate falls back to USD rather than mislabelling dollars.
 */
export function resolveUsageCurrency(
  selected: UsageCurrencyCode,
  exchangeRates: UsageExchangeRateState,
): UsageCurrencyDisplay {
  if (selected === USAGE_BASE_CURRENCY || exchangeRates.status !== "ready") {
    return { selected, code: USAGE_BASE_CURRENCY, rate: 1, asOf: null };
  }
  const rate = exchangeRates.rates[selected];
  if (rate === undefined || !Number.isFinite(rate) || rate <= 0) {
    return { selected, code: USAGE_BASE_CURRENCY, rate: 1, asOf: null };
  }
  return { selected, code: selected, rate, asOf: exchangeRates.asOf };
}

export function convertUsd(valueUsd: number, display: Pick<UsageCurrencyDisplay, "rate">): number {
  return valueUsd * display.rate;
}

const moneyFormatters = new Map<string, Intl.NumberFormat>();

/**
 * Formats an amount already expressed in `currency` (an ISO 4217 code) in the given locale;
 * English and the server keep en-US. Each currency keeps its own minor-unit digits, so JPY has
 * none and USD has two.
 */
export function formatMoney(value: number, currency: string, locale?: string): string {
  const intlLocale = locale === undefined || locale === "en" ? "en-US" : locale;
  const key = `${intlLocale}:${currency}`;
  let formatter = moneyFormatters.get(key);
  if (formatter === undefined) {
    formatter = new Intl.NumberFormat(intlLocale, { style: "currency", currency });
    moneyFormatters.set(key, formatter);
  }
  return formatter.format(value);
}

/** Formats an amount that is in USD into the currency on display. */
export function formatUsdIn(
  valueUsd: number,
  display: Pick<UsageCurrencyDisplay, "code" | "rate">,
  locale?: string,
): string {
  return formatMoney(convertUsd(valueUsd, display), display.code, locale);
}
