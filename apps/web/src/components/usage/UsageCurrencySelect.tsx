import {
  isUsageCurrencyCode,
  USAGE_BASE_CURRENCY,
  USAGE_CURRENCIES,
  type UsageCurrencyCode,
} from "@t3tools/shared/usageCurrency";
import { msg, useGT, useLocale, useMessages } from "gt-react";

import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../ui/select";
import { useUsageCurrency } from "./usageCurrency";

const COSTS_IN_USD = msg("Costs are priced in USD");
const RATE_LOADING = msg("Loading exchange rate…");
const RATE_UNAVAILABLE = msg("Exchange rate unavailable; costs are shown in USD");

const displayNames = new Map<string, Intl.DisplayNames>();
const rateFormatters = new Map<string, Intl.NumberFormat>();

function currencyName(code: UsageCurrencyCode, locale: string): string {
  let names = displayNames.get(locale);
  if (names === undefined) {
    names = new Intl.DisplayNames(locale, { type: "currency" });
    displayNames.set(locale, names);
  }
  return names.of(code) ?? code;
}

function formatRate(rate: number, locale: string): string {
  let formatter = rateFormatters.get(locale);
  if (formatter === undefined) {
    formatter = new Intl.NumberFormat(locale, { maximumFractionDigits: 4 });
    rateFormatters.set(locale, formatter);
  }
  return formatter.format(rate);
}

export function UsageCurrencySelect() {
  const gt = useGT();
  const locale = useLocale();
  const m = useMessages();
  const currency = useUsageCurrency();
  const asOf = currency.asOf;
  // The trigger carries the state of the conversion, so a fallback to USD is never silent.
  const note =
    currency.selected === USAGE_BASE_CURRENCY
      ? m(COSTS_IN_USD)
      : asOf !== null && currency.code === currency.selected
        ? gt`1 USD = ${{ rate: formatRate(currency.rate, locale) }} ${{ code: currency.code }} · rates from ${{ date: asOf }}`
        : currency.status === "error"
          ? m(RATE_UNAVAILABLE)
          : m(RATE_LOADING);

  return (
    <Select
      value={currency.selected}
      onValueChange={(value) => {
        if (isUsageCurrencyCode(value)) currency.setCurrency(value);
      }}
    >
      <SelectTrigger
        aria-label={gt`Currency`}
        title={note}
        size="compact"
        variant="ghost"
        className="w-auto min-w-0"
      >
        <SelectValue>{currency.selected}</SelectValue>
      </SelectTrigger>
      <SelectPopup align="end" alignItemWithTrigger={false}>
        {USAGE_CURRENCIES.map((code) => (
          <SelectItem key={code} value={code}>
            {gt`${{ code }} · ${{ name: currencyName(code, locale) }}`}
          </SelectItem>
        ))}
      </SelectPopup>
    </Select>
  );
}
