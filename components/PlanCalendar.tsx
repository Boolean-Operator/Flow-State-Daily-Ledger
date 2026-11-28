"use client";

import { useMemo, useState, useTransition } from "react";
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
} from "lucide-react";
import {
  clearCalendarExceptionAction,
  setCalendarExceptionAction,
} from "@/lib/actions";
import {
  getCalendarDayStatus,
  getDateKeysInRange,
  getMonthCalendarRange,
  getWeekDateRange,
  shiftDateKey,
} from "@/lib/dates";
import type {
  CalendarDayStatus,
  CalendarException,
  CalendarExceptionKind,
  WeekStartsOn,
} from "@/lib/types";

type CalendarView = "MONTH" | "WEEK";

const dayNamesByWeekStart: Record<WeekStartsOn, string[]> = {
  SUNDAY: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  MONDAY: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
};
const exceptionLabels: Record<CalendarExceptionKind, string> = {
  HOLIDAY: "Holiday",
  PTO: "PTO / vacation",
  DAY_OFF: "Day off",
  WORKDAY: "Workday",
};

function dateFromKey(dateKey: string) {
  return new Date(`${dateKey}T12:00:00Z`);
}

function formatMonth(dateKey: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(dateFromKey(dateKey));
}

function formatWeekRange(start: string, end: string) {
  const startDate = dateFromKey(start);
  const endDate = dateFromKey(end);
  const sameYear = startDate.getUTCFullYear() === endDate.getUTCFullYear();
  const startLabel = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: sameYear ? undefined : "numeric",
  }).format(startDate);
  const endLabel = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(endDate);
  return `${startLabel} – ${endLabel}`;
}

function shiftMonth(dateKey: string, amount: number) {
  const date = dateFromKey(dateKey);
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + amount, 1, 12),
  )
    .toISOString()
    .slice(0, 10);
}

function DayEditor({
  day,
  onSaved,
  onCancel,
}: {
  day: CalendarDayStatus;
  onSaved: (day: CalendarDayStatus) => void;
  onCancel: () => void;
}) {
  const [kind, setKind] = useState<CalendarExceptionKind | "DEFAULT">(
    day.exception?.kind ?? "DEFAULT",
  );
  const [label, setLabel] = useState(day.exception?.label ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function save() {
    setError(null);
    startTransition(async () => {
      try {
        const savedDay =
          kind === "DEFAULT"
            ? await clearCalendarExceptionAction(day.date)
            : await setCalendarExceptionAction(day.date, kind, label || null);
        onSaved(savedDay);
      } catch (caughtError) {
        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "The schedule could not be saved.",
        );
      }
    });
  }

  const fullDate = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(dateFromKey(day.date));

  return (
    <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-blue-700">
            Edit date
          </p>
          <h3 className="mt-1 font-bold text-slate-950">{fullDate}</h3>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-white"
        >
          Close
        </button>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label>
          <span className="text-xs font-semibold text-slate-600">
            Schedule for this date
          </span>
          <select
            value={kind}
            onChange={(event) =>
              setKind(
                event.target.value as CalendarExceptionKind | "DEFAULT",
              )
            }
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
          >
            <option value="DEFAULT">
              {day.holidayLabel
                ? `Use holiday default (${day.holidayLabel})`
                : "Use normal weekly schedule"}
            </option>
            <option value="HOLIDAY">Holiday</option>
            <option value="PTO">PTO / vacation</option>
            <option value="DAY_OFF">Day off</option>
            <option value="WORKDAY">Treat as a workday</option>
          </select>
        </label>

        <label>
          <span className="text-xs font-semibold text-slate-600">
            Optional label
          </span>
          <input
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            disabled={kind === "DEFAULT"}
            placeholder="Example: Thanksgiving"
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm disabled:bg-slate-100"
          />
        </label>
      </div>

      <p className="mt-3 text-xs leading-5 text-slate-600">
        Non-working dates keep Work and Personal available. Any unpresented
        Standup recap moves to the next eligible workday.
      </p>
      {error && (
        <p className="mt-2 flex items-center gap-2 text-sm font-medium text-rose-700">
          <CircleAlert className="size-4" />
          {error}
        </p>
      )}
      <div className="mt-4 flex justify-end">
        <button
          type="button"
          disabled={isPending}
          onClick={save}
          className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
        >
          {isPending ? "Saving…" : "Save date"}
        </button>
      </div>
    </div>
  );
}

