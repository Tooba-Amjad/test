"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { TaskForm } from "@/components/TaskForm";
import { TaskItem } from "@/components/TaskItem";
import {
  TaskLimitError,
  createTask,
  deleteTask,
  fetchTasks,
  loadPreferences,
  savePreferences,
  updateTask,
} from "@/lib/fakeApi";
import {
  MAX_TASKS_PER_SPACE,
  SpaceId,
  TEAM_ROLES,
  Task,
  TaskInput,
  TaskStatus,
  TeamRole,
  getPermissions,
} from "@/types/planner";

interface FailedAction {
  message: string;
  source: "fetch" | "mutation";
  retry: () => Promise<void>;
}

function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const ROLE_DESCRIPTIONS: Record<TeamRole, string> = {
  Owner: "Can add, edit, complete, and delete.",
  Member: "Can add, edit, and complete. Cannot delete.",
  Guest: "View only.",
};

export function TeamPlanner() {
  const [space, setSpace] = useState<SpaceId>("personal");
  const [role, setRole] = useState<TeamRole>("Owner");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isMutating, setIsMutating] = useState<boolean>(false);
  const [failedAction, setFailedAction] = useState<FailedAction | null>(null);
  const [showUpgradeNotice, setShowUpgradeNotice] = useState<boolean>(false);
  const [upgradeClicked, setUpgradeClicked] = useState<boolean>(false);

  // Controlled form state so failed creates keep user input intact for Retry.
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [status, setStatus] = useState<TaskStatus>("To do");

  // Prevents stale async responses when switching spaces rapidly.
  const requestIdRef = useRef(0);
  const activeSpaceRef = useRef<SpaceId>(space);
  activeSpaceRef.current = space;

  const loadSpaceTasks = useCallback(async (targetSpace: SpaceId) => {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setFailedAction(null);
    setTasks([]);

    try {
      const loaded = await fetchTasks(targetSpace);
      if (requestIdRef.current !== requestId) return;
      setTasks(loaded);
      setShowUpgradeNotice(loaded.length >= MAX_TASKS_PER_SPACE);
      setUpgradeClicked(false);
    } catch (err) {
      if (requestIdRef.current !== requestId) return;
      const message =
        err instanceof Error ? err.message : "Failed to load tasks.";
      setFailedAction({
        message,
        source: "fetch",
        retry: () => loadSpaceTasks(targetSpace),
      });
    } finally {
      if (requestIdRef.current === requestId) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const requestId = ++requestIdRef.current;
    const prefs = loadPreferences();

    async function init() {
      try {
        const loaded = await fetchTasks(prefs.space);
        if (cancelled || requestIdRef.current !== requestId) return;
        setSpace(prefs.space);
        setRole(prefs.role);
        setTasks(loaded);
        setShowUpgradeNotice(loaded.length >= MAX_TASKS_PER_SPACE);
        setUpgradeClicked(false);
        setDueDate((prev) => prev || getTodayDateString());
      } catch (err) {
        if (cancelled || requestIdRef.current !== requestId) return;
        const message =
          err instanceof Error ? err.message : "Failed to load tasks.";
        setSpace(prefs.space);
        setRole(prefs.role);
        setDueDate((prev) => prev || getTodayDateString());
        setFailedAction({
          message,
          source: "fetch",
          retry: () => loadSpaceTasks(prefs.space),
        });
      } finally {
        if (!cancelled && requestIdRef.current === requestId) {
          setIsLoading(false);
        }
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, [loadSpaceTasks]);

  function handleSpaceSwitch(nextSpace: SpaceId) {
    if (nextSpace === space) return;
    setSpace(nextSpace);
    savePreferences(nextSpace, role);
    setShowUpgradeNotice(false);
    setUpgradeClicked(false);
    void loadSpaceTasks(nextSpace);
  }

  function handleRoleChange(nextRole: TeamRole) {
    setRole(nextRole);
    savePreferences(space, nextRole);
  }

  const permissions = getPermissions(space, role);
  const isAtLimit = tasks.length >= MAX_TASKS_PER_SPACE;

  async function handleCreateTask(input: TaskInput) {
    if (!permissions.canAdd) return;

    if (tasks.length >= MAX_TASKS_PER_SPACE) {
      setShowUpgradeNotice(true);
      return;
    }

    const targetSpace = space;
    setIsMutating(true);
    setFailedAction(null);

    try {
      const updated = await createTask(targetSpace, input);
      if (activeSpaceRef.current === targetSpace) {
        setTasks(updated);
        setTitle("");
        setDueDate(getTodayDateString());
        setStatus("To do");
        setShowUpgradeNotice(updated.length >= MAX_TASKS_PER_SPACE);
      }
    } catch (err) {
      if (err instanceof TaskLimitError) {
        setShowUpgradeNotice(true);
      } else {
        const message =
          err instanceof Error ? err.message : "Failed to add task.";
        setFailedAction({
          message,
          source: "mutation",
          retry: () => handleCreateTask(input),
        });
      }
    } finally {
      setIsMutating(false);
    }
  }

  async function handleToggleComplete(task: Task) {
    if (!permissions.canComplete) return;

    const targetSpace = space;
    const nextStatus: TaskStatus = task.status === "Done" ? "To do" : "Done";
    setIsMutating(true);
    setFailedAction(null);

    try {
      const updated = await updateTask(targetSpace, task.id, {
        status: nextStatus,
      });
      if (activeSpaceRef.current === targetSpace) {
        setTasks(updated);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to update task.";
      setFailedAction({
        message,
        source: "mutation",
        retry: () => handleToggleComplete(task),
      });
    } finally {
      setIsMutating(false);
    }
  }

  async function handleEditTask(
    taskId: string,
    updates: TaskInput
  ): Promise<boolean> {
    if (!permissions.canEdit) return false;

    const targetSpace = space;
    setIsMutating(true);
    setFailedAction(null);

    try {
      const updated = await updateTask(targetSpace, taskId, updates);
      if (activeSpaceRef.current === targetSpace) {
        setTasks(updated);
      }
      return true;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to save changes.";
      setFailedAction({
        message,
        source: "mutation",
        retry: async () => {
          await handleEditTask(taskId, updates);
        },
      });
      return false;
    } finally {
      setIsMutating(false);
    }
  }

  async function handleDeleteTask(taskId: string) {
    if (!permissions.canDelete) return;

    const targetSpace = space;
    setIsMutating(true);
    setFailedAction(null);

    try {
      const updated = await deleteTask(targetSpace, taskId);
      if (activeSpaceRef.current === targetSpace) {
        setTasks(updated);
        if (updated.length < MAX_TASKS_PER_SPACE) {
          setShowUpgradeNotice(false);
          setUpgradeClicked(false);
        }
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to delete task.";
      setFailedAction({
        message,
        source: "mutation",
        retry: () => handleDeleteTask(taskId),
      });
    } finally {
      setIsMutating(false);
    }
  }

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#F5F1E8] text-[#142B4A] md:flex-row">
      {/* Sidebar */}
      <aside className="w-full shrink-0 space-y-4 bg-[#142B4A] p-4 text-white md:w-56">
        <h1 className="border-b border-white/15 pb-3 text-base font-semibold tracking-tight text-white">
          Team Planner
        </h1>

        <div>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/60">
            Spaces
          </p>
          <div
            role="tablist"
            aria-label="Workspace switch"
            className="grid grid-cols-2 gap-1.5 md:grid-cols-1"
          >
            {(["personal", "team"] as const).map((tab) => {
              const active = space === tab;
              return (
                <button
                  key={tab}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => handleSpaceSwitch(tab)}
                  className={`rounded-md px-3 py-2 text-left text-sm font-medium transition-colors ${
                    active
                      ? "bg-[#D6B879] text-[#142B4A]"
                      : "bg-white/5 text-white/85 hover:bg-white/10"
                  }`}
                >
                  {tab === "personal" ? "Personal" : "Team"}
                </button>
              );
            })}
          </div>
        </div>

        {space === "team" && (
          <section aria-label="Team role selector">
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/60">
              Role
            </p>
            <div className="grid grid-cols-3 gap-1">
              {TEAM_ROLES.map((option) => {
                const selected = role === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => handleRoleChange(option)}
                    className={`rounded px-2 py-1.5 text-xs font-medium transition-colors ${
                      selected
                        ? "bg-white text-[#142B4A]"
                        : "bg-white/10 text-white/85 hover:bg-white/20"
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[11px] text-white/70">
              {ROLE_DESCRIPTIONS[role]}
            </p>
          </section>
        )}
      </aside>

      {/* Main Dashboard Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-2 border-b border-[#142B4A]/12 bg-white px-4 py-3 sm:px-5">
          <h2 className="text-base font-semibold text-[#142B4A]">
            {space === "personal" ? "Personal Tasks" : "Team Tasks"}
          </h2>

          <div className="flex items-center gap-2">
            {isMutating && (
              <span className="text-xs font-medium text-[#142B4A]/70">
                Saving...
              </span>
            )}
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                isAtLimit
                  ? "border-[#D6B879] bg-[#D6B879]/30 text-[#142B4A]"
                  : "border-[#142B4A]/15 bg-[#F5F1E8] text-[#142B4A]"
              }`}
            >
              {tasks.length} / {MAX_TASKS_PER_SPACE}
            </span>
          </div>
        </header>

        <main className="flex-1 space-y-3 p-4 sm:p-5">
          {/* Upgrade Message on 5/5 or 6th Task Attempt */}
          {(showUpgradeNotice || isAtLimit) && (
            <div
              role="status"
              className="flex flex-col gap-2 rounded-lg border border-[#D6B879] bg-[#D6B879]/25 px-3.5 py-2.5 text-sm text-[#142B4A] sm:flex-row sm:items-center sm:justify-between"
            >
              <p className="text-xs sm:text-sm">
                <span className="font-medium">
                  Limit reached ({MAX_TASKS_PER_SPACE}/{MAX_TASKS_PER_SPACE}).
                </span>{" "}
                {upgradeClicked
                  ? "Pro unlocks unlimited tasks."
                  : "Upgrade to add a 6th task."}
              </p>
              <button
                type="button"
                onClick={() => setUpgradeClicked(true)}
                className="shrink-0 rounded-md bg-[#142B4A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#142B4A]/90"
              >
                {upgradeClicked ? "Upgrade requested" : "Upgrade"}
              </button>
            </div>
          )}

          {/* Add Task Form or Guest View-Only Banner */}
          {permissions.canAdd ? (
            <TaskForm
              title={title}
              dueDate={dueDate}
              status={status}
              disabled={isLoading}
              isSubmitting={isMutating}
              onTitleChange={setTitle}
              onDueDateChange={setDueDate}
              onStatusChange={setStatus}
              onSubmit={handleCreateTask}
            />
          ) : (
            <div className="rounded-lg border border-[#142B4A]/15 bg-white px-3.5 py-2.5 text-sm text-[#142B4A]/80">
              Guest mode (view only). Switch role to Member or Owner to make
              changes.
            </div>
          )}

          {/* Error Banner with Retry */}
          {failedAction && (
            <div
              role="alert"
              className="flex flex-col gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-900 sm:flex-row sm:items-center sm:justify-between"
            >
              <p>{failedAction.message}</p>
              <button
                type="button"
                onClick={() => void failedAction.retry()}
                disabled={isLoading || isMutating}
                className="shrink-0 rounded-md bg-[#142B4A] px-3 py-1 text-xs font-medium text-white hover:bg-[#142B4A]/90 disabled:opacity-50"
              >
                Retry
              </button>
            </div>
          )}

          {/* Loading / Empty / Task List */}
          {isLoading ? (
            <div
              aria-live="polite"
              className="rounded-lg border border-[#142B4A]/15 bg-white p-6 text-center"
            >
              <div className="mx-auto mb-2 h-5 w-5 animate-spin rounded-full border-2 border-[#D6B879] border-t-[#142B4A]" />
              <p className="text-sm font-medium text-[#142B4A]">
                Loading tasks...
              </p>
            </div>
          ) : tasks.length === 0 ? (
            failedAction?.source === "fetch" ? null : (
              <div className="rounded-lg border border-dashed border-[#D6B879] bg-white p-6 text-center">
                <p className="text-sm font-medium text-[#142B4A]">
                  No tasks yet
                </p>
                <p className="mt-0.5 text-xs text-[#142B4A]/70">
                  {permissions.canAdd
                    ? "Add a task above to get started."
                    : "Switch role to Member or Owner to create tasks."}
                </p>
              </div>
            )
          ) : (
            <ul className="space-y-2">
              {tasks.map((task) => (
                <TaskItem
                  key={task.id}
                  task={task}
                  permissions={permissions}
                  isBusy={isMutating}
                  onToggleComplete={handleToggleComplete}
                  onEdit={handleEditTask}
                  onDelete={handleDeleteTask}
                />
              ))}
            </ul>
          )}
        </main>
      </div>
    </div>
  );
}
