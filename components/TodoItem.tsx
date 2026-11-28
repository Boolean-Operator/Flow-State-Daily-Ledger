// components/TodoItem.tsx
"use client";

import { Task } from "@/lib/types";
import {
  addTaskToWeeklyRadarAction,
  archiveTasksAction,
  updateTaskAction,
} from "@/lib/actions";
import { useId, useState, useTransition } from "react";
import { Button } from "./ui/button";
import { Archive, Pencil, Target } from "lucide-react";

export default function TodoItem({
  collectionId,
  task,
  selectionMode = false,
  selected = false,
  onSelectedChange,
  onArchived,
  onWeeklyRadar = false,
  onWeeklyRadarManually = false,
}: {
  collectionId: string;
  task: Task;
  selectionMode?: boolean;
  selected?: boolean;
  onSelectedChange?: (selected: boolean) => void;
  onArchived?: (task: Task) => void;
  onWeeklyRadar?: boolean;
  onWeeklyRadarManually?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(task.title);
  const [targetDate, setTargetDate] = useState(task.targetDate ?? "");
  const [priority, setPriority] = useState<number | undefined>(
    task.priority ?? undefined,
  );
  const [radarAddedManually, setRadarAddedManually] = useState(
    onWeeklyRadarManually,
  );
  const [radarError, setRadarError] = useState<string | null>(null);
  const [isRadarPending, startRadarTransition] = useTransition();
  const radarTooltipId = useId();
  const radarTooltipText = radarAddedManually
    ? "On Weekly Radar"
    : onWeeklyRadar
      ? "Keep on Weekly Radar"
      : "Add to Weekly Radar";

  async function save() {
    await updateTaskAction(collectionId, task.id, {
      title,
      targetDate: targetDate || null,
      priority: priority ?? null,
    });
    setEditing(false);
  }

  async function toggleCompleted() {
    await updateTaskAction(collectionId, task.id, {
      status: task.status === "COMPLETED" ? "OPEN" : "COMPLETED",
    });
  }

  async function archive() {
    await archiveTasksAction(collectionId, [task.id]);
    onArchived?.(task);
  }

  function addToWeeklyRadar() {
    setRadarError(null);
    startRadarTransition(async () => {
      try {
        await addTaskToWeeklyRadarAction(task.id, collectionId);
        setRadarAddedManually(true);
      } catch (caughtError) {
        setRadarError(
          caughtError instanceof Error
            ? caughtError.message
            : "The task could not be added to Weekly Radar.",
        );
      }
    });
  }

  if (editing) {
    return (
      <div className="flex flex-col space-y-2 rounded border p-3">
        <input
          className="w-full rounded border px-2 py-2"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_6rem] gap-2">
            <input
              type="date"
              aria-label="Target date"
              className="min-w-0 max-w-full rounded-md border px-2 py-2"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
            />
            <select
              aria-label="Priority"
              className="h-10 min-w-0 rounded-md border bg-white px-2"
              value={priority === undefined ? "" : priority}
              onChange={(e) =>
                setPriority(e.target.value ? Number(e.target.value) : undefined)
              }
            >
              <option value="">No priority</option>
              {[1, 2, 3, 4, 5].map((value) => (
                <option key={value} value={value}>
                  P{value}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <Button className="bg-green-600 text-white" onClick={save}>
              Save
            </Button>
            <Button className="bg-amber-400" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded border p-3 ${
        selected ? "border-blue-400 bg-blue-50/60" : ""
      }`}
    >
      <div className="flex min-w-0 items-start gap-2">
        <div className="flex min-w-0 flex-1 items-start gap-2">
          {selectionMode ? (
            <input
              type="checkbox"
              aria-label={`Select ${task.title}`}
              className="mt-1 size-5 shrink-0 accent-blue-700"
              checked={selected}
              onChange={(event) => onSelectedChange?.(event.target.checked)}
            />
          ) : (
            <input
              type="checkbox"
              aria-label={`Mark ${task.title} complete`}
              className="mt-1 size-5 shrink-0 accent-green-700"
              checked={task.status === "COMPLETED"}
              onChange={toggleCompleted}
            />
          )}
          <div className="min-w-0 flex-1">
            <span
              className={`block break-words ${
                task.status === "COMPLETED" ? "line-through" : ""
              }`}
            >
              {task.title}
            </span>
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm">
              {task.targetDate && (
                <span className="text-gray-500">{task.targetDate}</span>
              )}
              {typeof task.priority === "number" && (
                <span className="text-blue-600">Priority: {task.priority}</span>
              )}
            </div>
          </div>
        </div>

        {!selectionMode && (
          <div className="flex shrink-0 items-center gap-1">
            {(task.status === "OPEN" || task.status === "IN_PROGRESS") && (
              <span className="group/radar relative inline-flex">
                <Button
                  variant="outline"
                  size="icon-sm"
                  className={
                    onWeeklyRadar || radarAddedManually
                      ? "bg-blue-50 text-blue-700"
                      : "bg-white text-slate-500 hover:bg-blue-600 hover:text-white"
                  }
                  onClick={addToWeeklyRadar}
                  disabled={radarAddedManually || isRadarPending}
                  aria-label={
                    radarAddedManually
                      ? `${task.title} is on Weekly Radar`
                      : onWeeklyRadar
                        ? `Keep ${task.title} on Weekly Radar after this week`
                      : `Add ${task.title} to Weekly Radar`
                  }
                  aria-describedby={radarTooltipId}
                >
                  <Target />
                </Button>
                <span
                  id={radarTooltipId}
                  role="tooltip"
                  className="pointer-events-none absolute right-0 bottom-full z-20 mb-2 w-max max-w-48 rounded-md bg-slate-900 px-2 py-1 text-xs font-medium text-white opacity-0 shadow-lg transition-opacity group-hover/radar:opacity-100 group-focus-within/radar:opacity-100"
                >
                  {radarTooltipText}
                </span>
              </span>
            )}
            <Button
              variant="outline"
              size="icon-sm"
              className="bg-white text-blue-600 hover:bg-blue-600 hover:text-white"
              onClick={() => setEditing(true)}
              aria-label={`Edit ${task.title}`}
              title="Edit item"
            >
              <Pencil />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              className="bg-white text-amber-700 hover:bg-amber-700 hover:text-white"
              onClick={archive}
              aria-label={`Archive ${task.title}`}
              title="Archive item"
            >
              <Archive />
            </Button>
          </div>
        )}
      </div>
      {radarError && (
        <p role="alert" className="mt-2 text-xs font-medium text-red-700">
          {radarError}
        </p>
      )}
    </div>
  );
}
