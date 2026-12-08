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
  "To do": "bg-[#F5F1E8] text-[#142B4A] border-[#142B4A]/15",
  Doing: "bg-[#D6B879]/30 text-[#142B4A] border-[#D6B879]",
  Done: "bg-[#142B4A] text-white border-[#142B4A]",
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
      <li className="rounded-lg border border-[#D6B879] bg-white p-3">
        <form onSubmit={handleSave} className="space-y-2">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
            <div className="sm:col-span-6">
              <label className="mb-1 block text-xs font-medium text-[#142B4A]/80">
                Title
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                disabled={isBusy}
                className="w-full rounded-md border border-[#142B4A]/20 px-2.5 py-1.5 text-sm text-[#142B4A] focus:border-[#142B4A] focus:outline-none disabled:bg-[#F5F1E8]"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-medium text-[#142B4A]/80">
                Due date
              </label>
              <input
                type="date"
                required
                value={editDueDate}
                onChange={(e) => setEditDueDate(e.target.value)}
                disabled={isBusy}
                className="w-full rounded-md border border-[#142B4A]/20 px-2.5 py-1.5 text-sm text-[#142B4A] focus:border-[#142B4A] focus:outline-none disabled:bg-[#F5F1E8]"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-medium text-[#142B4A]/80">
                Status
              </label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as TaskStatus)}
                disabled={isBusy}
                className="w-full rounded-md border border-[#142B4A]/20 bg-white px-2 py-1.5 text-sm text-[#142B4A] focus:border-[#142B4A] focus:outline-none disabled:bg-[#F5F1E8]"
              >
                {TASK_STATUSES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              disabled={isBusy}
              className="rounded-md border border-[#142B4A]/20 bg-white px-2.5 py-1 text-xs font-medium text-[#142B4A] hover:bg-[#F5F1E8] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isBusy || !editTitle.trim() || !editDueDate}
              className="rounded-md bg-[#142B4A] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#142B4A]/90 disabled:bg-[#142B4A]/35"
            >
              {isBusy ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className="flex flex-col gap-2 rounded-lg border border-[#142B4A]/15 bg-white px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-2.5">
        <input
          type="checkbox"
          checked={isDone}
          onChange={() => onToggleComplete(task)}
          disabled={!permissions.canComplete || isBusy}
          aria-label={`Mark "${task.title}" as ${isDone ? "To do" : "Done"}`}
          className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-[#142B4A]/30 accent-[#142B4A] disabled:cursor-not-allowed disabled:opacity-50"
        />
        <div className="min-w-0">
          <p
            className={`break-words text-sm font-medium ${
              isDone ? "text-[#142B4A]/45 line-through" : "text-[#142B4A]"
            }`}
          >
            {task.title}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#142B4A]/65">
            <span>Due {formatDate(task.dueDate)}</span>
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLES[task.status]}`}
            >
              {task.status}
            </span>
          </div>
        </div>
      </div>

      {permissions.canEdit && (
        <div className="flex items-center gap-1.5 self-end sm:self-center">
          <button
            type="button"
            onClick={startEditing}
            disabled={isBusy}
            className="rounded-md border border-[#142B4A]/20 px-2.5 py-1 text-xs font-medium text-[#142B4A] hover:bg-[#F5F1E8] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Edit
          </button>

          <button
            type="button"
            onClick={() => onDelete(task.id)}
            disabled={!permissions.canDelete || isBusy}
            title={
              permissions.canDelete
                ? "Delete task"
                : "Members cannot delete tasks"
            }
            className="rounded-md border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:border-[#142B4A]/15 disabled:text-[#142B4A]/35 disabled:hover:bg-transparent"
          >
            Delete
          </button>
        </div>
      )}
    </li>
  );
}
