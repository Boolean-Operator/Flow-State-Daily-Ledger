import SettingsForm from "@/components/SettingsForm";
import { getAppSettings } from "@/lib/data";

export default async function SettingsPage() {
  const settings = await getAppSettings();

  return (
    <main className="mx-auto min-h-screen max-w-4xl p-4 sm:p-6">
      <header className="mb-6 px-1 sm:px-2">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">
          Preferences
        </p>
        <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
          Settings
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          Durable choices that you set occasionally. Everyday planning controls stay
          with Today and Plan.
        </p>
      </header>
      <SettingsForm initialSettings={settings} />
    </main>
  );
}
