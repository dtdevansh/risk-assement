import type { Role } from "./auth";

export type CreatableRole = "BORROWER" | "ANALYST" | "MANAGER";

export interface UserSummary {
  id: string;
  email: string;
  name: string;
  role: Role;
  isActive: boolean;
  mustChangePassword: boolean;
  createdAt: string;
  updatedAt: string;
  borrowerId?: string | null;
  assignedBorrowerCount?: number;
}

export interface CreateUserInput {
  name: string;
  email: string;
  role: CreatableRole;
}

export interface CreateUserResult {
  user: UserSummary;
  temporaryPassword: string;
}

export interface UpdateUserInput {
  isActive?: boolean;
  resetPassword?: boolean;
  name?: string;
}

export interface UpdateUserResult {
  user: UserSummary;
  temporaryPassword?: string;
  unassignedBorrowerIds?: string[];
}
