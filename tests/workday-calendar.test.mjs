import assert from "node:assert/strict";
import test from "node:test";

import {
  addWorkdays,
  getCalendarDayStatus,
  getDateKeysInRange,
  getKnownHolidayLabel,
  getMonthCalendarRange,
  getNextWorkdayDateKey,
  getReviewWeekDateRange,
  getWeekDateRange,
} from "../lib/dates.ts";

const createdAt = "2026-11-01T12:00:00.000Z";
const exceptions = [
  {
    date: "2026-11-26",
    kind: "HOLIDAY",
    label: "Thanksgiving",
    createdAt,
  },
  {
    date: "2026-11-28",
    kind: "WORKDAY",
    label: "Saturday coverage",
    createdAt,
  },
];

test("weekdays and weekends follow the default workweek", () => {
  assert.equal(getCalendarDayStatus("2026-11-27").isWorkday, true);
  assert.equal(getCalendarDayStatus("2026-11-28").isWorkday, false);
});

test("date exceptions override the default workweek", () => {
  assert.equal(
    getCalendarDayStatus("2026-11-26", exceptions).isWorkday,
    false,
  );
  assert.equal(
    getCalendarDayStatus("2026-11-28", exceptions).isWorkday,
    true,
  );
});

test("known US holidays are non-working defaults", () => {
  assert.equal(getKnownHolidayLabel("2026-07-04"), "Independence Day");
  assert.equal(getKnownHolidayLabel("2026-11-26"), "Thanksgiving");
  assert.equal(getKnownHolidayLabel("2026-12-25"), "Christmas Day");
  assert.equal(getCalendarDayStatus("2026-11-26").isWorkday, false);
  assert.equal(
    getCalendarDayStatus("2026-11-26", [
      {
        date: "2026-11-26",
        kind: "WORKDAY",
        label: "Company workday",
        createdAt,
      },
    ]).isWorkday,
    true,
  );
});

test("next workday skips holidays and honors workday overrides", () => {
  assert.equal(
    getNextWorkdayDateKey("2026-11-25", exceptions),
    "2026-11-27",
  );
  assert.equal(
    getNextWorkdayDateKey("2026-11-27", exceptions),
    "2026-11-28",
  );
});

test("workday arithmetic uses the same calendar", () => {
  assert.equal(addWorkdays("2026-11-25", 2, exceptions), "2026-11-28");
  assert.equal(addWorkdays("2026-11-30", -2, exceptions), "2026-11-27");
});

test("month calendar ranges use complete Monday-through-Sunday weeks", () => {
  assert.deepEqual(getMonthCalendarRange("2026-11-27"), {
    start: "2026-10-26",
    end: "2026-12-06",
  });
  assert.equal(
    getDateKeysInRange("2026-10-26", "2026-12-06").length,
    42,
  );
});

test("calendar ranges honor a Sunday week boundary", () => {
  assert.deepEqual(getMonthCalendarRange("2026-11-27", "SUNDAY"), {
    start: "2026-11-01",
    end: "2026-12-05",
  });
  assert.deepEqual(getWeekDateRange("2026-11-27", "SUNDAY"), {
    start: "2026-11-22",
    end: "2026-11-28",
  });
});

test("review weeks use the preference while the default remains Monday", () => {
  assert.deepEqual(getReviewWeekDateRange("2026-11-27", "SUNDAY"), {
    start: "2026-11-22",
    end: "2026-11-28",
  });
  assert.deepEqual(getWeekDateRange("2026-11-27"), {
    start: "2026-11-23",
    end: "2026-11-29",
  });
});
