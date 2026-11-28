import { promises as fs } from "fs";
import path from "path";
import {
  ArchivedTaskView,
  AppSettings,
  AppSettingsSchema,
  AvailableTaskView,
  CalendarDayStatus,
  CalendarException,
  CalendarExceptionSchema,
  CalendarExceptionKind,
  DataStore,
  DataStoreSchema,
  DEFAULT_APP_SETTINGS,
  DailyLedger,
  DailyLedgerView,
  DailySection,
  INBOX_ID,
  PERSONAL_BACK_BURNER_ID,
  Project,
  RadarEntry,
  StandupItem,
  StandupItemSchema,
  Task,
  TaskArea,
  TaskCollection,
  TaskUpdate,
  WrapUpDecision,
  WrapUpStandupDraftItem,
  WeeklyRadarView,
  WORK_BACKLOG_ID,
} from "./types";
import {
  getCalendarDayStatus as getCalendarDayStatusFromCalendar,
  getNextWorkdayDateKey,
  getRolloverDateKey,
  getTodayDateKey,
  isDateInWeek,
} from "./dates";

const DATA_PATH = path.join(process.cwd(), "dummy-data.json");

function getCalendarExceptions(data: DataStore): CalendarException[] {
  return data.calendarExceptions ?? [];
}

function getStandupPresentationDate(data: DataStore, item: StandupItem) {
  if (item.presentationDate) return item.presentationDate;
  return (
    data.dailyLedgers.find((ledger) => ledger.id === item.ledgerId)?.date ?? null
  );
}

const systemCollections: Array<{
  id: string;
  title: string;
  area: TaskArea;
}> = [
  { id: INBOX_ID, title: "Inbox", area: "UNCLASSIFIED" },
  { id: WORK_BACKLOG_ID, title: "Work Backlog", area: "WORK" },
  {
    id: PERSONAL_BACK_BURNER_ID,
    title: "Personal Back Burner",
    area: "PERSONAL",
  },
];

function getSystemCollection(collectionId: string) {
  return systemCollections.find((collection) => collection.id === collectionId);
}

function taskBelongsToCollection(task: Task, collectionId: string) {
  const systemCollection = getSystemCollection(collectionId);
  return systemCollection
    ? task.projectId === null && task.area === systemCollection.area
    : task.projectId === collectionId;
}

function sortTasks(tasks: Task[]) {
  return [...tasks].sort((a, b) => a.sortOrder - b.sortOrder);
}

function getTaskPlanningDate(task: Task) {
  return task.hardDueDate ?? task.targetDate;
}

function sortProjectTasks(tasks: Task[], today = getTodayDateKey()) {
  return [...tasks].sort((a, b) => {
    const aActive = isActiveTask(a);
    const bActive = isActiveTask(b);
    if (aActive !== bActive) return aActive ? -1 : 1;
    if (!aActive) return a.sortOrder - b.sortOrder;

    const aDate = getTaskPlanningDate(a);
    const bDate = getTaskPlanningDate(b);
    const aDueNow = aDate !== null && aDate <= today;
    const bDueNow = bDate !== null && bDate <= today;

    return (
      Number(bDueNow) - Number(aDueNow) ||
      (a.priority ?? 99) - (b.priority ?? 99) ||
      (aDate ?? "9999-12-31").localeCompare(bDate ?? "9999-12-31") ||
      a.sortOrder - b.sortOrder
    );
  });
}

function isVisibleCollectionTask(task: Task) {
  return task.status !== "ARCHIVED";
}

function isActiveTask(task: Task) {
  return task.status === "OPEN" || task.status === "IN_PROGRESS";
}

function removeActiveRadarEntriesForTask(
  data: DataStore,
  taskId: string,
  removedAt = new Date().toISOString(),
) {
  for (const entry of data.radarEntries) {
    if (entry.taskId === taskId && entry.status === "ACTIVE") {
      entry.status = "REMOVED";
      entry.removedAt = removedAt;
    }
  }
}

function getCollectionTasks(data: DataStore, collectionId: string) {
  return data.tasks.filter(
    (task) =>
      taskBelongsToCollection(task, collectionId) &&
      isVisibleCollectionTask(task),
  );
}

export async function readData(): Promise<DataStore> {
  const raw = await fs.readFile(DATA_PATH, "utf-8");
  const parsed = DataStoreSchema.safeParse(JSON.parse(raw));

  if (!parsed.success) {
    throw new Error(
      `dummy-data.json failed schema validation:\n${parsed.error.message}`,
    );
  }

  return parsed.data;
}

export async function writeData(data: DataStore): Promise<void> {
  const validated = DataStoreSchema.parse(data);
  const temporaryPath = `${DATA_PATH}.tmp`;
  await fs.writeFile(temporaryPath, `${JSON.stringify(validated, null, 2)}\n`);
  await fs.rename(temporaryPath, DATA_PATH);
}

export async function getAppSettings(): Promise<AppSettings> {
  const data = await readData();
  return AppSettingsSchema.parse(data.settings ?? DEFAULT_APP_SETTINGS);
}

export async function updateAppSettings(settings: unknown): Promise<AppSettings> {
  const validated = AppSettingsSchema.parse(settings);
  const data = await readData();
  data.settings = validated;
  await writeData(data);
  return validated;
}

export async function getCalendarDay(
  date: string,
): Promise<CalendarDayStatus> {
  const data = await readData();
  return getCalendarDayStatusFromCalendar(date, getCalendarExceptions(data));
}

export async function getCalendarSchedule(): Promise<CalendarException[]> {
  const data = await readData();
  return getCalendarExceptions(data);
}

