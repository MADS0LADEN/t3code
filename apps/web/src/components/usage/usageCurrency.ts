import {
  formatMoney,
  formatUsdIn,
  resolveUsageCurrency,
  USAGE_BASE_CURRENCY,
  type UsageCurrencyCode,
  type UsageCurrencyDisplay,
  type UsageExchangeRateState,
  type UsageExchangeRateStatus,
} from "@t3tools/shared/usageCurrency";
import * as Schema from "effect/Schema";
import { useLocale } from "gt-react";
import { useSyncExternalStore } from "react";

import { getLocalStorageItem, setLocalStorageItem } from "../../hooks/useLocalStorage";
import { readUsagePagePreferences, updateUsagePagePreferences } from "./usagePagePreferences";

/** Rates are cached for half a day; the provider publishes once per working day. */
const RATES_MAX_AGE_MS = 12 * 60 * 60 * 1000;
// Without a `symbols` filter the provider returns every currency it publishes.
const RATES_URL = `https://api.frankfurter.dev/v1/latest?base=${USAGE_BASE_CURRENCY}`;
const RATES_STORAGE_KEY = "t3code:usage-currency-rates:v1";

const RatesCacheSchema = Schema.Struct({
  asOf: Schema.String,
  fetchedAt: Schema.Number,
  rates: Schema.Record(Schema.String, Schema.Number),
});
type RatesCache = typeof RatesCacheSchema.Type;

interface UsageCurrencySnapshot {
  readonly display: UsageCurrencyDisplay;
  readonly status: UsageExchangeRateStatus;
}

function readCurrencyPreference(): UsageCurrencyCode {
  return readUsagePagePreferences().currency ?? USAGE_BASE_CURRENCY;
}

function readCachedRates(): UsageExchangeRateState {
  try {
    const cached = getLocalStorageItem(RATES_STORAGE_KEY, RatesCacheSchema);
    return cached === null ? { status: "idle" } : { status: "ready", ...cached };
  } catch (error) {
    console.error("Could not read the cached exchange rates.", error);
    return { status: "idle" };
  }
}

function writeCachedRates(rates: RatesCache): void {
  try {
    setLocalStorageItem(RATES_STORAGE_KEY, rates, RatesCacheSchema);
  } catch (error) {
    console.error("Could not cache the exchange rates.", error);
  }
}

function parseRates(body: unknown): RatesCache | null {
  if (typeof body !== "object" || body === null) return null;
  const { date, rates } = body as { date?: unknown; rates?: unknown };
  if (typeof rates !== "object" || rates === null || typeof date !== "string") return null;
  const parsed: Record<string, number> = {};
  for (const [code, value] of Object.entries(rates)) {
    if (typeof value === "number" && Number.isFinite(value) && value > 0) parsed[code] = value;
  }
  if (Object.keys(parsed).length === 0) return null;
  return { asOf: date, fetchedAt: Date.now(), rates: parsed };
}

let selected: UsageCurrencyCode = readCurrencyPreference();
let rates: UsageExchangeRateState = readCachedRates();
let snapshot: UsageCurrencySnapshot = {
  display: resolveUsageCurrency(selected, rates),
  status: rates.status,
};
let inFlight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function publish(): void {
  snapshot = { display: resolveUsageCurrency(selected, rates), status: rates.status };
  for (const listener of listeners) listener();
}

function ratesAreFresh(): boolean {
  return rates.status === "ready" && Date.now() - rates.fetchedAt < RATES_MAX_AGE_MS;
}

function ensureRates(): void {
  if (selected === USAGE_BASE_CURRENCY || inFlight !== null || ratesAreFresh()) return;
  const previous = rates;
  rates = { status: "loading" };
  publish();
  inFlight = fetch(RATES_URL)
    .then((response) => {
      if (!response.ok) throw new Error(`Rate request failed with ${response.status}.`);
      return response.json() as Promise<unknown>;
    })
    .then((body) => {
      const next = parseRates(body);
      if (next === null) throw new Error("Rate response had no usable rates.");
      rates = { status: "ready", ...next };
      writeCachedRates(next);
    })
    .catch((error: unknown) => {
      console.error("Could not load exchange rates.", error);
      // An earlier fetch stays usable; only a client with no rates at all falls back to USD.
      rates = previous.status === "ready" ? previous : { status: "error" };
    })
    .finally(() => {
      inFlight = null;
      publish();
    });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  ensureRates();
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): UsageCurrencySnapshot {
  return snapshot;
}

function selectCurrency(code: UsageCurrencyCode): void {
  if (code === selected) return;
  selected = code;
  updateUsagePagePreferences({ currency: code });
  publish();
  ensureRates();
}

export interface UsageCurrency extends UsageCurrencyDisplay {
  readonly status: UsageExchangeRateStatus;
  /** Formats an amount that is in USD. */
  readonly format: (valueUsd: number) => string;
  /** Formats an amount that is already in the displayed currency. */
  readonly formatConverted: (amount: number) => string;
  readonly setCurrency: (code: UsageCurrencyCode) => void;
}

export function useUsageCurrency(): UsageCurrency {
  const current = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const locale = useLocale();
  const { display } = current;
  return {
    ...display,
    status: current.status,
    format: (valueUsd: number) => formatUsdIn(valueUsd, display, locale),
    formatConverted: (amount: number) => formatMoney(amount, display.code, locale),
    setCurrency: selectCurrency,
  };
}
