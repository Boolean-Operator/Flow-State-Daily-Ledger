"use client";

import { useState, useTransition } from "react";
import { Archive, ChevronDown, RotateCcw, Trash2 } from "lucide-react";
import {
  deleteTasksAction,
  restoreArchivedTasksAction,
} from "@/lib/actions";
import type { ArchivedTaskView } from "@/lib/types";
import { Button } from "./ui/button";
import ConfirmDialog from "./ui/confirm-dialog";

const restoreLabels: Record<ArchivedTaskView["restoresAs"], string> = {
  OPEN: "Open",
  COMPLETED: "Completed",
  CANCELED: "Canceled",
};

export default function ArchivedTasks({
  initialItems,
}: {
  initialItems: ArchivedTaskView[];
}) {
  const [items, setItems] = useState(initialItems);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingTaskId, setPendingTaskId] = useState<string | null>(null);
  const [deleteCandidate, setDeleteCandidate] =
    useState<ArchivedTaskView | null>(null);
  const [isPending, startTransition] = useTransition();

  function restore(item: ArchivedTaskView) {
    setError(null);
    setPendingTaskId(item.task.id);
    startTransition(async () => {
      try {
        await restoreArchivedTasksAction(item.collectionId, [item.task.id]);
        setItems((current) =>
          current.filter((candidate) => candidate.task.id !== item.task.id),
        );
      } catch (caughtError) {
        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "The archived item could not be restored.",
        );
      } finally {
        setPendingTaskId(null);
      }
    });
  }

  function permanentlyDelete(item: ArchivedTaskView) {
    setDeleteCandidate(null);
    setError(null);
    setPendingTaskId(item.task.id);
    startTransition(async () => {
      try {
        await deleteTasksAction(item.collectionId, [item.task.id]);
        setItems((current) =>
          current.filter((candidate) => candidate.task.id !== item.task.id),
        );
      } catch (caughtError) {
        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "The archived item could not be deleted.",
        );
      } finally {
        setPendingTaskId(null);
      }
    });
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/70 shadow-sm">
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={expanded}
        className="flex w-full items-center gap-3 px-4 py-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-slate-500/30"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-slate-700 text-white">
          <Archive className="size-5" />
        </span>
        <span className="min-w-0 flex-1 font-bold text-slate-950">
          Archived items
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-slate-700 ring-1 ring-slate-200">
            {items.length} {items.length === 1 ? "item" : "items"}
          </span>
          <ChevronDown
            className={`size-4 text-slate-600 transition-transform ${
              expanded ? "rotate-180" : ""
            }`}
          />
        </span>
      </button>

      {expanded && (
        <div className="space-y-3 border-t border-slate-200 p-3 sm:p-4">
          <p className="text-xs leading-5 text-slate-500">
            Archived items are retained for recovery. They are not automatically
            counted as completed work or project velocity.
          </p>

          {items.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-6 text-center text-sm text-slate-500">
              No archived items.
            </p>
          ) : (
            <ul className="space-y-2">
              {items.map((item) => {
                const itemPending =
                  isPending && pendingTaskId === item.task.id;
                const metadata = [
                  item.collectionTitle,
                  `Restores as ${restoreLabels[item.restoresAs]}`,
                  item.task.targetDate
                    ? `Target ${item.task.targetDate}`
                    : null,
                  item.task.priority ? `Priority ${item.task.priority}` : null,
                ].filter(Boolean);

                return (
                  <li
                    key={item.task.id}
                    className={`rounded-xl border border-slate-200 bg-white p-3 ${
                      itemPending ? "opacity-60" : ""
                    }`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                      <div className="min-w-0 flex-1">
                        <p className="break-words font-semibold text-slate-900">
                          {item.task.title}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {metadata.join(" · ")}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isPending}
                          onClick={() => restore(item)}
                        >
                          <RotateCcw />
                          Restore
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          disabled={isPending}
                          onClick={() => setDeleteCandidate(item)}
                        >
                          <Trash2 />
                          Delete
                        </Button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {error && (
            <p role="alert" className="text-sm font-medium text-red-700">
              {error}
            </p>
          )}
        </div>
      )}

      <ConfirmDialog
        open={deleteCandidate !== null}
        title="Permanently delete this item?"
        description={
          deleteCandidate
            ? `“${deleteCandidate.task.title}” will be permanently deleted along with its Daily Ledger and Radar placements. This cannot be undone.`
            : "This item will be permanently deleted."
        }
        confirmLabel="Delete permanently"
        disabled={isPending}
        onCancel={() => setDeleteCandidate(null)}
        onConfirm={() => {
          if (deleteCandidate) permanentlyDelete(deleteCandidate);
        }}
      />
    </section>
  );
}
