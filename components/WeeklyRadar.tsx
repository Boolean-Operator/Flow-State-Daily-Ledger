"use client";

import { useState, useTransition } from "react";
import {
  DragDropContext,
  Draggable,
  Droppable,
  type DraggableProvidedDragHandleProps,
  type DropResult,
} from "@hello-pangea/dnd";
import {
  BriefcaseBusiness,
  ChevronDown,
  GripVertical,
  Pin,
  Target,
  UserRound,
  X,
} from "lucide-react";
import {
  addTaskToWeeklyRadarAction,
  addWeeklyRadarTaskToActiveLedgerAction,
  removeTaskFromWeeklyRadarAction,
  reorderWeeklyRadarAction,
} from "@/lib/actions";
import type { DailySection, WeeklyRadarItemView, WeeklyRadarView } from "@/lib/types";
import { Button } from "./ui/button";

function getRadarItemDate(item: WeeklyRadarItemView) {
  return item.task.hardDueDate ?? item.task.targetDate;
}

function sortRadarItems(items: WeeklyRadarItemView[]) {
  return [...items].sort((a, b) => {
    const aDate = getRadarItemDate(a);
    const bDate = getRadarItemDate(b);
    if (aDate && bDate) {
      return (
        aDate.localeCompare(bDate) ||
        (a.task.priority ?? 99) - (b.task.priority ?? 99) ||
        a.entry.sortOrder - b.entry.sortOrder
      );
    }
    if (aDate) return -1;
    if (bDate) return 1;
    return a.entry.sortOrder - b.entry.sortOrder;
  });
}

function canManuallyReorder(item: WeeklyRadarItemView) {
  return item.isManuallyAdded && getRadarItemDate(item) === null;
}

function RadarItem({
  item,
  hasActiveLedger,
  disabled,
  dragHandleProps,
  onAddToLedger,
  onRemove,
  onPin,
}: {
  item: WeeklyRadarItemView;
  hasActiveLedger: boolean;
  disabled: boolean;
  dragHandleProps: DraggableProvidedDragHandleProps | null;
  onAddToLedger: (taskId: string, section: DailySection) => void;
  onRemove: (taskId: string) => void;
  onPin: (taskId: string) => void;
}) {
  const metadata = [
    item.projectTitle,
    item.task.targetDate ? `Target ${item.task.targetDate}` : null,
    item.task.priority ? `Priority ${item.task.priority}` : null,
  ].filter(Boolean);

  return (
    <div className="rounded-xl border border-blue-100 bg-white p-3 shadow-sm">
      <div className="flex min-w-0 items-start gap-2">
        {dragHandleProps ? (
          <button
            type="button"
            {...dragHandleProps}
            className="mt-0.5 flex size-8 shrink-0 cursor-grab items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing"
            aria-label={`Reorder ${item.task.title}`}
            title="Drag to reorder"
          >
            <GripVertical className="size-4" />
          </button>
        ) : (
          <span
            className="mt-0.5 flex size-8 shrink-0 items-center justify-center text-amber-600"
            aria-hidden="true"
          >
            <Target className="size-4" />
          </span>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="min-w-0 break-words font-semibold text-slate-900">
              {item.task.title}
            </p>
            {item.todaySection && (
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
                Today · {item.todaySection === "WORK" ? "Work" : "Personal"}
              </span>
            )}
            {item.isDueThisWeek && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                Due this week
              </span>
            )}
          </div>
          {metadata.length > 0 && (
            <p className="mt-1 text-xs text-slate-500">
              {metadata.join(" · ")}
            </p>
          )}
        </div>

        {item.isManuallyAdded ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={disabled}
            onClick={() => onRemove(item.task.id)}
            aria-label={
              item.isDueThisWeek
                ? `Remove the manual pin for ${item.task.title}; it will remain while due this week`
                : `Remove ${item.task.title} from Weekly Radar`
            }
            title={
              item.isDueThisWeek
                ? "Remove manual pin; item remains while due this week"
                : "Remove from Weekly Radar"
            }
            className="shrink-0 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
          >
            <X />
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={disabled}
            onClick={() => onPin(item.task.id)}
            aria-label={`Keep ${item.task.title} on Weekly Radar after this week`}
            title="Keep on Radar after this week"
            className="shrink-0 text-blue-600 hover:bg-blue-50 hover:text-blue-800"
          >
            <Pin />
          </Button>
        )}
      </div>

      {!item.todaySection && (
        <div className="mt-3 flex flex-wrap gap-2 pl-10">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || !hasActiveLedger}
            onClick={() => onAddToLedger(item.task.id, "WORK")}
            title={hasActiveLedger ? "Add to today's Work" : "Open Today first"}
          >
            <BriefcaseBusiness />
            Work today
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || !hasActiveLedger}
            onClick={() => onAddToLedger(item.task.id, "PERSONAL")}
            title={hasActiveLedger ? "Add to today's Personal" : "Open Today first"}
          >
            <UserRound />
            Personal today
          </Button>
        </div>
      )}
    </div>
  );
}

