export type Role = "ADMIN" | "MANAGER" | "ANALYST" | "BORROWER";

export interface Actor {
  id: string;
  email: string;
  name: string;
  role: Role;
  isActive: boolean;
  mustChangePassword: boolean;
  sessionVersion: number;
  borrowerId?: string;
}

export interface SessionPayload {
  sub: string;
  role: Role;
  sv: number;
  mcp: boolean;
  iat?: number;
  exp?: number;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}
