"use client";

import { useState, useTransition } from "react";
import { CalendarRange, Check, MonitorCog, Moon, Sun } from "lucide-react";
import { updateAppSettingsAction } from "@/lib/actions";
import type {
  AppSettings,
  ThemePreference,
  WeekStartsOn,
} from "@/lib/types";

const themeChoices: Array<{
  value: ThemePreference;
  label: string;
  description: string;
  icon: typeof MonitorCog;
}> = [
  {
    value: "SYSTEM",
    label: "System",
    description: "Follow this device’s light or dark appearance.",
    icon: MonitorCog,
  },
  {
    value: "LIGHT",
    label: "Light",
    description: "Always use the light appearance.",
    icon: Sun,
  },
  {
    value: "DARK",
    label: "Dark",
    description: "Always use the dark appearance.",
    icon: Moon,
  },
];

const weekChoices: Array<{
  value: WeekStartsOn;
  label: string;
  description: string;
}> = [
  {
    value: "SUNDAY",
    label: "Sunday–Saturday",
    description: "Show Sunday as the first day in Plan calendars and new review weeks.",
  },
  {
    value: "MONDAY",
    label: "Monday–Sunday",
    description: "Show Monday as the first day in Plan calendars and new review weeks.",
  },
];

function applyTheme(theme: ThemePreference) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  const dark =
    theme === "DARK" ||
    (theme === "SYSTEM" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
}

export default function SettingsForm({ initialSettings }: { initialSettings: AppSettings }) {
  const [settings, setSettings] = useState(initialSettings);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function save(next: AppSettings) {
    const previous = settings;
    setSettings(next);
    setMessage(null);
    setError(null);
    if (next.appearance.theme !== previous.appearance.theme) {
      applyTheme(next.appearance.theme);
    }

    startTransition(async () => {
      try {
        const saved = await updateAppSettingsAction(next);
        setSettings(saved);
        setMessage("Saved");
      } catch (caughtError) {
        setSettings(previous);
        applyTheme(previous.appearance.theme);
        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Settings could not be saved.",
        );
      }
    });
  }

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-800">
            <MonitorCog className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-bold text-slate-950">Appearance</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              Display only. This changes how the app looks and does not alter ledger data.
            </p>
          </div>
        </div>

        <fieldset className="mt-5 grid gap-3 sm:grid-cols-3" disabled={isPending}>
          <legend className="sr-only">Theme</legend>
          {themeChoices.map((choice) => {
            const selected = settings.appearance.theme === choice.value;
            const Icon = choice.icon;
            return (
              <label
                key={choice.value}
                className={`relative cursor-pointer rounded-xl border p-4 transition focus-within:ring-3 focus-within:ring-blue-500/30 ${
                  selected
                    ? "border-blue-500 bg-blue-50"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <input
                  type="radio"
                  name="theme"
                  value={choice.value}
                  checked={selected}
                  onChange={() =>
                    save({
                      ...settings,
                      appearance: { theme: choice.value },
                    })
                  }
                  className="sr-only"
                />
                <span className="flex items-center justify-between gap-2">
                  <Icon className="size-5 text-slate-700" aria-hidden="true" />
                  {selected && <Check className="size-4 text-blue-700" aria-hidden="true" />}
                </span>
                <span className="mt-3 block text-sm font-bold text-slate-950">
                  {choice.label}
                </span>
                <span className="mt-1 block text-xs leading-5 text-slate-600">
                  {choice.description}
                </span>
              </label>
            );
          })}
        </fieldset>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-800">
            <CalendarRange className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-bold text-slate-950">Calendar &amp; review weeks</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              Display and future review grouping only. Workdays, holidays, Standup,
              due dates, and Weekly Radar’s Monday–Sunday rule do not change.
            </p>
          </div>
        </div>

        <fieldset className="mt-5 grid gap-3 sm:grid-cols-2" disabled={isPending}>
          <legend className="sr-only">Week boundary</legend>
          {weekChoices.map((choice) => {
            const selected = settings.calendar.weekStartsOn === choice.value;
            return (
              <label
                key={choice.value}
                className={`cursor-pointer rounded-xl border p-4 transition focus-within:ring-3 focus-within:ring-blue-500/30 ${
                  selected
                    ? "border-blue-500 bg-blue-50"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <span className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="weekStartsOn"
                    value={choice.value}
                    checked={selected}
                    onChange={() =>
                      save({
                        ...settings,
                        calendar: { weekStartsOn: choice.value },
                      })
                    }
                    className="size-4 accent-blue-700"
                  />
                  <span className="text-sm font-bold text-slate-950">{choice.label}</span>
                </span>
                <span className="mt-2 block pl-6 text-xs leading-5 text-slate-600">
                  {choice.description}
                </span>
              </label>
            );
          })}
        </fieldset>
      </section>

      <div className="min-h-6 px-1 text-sm" aria-live="polite">
        {isPending && <span className="text-slate-500">Saving…</span>}
        {!isPending && message && (
          <span className="font-semibold text-emerald-700">{message}</span>
        )}
        {error && <span className="font-semibold text-rose-700">{error}</span>}
      </div>
    </div>
  );
}