export default function WeeklyRadar({
  initialRadar,
}: {
  initialRadar: WeeklyRadarView;
}) {
  const [items, setItems] = useState(initialRadar.items);
  const [expanded, setExpanded] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function runAction(action: () => Promise<void>, onSuccess: () => void) {
    setError(null);
    startTransition(async () => {
      try {
        await action();
        onSuccess();
      } catch (caughtError) {
        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Weekly Radar could not be updated.",
        );
      }
    });
  }

  function remove(taskId: string) {
    runAction(
      () => removeTaskFromWeeklyRadarAction(taskId),
      () =>
        setItems((current) =>
          sortRadarItems(
            current.flatMap((item) => {
              if (item.task.id !== taskId) return [item];
              if (!item.isDueThisWeek) return [];
              return [
                {
                  ...item,
                  entry: {
                    ...item.entry,
                    id: `weekly-rule:${item.task.id}`,
                    source: "RULE",
                  },
                  isManuallyAdded: false,
                },
              ];
            }),
          ),
        ),
    );
  }

  function pin(taskId: string) {
    setError(null);
    startTransition(async () => {
      try {
        const entry = await addTaskToWeeklyRadarAction(taskId);
        setItems((current) =>
          sortRadarItems(
            current.map((item) =>
              item.task.id === taskId
                ? { ...item, entry, isManuallyAdded: true }
                : item,
            ),
          ),
        );
      } catch (caughtError) {
        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Weekly Radar could not be updated.",
        );
      }
    });
  }

  function addToLedger(taskId: string, section: DailySection) {
    runAction(
      () => addWeeklyRadarTaskToActiveLedgerAction(taskId, section),
      () =>
        setItems((current) =>
          current.filter((item) => item.task.id !== taskId),
        ),
    );
  }

  function onDragEnd(result: DropResult) {
    if (!result.destination || result.destination.index === result.source.index) {
      return;
    }

    if (
      !canManuallyReorder(items[result.source.index]) ||
      !canManuallyReorder(items[result.destination.index])
    ) {
      return;
    }

    const previousItems = items;
    const reordered = [...items];
    const [moved] = reordered.splice(result.source.index, 1);
    reordered.splice(result.destination.index, 0, moved);
    setItems(reordered);
    setError(null);
    startTransition(async () => {
      try {
        await reorderWeeklyRadarAction(
          reordered
            .filter((item) => item.isManuallyAdded)
            .map((item) => item.entry.id),
        );
      } catch (caughtError) {
        setItems(previousItems);
        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Weekly Radar order could not be saved.",
        );
      }
    });
  }

  return (
    <section className="space-y-3 rounded-2xl border border-blue-200 bg-card p-3 text-card-foreground shadow-sm sm:p-4">
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={expanded}
        className="flex w-full items-center gap-3 rounded-xl px-1 text-left outline-none focus-visible:ring-3 focus-visible:ring-blue-500/40"
      >
        <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-blue-700 text-white shadow-sm">
          <Target className="size-5" />
        </span>
        <h2 className="min-w-0 flex-1 self-center font-bold text-slate-950">
          Weekly Radar
        </h2>
        <span className="flex shrink-0 items-center gap-2">
          <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-blue-800 shadow-sm ring-1 ring-blue-100">
            {items.length} {items.length === 1 ? "item" : "items"}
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
          {items.length > 0 ? (
            <DragDropContext onDragEnd={onDragEnd}>
              <Droppable droppableId="weekly-radar">
                {(provided) => (
                  <ul
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className="space-y-2"
                  >
                    {items.map((item, index) => (
                      <Draggable
                        key={item.entry.id}
                        draggableId={item.entry.id}
                        index={index}
                        isDragDisabled={isPending || !canManuallyReorder(item)}
                      >
                        {(draggable) => (
                          <li
                            ref={draggable.innerRef}
                            {...draggable.draggableProps}
                          >
                            <RadarItem
                              item={item}
                              hasActiveLedger={Boolean(
                                initialRadar.activeLedgerDate,
                              )}
                              disabled={isPending}
                              dragHandleProps={
                                canManuallyReorder(item)
                                  ? draggable.dragHandleProps
                                  : null
                              }
                              onAddToLedger={addToLedger}
                              onRemove={remove}
                              onPin={pin}
                            />
                          </li>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </ul>
                )}
              </Droppable>
            </DragDropContext>
          ) : (
            <div className="rounded-xl border border-dashed border-blue-200 bg-white/70 px-4 py-6 text-center">
              <p className="text-sm font-semibold text-slate-700">
                Nothing on your Radar yet.
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Add a task manually, or give it a target date in this week.
              </p>
            </div>
          )}

          {!initialRadar.activeLedgerDate && items.length > 0 && (
            <p className="px-1 text-xs text-slate-500">
              Open Today to place a Radar task on the active Daily Ledger.
            </p>
          )}
          {error && (
            <p role="alert" className="px-1 text-sm font-medium text-red-700">
              {error}
            </p>
          )}
        </>
      )}
    </section>
  );
}
