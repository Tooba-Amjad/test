"use client";

import { FormEvent } from "react";
import { TASK_STATUSES, TaskInput, TaskStatus } from "@/types/planner";

interface TaskFormProps {
  title: string;
  dueDate: string;
  status: TaskStatus;
  disabled: boolean;
  isSubmitting: boolean;
  onTitleChange: (value: string) => void;
  onDueDateChange: (value: string) => void;
  onStatusChange: (value: TaskStatus) => void;
  onSubmit: (input: TaskInput) => void;
}

export function TaskForm({
  title,
  dueDate,
  status,
  disabled,
  isSubmitting,
  onTitleChange,
  onDueDateChange,
  onStatusChange,
  onSubmit,
}: TaskFormProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || !dueDate || disabled || isSubmitting) {
      return;
    }
    onSubmit({
      title: title.trim(),
      dueDate,
      status,
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-lg border border-slate-200 bg-white p-3"
    >
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
        <div className="sm:col-span-5">
          <label
            htmlFor="task-title"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Task title
          </label>
          <input
            id="task-title"
            type="text"
            required
            maxLength={120}
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            disabled={disabled || isSubmitting}
            placeholder="What needs to be done?"
            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-[#0F1D2E] placeholder:text-slate-400 focus:border-[#16797B] focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
          />
        </div>

        <div className="sm:col-span-3">
          <label
            htmlFor="task-due-date"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Due date
          </label>
          <input
            id="task-due-date"
            type="date"
            required
            value={dueDate}
            onChange={(e) => onDueDateChange(e.target.value)}
            disabled={disabled || isSubmitting}
            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-[#0F1D2E] focus:border-[#16797B] focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="task-status"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Status
          </label>
          <select
            id="task-status"
            value={status}
            onChange={(e) => onStatusChange(e.target.value as TaskStatus)}
            disabled={disabled || isSubmitting}
            className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm text-[#0F1D2E] focus:border-[#16797B] focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
          >
            {TASK_STATUSES.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-end sm:col-span-2">
          <button
            type="submit"
            disabled={disabled || isSubmitting || !title.trim() || !dueDate}
            className="w-full rounded-md bg-[#16797B] px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-[#116568] disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {isSubmitting ? "Adding..." : "Add task"}
          </button>
        </div>
      </div>
    </form>
  );
}