export async function setCalendarException(
  date: string,
  kind: CalendarExceptionKind,
  label: string | null,
): Promise<CalendarDayStatus> {
  const data = await readData();
  const exceptions = getCalendarExceptions(data);
  const existing = exceptions.find((candidate) => candidate.date === date);
  const exception = CalendarExceptionSchema.parse({
    date,
    kind,
    label: label?.trim() || null,
    createdAt: existing?.createdAt ?? new Date().toISOString(),
  });

  data.calendarExceptions = [
    ...exceptions.filter((candidate) => candidate.date !== date),
    exception,
  ].sort((a, b) => a.date.localeCompare(b.date));

  if (kind !== "WORKDAY") {
    const movingItems = data.standupItems
      .filter((item) => getStandupPresentationDate(data, item) === date)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const nextPresentationDate = getNextWorkdayDateKey(
      date,
      data.calendarExceptions,
    );
    let nextSortOrder = data.standupItems.filter(
      (item) =>
        !movingItems.some((movingItem) => movingItem.id === item.id) &&
        getStandupPresentationDate(data, item) === nextPresentationDate,
    ).length;

    for (const item of movingItems) {
      item.presentationDate = nextPresentationDate;
      item.sortOrder = nextSortOrder;
      nextSortOrder += 1;
    }
  }

  await writeData(data);
  return getCalendarDayStatusFromCalendar(date, data.calendarExceptions);
}

export async function clearCalendarException(
  date: string,
): Promise<CalendarDayStatus> {
  const data = await readData();
  data.calendarExceptions = getCalendarExceptions(data).filter(
    (candidate) => candidate.date !== date,
  );
  await writeData(data);
  return getCalendarDayStatusFromCalendar(date, data.calendarExceptions);
}

export async function getTaskCollections(): Promise<TaskCollection[]> {
  const data = await readData();
  const planningLists = systemCollections.map<TaskCollection>((collection) => ({
    ...collection,
    tasks: sortTasks(getCollectionTasks(data, collection.id)),
    isSystem: true,
  }));

  const projects = data.projects
    .filter((project) => project.status === "ACTIVE")
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((project) => ({
      id: project.id,
      title: project.title,
      area: project.area,
      tasks: sortProjectTasks(
        data.tasks.filter(
          (task) =>
            task.projectId === project.id && isVisibleCollectionTask(task),
        ),
      ),
      isSystem: false,
    }));

  return [...planningLists, ...projects];
}

export async function getTaskCollectionById(
  id: string,
): Promise<TaskCollection | null> {
  const data = await readData();

  const systemCollection = getSystemCollection(id);
  if (systemCollection) {
    return {
      ...systemCollection,
      tasks: sortTasks(getCollectionTasks(data, id)),
      isSystem: true,
    };
  }

  const project = data.projects.find(
    (candidate) => candidate.id === id && candidate.status === "ACTIVE",
  );
  if (!project) return null;

  return {
    id: project.id,
    title: project.title,
    area: project.area,
    tasks: sortProjectTasks(
      data.tasks.filter(
        (task) => task.projectId === project.id && isVisibleCollectionTask(task),
      ),
    ),
    isSystem: false,
  };
}

