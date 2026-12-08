export type SpaceId = "personal" | "team";

export type TaskStatus = "To do" | "Doing" | "Done";

export type TeamRole = "Owner" | "Member" | "Guest";

export interface Task {
  id: string;
  title: string;
  dueDate: string;
  status: TaskStatus;
  createdAt: string;
}

export interface TaskInput {
  title: string;
  dueDate: string;
  status: TaskStatus;
}

export interface RolePermissions {
  canAdd: boolean;
  canEdit: boolean;
  canComplete: boolean;
  canDelete: boolean;
}

export const MAX_TASKS_PER_SPACE = 5;

export const TASK_STATUSES: TaskStatus[] = ["To do", "Doing", "Done"];

export const TEAM_ROLES: TeamRole[] = ["Owner", "Member", "Guest"];

export function getPermissions(space: SpaceId, role: TeamRole): RolePermissions {
  if (space === "personal") {
    return {
      canAdd: true,
      canEdit: true,
      canComplete: true,
      canDelete: true,
    };
  }

  switch (role) {
    case "Owner":
      return {
        canAdd: true,
        canEdit: true,
        canComplete: true,
        canDelete: true,
      };
    case "Member":
      return {
        canAdd: true,
        canEdit: true,
        canComplete: true,
        canDelete: false,
      };
    case "Guest":
      return {
        canAdd: false,
        canEdit: false,
        canComplete: false,
        canDelete: false,
      };
  }
}
