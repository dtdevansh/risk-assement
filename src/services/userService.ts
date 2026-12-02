import "server-only";

import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { requireRole } from "./authorizationService";
import { recordAdminAction } from "./adminAuditService";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "./helpers/apiResponseHelpers";
import {
  generateTemporaryPassword,
  hashPassword,
} from "./helpers/passwordHelpers";
import {
  createUserInputSchema,
  updateUserInputSchema,
} from "./helpers/userSchema";
import type { Actor, Role } from "@/types/auth";
import type { PaginatedResult } from "@/types/api";
import type {
  CreateUserResult,
  UpdateUserResult,
  UserSummary,
} from "@/types/user";

function toUserSummary(user: {
  id: string;
  email: string;
  name: string;
  role: string;
  isActive: boolean;
  mustChangePassword: boolean;
  createdAt: Date;
  updatedAt: Date;
  borrowerProfile?: { borrowerId: string } | null;
  _count?: { assignedBorrowers: number };
}): UserSummary {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as Role,
    isActive: user.isActive,
    mustChangePassword: user.mustChangePassword,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
    borrowerId: user.borrowerProfile?.borrowerId ?? null,
    assignedBorrowerCount: user._count?.assignedBorrowers ?? 0,
  };
}

export async function listUsers(
  actor: Actor,
  params: {
    role?: string;
    unlinked?: boolean;
    active?: boolean;
    search?: string;
    page?: number;
    pageSize?: number;
  }
): Promise<PaginatedResult<UserSummary>> {
  requireRole(actor, ["ADMIN"]);

  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 50));

  const where: Prisma.UserWhereInput = {};
  if (params.role) {
    where.role = params.role.toUpperCase();
  }
  if (params.active !== undefined) {
    where.isActive = params.active;
  }
  if (params.unlinked) {
    where.borrowerProfile = { is: null };
  }
  if (params.search && params.search.trim()) {
    const q = params.search.trim();
    where.OR = [{ name: { contains: q } }, { email: { contains: q } }];
  }

  const [rows, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        borrowerProfile: { select: { borrowerId: true } },
        _count: { select: { assignedBorrowers: true } },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return {
    items: rows.map(toUserSummary),
    total,
    page,
    pageSize,
  };
}

export async function createUser(
  actor: Actor,
  rawInput: unknown
): Promise<CreateUserResult> {
  requireRole(actor, ["ADMIN"]);

  const parsed = createUserInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ValidationError(
      parsed.error.issues[0]?.message ?? "Invalid user payload",
      parsed.error.issues
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
  const name = parsed.data.name.trim();
  const role = parsed.data.role;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new ConflictError(
      `A user with email ${email} already exists.`,
      "DUPLICATE_EMAIL"
    );
  }

  const temporaryPassword = generateTemporaryPassword(16);
  const passwordHash = await hashPassword(temporaryPassword);

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        name,
        passwordHash,
        role,
        isActive: true,
        mustChangePassword: true,
        sessionVersion: 0,
        createdById: actor.id,
      },
      include: {
        borrowerProfile: { select: { borrowerId: true } },
        _count: { select: { assignedBorrowers: true } },
      },
    });

    await recordAdminAction(tx, {
      actorUserId: actor.id,
      action: "USER_CREATED",
      targetType: "USER",
      targetId: user.id,
      details: { email: user.email, name: user.name, role: user.role },
    });

    return user;
  });

  return {
    user: toUserSummary(created),
    temporaryPassword,
  };
}

export async function updateUser(
  actor: Actor,
  targetUserId: string,
  rawInput: unknown
): Promise<UpdateUserResult> {
  requireRole(actor, ["ADMIN"]);

  const parsed = updateUserInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ValidationError(
      parsed.error.issues[0]?.message ?? "Invalid user update payload",
      parsed.error.issues
    );
  }

  const existing = await prisma.user.findUnique({
    where: { id: targetUserId },
    include: {
      assignedBorrowers: { select: { borrowerId: true } },
      borrowerProfile: { select: { borrowerId: true } },
      _count: { select: { assignedBorrowers: true } },
    },
  });

  if (!existing) {
    throw new NotFoundError("User not found");
  }

  if (parsed.data.isActive === false && targetUserId === actor.id) {
    throw new ConflictError(
      "Admins cannot deactivate their own account.",
      "SELF_DEACTIVATION_FORBIDDEN"
    );
  }

  let temporaryPassword: string | undefined;
  let newHash: string | undefined;
  if (parsed.data.resetPassword) {
    temporaryPassword = generateTemporaryPassword(16);
    newHash = await hashPassword(temporaryPassword);
  }

  const result = await prisma.$transaction(async (tx) => {
    let unassignedBorrowerIds: string[] = [];

    if (parsed.data.isActive === false && existing.role === "ANALYST") {
      unassignedBorrowerIds = existing.assignedBorrowers.map(
        (b) => b.borrowerId
      );
      if (unassignedBorrowerIds.length > 0) {
        await tx.borrowerProfile.updateMany({
          where: { assignedAnalystId: existing.id },
          data: { assignedAnalystId: null },
        });
      }
    }

    const shouldBumpSession =
      parsed.data.isActive === false || parsed.data.resetPassword === true;

    const updated = await tx.user.update({
      where: { id: targetUserId },
      data: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.isActive !== undefined
          ? { isActive: parsed.data.isActive }
          : {}),
        ...(newHash !== undefined
          ? { passwordHash: newHash, mustChangePassword: true }
          : {}),
        ...(shouldBumpSession ? { sessionVersion: { increment: 1 } } : {}),
      },
      include: {
        borrowerProfile: { select: { borrowerId: true } },
        _count: { select: { assignedBorrowers: true } },
      },
    });

    if (parsed.data.isActive === false && existing.isActive) {
      await recordAdminAction(tx, {
        actorUserId: actor.id,
        action: "USER_DEACTIVATED",
        targetType: "USER",
        targetId: updated.id,
        details: {
          email: updated.email,
          role: updated.role,
          unassignedBorrowerIds,
        },
      });
      for (const borrowerId of unassignedBorrowerIds) {
        await recordAdminAction(tx, {
          actorUserId: actor.id,
          action: "ANALYST_UNASSIGNED",
          targetType: "BORROWER",
          targetId: borrowerId,
          details: {
            previousAnalystId: existing.id,
            reason: "analyst_deactivated",
          },
        });
      }
    } else if (parsed.data.isActive === true && !existing.isActive) {
      await recordAdminAction(tx, {
        actorUserId: actor.id,
        action: "USER_REACTIVATED",
        targetType: "USER",
        targetId: updated.id,
        details: { email: updated.email, role: updated.role },
      });
    }

    if (parsed.data.resetPassword) {
      await recordAdminAction(tx, {
        actorUserId: actor.id,
        action: "PASSWORD_RESET",
        targetType: "USER",
        targetId: updated.id,
        details: { email: updated.email },
      });
    }

    return {
      user: toUserSummary(updated),
      ...(temporaryPassword ? { temporaryPassword } : {}),
      ...(unassignedBorrowerIds.length > 0 ? { unassignedBorrowerIds } : {}),
    };
  });

  return result;
}
