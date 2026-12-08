"use client";

import { FormEvent, useState } from "react";
import {
  RolePermissions,
  TASK_STATUSES,
  Task,
  TaskInput,
  TaskStatus,
} from "@/types/planner";

interface TaskItemProps {
  task: Task;
  permissions: RolePermissions;
  isBusy: boolean;
  onToggleComplete: (task: Task) => void;
  onEdit: (taskId: string, updates: TaskInput) => Promise<boolean>;
  onDelete: (taskId: string) => void;
}

const STATUS_STYLES: Record<TaskStatus, string> = {
  "To do": "bg-slate-100 text-slate-700 border-slate-200",
  Doing: "bg-blue-50 text-blue-700 border-blue-200",
  Done: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

function formatDate(dateString: string): string {
  if (!dateString) return "No date";
  const [year, month, day] = dateString.split("-").map(Number);
  if (!year || !month || !day) return dateString;
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function TaskItem({
  task,
  permissions,
  isBusy,
  onToggleComplete,
  onEdit,
  onDelete,
}: TaskItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(task.title);
  const [editDueDate, setEditDueDate] = useState(task.dueDate);
  const [editStatus, setEditStatus] = useState<TaskStatus>(task.status);

  function startEditing() {
    setEditTitle(task.title);
    setEditDueDate(task.dueDate);
    setEditStatus(task.status);
    setIsEditing(true);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editTitle.trim() || !editDueDate || isBusy) {
      return;
    }
    const succeeded = await onEdit(task.id, {
      title: editTitle.trim(),
      dueDate: editDueDate,
      status: editStatus,
    });
    if (succeeded) {
      setIsEditing(false);
    }
  }

  const isDone = task.status === "Done";

  if (isEditing) {
    return (
      <li className="rounded-xl border border-slate-300 bg-white p-4 shadow-xs">
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-6">
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Title
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                disabled={isBusy}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Due date
              </label>
              <input
                type="date"
                required
                value={editDueDate}
                onChange={(e) => setEditDueDate(e.target.value)}
                disabled={isBusy}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Status
              </label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as TaskStatus)}
                disabled={isBusy}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
              >
                {TASK_STATUSES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              disabled={isBusy}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isBusy || !editTitle.trim() || !editDueDate}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:bg-slate-300"
            >
              {isBusy ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={isDone}
          onChange={() => onToggleComplete(task)}
          disabled={!permissions.canComplete || isBusy}
          aria-label={`Mark "${task.title}" as ${isDone ? "To do" : "Done"}`}
          className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 accent-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
        />
        <div className="min-w-0">
          <p
            className={`break-words text-sm font-medium ${
              isDone ? "text-slate-400 line-through" : "text-slate-900"
            }`}
          >
            {task.title}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>Due {formatDate(task.dueDate)}</span>
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 font-medium ${STATUS_STYLES[task.status]}`}
            >
              {task.status}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 self-end sm:self-center">
        {permissions.canEdit && (
          <button
            type="button"
            onClick={startEditing}
            disabled={isBusy}
            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Edit
          </button>
        )}

        {permissions.canEdit && (
          <button
            type="button"
            onClick={() => onDelete(task.id)}
            disabled={!permissions.canDelete || isBusy}
            title={
              permissions.canDelete
                ? "Delete task"
                : "Members cannot delete tasks"
            }
            className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400 disabled:hover:bg-transparent"
          >
            Delete
          </button>
        )}
      </div>
    </li>
  );
}