export async function getActiveProjects(): Promise<Project[]> {
  const data = await readData();
  return data.projects
    .filter((project) => project.status === "ACTIVE")
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function getArchivedTasks(): Promise<ArchivedTaskView[]> {
  const data = await readData();
  const projectTitles = new Map(
    data.projects.map((project) => [project.id, project.title]),
  );

  return data.tasks
    .filter((task) => task.status === "ARCHIVED")
    .map((task) => {
      const systemCollection = systemCollections.find(
        (collection) => collection.area === task.area,
      );
      return {
        task,
        collectionId:
          task.projectId ?? systemCollection?.id ?? INBOX_ID,
        collectionTitle: task.projectId
          ? projectTitles.get(task.projectId) ?? "Archived project"
          : systemCollection?.title ?? "Inbox",
        restoresAs: task.completedAt
          ? ("COMPLETED" as const)
          : task.canceledAt
            ? ("CANCELED" as const)
            : ("OPEN" as const),
      };
    })
    .sort(
      (a, b) =>
        a.collectionTitle.localeCompare(b.collectionTitle) ||
        a.task.title.localeCompare(b.task.title),
    );
}

async function buildWeeklyRadar(
  includeTodayPlacements: boolean,
): Promise<WeeklyRadarView> {
  const data = await readData();
  const taskById = new Map(data.tasks.map((task) => [task.id, task]));
  const projectTitles = new Map(
    data.projects.map((project) => [project.id, project.title]),
  );
  const activeLedger = data.dailyLedgers
    .filter((ledger) => ledger.status === "OPEN")
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt),
    )[0];
  const todaySections = new Map(
    data.dailyLedgerEntries
      .filter((entry) => entry.ledgerId === activeLedger?.id)
      .map((entry) => [entry.taskId, entry.section]),
  );

  const manualEntries = data.radarEntries
    .filter(
      (entry) =>
        entry.radar === "WEEKLY" &&
        entry.status === "ACTIVE" &&
        entry.source === "USER",
    )
    .sort(
      (a, b) =>
        a.sortOrder - b.sortOrder || a.addedAt.localeCompare(b.addedAt),
    );
  const manuallyAddedTaskIds = new Set(
    manualEntries.map((entry) => entry.taskId),
  );
  const manualItems = manualEntries.flatMap((entry) => {
    const task = taskById.get(entry.taskId);
    if (!task || !isActiveTask(task)) return [];
    return [
      {
        entry,
        task,
        projectTitle: task.projectId
          ? projectTitles.get(task.projectId) ?? null
          : null,
        todaySection: todaySections.get(task.id) ?? null,
        isDueThisWeek: isDateInWeek(getTaskPlanningDate(task)),
        isManuallyAdded: true,
      },
    ];
  });
  const automaticItems = sortProjectTasks(
    data.tasks.filter(
      (task) =>
        isActiveTask(task) &&
        !manuallyAddedTaskIds.has(task.id) &&
        isDateInWeek(getTaskPlanningDate(task)),
    ),
  ).map((task, index) => ({
    entry: {
      id: `weekly-rule:${task.id}`,
      taskId: task.id,
      radar: "WEEKLY" as const,
      status: "ACTIVE" as const,
      source: "RULE" as const,
      sortOrder: manualItems.length + index,
      addedAt: `${getTaskPlanningDate(task)}T12:00:00.000Z`,
      removedAt: null,
    },
    task,
    projectTitle: task.projectId
      ? projectTitles.get(task.projectId) ?? null
      : null,
    todaySection: todaySections.get(task.id) ?? null,
    isDueThisWeek: true,
    isManuallyAdded: false,
  }));
  const items = [...manualItems, ...automaticItems]
    .filter((item) => includeTodayPlacements || item.todaySection === null)
    .sort((a, b) => {
      const aDate = getTaskPlanningDate(a.task);
      const bDate = getTaskPlanningDate(b.task);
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

  return { items, activeLedgerDate: activeLedger?.date ?? null };
}

export async function getWeeklyRadar(): Promise<WeeklyRadarView> {
  return buildWeeklyRadar(false);
}

export async function getWeeklyRadarMembershipView(): Promise<WeeklyRadarView> {
  return buildWeeklyRadar(true);
}

export async function getActiveWeeklyRadarTaskIds(): Promise<string[]> {
  const radar = await getWeeklyRadarMembershipView();
  return radar.items.map((item) => item.task.id);
}

export async function addTaskToWeeklyRadar(taskId: string): Promise<RadarEntry> {
  const data = await readData();
  const task = data.tasks.find((candidate) => candidate.id === taskId);
  if (!task) throw new Error("Task not found");
  if (!isActiveTask(task)) {
    throw new Error("Only active tasks can be added to Weekly Radar");
  }

  const existing = data.radarEntries.find(
    (entry) =>
      entry.taskId === taskId &&
      entry.radar === "WEEKLY" &&
      entry.status === "ACTIVE" &&
      entry.source === "USER",
  );
  if (existing) return existing;

  const activeEntries = data.radarEntries.filter(
    (entry) =>
      entry.radar === "WEEKLY" &&
      entry.status === "ACTIVE" &&
      entry.source === "USER",
  );
  const entry: RadarEntry = {
    id: crypto.randomUUID(),
    taskId,
    radar: "WEEKLY",
    status: "ACTIVE",
    source: "USER",
    sortOrder:
      activeEntries.length === 0
        ? 0
        : Math.max(...activeEntries.map((candidate) => candidate.sortOrder)) + 1,
    addedAt: new Date().toISOString(),
    removedAt: null,
  };
  data.radarEntries.push(entry);
  await writeData(data);
  return entry;
}

export async function removeTaskFromWeeklyRadar(taskId: string) {
  const data = await readData();
  const task = data.tasks.find((candidate) => candidate.id === taskId);
  if (!task) throw new Error("Task not found");

  const entry = data.radarEntries.find(
    (candidate) =>
      candidate.taskId === taskId &&
      candidate.radar === "WEEKLY" &&
      candidate.status === "ACTIVE" &&
      candidate.source === "USER",
  );
  if (!entry) return;

  entry.status = "REMOVED";
  entry.removedAt = new Date().toISOString();
  await writeData(data);
}

export async function reorderWeeklyRadar(entryIds: string[]) {
  const data = await readData();
  const activeTaskIds = new Set(
    data.tasks.filter(isActiveTask).map((task) => task.id),
  );
  const activeEntryIds = data.radarEntries
    .filter(
      (entry) =>
        entry.radar === "WEEKLY" &&
        entry.status === "ACTIVE" &&
        entry.source === "USER" &&
        activeTaskIds.has(entry.taskId),
    )
    .map((entry) => entry.id);

  if (
    entryIds.length !== activeEntryIds.length ||
    new Set(entryIds).size !== entryIds.length ||
    !entryIds.every((id) => activeEntryIds.includes(id))
  ) {
    throw new Error("Reorder request does not match Weekly Radar");
  }

  entryIds.forEach((id, sortOrder) => {
    const entry = data.radarEntries.find((candidate) => candidate.id === id);
    if (entry) entry.sortOrder = sortOrder;
  });
  await writeData(data);
}

export async function addWeeklyRadarTaskToActiveLedger(
  taskId: string,
  section: DailySection,
) {
  if (section !== "WORK" && section !== "PERSONAL") {
    throw new Error("Choose Work or Personal for the Daily Ledger");
  }
  const data = await readData();
  const task = data.tasks.find((candidate) => candidate.id === taskId);
  if (!task) throw new Error("Task not found");
  if (!isActiveTask(task)) {
    throw new Error("Only active tasks can be added to the Daily Ledger");
  }
  const hasActiveRadarEntry = data.radarEntries.some(
    (entry) =>
      entry.taskId === taskId &&
      entry.radar === "WEEKLY" &&
      entry.status === "ACTIVE" &&
      entry.source === "USER",
  );
  if (
    !hasActiveRadarEntry &&
    !isDateInWeek(getTaskPlanningDate(task))
  ) {
    throw new Error("Task is not on Weekly Radar");
  }

  const ledger = data.dailyLedgers
    .filter((candidate) => candidate.status === "OPEN")
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt),
    )[0];
  if (!ledger) throw new Error("Open Today before adding a Radar task");

  const existingEntry = data.dailyLedgerEntries.find(
    (entry) => entry.ledgerId === ledger.id && entry.taskId === taskId,
  );
  if (existingEntry) return existingEntry;

  const sortOrder = data.dailyLedgerEntries.filter(
    (entry) => entry.ledgerId === ledger.id && entry.section === section,
  ).length;
  task.area = section;
  const entry = {
    id: crypto.randomUUID(),
    ledgerId: ledger.id,
    taskId,
    section,
    sortOrder,
    outcome: "OPEN" as const,
    createdAt: new Date().toISOString(),
  };
  data.dailyLedgerEntries.push(entry);
  await writeData(data);
  return entry;
}

export async function createProject(
  title: string,
  area: TaskArea = "UNCLASSIFIED",
): Promise<Project> {
  const data = await readData();
  const normalizedTitle = title.trim();
  if (!normalizedTitle) throw new Error("Project title is required");

  const project: Project = {
    id: crypto.randomUUID(),
    title: normalizedTitle,
    description: null,
    area,
    status: "ACTIVE",
    sortOrder: data.projects.length,
    createdAt: new Date().toISOString(),
    archivedAt: null,
    sourceListId: null,
  };

  data.projects.push(project);
  await writeData(data);
  return project;
}

export async function updateProjectTitle(id: string, title: string) {
  const data = await readData();
  const project = data.projects.find((candidate) => candidate.id === id);
  const normalizedTitle = title.trim();

  if (!project) throw new Error("Project not found");
  if (!normalizedTitle) throw new Error("Project title is required");

  project.title = normalizedTitle;
  await writeData(data);
}

