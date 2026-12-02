import "server-only";

import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { requireRole } from "./authorizationService";
import type { Actor } from "@/types/auth";
import type { AdminAuditAction, AdminAuditLogItem } from "@/types/audit";
import type { PaginatedResult } from "@/types/api";

export async function recordAdminAction(
  db: Prisma.TransactionClient | typeof prisma,
  params: {
    actorUserId: string;
    action: AdminAuditAction;
    targetType: "USER" | "BORROWER" | "INGEST";
    targetId?: string | null;
    details: Record<string, unknown>;
  }
): Promise<void> {
  await db.adminAuditLog.create({
    data: {
      actorUserId: params.actorUserId,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId ?? null,
      detailsJson: JSON.stringify(params.details),
    },
  });
}

export async function listAdminActions(
  actor: Actor,
  params: { page?: number; pageSize?: number }
): Promise<PaginatedResult<AdminAuditLogItem>> {
  requireRole(actor, ["ADMIN"]);

  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 25));

  const [rows, total] = await Promise.all([
    prisma.adminAuditLog.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.adminAuditLog.count(),
  ]);

  return {
    items: rows.map((row) => ({
      id: row.id,
      createdAt: row.createdAt.toISOString(),
      actorUserId: row.actorUserId,
      action: row.action,
      targetType: row.targetType,
      targetId: row.targetId,
      details: JSON.parse(row.detailsJson) as Record<string, unknown>,
    })),
    total,
    page,
    pageSize,
  };
}
