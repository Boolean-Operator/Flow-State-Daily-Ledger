"use server";

import { revalidatePath } from "next/cache";
import * as dal from "./data";
import {
  AppSettings,
  CalendarExceptionKind,
  DailySection,
  StandupItem,
  TaskArea,
  TaskUpdate,
  WrapUpDecision,
  WrapUpStandupDraftItem,
} from "./types";
import { getTodayDateKey } from "./dates";

function revalidateCollection(collectionId?: string) {
  revalidatePath("/");
  revalidatePath("/collections");
  if (collectionId) revalidatePath(`/lists/${collectionId}`);
}

function revalidateWeeklyRadar(collectionId?: string) {
  revalidatePath("/");
  revalidatePath("/collections");
  if (collectionId) revalidatePath(`/lists/${collectionId}`);
}

function revalidateDailyLedger() {
  revalidatePath("/");
  revalidatePath("/collections");
}

export async function updateAppSettingsAction(
  settings: AppSettings,
): Promise<AppSettings> {
  const validated = await dal.updateAppSettings(settings);
  revalidatePath("/");
  revalidatePath("/collections");
  revalidatePath("/settings");
  return validated;
}

export async function setCalendarExceptionAction(
  date: string,
  kind: CalendarExceptionKind,
  label: string | null,
) {
  const day = await dal.setCalendarException(date, kind, label);
  revalidateDailyLedger();
  return day;
}

export async function clearCalendarExceptionAction(date: string) {
  const day = await dal.clearCalendarException(date);
  revalidateDailyLedger();
  return day;
}

export async function createProjectAction(
  title: string,
  area: TaskArea = "UNCLASSIFIED",
) {
  await dal.createProject(title, area);
  revalidateCollection();
}

export async function updateProjectTitleAction(id: string, title: string) {
  await dal.updateProjectTitle(id, title);
  revalidateCollection(id);
}

export async function updateProjectAreaAction(id: string, area: TaskArea) {
  await dal.updateProjectArea(id, area);
  revalidateCollection(id);
}

export async function archiveProjectAction(id: string) {
  await dal.archiveProject(id);
  revalidateCollection(id);
}

export async function addTaskAction(
  collectionId: string,
  title: string,
  targetDate: string,
  priority?: number,
) {
  await dal.addTaskToCollection(collectionId, {
    title,
    targetDate: targetDate || null,
    priority: priority ?? null,
  });
  revalidateCollection(collectionId);
}

export async function updateTaskAction(
  collectionId: string,
  taskId: string,
  updates: TaskUpdate,
) {
  await dal.updateTask(taskId, updates);
  revalidateCollection(collectionId);
}

export async function deleteTaskAction(
  collectionId: string,
  taskId: string,
) {
  await dal.deleteTask(taskId);
  revalidateCollection(collectionId);
}

export async function moveTasksAction(
  sourceCollectionId: string,
  taskIds: string[],
  destinationCollectionId: string,
) {
  await dal.moveTasks(taskIds, destinationCollectionId);
  revalidateCollection(sourceCollectionId);
  revalidateCollection(destinationCollectionId);
}

export async function createProjectFromTasksAction(
  sourceCollectionId: string,
  title: string,
  taskIds: string[],
) {
  await dal.createProjectFromTasks(title, taskIds);
  revalidateCollection(sourceCollectionId);
  revalidateCollection();
}

export async function archiveTasksAction(
  collectionId: string,
  taskIds: string[],
) {
  await dal.archiveTasks(taskIds);
  revalidateCollection(collectionId);
}

export async function restoreArchivedTasksAction(
  collectionId: string,
  taskIds: string[],
) {
  await dal.restoreArchivedTasks(taskIds);
  revalidateCollection(collectionId);
}

export async function deleteTasksAction(
  collectionId: string,
  taskIds: string[],
) {
  await dal.deleteTasks(taskIds);
  revalidateCollection(collectionId);
}

export async function reorderTasksAction(
  collectionId: string,
  taskIds: string[],
) {
  await dal.reorderTasks(collectionId, taskIds);
  revalidateCollection(collectionId);
}

export async function addTaskToWeeklyRadarAction(
  taskId: string,
  collectionId?: string,
) {
  const entry = await dal.addTaskToWeeklyRadar(taskId);
  revalidateWeeklyRadar(collectionId);
  return entry;
}

export async function removeTaskFromWeeklyRadarAction(taskId: string) {
  await dal.removeTaskFromWeeklyRadar(taskId);
  revalidateWeeklyRadar();
}

export async function reorderWeeklyRadarAction(entryIds: string[]) {
  await dal.reorderWeeklyRadar(entryIds);
  revalidateWeeklyRadar();
}

export async function addWeeklyRadarTaskToActiveLedgerAction(
  taskId: string,
  section: DailySection,
) {
  await dal.addWeeklyRadarTaskToActiveLedger(taskId, section);
  revalidateWeeklyRadar();
}

export async function createDailyTaskAction(
  date: string,
  section: DailySection,
  title: string,
  projectId: string | null = null,
) {
  await dal.createDailyTask(date, section, title, projectId);
  revalidateDailyLedger();
}

export async function addTaskToDailyLedgerAction(
  date: string,
  taskId: string,
  section: DailySection,
) {
  await dal.addTaskToDailyLedger(date, taskId, section);
  revalidateDailyLedger();
}

export async function wrapUpDailyLedgerAction(
  ledgerId: string,
  decisions: WrapUpDecision[],
  standupDraft: WrapUpStandupDraftItem[],
) {
  await dal.wrapUpDailyLedger(
    ledgerId,
    getTodayDateKey(),
    decisions,
    standupDraft,
  );
  revalidateDailyLedger();
}

export async function setDailyTaskCompletedAction(
  entryId: string,
  completed: boolean,
) {
  await dal.setDailyTaskCompleted(entryId, completed);
  revalidateDailyLedger();
}

export async function updateDailyTaskTitleAction(
  entryId: string,
  title: string,
) {
  await dal.updateDailyTaskTitle(entryId, title);
  revalidateDailyLedger();
}

export async function moveDailyEntryAction(
  entryId: string,
  section: DailySection,
) {
  await dal.moveDailyEntry(entryId, section);
  revalidateDailyLedger();
}

export async function removeDailyEntryAction(entryId: string) {
  await dal.removeDailyEntry(entryId);
  revalidateDailyLedger();
}

export async function reorderDailyEntriesAction(
  ledgerId: string,
  section: DailySection,
  entryIds: string[],
) {
  await dal.reorderDailyEntries(ledgerId, section, entryIds);
  revalidateDailyLedger();
}

export async function addStandupItemAction(
  ledgerId: string,
  content: string,
) {
  await dal.addStandupItem(ledgerId, content);
  revalidateDailyLedger();
}

export async function updateStandupItemAction(
  itemId: string,
  content: string,
) {
  await dal.updateStandupItem(itemId, content);
  revalidateDailyLedger();
}

export async function reorderStandupItemsAction(
  ledgerId: string,
  itemIds: string[],
) {
  await dal.reorderStandupItems(ledgerId, itemIds);
  revalidateDailyLedger();
}

export async function deleteStandupItemAction(itemId: string) {
  const item = await dal.deleteStandupItem(itemId);
  revalidateDailyLedger();
  return item;
}

export async function restoreStandupItemAction(item: StandupItem) {
  const restoredItem = await dal.restoreStandupItem(item);
  revalidateDailyLedger();
  return restoredItem;
}
