import type {
  CalendarDayStatus,
  CalendarException,
  WeekStartsOn,
} from "./types";

const APP_TIME_ZONE = "America/New_York";

export function getTodayDateKey(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function formatLedgerDate(dateKey: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(`${dateKey}T12:00:00Z`));
}

export function isWeekendDateKey(dateKey: string): boolean {
  const day = new Date(`${dateKey}T12:00:00Z`).getUTCDay();
  return day === 0 || day === 6;
}

function isNthWeekdayOfMonth(
  date: Date,
  weekday: number,
  occurrence: number,
) {
  return (
    date.getUTCDay() === weekday &&
    Math.floor((date.getUTCDate() - 1) / 7) + 1 === occurrence
  );
}

function isLastWeekdayOfMonth(date: Date, weekday: number) {
  if (date.getUTCDay() !== weekday) return false;
  const nextWeek = new Date(date);
  nextWeek.setUTCDate(nextWeek.getUTCDate() + 7);
  return nextWeek.getUTCMonth() !== date.getUTCMonth();
}

export function getKnownHolidayLabel(dateKey: string): string | null {
  const date = new Date(`${dateKey}T12:00:00Z`);
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const fixedHoliday = new Map([
    ["1-1", "New Year’s Day"],
    ["6-19", "Juneteenth"],
    ["7-4", "Independence Day"],
    ["11-11", "Veterans Day"],
    ["12-25", "Christmas Day"],
  ]).get(`${month}-${day}`);

  if (fixedHoliday) return fixedHoliday;
  if (month === 1 && isNthWeekdayOfMonth(date, 1, 3)) {
    return "Martin Luther King Jr. Day";
  }
  if (month === 2 && isNthWeekdayOfMonth(date, 1, 3)) {
    return "Presidents Day";
  }
  if (month === 5 && isLastWeekdayOfMonth(date, 1)) {
    return "Memorial Day";
  }
  if (month === 9 && isNthWeekdayOfMonth(date, 1, 1)) {
    return "Labor Day";
  }
  if (month === 10 && isNthWeekdayOfMonth(date, 1, 2)) {
    return "Columbus Day";
  }
  if (month === 11 && isNthWeekdayOfMonth(date, 4, 4)) {
    return "Thanksgiving";
  }
  return null;
}

export function getCalendarDayStatus(
  dateKey: string,
  exceptions: CalendarException[] = [],
): CalendarDayStatus {
  const exception =
    exceptions.find((candidate) => candidate.date === dateKey) ?? null;
  const isDefaultWeekend = isWeekendDateKey(dateKey);
  const holidayLabel = getKnownHolidayLabel(dateKey);

  return {
    date: dateKey,
    isWorkday: exception
      ? exception.kind === "WORKDAY"
      : !isDefaultWeekend && holidayLabel === null,
    isDefaultWeekend,
    holidayLabel,
    exception,
  };
}

export function isWorkdayDateKey(
  dateKey: string,
  exceptions: CalendarException[] = [],
): boolean {
  return getCalendarDayStatus(dateKey, exceptions).isWorkday;
}

export function shiftDateKey(dateKey: string, days: number): string {
  const date = new Date(`${dateKey}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function getDateKeysInRange(start: string, end: string): string[] {
  if (end < start) return [];

  const dates: string[] = [];
  let date = start;
  while (date <= end) {
    dates.push(date);
    date = shiftDateKey(date, 1);
  }
  return dates;
}

export function getMonthCalendarRange(
  dateKey: string,
  weekStartsOn: WeekStartsOn = "MONDAY",
): {
  start: string;
  end: string;
} {
  const date = new Date(`${dateKey}T12:00:00Z`);
  const firstOfMonth = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1, 12),
  );
  const lastOfMonth = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0, 12),
  );
  const firstDateKey = firstOfMonth.toISOString().slice(0, 10);
  const lastDateKey = lastOfMonth.toISOString().slice(0, 10);
  const startDay = weekStartsOn === "SUNDAY" ? 0 : 1;
  const endDay = (startDay + 6) % 7;
  const daysBeforeStart = (firstOfMonth.getUTCDay() - startDay + 7) % 7;
  const daysAfterEnd = (endDay - lastOfMonth.getUTCDay() + 7) % 7;

  return {
    start: shiftDateKey(firstDateKey, -daysBeforeStart),
    end: shiftDateKey(lastDateKey, daysAfterEnd),
  };
}

export function getNextWorkdayDateKey(
  dateKey: string,
  exceptions: CalendarException[] = [],
  includeStart = false,
): string {
  let candidate = includeStart ? dateKey : shiftDateKey(dateKey, 1);

  for (let attempts = 0; attempts < 3660; attempts += 1) {
    if (isWorkdayDateKey(candidate, exceptions)) return candidate;
    candidate = shiftDateKey(candidate, 1);
  }

  throw new Error("Unable to find the next workday within ten years");
}

export function addWorkdays(
  dateKey: string,
  count: number,
  exceptions: CalendarException[] = [],
): string {
  if (!Number.isInteger(count)) {
    throw new Error("Workday count must be an integer");
  }
  if (count === 0) return dateKey;

  const direction = count > 0 ? 1 : -1;
  let remaining = Math.abs(count);
  let candidate = dateKey;

  while (remaining > 0) {
    candidate = shiftDateKey(candidate, direction);
    if (isWorkdayDateKey(candidate, exceptions)) remaining -= 1;
  }

  return candidate;
}

export function getWeekDateRange(
  dateKey = getTodayDateKey(),
  weekStartsOn: WeekStartsOn = "MONDAY",
): {
  start: string;
  end: string;
} {
  const date = new Date(`${dateKey}T12:00:00Z`);
  const startDay = weekStartsOn === "SUNDAY" ? 0 : 1;
  const daysSinceStart = (date.getUTCDay() - startDay + 7) % 7;
  const start = new Date(date);
  start.setUTCDate(start.getUTCDate() - daysSinceStart);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 6);

  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

/**
 * Review buckets use the display preference prospectively. Weekly Radar calls
 * getWeekDateRange without this preference so its Monday-Sunday rule stays
 * independent.
 */
export function getReviewWeekDateRange(
  dateKey: string,
  weekStartsOn: WeekStartsOn,
) {
  return getWeekDateRange(dateKey, weekStartsOn);
}

export function isDateInWeek(
  dateKey: string | null,
  weekDateKey = getTodayDateKey(),
): boolean {
  if (!dateKey) return false;
  const { start, end } = getWeekDateRange(weekDateKey);
  return dateKey >= start && dateKey <= end;
}

export function getRolloverDateKey(
  ledgerDate: string,
  currentDate: string,
): string {
  if (currentDate > ledgerDate) return currentDate;

  const nextDate = new Date(`${ledgerDate}T12:00:00Z`);
  nextDate.setUTCDate(nextDate.getUTCDate() + 1);
  return nextDate.toISOString().slice(0, 10);
}