export default function PlanCalendar({
  initialExceptions,
  today,
  weekStartsOn,
}: {
  initialExceptions: CalendarException[];
  today: string;
  weekStartsOn: WeekStartsOn;
}) {
  const [view, setView] = useState<CalendarView>("MONTH");
  const [expanded, setExpanded] = useState(true);
  const [focusDate, setFocusDate] = useState(today);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [exceptions, setExceptions] = useState(initialExceptions);

  const range = useMemo(
    () =>
      view === "MONTH"
        ? getMonthCalendarRange(focusDate, weekStartsOn)
        : getWeekDateRange(focusDate, weekStartsOn),
    [focusDate, view, weekStartsOn],
  );
  const dates = useMemo(
    () => getDateKeysInRange(range.start, range.end),
    [range.end, range.start],
  );
  const focusMonth = focusDate.slice(0, 7);
  const dayNames = dayNamesByWeekStart[weekStartsOn];
  const selectedDay = selectedDate
    ? getCalendarDayStatus(selectedDate, exceptions)
    : null;

  function movePeriod(amount: number) {
    setFocusDate((current) =>
      view === "MONTH"
        ? shiftMonth(current, amount)
        : shiftDateKey(current, amount * 7),
    );
    setSelectedDate(null);
  }

  function saveDay(day: CalendarDayStatus) {
    setExceptions((current) => {
      const withoutDate = current.filter(
        (exception) => exception.date !== day.date,
      );
      return day.exception
        ? [...withoutDate, day.exception].sort((a, b) =>
            a.date.localeCompare(b.date),
          )
        : withoutDate;
    });
    setSelectedDate(null);
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={expanded}
        className="flex w-full items-center gap-3 p-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-blue-500/40 sm:p-5"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-blue-700 text-white shadow-sm">
          <CalendarDays className="size-5" />
        </span>
        <h2 className="min-w-0 flex-1 font-bold text-slate-950">Calendar</h2>
        <span className="flex shrink-0 items-center gap-2">
          <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-800">
            {view === "MONTH" ? "Month" : "Week"}
          </span>
          <ChevronDown
            className={`size-4 text-blue-800 transition-transform ${
              expanded ? "rotate-180" : ""
            }`}
          />
        </span>
      </button>

      {expanded && (
        <>
          <div className="border-t border-b border-slate-200 p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
            <p className="mt-1 max-w-xl text-sm leading-6 text-slate-600">
              Mark holidays, days off, PTO, and unusual workdays in advance.
              Task planning will build on this shared schedule.
            </p>
              <div
                className="inline-flex rounded-lg bg-slate-100 p-1"
                aria-label="Calendar view"
              >
                {(["WEEK", "MONTH"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => {
                      setView(option);
                      setSelectedDate(null);
                    }}
                    className={`rounded-md px-3 py-1.5 text-sm font-bold ${
                      view === option
                        ? "bg-white text-slate-950 shadow-sm"
                        : "text-slate-500"
                    }`}
                  >
                    {option === "WEEK" ? "Week" : "Month"}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => movePeriod(-1)}
                className="flex size-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                aria-label={`Previous ${view === "MONTH" ? "month" : "week"}`}
              >
                <ChevronLeft className="size-5" />
              </button>
              <div className="min-w-0 text-center">
                <h3 className="font-bold text-slate-950">
                  {view === "MONTH"
                    ? formatMonth(focusDate)
                    : formatWeekRange(range.start, range.end)}
                </h3>
                {focusDate !== today && (
                  <button
                    type="button"
                    onClick={() => {
                      setFocusDate(today);
                      setSelectedDate(null);
                    }}
                    className="mt-1 text-xs font-bold text-blue-700 hover:text-blue-900"
                  >
                    Return to today
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => movePeriod(1)}
                className="flex size-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                aria-label={`Next ${view === "MONTH" ? "month" : "week"}`}
              >
                <ChevronRight className="size-5" />
              </button>
            </div>
          </div>

          <div className="p-3 sm:p-5">
        {view === "MONTH" && (
          <div className="mb-1 grid grid-cols-7 gap-1" aria-hidden="true">
            {dayNames.map((name) => (
              <div
                key={name}
                className="py-1 text-center text-[10px] font-bold uppercase tracking-wide text-slate-400 sm:text-xs"
              >
                {name}
              </div>
            ))}
          </div>
        )}

        <div
          className={
            view === "MONTH"
              ? "grid grid-cols-7 gap-1 sm:gap-2"
              : "grid gap-2 sm:grid-cols-7"
          }
        >
          {dates.map((date) => {
            const day = getCalendarDayStatus(date, exceptions);
            const dateObject = dateFromKey(date);
            const isToday = date === today;
            const isOutsideMonth =
              view === "MONTH" && date.slice(0, 7) !== focusMonth;
            const statusLabel = day.exception
              ? day.exception.label ?? exceptionLabels[day.exception.kind]
              : day.holidayLabel
                ? day.holidayLabel
              : day.isDefaultWeekend
                ? "Weekend"
                : "Workday";

            return (
              <button
                key={date}
                type="button"
                onClick={() => setSelectedDate(date)}
                aria-label={`${date}: ${statusLabel}`}
                aria-pressed={selectedDate === date}
                className={`min-w-0 rounded-lg border text-left transition hover:border-blue-300 hover:bg-blue-50 ${
                  view === "MONTH" ? "min-h-16 p-1.5 sm:min-h-24 sm:p-2" : "p-3"
                } ${
                  selectedDate === date
                    ? "border-blue-500 bg-blue-50 ring-2 ring-blue-100"
                    : day.isWorkday
                      ? "border-slate-200 bg-white"
                      : "border-slate-200 bg-slate-50"
                } ${isOutsideMonth ? "opacity-45" : ""}`}
              >
                {view === "WEEK" && (
                  <span className="block text-xs font-bold uppercase tracking-wide text-slate-500">
                    {dayNames[
                      (dateObject.getUTCDay() +
                        (weekStartsOn === "SUNDAY" ? 0 : 6)) %
                        7
                    ]}
                  </span>
                )}
                <span
                  className={`inline-flex size-7 items-center justify-center rounded-full text-sm font-bold ${
                    isToday ? "bg-blue-700 text-white" : "text-slate-800"
                  }`}
                >
                  {dateObject.getUTCDate()}
                </span>
                <span
                  className={`mt-1 block truncate text-[10px] font-semibold sm:text-xs ${
                    day.exception?.kind === "WORKDAY"
                      ? "text-blue-700"
                      : day.isWorkday
                        ? "text-slate-500"
                        : "text-amber-700"
                  }`}
                  title={statusLabel}
                >
                  {view === "MONTH" && !day.exception && !day.holidayLabel
                    ? day.isDefaultWeekend
                      ? "Off"
                      : ""
                    : statusLabel}
                </span>
              </button>
            );
          })}
        </div>

        {selectedDay && (
          <div className="mt-4">
            <DayEditor
              key={`${selectedDay.date}:${selectedDay.exception?.kind ?? "DEFAULT"}`}
              day={selectedDay}
              onSaved={saveDay}
              onCancel={() => setSelectedDate(null)}
            />
          </div>
        )}
          </div>
        </>
      )}
    </section>
  );
}