export async function updateProjectArea(id: string, area: TaskArea) {
  const data = await readData();
  const project = data.projects.find((candidate) => candidate.id === id);
  if (!project) throw new Error("Project not found");

  project.area = area;
  if (area !== "UNCLASSIFIED") {
    for (const task of data.tasks) {
      if (task.projectId === project.id) task.area = area;
    }
  }
  await writeData(data);
}

export async function archiveProject(id: string) {
  const data = await readData();
  const project = data.projects.find((candidate) => candidate.id === id);
  if (!project) throw new Error("Project not found");

  project.status = "ARCHIVED";
  project.archivedAt = new Date().toISOString();

  const nextBackBurnerOrder = data.tasks.filter(
    (task) => task.projectId === null,
  ).length;
  let offset = 0;
  for (const task of data.tasks
    .filter((candidate) => candidate.projectId === id)
    .sort((a, b) => a.sortOrder - b.sortOrder)) {
    task.projectId = null;
    task.sortOrder = nextBackBurnerOrder + offset;
    offset += 1;
  }

  await writeData(data);
}

export async function addTaskToCollection(
  collectionId: string,
  input: { title: string; targetDate: string | null; priority: number | null },
): Promise<Task> {
  const data = await readData();
  const normalizedTitle = input.title.trim();
  if (!normalizedTitle) throw new Error("Task title is required");

  const systemCollection = getSystemCollection(collectionId);
  const project = data.projects.find(
    (candidate) =>
      candidate.id === collectionId && candidate.status === "ACTIVE",
  );
  if (!systemCollection && !project) {
    throw new Error("Project not found");
  }

  const projectId = systemCollection ? null : collectionId;
  const sortOrder = data.tasks.filter(
    (task) => task.projectId === projectId,
  ).length;
  const task: Task = {
    id: crypto.randomUUID(),
    title: normalizedTitle,
    description: null,
    status: "OPEN",
    area: systemCollection?.area ?? project?.area ?? "UNCLASSIFIED",
    projectId,
    parentTaskId: null,
    priority: input.priority,
    calculatedUrgency: null,
    hardDueDate: null,
    targetDate: input.targetDate,
    sortOrder,
    createdAt: new Date().toISOString(),
    completedAt: null,
    canceledAt: null,
    source: "APP",
    sourceListId: null,
    sourceListTitle: null,
    sourceOrder: null,
    sourcePriority: null,
  };

  data.tasks.push(task);
  await writeData(data);
  return task;
}

export async function reorderTasks(collectionId: string, taskIds: string[]) {
  const data = await readData();
  const collectionTaskIds = getCollectionTasks(data, collectionId).map(
    (task) => task.id,
  );

  if (
    taskIds.length !== collectionTaskIds.length ||
    !taskIds.every((id) => collectionTaskIds.includes(id))
  ) {
    throw new Error("Reorder request does not match the collection's tasks");
  }

  taskIds.forEach((id, sortOrder) => {
    const task = data.tasks.find((candidate) => candidate.id === id);
    if (task) task.sortOrder = sortOrder;
  });

  await writeData(data);
}

export async function updateTask(taskId: string, updates: TaskUpdate) {
  const data = await readData();
  const task = data.tasks.find((candidate) => candidate.id === taskId);
  if (!task) throw new Error("Task not found");

  if (updates.title !== undefined) {
    const normalizedTitle = updates.title.trim();
    if (!normalizedTitle) throw new Error("Task title is required");
    updates.title = normalizedTitle;
  }

  const previousStatus = task.status;
  Object.assign(task, updates);

  if (updates.status === "COMPLETED" && previousStatus !== "COMPLETED") {
    task.completedAt = new Date().toISOString();
    task.canceledAt = null;
  } else if (
    updates.status !== undefined &&
    updates.status !== "COMPLETED"
  ) {
    task.completedAt = null;
  }

  if (updates.status === "CANCELED" && previousStatus !== "CANCELED") {
    task.canceledAt = new Date().toISOString();
    task.completedAt = null;
  } else if (
    updates.status !== undefined &&
    updates.status !== "CANCELED"
  ) {
    task.canceledAt = null;
  }

  if (
    task.status === "COMPLETED" ||
    task.status === "CANCELED" ||
    task.status === "ARCHIVED"
  ) {
    removeActiveRadarEntriesForTask(data, task.id);
  }

  await writeData(data);
  return task;
}

export async function deleteTask(taskId: string) {
  await deleteTasks([taskId]);
}

function getUniqueTaskIds(taskIds: string[]) {
  const uniqueTaskIds = [...new Set(taskIds)];
  if (uniqueTaskIds.length === 0) throw new Error("Select at least one task");
  return uniqueTaskIds;
}

function assertTasksExist(data: DataStore, taskIds: string[]) {
  const existingTaskIds = new Set(data.tasks.map((task) => task.id));
  if (taskIds.some((id) => !existingTaskIds.has(id))) {
    throw new Error("One or more selected tasks were not found");
  }
}

function moveTasksInData(
  data: DataStore,
  taskIds: string[],
  destinationCollectionId: string,
) {
  const systemCollection = getSystemCollection(destinationCollectionId);
  const destinationProject = data.projects.find(
    (project) =>
      project.id === destinationCollectionId && project.status === "ACTIVE",
  );
  if (!systemCollection && !destinationProject) {
    throw new Error("Destination project not found");
  }

  const destinationProjectId = systemCollection
    ? null
    : destinationCollectionId;
  let nextSortOrder = data.tasks.filter(
    (task) =>
      task.projectId === destinationProjectId && !taskIds.includes(task.id),
  ).length;

  for (const taskId of taskIds) {
    const task = data.tasks.find((candidate) => candidate.id === taskId);
    if (!task) continue;
    task.projectId = destinationProjectId;
    if (systemCollection) task.area = systemCollection.area;
    else if (destinationProject && destinationProject.area !== "UNCLASSIFIED") {
      task.area = destinationProject.area;
    }
    task.sortOrder = nextSortOrder;
    nextSortOrder += 1;
  }
}

export async function moveTasks(
  taskIds: string[],
  destinationCollectionId: string,
) {
  const data = await readData();
  const uniqueTaskIds = getUniqueTaskIds(taskIds);
  assertTasksExist(data, uniqueTaskIds);
  moveTasksInData(data, uniqueTaskIds, destinationCollectionId);
  await writeData(data);
}

