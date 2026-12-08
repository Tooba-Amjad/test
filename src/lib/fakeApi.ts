import {
  MAX_TASKS_PER_SPACE,
  type SpaceId,
  type Task,
  type TaskInput,
  type TeamRole,
} from "@/types/planner";

const API_DELAY_MS = 1000;
const API_FAILURE_RATE = 0.2;

// Separate keys guarantee Personal and Team tasks never mix.
const SPACE_STORAGE_KEYS: Record<SpaceId, string> = {
  personal: "team-planner:v1:tasks:personal",
  team: "team-planner:v1:tasks:team",
};

const PREFS_STORAGE_KEY = "team-planner:v1:prefs";

export class TaskLimitError extends Error {
  constructor(space: SpaceId) {
    super(
      `Task limit reached (${MAX_TASKS_PER_SPACE}/${MAX_TASKS_PER_SPACE}) for ${
        space === "personal" ? "Personal" : "Team"
      } space. Upgrade to add more tasks.`
    );
    this.name = "TaskLimitError";
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readSpaceTasks(space: SpaceId): Task[] {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(SPACE_STORAGE_KEYS[space]);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(
      (item): item is Task =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as Task).id === "string" &&
        typeof (item as Task).title === "string" &&
        typeof (item as Task).dueDate === "string" &&
        ((item as Task).status === "To do" ||
          (item as Task).status === "Doing" ||
          (item as Task).status === "Done")
    );
  } catch {
    return [];
  }
}

function writeSpaceTasks(space: SpaceId, tasks: Task[]): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(SPACE_STORAGE_KEYS[space], JSON.stringify(tasks));
}

async function simulateRequest<T>(operation: () => T): Promise<T> {
  await wait(API_DELAY_MS);

  if (Math.random() < API_FAILURE_RATE) {
    throw new Error("Request failed (simulated 20% API error). Please retry.");
  }

  return operation();
}

export function loadPreferences(): { space: SpaceId; role: TeamRole } {
  if (typeof window === "undefined") {
    return { space: "personal", role: "Owner" };
  }

  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) {
      return { space: "personal", role: "Owner" };
    }
    const parsed = JSON.parse(raw) as { space?: unknown; role?: unknown };
    const space: SpaceId =
      parsed.space === "personal" || parsed.space === "team"
        ? parsed.space
        : "personal";
    const role: TeamRole =
      parsed.role === "Owner" ||
      parsed.role === "Member" ||
      parsed.role === "Guest"
        ? parsed.role
        : "Owner";
    return { space, role };
  } catch {
    return { space: "personal", role: "Owner" };
  }
}

export function savePreferences(space: SpaceId, role: TeamRole): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(
    PREFS_STORAGE_KEY,
    JSON.stringify({ space, role })
  );
}

export async function fetchTasks(space: SpaceId): Promise<Task[]> {
  return simulateRequest(() => readSpaceTasks(space));
}

export async function createTask(
  space: SpaceId,
  input: TaskInput
): Promise<Task[]> {
  return simulateRequest(() => {
    const existing = readSpaceTasks(space);
    if (existing.length >= MAX_TASKS_PER_SPACE) {
      throw new TaskLimitError(space);
    }

    const newTask: Task = {
      id:
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      title: input.title.trim(),
      dueDate: input.dueDate,
      status: input.status,
      createdAt: new Date().toISOString(),
    };

    const updated = [newTask, ...existing];
    writeSpaceTasks(space, updated);
    return updated;
  });
}

export async function updateTask(
  space: SpaceId,
  taskId: string,
  updates: Partial<TaskInput>
): Promise<Task[]> {
  return simulateRequest(() => {
    const existing = readSpaceTasks(space);
    const updated = existing.map((task) => {
      if (task.id !== taskId) {
        return task;
      }
      return {
        ...task,
        ...(updates.title !== undefined ? { title: updates.title.trim() } : {}),
        ...(updates.dueDate !== undefined ? { dueDate: updates.dueDate } : {}),
        ...(updates.status !== undefined ? { status: updates.status } : {}),
      };
    });

    writeSpaceTasks(space, updated);
    return updated;
  });
}

export async function deleteTask(
  space: SpaceId,
  taskId: string
): Promise<Task[]> {
  return simulateRequest(() => {
    const existing = readSpaceTasks(space);
    const updated = existing.filter((task) => task.id !== taskId);
    writeSpaceTasks(space, updated);
    return updated;
  });
}
