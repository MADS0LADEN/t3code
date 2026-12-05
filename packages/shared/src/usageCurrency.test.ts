import { describe, expect, it } from "vite-plus/test";

import {
  convertUsd,
  formatMoney,
  formatUsdIn,
  isUsageCurrencyCode,
  resolveUsageCurrency,
  USAGE_BASE_CURRENCY,
  USAGE_CURRENCIES,
  type UsageExchangeRateState,
} from "./usageCurrency.ts";

const rates: UsageExchangeRateState = {
  asOf: "2026-10-30",
  fetchedAt: 0,
  rates: { DKK: 6.9, EUR: 0.93 },
  status: "ready",
};

describe("usage currency", () => {
  it("keeps USD as the identity", () => {
    const display = resolveUsageCurrency("USD", { status: "idle" });
    expect(display).toMatchObject({ code: "USD", rate: 1 });
    expect(formatUsdIn(12.5, display)).toBe("$12.50");
  });

  it("converts into the selected currency once a rate is known", () => {
    const display = resolveUsageCurrency("DKK", rates);
    expect(display).toMatchObject({
      asOf: "2026-10-30",
      code: "DKK",
      rate: 6.9,
      selected: "DKK",
    });
    expect(convertUsd(10, display)).toBeCloseTo(69);
    expect(formatUsdIn(10, display, "da")).toContain("kr");
  });

  it("falls back to USD while the rate is missing instead of mislabelling dollars", () => {
    expect(resolveUsageCurrency("DKK", { status: "loading" })).toMatchObject({
      code: "USD",
      rate: 1,
      selected: "DKK",
    });
    expect(resolveUsageCurrency("DKK", { status: "error" }).code).toBe("USD");
    expect(resolveUsageCurrency("GBP", rates).code).toBe("USD");
  });

  it("rejects unknown currency codes", () => {
    expect(isUsageCurrencyCode("DKK")).toBe(true);
    expect(isUsageCurrencyCode("XYZ")).toBe(false);
    expect(isUsageCurrencyCode(undefined)).toBe(false);
  });

  it("offers every supported currency with USD and DKK first", () => {
    expect(USAGE_CURRENCIES).toHaveLength(30);
    expect(USAGE_CURRENCIES.slice(0, 2)).toEqual([USAGE_BASE_CURRENCY, "DKK"]);
    expect(new Set(USAGE_CURRENCIES).size).toBe(30);
  });

  it("uses each currency's own decimals", () => {
    const yen = resolveUsageCurrency("JPY", { ...rates, rates: { JPY: 157.25 } });
    expect(formatUsdIn(1, yen)).toMatch(/157$/);
    expect(formatMoney(1.5, "USD")).toBe("$1.50");
  });
});
