"use client";

import { FormEvent, useEffect, useState, useTransition } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  CalendarDays,
  CalendarCheck2,
  CheckCircle2,
  ChevronDown,
  Inbox,
  Pencil,
  Plus,
  RotateCcw,
  TriangleAlert,
  X,
} from "lucide-react";
import WrapUpFlow from "@/components/daily/WrapUpFlow";
import {
  addStandupItemAction,
  addTaskToDailyLedgerAction,
  clearCalendarExceptionAction,
  createDailyTaskAction,
  deleteStandupItemAction,
  moveDailyEntryAction,
  removeDailyEntryAction,
  reorderDailyEntriesAction,
  reorderStandupItemsAction,
  restoreStandupItemAction,
  setDailyTaskCompletedAction,
  setCalendarExceptionAction,
  updateDailyTaskTitleAction,
  updateStandupItemAction,
} from "@/lib/actions";
import {
  AvailableTaskView,
  CalendarDayStatus,
  CalendarExceptionKind,
  DailyLedgerView,
  DailySection,
  DailyTaskView,
  StandupItem,
} from "@/lib/types";
import { formatLedgerDate } from "@/lib/dates";

const sectionStyles = {
  WORK: {
    label: "Work",
    shortLabel: "Work",
    border: "border-blue-200",
    header: "bg-blue-50 text-blue-950",
    accent: "bg-blue-600",
  },
  PERSONAL: {
    label: "Personal",
    shortLabel: "Personal",
    border: "border-emerald-200",
    header: "bg-emerald-50 text-emerald-950",
    accent: "bg-emerald-600",
  },
} as const;

// Account-backed settings will replace this beta default when authentication
// and user profiles are introduced.
const DEFAULT_WRAP_UP_HOUR = 18;
const DISMISSED_WRAP_UP_PROMPT_KEY = "fsdl:dismissed-wrap-up-prompt-ledger";

const calendarKindLabels: Record<CalendarExceptionKind, string> = {
  HOLIDAY: "Holiday",
  PTO: "PTO / vacation",
  DAY_OFF: "Day off",
  WORKDAY: "Workday override",
};

