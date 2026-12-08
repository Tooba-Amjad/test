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
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);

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

  useEffect(() => {
    if (!isAddModalOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isMutating) {
        setIsAddModalOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isAddModalOpen, isMutating]);

  function handleSpaceSwitch(nextSpace: SpaceId) {
    if (nextSpace === space) return;
    setSpace(nextSpace);
    savePreferences(nextSpace, role);
    setShowUpgradeNotice(false);
    setUpgradeClicked(false);
    setIsAddModalOpen(false);
    void loadSpaceTasks(nextSpace);
  }

  function handleRoleChange(nextRole: TeamRole) {
    setRole(nextRole);
    savePreferences(space, nextRole);
    if (nextRole === "Guest") {
      setIsAddModalOpen(false);
    }
  }

  const permissions = getPermissions(space, role);
  const isAtLimit = tasks.length >= MAX_TASKS_PER_SPACE;

  function openAddModal() {
    if (!permissions.canAdd || isLoading) return;
    if (tasks.length >= MAX_TASKS_PER_SPACE) {
      setShowUpgradeNotice(true);
      return;
    }
    setFailedAction(null);
    setDueDate((prev) => prev || getTodayDateString());
    setIsAddModalOpen(true);
  }

  function closeAddModal() {
    if (isMutating) return;
    setIsAddModalOpen(false);
    setFailedAction(null);
  }

  async function handleCreateTask(input: TaskInput) {
    if (!permissions.canAdd) return;

    if (tasks.length >= MAX_TASKS_PER_SPACE) {
      setShowUpgradeNotice(true);
      setIsAddModalOpen(false);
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
        setIsAddModalOpen(false);
        setShowUpgradeNotice(updated.length >= MAX_TASKS_PER_SPACE);
      }
    } catch (err) {
      if (err instanceof TaskLimitError) {
        setShowUpgradeNotice(true);
        setIsAddModalOpen(false);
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
    <div className="flex min-h-screen w-full flex-col bg-[#F8FAFC] text-[#0F1D2E] md:flex-row">
      {/* Sidebar */}
      <aside className="w-full shrink-0 space-y-4 bg-[#0F1D2E] p-4 text-white md:w-56">
        <h1 className="border-b border-white/10 pb-3 text-base font-semibold tracking-tight text-white">
          Team Planner
        </h1>

        <div>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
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
                  className={`rounded-md px-3 py-2 text-left text-sm font-medium transition-colors ${active
                    ? "bg-white text-[#0F1D2E]"
                    : "bg-[#1B2B40] text-slate-200 hover:bg-[#243750]"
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
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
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
                    className={`rounded px-2 py-1.5 text-xs font-medium transition-colors ${selected
                      ? "bg-white text-[#0F1D2E]"
                      : "bg-[#1B2B40] text-slate-200 hover:bg-[#243750]"
                      }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400">
              {ROLE_DESCRIPTIONS[role]}
            </p>
          </section>
        )}
      </aside>

      {/* Main Dashboard Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-semibold text-[#0F1D2E]">
              {space === "personal" ? "Personal Tasks" : "Team Tasks"}
            </h2>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${isAtLimit
                ? "border-amber-300 bg-amber-50 text-amber-900"
                : "border-slate-200 bg-[#F8FAFC] text-[#0F1D2E]"
                }`}
            >
              {tasks.length} / {MAX_TASKS_PER_SPACE}
            </span>
            {isMutating && !isAddModalOpen && (
              <span className="text-xs font-medium text-slate-500">
                Saving...
              </span>
            )}
          </div>

          {permissions.canAdd && (
            <button
              type="button"
              onClick={openAddModal}
              disabled={isLoading || isMutating}
              className="rounded-md bg-[#16797B] px-3.5 py-1.5 text-sm font-medium text-white transition-colors hover:bg-[#116568] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Add task
            </button>
          )}
        </header>

        <main className="flex-1 space-y-3 p-4 sm:p-5">
          {/* Upgrade Message on 5/5 or 6th Task Attempt */}
          {(showUpgradeNotice || isAtLimit) && (
            <div
              role="status"
              className="flex flex-col gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-[#0F1D2E] sm:flex-row sm:items-center sm:justify-between"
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
                className="shrink-0 rounded-md bg-[#16797B] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#116568]"
              >
                {upgradeClicked ? "Upgrade requested" : "Upgrade"}
              </button>
            </div>
          )}

          {/* Guest View-Only Notice */}
          {!permissions.canAdd && (
            <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-600">
              Guest mode (view only). Switch role to Member or Owner to make
              changes.
            </div>
          )}

          {/* Error Banner with Retry (for main-screen fetch/edit/delete errors) */}
          {failedAction && !isAddModalOpen && (
            <div
              role="alert"
              className="flex flex-col gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-900 sm:flex-row sm:items-center sm:justify-between"
            >
              <p>{failedAction.message}</p>
              <button
                type="button"
                onClick={() => void failedAction.retry()}
                disabled={isLoading || isMutating}
                className="shrink-0 rounded-md bg-[#16797B] px-3 py-1 text-xs font-medium text-white hover:bg-[#116568] disabled:opacity-50"
              >
                Retry
              </button>
            </div>
          )}

          {/* Loading / Empty / Task List */}
          {isLoading ? (
            <div
              aria-live="polite"
              className="rounded-lg border border-slate-200 bg-white p-6 text-center"
            >
              <div className="mx-auto mb-2 h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-[#16797B]" />
              <p className="text-sm font-medium text-[#0F1D2E]">
                Loading tasks...
              </p>
            </div>
          ) : tasks.length === 0 ? (
            failedAction?.source === "fetch" ? null : (
              <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center">
                <p className="text-sm font-medium text-[#0F1D2E]">
                  No tasks yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {permissions.canAdd
                    ? "Add your first task to start planning this space."
                    : "Switch role to Member or Owner to create tasks."}
                </p>
                {permissions.canAdd && (
                  <button
                    type="button"
                    onClick={openAddModal}
                    className="mt-4 rounded-md bg-[#16797B] px-4 py-2 text-sm font-medium text-white hover:bg-[#116568]"
                  >
                    Add task
                  </button>
                )}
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

      {/* Add Task Popup Modal */}
      {isAddModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-task-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              closeAddModal();
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1D2E]/50 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-lg">
            <div className="mb-3 flex items-center justify-between">
              <h3
                id="add-task-modal-title"
                className="text-base font-semibold text-[#0F1D2E]"
              >
                Add task
              </h3>
              <button
                type="button"
                onClick={closeAddModal}
                disabled={isMutating}
                aria-label="Close popup"
                className="rounded px-2 py-0.5 text-sm text-slate-500 hover:bg-slate-100 hover:text-[#0F1D2E] disabled:opacity-50"
              >
                ✕
              </button>
            </div>

            {failedAction && (
              <div
                role="alert"
                className="mb-3 flex items-center justify-between gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900"
              >
                <p>{failedAction.message}</p>
                <button
                  type="button"
                  onClick={() => void failedAction.retry()}
                  disabled={isMutating}
                  className="shrink-0 rounded bg-[#16797B] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#116568] disabled:opacity-50"
                >
                  Retry
                </button>
              </div>
            )}

            <TaskForm
              title={title}
              dueDate={dueDate}
              status={status}
              disabled={isLoading}
              isSubmitting={isMutating}
              onTitleChange={setTitle}
              onDueDateChange={setDueDate}
              onStatusChange={setStatus}
              onCancel={closeAddModal}
              onSubmit={handleCreateTask}
            />
          </div>
        </div>
      )}
    </div>
  );
}