export async function createProjectFromTasks(
  title: string,
  taskIds: string[],
): Promise<Project> {
  const data = await readData();
  const normalizedTitle = title.trim();
  const uniqueTaskIds = getUniqueTaskIds(taskIds);
  if (!normalizedTitle) throw new Error("Project title is required");
  assertTasksExist(data, uniqueTaskIds);

  const selectedAreas = new Set(
    data.tasks
      .filter((task) => uniqueTaskIds.includes(task.id))
      .map((task) => task.area),
  );
  const area: TaskArea =
    selectedAreas.size === 1
      ? (selectedAreas.values().next().value ?? "UNCLASSIFIED")
      : "UNCLASSIFIED";
  const project: Project = {
    id: crypto.randomUUID(),
    title: normalizedTitle,
    description: null,
    area,
    status: "ACTIVE",
    sortOrder: data.projects.length,
    createdAt: new Date().toISOString(),
    archivedAt: null,
    sourceListId: null,
  };

  data.projects.push(project);
  moveTasksInData(data, uniqueTaskIds, project.id);
  await writeData(data);
  return project;
}

export async function archiveTasks(taskIds: string[]) {
  const data = await readData();
  const uniqueTaskIds = getUniqueTaskIds(taskIds);
  assertTasksExist(data, uniqueTaskIds);
  const selectedIds = new Set(uniqueTaskIds);

  for (const task of data.tasks) {
    if (selectedIds.has(task.id)) {
      task.status = "ARCHIVED";
      removeActiveRadarEntriesForTask(data, task.id);
    }
  }

  await writeData(data);
}

export async function restoreArchivedTasks(taskIds: string[]) {
  const data = await readData();
  const uniqueTaskIds = getUniqueTaskIds(taskIds);
  assertTasksExist(data, uniqueTaskIds);
  const selectedIds = new Set(uniqueTaskIds);

  for (const task of data.tasks) {
    if (!selectedIds.has(task.id) || task.status !== "ARCHIVED") continue;
    task.status = task.completedAt
      ? "COMPLETED"
      : task.canceledAt
        ? "CANCELED"
        : "OPEN";
  }

  await writeData(data);
}

export async function deleteTasks(taskIds: string[]) {
  const data = await readData();
  const uniqueTaskIds = getUniqueTaskIds(taskIds);
  assertTasksExist(data, uniqueTaskIds);
  const selectedIds = new Set(uniqueTaskIds);

  data.tasks = data.tasks.filter((task) => !selectedIds.has(task.id));
  data.dailyLedgerEntries = data.dailyLedgerEntries.filter(
    (entry) => !selectedIds.has(entry.taskId),
  );
  data.radarEntries = data.radarEntries.filter(
    (entry) => !selectedIds.has(entry.taskId),
  );
  for (const item of data.standupItems) {
    if (item.taskId && selectedIds.has(item.taskId)) item.taskId = null;
  }
  await writeData(data);
}

function findOrCreateDailyLedger(data: DataStore, date: string): DailyLedger {
  const existing = data.dailyLedgers.find((ledger) => ledger.date === date);
  if (existing) return existing;

  const ledger: DailyLedger = {
    id: crypto.randomUUID(),
    date,
    status: "OPEN",
    createdAt: new Date().toISOString(),
    closedAt: null,
  };
  data.dailyLedgers.push(ledger);
  return ledger;
}

function assertActiveLedger(data: DataStore, ledger: DailyLedger) {
  const activeLedger = data.dailyLedgers
    .filter((candidate) => candidate.status === "OPEN")
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt),
    )[0];
  if (activeLedger && activeLedger.id !== ledger.id) {
    throw new Error("Finish the active Daily Ledger before starting another day");
  }
}

function buildDailyLedgerView(
  data: DataStore,
  ledger: DailyLedger,
): DailyLedgerView {
  const projectTitles = new Map(
    data.projects.map((project) => [project.id, project.title]),
  );
  const entries = data.dailyLedgerEntries
    .filter((entry) => entry.ledgerId === ledger.id)
    .map((entry) => {
      const task = data.tasks.find((candidate) => candidate.id === entry.taskId);
      if (!task) {
        throw new Error(`Daily ledger entry ${entry.id} references a missing task`);
      }
      return {
        entry,
        task,
        projectTitle: task.projectId
          ? projectTitles.get(task.projectId) ?? null
          : null,
      };
    });

  return {
    ledger,
    standupItems: data.standupItems
      .filter(
        (item) => getStandupPresentationDate(data, item) === ledger.date,
      )
      .sort((a, b) => a.sortOrder - b.sortOrder),
    work: entries
      .filter((item) => item.entry.section === "WORK")
      .sort((a, b) => a.entry.sortOrder - b.entry.sortOrder),
    personal: entries
      .filter((item) => item.entry.section === "PERSONAL")
      .sort((a, b) => a.entry.sortOrder - b.entry.sortOrder),
  };
}

export async function getOrCreateActiveDailyLedger(
  date: string,
): Promise<DailyLedgerView> {
  const data = await readData();
  const activeLedger = data.dailyLedgers
    .filter((ledger) => ledger.status === "OPEN")
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt),
    )[0];
  if (activeLedger) return buildDailyLedgerView(data, activeLedger);

  const existing = data.dailyLedgers.find(
    (ledger) => ledger.date === date && ledger.status === "OPEN",
  );
  const ledger = existing ?? findOrCreateDailyLedger(data, date);
  if (!existing) await writeData(data);
  return buildDailyLedgerView(data, ledger);
}

function assertLedgerOpenForEntry(data: DataStore, entryId: string) {
  const entry = data.dailyLedgerEntries.find(
    (candidate) => candidate.id === entryId,
  );
  if (!entry) throw new Error("Daily ledger entry not found");
  const ledger = data.dailyLedgers.find(
    (candidate) => candidate.id === entry.ledgerId,
  );
  if (!ledger) throw new Error("Daily ledger not found");
  if (ledger.status !== "OPEN") throw new Error("Daily ledger is closed");
  return entry;
}

