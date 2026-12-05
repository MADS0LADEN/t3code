import { UsageProviderKind } from "@t3tools/contracts";
import { USAGE_CURRENCIES } from "@t3tools/shared/usageCurrency";
import * as Schema from "effect/Schema";

import { getLocalStorageItem, setLocalStorageItem } from "../../hooks/useLocalStorage";

const STORAGE_KEY = "t3code:usage-page-preferences:v1";
const UsagePagePreferencesSchema = Schema.Struct({
  metric: Schema.Literals(["cost", "tokens", "limits"]),
  windowDays: Schema.Literals([1, 7, 30, 90]),
  hiddenProviders: Schema.optional(Schema.Array(UsageProviderKind)),
  currency: Schema.optional(Schema.Literals(USAGE_CURRENCIES)),
});
export type UsagePagePreferences = typeof UsagePagePreferencesSchema.Type;

const DEFAULT_PREFERENCES: UsagePagePreferences = { metric: "limits", windowDays: 30 };

export function readUsagePagePreferences(): UsagePagePreferences {
  try {
    return getLocalStorageItem(STORAGE_KEY, UsagePagePreferencesSchema) ?? DEFAULT_PREFERENCES;
  } catch (error) {
    console.error("Could not read Usage page preferences.", error);
    return DEFAULT_PREFERENCES;
  }
}

function saveUsagePagePreferences(preferences: UsagePagePreferences): void {
  try {
    setLocalStorageItem(STORAGE_KEY, preferences, UsagePagePreferencesSchema);
  } catch (error) {
    console.error("Could not save Usage page preferences.", error);
  }
}

/**
 * Read-modify-write, so a caller that only knows its own setting keeps the stored rest. The
 * currency picker writes here while the page holds its own copy of the other fields.
 */
export function updateUsagePagePreferences(
  patch: Partial<UsagePagePreferences>,
): UsagePagePreferences {
  const next = { ...readUsagePagePreferences(), ...patch };
  saveUsagePagePreferences(next);
  return next;
}
