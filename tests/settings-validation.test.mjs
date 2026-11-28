import assert from "node:assert/strict";
import test from "node:test";

import {
  AppSettingsSchema,
  DataStoreSchema,
  DEFAULT_APP_SETTINGS,
} from "../lib/types.ts";

test("settings defaults select System and Sunday-Saturday", () => {
  assert.deepEqual(DEFAULT_APP_SETTINGS, {
    appearance: { theme: "SYSTEM" },
    calendar: { weekStartsOn: "SUNDAY" },
  });
});

test("settings accept only the supported theme and week boundary", () => {
  assert.equal(
    AppSettingsSchema.safeParse({
      appearance: { theme: "DARK" },
      calendar: { weekStartsOn: "MONDAY" },
    }).success,
    true,
  );
  assert.equal(
    AppSettingsSchema.safeParse({
      appearance: { theme: "SEPIA" },
      calendar: { weekStartsOn: "FRIDAY" },
    }).success,
    false,
  );
});

test("existing stores remain valid when the settings record is missing", () => {
  const parsed = DataStoreSchema.safeParse({
    schemaVersion: 2,
    projects: [],
    tasks: [],
    dailyLedgers: [],
    dailyLedgerEntries: [],
    radarEntries: [],
    standupItems: [],
  });

  assert.equal(parsed.success, true);
  if (parsed.success) assert.equal(parsed.data.settings, undefined);
});