export async function wrapUpDailyLedger(
  ledgerId: string,
  currentDate: string,
  decisions: WrapUpDecision[],
  standupDraft: WrapUpStandupDraftItem[],
) {
  const data = await readData();
  const ledger = data.dailyLedgers.find((candidate) => candidate.id === ledgerId);
  if (!ledger) throw new Error("Daily ledger not found");
  if (ledger.status === "CLOSED") return;
  if (ledger.date > currentDate) {
    throw new Error("A future Daily Ledger cannot be wrapped up before its date");
  }

  const ledgerEntries = data.dailyLedgerEntries.filter(
    (entry) => entry.ledgerId === ledgerId,
  );
  const unfinishedEntries = ledgerEntries.filter(
    (entry) => entry.outcome === "OPEN",
  );
  const decisionsByEntryId = new Map(
    decisions.map((decision) => [decision.entryId, decision.disposition]),
  );
  const decisionDetailsByEntryId = new Map(
    decisions.map((decision) => [decision.entryId, decision]),
  );
  const validDispositions = new Set([
    "COMPLETE",
    "MOVE",
    "DEFER",
    "CANCEL",
  ]);

  if (
    decisionsByEntryId.size !== unfinishedEntries.length ||
    unfinishedEntries.some((entry) => !decisionsByEntryId.has(entry.id)) ||
    decisions.some(
      (decision) =>
        !unfinishedEntries.some((entry) => entry.id === decision.entryId) ||
        !validDispositions.has(decision.disposition),
    )
  ) {
    throw new Error("Every unfinished task requires exactly one disposition");
  }

  for (const entry of unfinishedEntries) {
    const decision = decisionDetailsByEntryId.get(entry.id);
    if (
      entry.section === "WORK" &&
      decision?.disposition === "MOVE" &&
      decision.standupStatus !== "IN_PROGRESS" &&
      decision.standupStatus !== "NEXT" &&
      decision.standupStatus !== "EXCLUDE"
    ) {
      throw new Error(
        "Pending Work requires an In progress, Next, or Do not include Standup choice",
      );
    }
  }

  const nextDate = getRolloverDateKey(ledger.date, currentDate);
  const standupPresentationDate = getNextWorkdayDateKey(
    nextDate,
    getCalendarExceptions(data),
    true,
  );
  const existingNextLedger = data.dailyLedgers.find(
    (candidate) => candidate.date === nextDate,
  );
  if (existingNextLedger?.status === "CLOSED") {
    throw new Error("The destination Daily Ledger is already closed");
  }
  const nextLedger = existingNextLedger ?? findOrCreateDailyLedger(data, nextDate);
  const now = new Date().toISOString();

  for (const entry of unfinishedEntries) {
    const task = data.tasks.find((candidate) => candidate.id === entry.taskId);
    if (!task) throw new Error(`Task not found for Daily Ledger entry ${entry.id}`);
    const disposition = decisionsByEntryId.get(entry.id);

    if (disposition === "COMPLETE") {
      entry.outcome = "COMPLETED";
      task.status = "COMPLETED";
      task.completedAt = now;
      task.canceledAt = null;
      removeActiveRadarEntriesForTask(data, task.id, now);
    } else if (disposition === "MOVE") {
      entry.outcome = "MOVED";
      if (task.status !== "IN_PROGRESS") task.status = "OPEN";
      task.completedAt = null;
      task.canceledAt = null;
      task.area = entry.section;
      task.targetDate = nextDate;

      const alreadyPlaced = data.dailyLedgerEntries.some(
        (candidate) =>
          candidate.ledgerId === nextLedger.id && candidate.taskId === task.id,
      );
      if (!alreadyPlaced) {
        const sortOrder = data.dailyLedgerEntries.filter(
          (candidate) =>
            candidate.ledgerId === nextLedger.id &&
            candidate.section === entry.section,
        ).length;
        data.dailyLedgerEntries.push({
          id: crypto.randomUUID(),
          ledgerId: nextLedger.id,
          taskId: task.id,
          section: entry.section,
          sortOrder,
          outcome: "OPEN",
          createdAt: now,
        });
      }
    } else if (disposition === "DEFER") {
      entry.outcome = "DEFERRED";
      task.status = "OPEN";
      task.completedAt = null;
      task.canceledAt = null;
      task.targetDate = null;
    } else if (disposition === "CANCEL") {
      entry.outcome = "CANCELED";
      task.status = "CANCELED";
      task.completedAt = null;
      task.canceledAt = now;
      removeActiveRadarEntriesForTask(data, task.id, now);
    }
  }

  let nextStandupOrder = data.standupItems.filter(
    (item) =>
      getStandupPresentationDate(data, item) === standupPresentationDate,
  ).length;

  const standupCandidateTaskIds = ledgerEntries
    .filter(
      (candidate) =>
        candidate.section === "WORK" &&
        (candidate.outcome === "COMPLETED" ||
          (candidate.outcome === "MOVED" &&
            (decisionDetailsByEntryId.get(candidate.id)?.standupStatus ===
              "IN_PROGRESS" ||
              decisionDetailsByEntryId.get(candidate.id)?.standupStatus ===
                "NEXT"))),
    )
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((entry) => entry.taskId);
  const submittedSourceTaskIds = standupDraft.flatMap(
    (item) => item.sourceTaskIds,
  );
  const submittedSourceTaskIdSet = new Set(submittedSourceTaskIds);

  if (
    standupDraft.some(
      (item) => !item.summary.trim() || item.sourceTaskIds.length === 0,
    ) ||
    submittedSourceTaskIds.length !== submittedSourceTaskIdSet.size ||
    submittedSourceTaskIdSet.size !== standupCandidateTaskIds.length ||
    standupCandidateTaskIds.some(
      (taskId) => !submittedSourceTaskIdSet.has(taskId),
    )
  ) {
    throw new Error("The standup draft does not match the resolved Work tasks");
  }

  for (const draftItem of standupDraft) {
    data.standupItems.push({
      id: crypto.randomUUID(),
      ledgerId: nextLedger.id,
      taskId:
        draftItem.sourceTaskIds.length === 1
          ? draftItem.sourceTaskIds[0]
          : null,
      sourceTaskIds: draftItem.sourceTaskIds,
      presentationDate: standupPresentationDate,
      summary: draftItem.summary.trim(),
      detail: draftItem.detail?.trim() || null,
      sortOrder: nextStandupOrder,
      createdAt: now,
    });
    nextStandupOrder += 1;
  }

  ledger.status = "CLOSED";
  ledger.closedAt = now;
  await writeData(data);
}