function DayScheduleControl({ day }: { day: CalendarDayStatus }) {
  const [expanded, setExpanded] = useState(false);
  const [kind, setKind] = useState<CalendarExceptionKind | "DEFAULT">(
    day.exception?.kind ?? "DEFAULT",
  );
  const [label, setLabel] = useState(day.exception?.label ?? "");
  const [isPending, startTransition] = useTransition();

  const statusLabel = day.exception
    ? calendarKindLabels[day.exception.kind]
    : day.holidayLabel
      ? day.holidayLabel
    : day.isDefaultWeekend
      ? "Weekend"
      : "Workday";

  function save() {
    startTransition(async () => {
      if (kind === "DEFAULT") {
        await clearCalendarExceptionAction(day.date);
      } else {
        await setCalendarExceptionAction(day.date, kind, label || null);
      }
      setExpanded(false);
    });
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <span className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <CalendarDays className="size-4 text-slate-500" />
          Day schedule
        </span>
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-bold ${
            day.isWorkday
              ? "bg-blue-50 text-blue-700"
              : "bg-slate-100 text-slate-700"
          }`}
        >
          {day.exception?.label ?? statusLabel}
        </span>
      </button>

      {expanded && (
        <div className="space-y-3 border-t border-slate-200 p-4">
          <label className="block">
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

          {kind !== "DEFAULT" && (
            <label className="block">
              <span className="text-xs font-semibold text-slate-600">
                Optional label
              </span>
              <input
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                placeholder="Example: Thanksgiving"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </label>
          )}

          <p className="text-xs leading-5 text-slate-500">
            Non-working dates keep Work and Personal available but move any
            unpresented Standup recap to the next workday.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={save}
              className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-bold text-white disabled:opacity-50"
            >
              {isPending ? "Saving…" : "Save schedule"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function DailyTaskRow({
  item,
  section,
  index,
  sectionItems,
  ledgerId,
}: {
  item: DailyTaskView;
  section: DailySection;
  index: number;
  sectionItems: DailyTaskView[];
  ledgerId: string;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(item.task.title);
  const [isPending, startTransition] = useTransition();
  const completed = item.entry.outcome === "COMPLETED";

  function reorder(direction: -1 | 1) {
    const destination = index + direction;
    if (destination < 0 || destination >= sectionItems.length) return;
    const ids = sectionItems.map((candidate) => candidate.entry.id);
    [ids[index], ids[destination]] = [ids[destination], ids[index]];
    startTransition(async () => {
      await reorderDailyEntriesAction(ledgerId, section, ids);
    });
  }

  function saveTitle(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    startTransition(async () => {
      await updateDailyTaskTitleAction(item.entry.id, title);
      setEditing(false);
    });
  }

  return (
    <li
      className={`border-b border-slate-200 px-3 py-3 last:border-b-0 ${
        isPending ? "opacity-60" : ""
      }`}
    >
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-2 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
        <input
          type="checkbox"
          aria-label={`Mark ${item.task.title} complete`}
          checked={completed}
          disabled={isPending}
          onChange={(event) => {
            const checked = event.target.checked;
            startTransition(async () => {
              await setDailyTaskCompletedAction(item.entry.id, checked);
            });
          }}
          className="mt-1 size-5 shrink-0 cursor-pointer accent-slate-800"
        />

        <div className="min-w-0 flex-1">
          {editing ? (
            <form onSubmit={saveTitle} className="flex gap-2">
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                autoFocus
                className="min-w-0 flex-1 rounded-md border border-slate-300 px-2 py-1 text-base"
              />
              <button className="text-sm font-semibold text-blue-700">Save</button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className={`text-left text-base font-medium leading-snug ${
                completed ? "text-slate-400 line-through" : "text-slate-900"
              }`}
            >
              {item.task.title}
            </button>
          )}

          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
            {item.projectTitle && <span>{item.projectTitle}</span>}
            {item.task.targetDate && <span>Target {item.task.targetDate}</span>}
            {item.task.priority && <span>P{item.task.priority}</span>}
          </div>
        </div>

        <div className="col-start-2 flex items-center justify-end gap-0.5 sm:col-start-3 sm:row-start-1">
          <button
            type="button"
            aria-label="Edit task"
            title="Edit task"
            onClick={() => setEditing((value) => !value)}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <Pencil className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Move task up"
            title="Move up"
            disabled={index === 0 || isPending}
            onClick={() => reorder(-1)}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-20"
          >
            <ArrowUp className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Move task down"
            title="Move down"
            disabled={index === sectionItems.length - 1 || isPending}
            onClick={() => reorder(1)}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-20"
          >
            <ArrowDown className="size-4" />
          </button>
          <button
            type="button"
            aria-label={`Move to ${section === "WORK" ? "Personal" : "Work"}`}
            title={`Move to ${section === "WORK" ? "Personal" : "Work"}`}
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                await moveDailyEntryAction(
                  item.entry.id,
                  section === "WORK" ? "PERSONAL" : "WORK",
                );
              })
            }
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <ArrowUpRight className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Remove from today"
            title="Remove from today"
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                await removeDailyEntryAction(item.entry.id);
              })
            }
            className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>
    </li>
  );
}

function DailySectionCard({
  section,
  items,
  ledgerId,
}: {
  section: DailySection;
  items: DailyTaskView[];
  ledgerId: string;
}) {
  const [expanded, setExpanded] = useState(true);
  const styles = sectionStyles[section];
  const completeCount = items.filter(
    (item) => item.entry.outcome === "COMPLETED",
  ).length;

  return (
    <section className={`overflow-hidden rounded-xl border bg-white ${styles.border}`}>
      <header className={styles.header}>
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
        >
          <span className="flex items-center gap-2">
            <span className={`h-5 w-1 rounded-full ${styles.accent}`} />
            <span className="font-bold">{styles.label}</span>
          </span>
          <span className="flex shrink-0 items-center gap-2">
            <span className="text-xs font-semibold opacity-70">
              {completeCount}/{items.length} done
            </span>
            <ChevronDown
              className={`size-4 transition-transform ${
                expanded ? "rotate-180" : ""
              }`}
            />
          </span>
        </button>
      </header>

      {expanded &&
        (items.length ? (
          <ul>
            {items.map((item, index) => (
              <DailyTaskRow
                key={item.entry.id}
                item={item}
                section={section}
                index={index}
                sectionItems={items}
                ledgerId={ledgerId}
              />
            ))}
          </ul>
        ) : (
          <div className="px-4 py-7 text-center text-sm text-slate-400">
            Nothing planned here yet.
          </div>
        ))}
    </section>
  );
}

function StandupItemRow({
  item,
  canMoveUp,
  canMoveDown,
  isOrderPending,
  onDelete,
  onMove,
}: {
  item: StandupItem;
  canMoveUp: boolean;
  canMoveDown: boolean;
  isOrderPending: boolean;
  onDelete: (itemId: string) => Promise<void>;
  onMove: (itemId: string, direction: -1 | 1) => void;
}) {
  const initialContent = item.detail
    ? `${item.summary}\n${item.detail}`
    : item.summary;
  const [editing, setEditing] = useState(false);
  const [content, setContent] = useState(initialContent);
  const [isPending, startTransition] = useTransition();

  function save(event: FormEvent) {
    event.preventDefault();
    if (!content.trim()) return;
    startTransition(async () => {
      await updateStandupItemAction(item.id, content);
      setEditing(false);
    });
  }

  return (
    <li className={`flex items-start gap-2 ${isPending ? "opacity-60" : ""}`}>
      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-amber-600" />
      {editing ? (
        <form onSubmit={save} className="min-w-0 flex-1 space-y-2">
          <textarea
            value={content}
            onChange={(event) => setContent(event.target.value)}
            rows={Math.max(2, content.split("\n").length)}
            autoFocus
            className="w-full resize-y rounded-md border border-amber-300 bg-white px-2 py-1.5 text-sm text-slate-800"
          />
          <div className="flex items-center gap-3">
            <button className="text-xs font-bold text-amber-800">Save</button>
            <button
              type="button"
              onClick={() => {
                setContent(initialContent);
                setEditing(false);
              }}
              className="text-xs text-slate-500"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="min-w-0 flex-1 whitespace-pre-wrap text-left text-sm font-medium leading-6 text-slate-800"
        >
          {initialContent}
        </button>
      )}
      {!editing && (
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={() => setEditing(true)}
            aria-label="Edit standup item"
            className="rounded p-1.5 text-amber-700/50 hover:bg-amber-100 hover:text-amber-800"
          >
            <Pencil className="size-3.5" />
          </button>
          <button
            type="button"
            disabled={!canMoveUp || isOrderPending || isPending}
            onClick={() => onMove(item.id, -1)}
            aria-label="Move standup item up"
            className="rounded p-1.5 text-amber-700/50 hover:bg-amber-100 hover:text-amber-800 disabled:opacity-20"
          >
            <ArrowUp className="size-3.5" />
          </button>
          <button
            type="button"
            disabled={!canMoveDown || isOrderPending || isPending}
            onClick={() => onMove(item.id, 1)}
            aria-label="Move standup item down"
            className="rounded p-1.5 text-amber-700/50 hover:bg-amber-100 hover:text-amber-800 disabled:opacity-20"
          >
            <ArrowDown className="size-3.5" />
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                await onDelete(item.id);
              })
            }
            aria-label="Remove from standup"
            title="Remove from standup"
            className="rounded p-1.5 text-amber-700/50 hover:bg-red-50 hover:text-red-600"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}
    </li>
  );
}

function StandupSection({
  ledgerId,
  items,
  onWrapUp,
}: {
  ledgerId: string;
  items: StandupItem[];
  onWrapUp?: () => void;
}) {
  const [content, setContent] = useState("");
  const [expanded, setExpanded] = useState(true);
  const [undoCandidate, setUndoCandidate] = useState<StandupItem | null>(null);
  const [undoError, setUndoError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isOrderPending, startOrderTransition] = useTransition();
  const [isUndoPending, startUndoTransition] = useTransition();

  useEffect(() => {
    if ((!undoCandidate && !undoError) || isUndoPending) return;

    const timeoutId = window.setTimeout(() => {
      setUndoCandidate(null);
      setUndoError(null);
    }, 7000);

    return () => window.clearTimeout(timeoutId);
  }, [isUndoPending, undoCandidate, undoError]);

  function addItem(event: FormEvent) {
    event.preventDefault();
    if (!content.trim()) return;
    startTransition(async () => {
      await addStandupItemAction(ledgerId, content);
      setContent("");
    });
  }

  async function deleteItem(itemId: string) {
    try {
      const deletedItem = await deleteStandupItemAction(itemId);
      setUndoCandidate(deletedItem);
      setUndoError(null);
    } catch (cause) {
      setUndoError(
        cause instanceof Error
          ? cause.message
          : "The standup item could not be removed.",
      );
    }
  }

  function moveItem(itemId: string, direction: -1 | 1) {
    const currentIndex = items.findIndex((item) => item.id === itemId);
    const destinationIndex = currentIndex + direction;
    if (
      currentIndex < 0 ||
      destinationIndex < 0 ||
      destinationIndex >= items.length
    ) {
      return;
    }

    const itemIds = items.map((item) => item.id);
    [itemIds[currentIndex], itemIds[destinationIndex]] = [
      itemIds[destinationIndex],
      itemIds[currentIndex],
    ];
    startOrderTransition(async () => {
      await reorderStandupItemsAction(ledgerId, itemIds);
    });
  }

  function undoDelete() {
    if (!undoCandidate) return;
    startUndoTransition(async () => {
      try {
        await restoreStandupItemAction(undoCandidate);
        setUndoCandidate(null);
        setUndoError(null);
      } catch (cause) {
        setUndoError(
          cause instanceof Error
            ? cause.message
            : "The standup item could not be restored.",
        );
      }
    });
  }

  return (
    <section className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
        >
          <p className="truncate text-xs font-bold uppercase tracking-[0.16em] text-amber-700">
            Yesterday Review / Standup Items
          </p>
        </button>
        {onWrapUp && (
          <button
            type="button"
            onClick={onWrapUp}
            className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-white/80 px-2.5 text-xs font-bold text-amber-900 shadow-sm transition hover:border-amber-500 hover:bg-amber-100 hover:text-amber-950 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
          >
            <CalendarCheck2 className="size-3.5" />
            Wrap up
          </button>
        )}
        <span className="hidden shrink-0 rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-800 sm:inline-flex">
          {items.length} items
        </span>
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          aria-label={expanded ? "Collapse standup items" : "Expand standup items"}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-amber-700 transition hover:bg-amber-100"
        >
          <ChevronDown
            className={`size-4 transition-transform ${
              expanded ? "rotate-180" : ""
            }`}
          />
        </button>
      </div>

      {expanded && (
        <>
          {items.length > 0 && (
            <ul className="mt-3 space-y-2 border-t border-amber-200 pt-3">
              {items.map((item, index) => (
                <StandupItemRow
                  key={item.id}
                  item={item}
                  canMoveUp={index > 0}
                  canMoveDown={index < items.length - 1}
                  isOrderPending={isOrderPending}
                  onDelete={deleteItem}
                  onMove={moveItem}
                />
              ))}
            </ul>
          )}
          <div className="mt-3 border-t border-amber-200 pt-3">
            <p className="mb-2 text-xs text-amber-800/70">
              One concise line is ideal; use extra lines or typed bullets when
              useful.
            </p>
            <form onSubmit={addItem} className="flex items-end gap-2">
              <textarea
                value={content}
                onChange={(event) => setContent(event.target.value)}
                rows={2}
                placeholder={"Add a standup item…\n• Optional supporting point"}
                className="min-w-0 flex-1 resize-y rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-amber-500"
              />
              <button
                disabled={isPending || !content.trim()}
                className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-amber-700 text-white disabled:opacity-40"
                aria-label="Add standup item"
              >
                <Plus className="size-4" />
              </button>
            </form>
          </div>
        </>
      )}

      {(undoCandidate || undoError) && (
        <div
          role={undoError ? "alert" : "status"}
          aria-live="polite"
          className="fixed bottom-4 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-slate-950 shadow-2xl ring-1 ring-amber-200"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800">
              <RotateCcw className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="block font-bold">
                {undoError ?? "Standup item removed"}
              </span>
              {!undoError && (
                <span className="block text-xs text-slate-600">
                  Restore it before this notice closes.
                </span>
              )}
            </span>
          </span>
          {undoCandidate && (
            <button
              type="button"
              onClick={undoDelete}
              disabled={isUndoPending}
              className="shrink-0 rounded-lg bg-amber-700 px-3 py-2 font-bold text-white shadow-sm transition hover:bg-amber-800 disabled:opacity-50"
            >
              {isUndoPending ? "Restoring…" : "Undo"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

export default function DailyLedgerPage({
  ledger,
  availableTasks,
  calendarDay,
  todayDate,
}: {
  ledger: DailyLedgerView;
  availableTasks: AvailableTaskView[];
  calendarDay: CalendarDayStatus;
  todayDate: string;
}) {
  const [title, setTitle] = useState("");
  const [wrappingUp, setWrappingUp] = useState(false);
  const [captureExpanded, setCaptureExpanded] = useState(false);
  const [captureSection, setCaptureSection] = useState<DailySection>("WORK");
  const [selectedTaskId, setSelectedTaskId] = useState("");
  const [pullSection, setPullSection] = useState<DailySection>("WORK");
  const [showEveningWrapUpPrompt, setShowEveningWrapUpPrompt] = useState(false);
  const [isPending, startTransition] = useTransition();
  const isRecovery = ledger.ledger.date < todayDate;
  const isFuture = ledger.ledger.date > todayDate;
  const isStandupDay = calendarDay.isWorkday;

  useEffect(() => {
    function updateEveningPrompt() {
      const dismissedLedgerId = window.localStorage.getItem(
        DISMISSED_WRAP_UP_PROMPT_KEY,
      );
      setShowEveningWrapUpPrompt(
        !isFuture &&
          new Date().getHours() >= DEFAULT_WRAP_UP_HOUR &&
          dismissedLedgerId !== ledger.ledger.id,
      );
    }

    updateEveningPrompt();
    const intervalId = window.setInterval(updateEveningPrompt, 60_000);
    return () => window.clearInterval(intervalId);
  }, [isFuture, ledger.ledger.id]);

  function dismissEveningWrapUpPrompt() {
    window.localStorage.setItem(
      DISMISSED_WRAP_UP_PROMPT_KEY,
      ledger.ledger.id,
    );
    setShowEveningWrapUpPrompt(false);
  }

  function addNewTask(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    startTransition(async () => {
      await createDailyTaskAction(
        ledger.ledger.date,
        captureSection,
        title,
        null,
      );
      setTitle("");
      setCaptureExpanded(false);
    });
  }

  function closeCapture() {
    setTitle("");
    setCaptureExpanded(false);
  }

  function pullExistingTask(event: FormEvent) {
    event.preventDefault();
    if (!selectedTaskId) return;
    startTransition(async () => {
      await addTaskToDailyLedgerAction(
        ledger.ledger.date,
        selectedTaskId,
        pullSection,
      );
      setSelectedTaskId("");
    });
  }

  if (wrappingUp) {
    return (
      <WrapUpFlow
        ledger={ledger}
        todayDate={todayDate}
        onCancel={() => setWrappingUp(false)}
      />
    );
  }

  return (
    <div className="space-y-5">
      {isFuture && (
        <section
          role="status"
          className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm"
        >
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="size-4" />
          </span>
          <div>
            <p className="font-bold text-emerald-950">Today is wrapped up</p>
            <p className="mt-1 text-sm leading-5 text-emerald-800">
              Your next ledger is ready for {formatLedgerDate(ledger.ledger.date)}.
              You can adjust it now, but it cannot be wrapped up before that date.
            </p>
          </div>
        </section>
      )}

      {isRecovery && (
        <section className="rounded-xl border border-orange-300 bg-orange-50 p-4 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-orange-100 text-orange-700">
              <TriangleAlert className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-bold text-orange-950">
                This ledger still needs to be wrapped up
              </p>
              <p className="mt-1 text-sm leading-5 text-orange-800">
                Finish {formatLedgerDate(ledger.ledger.date)} before planning
                today. Its unfinished tasks will remain here until you decide
                what happens next.
              </p>
              <button
                type="button"
                onClick={() => setWrappingUp(true)}
                className="mt-3 inline-flex items-center gap-2 rounded-lg bg-orange-700 px-3.5 py-2 text-sm font-bold text-white hover:bg-orange-800"
              >
                <CalendarCheck2 className="size-4" />
                Finish previous day
              </button>
            </div>
          </div>
        </section>
      )}

      <DayScheduleControl day={calendarDay} />

      {!isRecovery && !isFuture && showEveningWrapUpPrompt && (
        <section className="relative rounded-xl border border-indigo-200 bg-indigo-50 p-4 pr-12 shadow-sm">
          <button
            type="button"
            onClick={dismissEveningWrapUpPrompt}
            aria-label="Dismiss wrap-up notice for today"
            title="Dismiss for today"
            className="absolute right-2 top-2 inline-flex size-8 items-center justify-center rounded-md text-indigo-600 transition hover:bg-indigo-100 hover:text-indigo-900"
          >
            <X className="size-4" />
          </button>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-bold text-indigo-950">Ready to wrap up?</p>
              <p className="mt-1 text-sm leading-5 text-indigo-800">
                Resolve today’s unfinished items and prepare the next ledger.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setWrappingUp(true)}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-800"
            >
              <CalendarCheck2 className="size-4" />
              Wrap up day
            </button>
          </div>
        </section>
      )}

      {isStandupDay && (
        <StandupSection
          ledgerId={ledger.ledger.id}
          items={ledger.standupItems}
          onWrapUp={
            isRecovery || isFuture ? undefined : () => setWrappingUp(true)
          }
        />
      )}

      {!isRecovery && !isFuture && !isStandupDay && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setWrappingUp(true)}
            className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50"
          >
            <CalendarCheck2 className="size-3.5" />
            Wrap up day
          </button>
        </div>
      )}

      {!isRecovery && (captureExpanded ? (
        <form
          onSubmit={addNewTask}
          className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
        >
          <div className="mb-3 flex items-center gap-2">
            <div className="grid min-w-0 flex-1 grid-cols-2 rounded-lg bg-slate-100 p-1">
              {(["WORK", "PERSONAL"] as DailySection[]).map((section) => (
                <button
                  key={section}
                  type="button"
                  onClick={() => {
                    setCaptureSection(section);
                  }}
                  className={`rounded-md px-3 py-2 text-sm font-semibold transition ${
                    captureSection === section
                      ? "bg-white text-slate-950 shadow-sm"
                      : "text-slate-500"
                  }`}
                >
                  {sectionStyles[section].shortLabel}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={closeCapture}
              aria-label="Cancel adding task"
              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="size-5" />
            </button>
          </div>
          <div className="flex gap-2">
            <input
              autoFocus
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") closeCapture();
              }}
              placeholder={`Add a ${sectionStyles[captureSection].shortLabel.toLowerCase()} task…`}
              className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2.5 text-base outline-none focus:border-slate-500"
            />
            <button
              disabled={isPending || !title.trim()}
              className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white disabled:opacity-40"
              aria-label="Add task"
            >
              <Plus className="size-5" />
            </button>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Saved to {captureSection === "WORK"
              ? "Work Backlog"
              : "Personal Back Burner"} and added to today’s {sectionStyles[
                captureSection
              ].shortLabel} list. You’ll review its outcome during Wrap Up.
          </p>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setCaptureExpanded(true)}
          className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
        >
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white">
            <Plus className="size-4" />
          </span>
          <span className="min-w-0 flex-1 text-sm font-semibold text-slate-700">
            Add a task…
          </span>
          <span className="text-xs font-medium text-slate-400">
            {sectionStyles[captureSection].shortLabel}
          </span>
        </button>
      ))}

      <DailySectionCard
        section="WORK"
        items={ledger.work}
        ledgerId={ledger.ledger.id}
      />
      <DailySectionCard
        section="PERSONAL"
        items={ledger.personal}
        ledgerId={ledger.ledger.id}
      />

      {!isRecovery && <details className="group rounded-xl border border-slate-200 bg-white">
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 font-semibold text-slate-800">
          <span className="flex items-center gap-2">
            <Inbox className="size-4 text-slate-500" />
            Pull into today
          </span>
          <span className="text-xs font-normal text-slate-500">
            {availableTasks.length} available
          </span>
        </summary>
        <form onSubmit={pullExistingTask} className="space-y-3 border-t p-4">
          <select
            value={selectedTaskId}
            onChange={(event) => setSelectedTaskId(event.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
          >
            <option value="">Choose a planning or project task…</option>
            {availableTasks.map(({ task, projectTitle }) => (
              <option key={task.id} value={task.id}>
                {projectTitle
                  ? `[${projectTitle}] `
                  : task.area === "WORK"
                    ? "[Work Backlog] "
                    : task.area === "PERSONAL"
                      ? "[Personal Back Burner] "
                      : "[Inbox] "}
                {task.title}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <select
              value={pullSection}
              onChange={(event) =>
                setPullSection(event.target.value as DailySection)
              }
              className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
            >
              <option value="WORK">Work</option>
              <option value="PERSONAL">Personal</option>
c            </select>
            <button
              disabled={isPending || !selectedTaskId}
              className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
            >
              Add to today
            </button>
          </div>
        </form>
      </details>}
    </div>
  );
}
