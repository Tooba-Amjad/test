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
  "To do": "bg-[#F8E9CC] text-[#2E3529] border-[#A28162]/40",
  Doing: "bg-[#A28162]/25 text-[#2E3529] border-[#A28162]",
  Done: "bg-[#626E58] text-white border-[#626E58]",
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
      <li className="rounded-lg border border-[#A28162] bg-white p-3">
        <form onSubmit={handleSave} className="space-y-2">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
            <div className="sm:col-span-6">
              <label className="mb-1 block text-xs font-medium text-[#626E58]">
                Title
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                disabled={isBusy}
                className="w-full rounded-md border border-[#626E58]/25 px-2.5 py-1.5 text-sm text-[#2E3529] focus:border-[#626E58] focus:outline-none disabled:bg-[#F8E9CC]/50"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-medium text-[#626E58]">
                Due date
              </label>
              <input
                type="date"
                required
                value={editDueDate}
                onChange={(e) => setEditDueDate(e.target.value)}
                disabled={isBusy}
                className="w-full rounded-md border border-[#626E58]/25 px-2.5 py-1.5 text-sm text-[#2E3529] focus:border-[#626E58] focus:outline-none disabled:bg-[#F8E9CC]/50"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-medium text-[#626E58]">
                Status
              </label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as TaskStatus)}
                disabled={isBusy}
                className="w-full rounded-md border border-[#626E58]/25 bg-white px-2 py-1.5 text-sm text-[#2E3529] focus:border-[#626E58] focus:outline-none disabled:bg-[#F8E9CC]/50"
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
              className="rounded-md border border-[#626E58]/25 bg-white px-2.5 py-1 text-xs font-medium text-[#2E3529] hover:bg-[#F8E9CC]/60 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isBusy || !editTitle.trim() || !editDueDate}
              className="rounded-md bg-[#626E58] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#525d49] disabled:bg-[#626E58]/40"
            >
              {isBusy ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className="flex flex-col gap-2 rounded-lg border border-[#626E58]/20 bg-white px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-2.5">
        <input
          type="checkbox"
          checked={isDone}
          onChange={() => onToggleComplete(task)}
          disabled={!permissions.canComplete || isBusy}
          aria-label={`Mark "${task.title}" as ${isDone ? "To do" : "Done"}`}
          className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-[#626E58]/35 accent-[#626E58] disabled:cursor-not-allowed disabled:opacity-50"
        />
        <div className="min-w-0">
          <p
            className={`break-words text-sm font-medium ${
              isDone ? "text-[#2E3529]/45 line-through" : "text-[#2E3529]"
            }`}
          >
            {task.title}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#626E58]">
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
            className="rounded-md border border-[#626E58]/25 px-2.5 py-1 text-xs font-medium text-[#2E3529] hover:bg-[#F8E9CC]/60 disabled:cursor-not-allowed disabled:opacity-50"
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
            className="rounded-md border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:border-[#626E58]/15 disabled:text-[#626E58]/35 disabled:hover:bg-transparent"
          >
            Delete
          </button>
        </div>
      )}
    </li>
  );
}
