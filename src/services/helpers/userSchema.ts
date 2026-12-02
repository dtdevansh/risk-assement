import "server-only";

import { z } from "zod";
import type { ChangePasswordInput, LoginInput } from "@/types/auth";
import type { CreateUserInput, UpdateUserInput } from "@/types/user";

export const passwordPolicySchema = z
  .string()
  .min(12, "Password must be at least 12 characters")
  .regex(/[A-Za-z]/, "Password must contain at least one letter")
  .regex(/\d/, "Password must contain at least one digit");

export const loginInputSchema = z.object({
  email: z.string().trim().email("Valid email is required"),
  password: z.string().min(1, "Password is required"),
}) satisfies z.ZodType<LoginInput>;

export const changePasswordInputSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: passwordPolicySchema,
}) satisfies z.ZodType<ChangePasswordInput>;

export const creatableRoleSchema = z.enum(["BORROWER", "ANALYST", "MANAGER"]);

export const createUserInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  email: z.string().trim().email("Valid email is required"),
  role: creatableRoleSchema,
}) satisfies z.ZodType<CreateUserInput>;

export const updateUserInputSchema = z
  .object({
    isActive: z.boolean().optional(),
    resetPassword: z.boolean().optional(),
    name: z.string().trim().min(1).max(120).optional(),
  })
  .refine(
    (v) =>
      v.isActive !== undefined ||
      v.resetPassword !== undefined ||
      v.name !== undefined,
    { message: "At least one field must be updated" }
  ) satisfies z.ZodType<UpdateUserInput>;
