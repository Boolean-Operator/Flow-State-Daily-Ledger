// app/lists/[listId]/page.tsx
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import {
  getTaskCollectionById,
  getTaskCollections,
  getWeeklyRadarMembershipView,
} from "@/lib/data";
import TodoList from "@/components/TodoList";

export default async function ListPage({
  params,
}: {
  params: Promise<{ listId: string }>;
}) {
  const { listId } = await params;
  const [collection, collections, weeklyRadar] = await Promise.all([
    getTaskCollectionById(listId),
    getTaskCollections(),
    getWeeklyRadarMembershipView(),
  ]);
  if (!collection) return notFound();

  return (
    <main className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      <header className="border-b pb-4">
        <Link
          href="/collections"
          className="mb-2 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-slate-950"
        >
          <ArrowLeft className="size-4" />
          Plan
        </Link>
        <h1 className="text-3xl font-bold">{collection.title}</h1>
      </header>

      <TodoList
        collection={collection}
        destinations={collections.map(({ id, title }) => ({ id, title }))}
        weeklyRadarTaskIds={weeklyRadar.items.map((item) => item.task.id)}
        manuallyAddedRadarTaskIds={weeklyRadar.items
          .filter((item) => item.isManuallyAdded)
          .map((item) => item.task.id)}
      />
    </main>
  );
}
