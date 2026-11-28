import {
  getArchivedTasks,
  getAppSettings,
  getCalendarSchedule,
  getTaskCollections,
  getWeeklyRadar,
} from "@/lib/data";
import ListManager from "@/components/ListManager";
import WeeklyRadar from "@/components/WeeklyRadar";
import ArchivedTasks from "@/components/ArchivedTasks";
import PlanCalendar from "@/components/PlanCalendar";
import { getTodayDateKey } from "@/lib/dates";

export default async function CollectionsPage() {
  const [
    collections,
    weeklyRadar,
    archivedTasks,
    calendarExceptions,
    settings,
  ] =
    await Promise.all([
      getTaskCollections(),
      getWeeklyRadar(),
      getArchivedTasks(),
      getCalendarSchedule(),
      getAppSettings(),
    ]);

  return (
    <main className="mx-auto min-h-screen max-w-4xl space-y-6 p-4 sm:p-6">
      <header className="px-1 sm:px-2">
        <h1 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
          Plan
        </h1>
      </header>

      <PlanCalendar
        initialExceptions={calendarExceptions}
        today={getTodayDateKey()}
        weekStartsOn={settings.calendar.weekStartsOn}
      />
      <WeeklyRadar initialRadar={weeklyRadar} />
      <ListManager initialCollections={collections} />
      <ArchivedTasks initialItems={archivedTasks} />
    </main>
  );
}