export async function getAvailableTasksForLedger(
  ledgerId: string,
): Promise<AvailableTaskView[]> {
  const data = await readData();
  const placedTaskIds = new Set(
    data.dailyLedgerEntries
      .filter((entry) => entry.ledgerId === ledgerId)
      .map((entry) => entry.taskId),
  );
  const projectTitles = new Map(
    data.projects.map((project) => [project.id, project.title]),
  );

  return data.tasks
    .filter(
      (task) =>
        !placedTaskIds.has(task.id) &&
        (task.status === "OPEN" || task.status === "IN_PROGRESS"),
    )
    .sort((a, b) => {
      const aDate = a.hardDueDate ?? a.targetDate ?? "9999-12-31";
      const bDate = b.hardDueDate ?? b.targetDate ?? "9999-12-31";
      return (
        aDate.localeCompare(bDate) ||
        (a.priority ?? 99) - (b.priority ?? 99) ||
        a.title.localeCompare(b.title)
      );
    })
    .map((task) => ({
      task,
      projectTitle: task.projectId
        ? projectTitles.get(task.projectId) ?? null
        : null,
    }));
}

export async function createDailyTask(
  date: string,
  section: DailySection,
  title: string,
  projectId: string | null = null,
) {
  const data = await readData();
  const normalizedTitle = title.trim();
  if (!normalizedTitle) throw new Error("Task title is required");

  const ledger = findOrCreateDailyLedger(data, date);
  if (ledger.status !== "OPEN") throw new Error("Daily ledger is closed");
  assertActiveLedger(data, ledger);
  const project = projectId
    ? data.projects.find(
        (candidate) =>
          candidate.id === projectId && candidate.status === "ACTIVE",
      )
    : null;
  if (projectId && !project) throw new Error("Project not found");
  if (project && project.area !== section) {
    throw new Error("Choose a project that matches the Daily Ledger section");
  }
  const sortOrder = data.dailyLedgerEntries.filter(
    (entry) => entry.ledgerId === ledger.id && entry.section === section,
  ).length;
  const task: Task = {
    id: crypto.randomUUID(),
    title: normalizedTitle,
    description: null,
    status: "OPEN",
    area: section,
    projectId,
    parentTaskId: null,
    priority: null,
    calculatedUrgency: null,
    hardDueDate: null,
    targetDate: date,
    sortOrder: data.tasks.filter(
      (candidate) => candidate.projectId === projectId,
    ).length,
    createdAt: new Date().toISOString(),
    completedAt: null,
    canceledAt: null,
    source: "APP",
    sourceListId: null,
    sourceListTitle: null,
    sourceOrder: null,
    sourcePriority: null,
  };

  data.tasks.push(task);
  data.dailyLedgerEntries.push({
    id: crypto.randomUUID(),
    ledgerId: ledger.id,
    taskId: task.id,
    section,
    sortOrder,
    outcome: "OPEN",
    createdAt: new Date().toISOString(),
  });
  await writeData(data);
}

export async function addTaskToDailyLedger(
  date: string,
  taskId: string,
  section: DailySection,
) {
  const data = await readData();
  const ledger = findOrCreateDailyLedger(data, date);
  if (ledger.status !== "OPEN") throw new Error("Daily ledger is closed");
  assertActiveLedger(data, ledger);
  const task = data.tasks.find((candidate) => candidate.id === taskId);
  if (!task) throw new Error("Task not found");
  if (task.status !== "OPEN" && task.status !== "IN_PROGRESS") {
    throw new Error("Only active tasks can be added to today's ledger");
  }
  if (
    data.dailyLedgerEntries.some(
      (entry) => entry.ledgerId === ledger.id && entry.taskId === taskId,
    )
  ) {
    throw new Error("Task is already on this daily ledger");
  }

  const sortOrder = data.dailyLedgerEntries.filter(
    (entry) => entry.ledgerId === ledger.id && entry.section === section,
  ).length;
  task.area = section;
  data.dailyLedgerEntries.push({
    id: crypto.randomUUID(),
    ledgerId: ledger.id,
    taskId,
    section,
    sortOrder,
    outcome: "OPEN",
    createdAt: new Date().toISOString(),
  });
  await writeData(data);
}

export async function setDailyTaskCompleted(
  entryId: string,
  completed: boolean,
) {
  const data = await readData();
  const entry = assertLedgerOpenForEntry(data, entryId);
  const task = data.tasks.find((candidate) => candidate.id === entry.taskId);
  if (!task) throw new Error("Task not found");

  entry.outcome = completed ? "COMPLETED" : "OPEN";
  task.status = completed ? "COMPLETED" : "OPEN";
  task.completedAt = completed ? new Date().toISOString() : null;
  task.canceledAt = null;
  if (completed) removeActiveRadarEntriesForTask(data, task.id);
  await writeData(data);
}

export async function updateDailyTaskTitle(entryId: string, title: string) {
  const data = await readData();
  const entry = assertLedgerOpenForEntry(data, entryId);
  const task = data.tasks.find((candidate) => candidate.id === entry.taskId);
  const normalizedTitle = title.trim();
  if (!task) throw new Error("Task not found");
  if (!normalizedTitle) throw new Error("Task title is required");
  task.title = normalizedTitle;
  await writeData(data);
}

export async function moveDailyEntry(
  entryId: string,
  section: DailySection,
) {
  const data = await readData();
  const entry = assertLedgerOpenForEntry(data, entryId);
  const task = data.tasks.find((candidate) => candidate.id === entry.taskId);
  if (!task) throw new Error("Task not found");

  entry.section = section;
  entry.sortOrder = data.dailyLedgerEntries.filter(
    (candidate) =>
      candidate.ledgerId === entry.ledgerId && candidate.section === section,
  ).length;
  task.area = section;
  await writeData(data);
}

export async function removeDailyEntry(entryId: string) {
  const data = await readData();
  assertLedgerOpenForEntry(data, entryId);
  const nextEntries = data.dailyLedgerEntries.filter(
    (entry) => entry.id !== entryId,
  );
  if (nextEntries.length === data.dailyLedgerEntries.length) {
    throw new Error("Daily ledger entry not found");
  }
  data.dailyLedgerEntries = nextEntries;
  await writeData(data);
}

export async function reorderDailyEntries(
  ledgerId: string,
  section: DailySection,
  entryIds: string[],
) {
  const data = await readData();
  const ledger = data.dailyLedgers.find((candidate) => candidate.id === ledgerId);
  if (!ledger) throw new Error("Daily ledger not found");
  if (ledger.status !== "OPEN") throw new Error("Daily ledger is closed");
  const sectionEntryIds = data.dailyLedgerEntries
    .filter(
      (entry) => entry.ledgerId === ledgerId && entry.section === section,
    )
    .map((entry) => entry.id);
  if (
    entryIds.length !== sectionEntryIds.length ||
    !entryIds.every((id) => sectionEntryIds.includes(id))
  ) {
    throw new Error("Reorder request does not match the daily section");
  }
  entryIds.forEach((id, sortOrder) => {
    const entry = data.dailyLedgerEntries.find(
      (candidate) => candidate.id === id,
    );
    if (entry) entry.sortOrder = sortOrder;
  });
  await writeData(data);
}

export async function addStandupItem(ledgerId: string, content: string) {
  const data = await readData();
  const ledger = data.dailyLedgers.find((candidate) => candidate.id === ledgerId);
  const normalizedContent = content.trim();
  if (!ledger) throw new Error("Daily ledger not found");
  if (ledger.status !== "OPEN") throw new Error("Daily ledger is closed");
  if (!normalizedContent) throw new Error("Standup content is required");

  data.standupItems.push({
    id: crypto.randomUUID(),
    ledgerId,
    taskId: null,
    presentationDate: ledger.date,
    summary: normalizedContent,
    detail: null,
    sortOrder: data.standupItems.filter(
      (item) => getStandupPresentationDate(data, item) === ledger.date,
    ).length,
    createdAt: new Date().toISOString(),
  });
  await writeData(data);
}

export async function updateStandupItem(itemId: string, content: string) {
  const data = await readData();
  const item = data.standupItems.find((candidate) => candidate.id === itemId);
  const normalizedContent = content.trim();
  if (!item) throw new Error("Standup item not found");
  const presentationDate = getStandupPresentationDate(data, item);
  const ledger = data.dailyLedgers.find(
    (candidate) => candidate.date === presentationDate,
  );
  if (!ledger) throw new Error("Daily ledger not found");
  if (ledger.status !== "OPEN") throw new Error("Daily ledger is closed");
  if (!normalizedContent) throw new Error("Standup content is required");

  item.summary = normalizedContent;
  item.detail = null;
  await writeData(data);
}

export async function reorderStandupItems(
  ledgerId: string,
  itemIds: string[],
) {
  const data = await readData();
  const ledger = data.dailyLedgers.find((candidate) => candidate.id === ledgerId);
  if (!ledger) throw new Error("Daily ledger not found");
  if (ledger.status !== "OPEN") throw new Error("Daily ledger is closed");

  const ledgerItemIds = data.standupItems
    .filter(
      (item) => getStandupPresentationDate(data, item) === ledger.date,
    )
    .map((item) => item.id);
  const requestedItemIds = new Set(itemIds);
  if (
    itemIds.length !== ledgerItemIds.length ||
    requestedItemIds.size !== itemIds.length ||
    ledgerItemIds.some((id) => !requestedItemIds.has(id))
  ) {
    throw new Error("Reorder request does not match the standup items");
  }

  itemIds.forEach((id, sortOrder) => {
    const item = data.standupItems.find((candidate) => candidate.id === id);
    if (item) item.sortOrder = sortOrder;
  });
  await writeData(data);
}

export async function deleteStandupItem(itemId: string): Promise<StandupItem> {
  const data = await readData();
  const item = data.standupItems.find((candidate) => candidate.id === itemId);
  if (!item) throw new Error("Standup item not found");
  const presentationDate = getStandupPresentationDate(data, item);
  const ledger = data.dailyLedgers.find(
    (candidate) => candidate.date === presentationDate,
  );
  if (!ledger) throw new Error("Daily ledger not found");
  if (ledger.status !== "OPEN") throw new Error("Daily ledger is closed");
  const nextItems = data.standupItems.filter((item) => item.id !== itemId);
  if (nextItems.length === data.standupItems.length) {
    throw new Error("Standup item not found");
  }
  data.standupItems = nextItems;
  for (const remainingItem of data.standupItems) {
    if (
      getStandupPresentationDate(data, remainingItem) === presentationDate &&
      remainingItem.sortOrder > item.sortOrder
    ) {
      remainingItem.sortOrder -= 1;
    }
  }
  await writeData(data);
  return item;
}

export async function restoreStandupItem(
  candidate: StandupItem,
): Promise<StandupItem> {
  const data = await readData();
  const item = StandupItemSchema.parse(candidate);
  const existing = data.standupItems.find(
    (standupItem) => standupItem.id === item.id,
  );
  if (existing) return existing;

  const presentationDate = getStandupPresentationDate(data, item);
  const ledger = data.dailyLedgers.find(
    (dailyLedger) => dailyLedger.date === presentationDate,
  );
  if (!ledger) throw new Error("Daily ledger not found");
  if (ledger.status !== "OPEN") throw new Error("Daily ledger is closed");
  if (
    item.taskId &&
    !data.tasks.some((task) => task.id === item.taskId)
  ) {
    throw new Error("Linked task not found");
  }

  const ledgerItems = data.standupItems.filter(
    (standupItem) =>
      getStandupPresentationDate(data, standupItem) === presentationDate,
  );
  const restoredSortOrder = Math.min(item.sortOrder, ledgerItems.length);
  for (const existingItem of ledgerItems) {
    if (existingItem.sortOrder >= restoredSortOrder) {
      existingItem.sortOrder += 1;
    }
  }

  const restoredItem = {
    ...item,
    sortOrder: restoredSortOrder,
  };
  data.standupItems.push(restoredItem);
  await writeData(data);
  return restoredItem;
}
