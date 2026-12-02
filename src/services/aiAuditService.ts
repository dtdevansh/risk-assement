import "server-only";

import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { requireRole } from "./authorizationService";
import { NotFoundError } from "./helpers/apiResponseHelpers";
import type { Actor, Role } from "@/types/auth";
import type { AiPurpose, Fact, GroundingSummary } from "@/types/ai";
import type { PaginatedResult } from "@/types/api";
import type { AiAuditLogDetail, AiAuditLogItem } from "@/types/audit";

export async function createAiAuditRow(params: {
  actorUserId: string;
  actorRole: Role;
  purpose: AiPurpose;
  borrowerId: string | null;
  source: "llm" | "template";
  model: string | null;
  promptVersion: string;
  configVersion: string;
  dataHash: string | null;
  factSheetHash: string;
  factSheet: Fact[];
  inputText: string | null;
  rawOutputs: unknown[];
  finalOutput: unknown;
  grounding: GroundingSummary;
  attempts: number;
  fallbackReason: string | null;
  latencyMs: number;
  inputTokens?: number;
  outputTokens?: number;
}): Promise<{ id: string; createdAt: Date }> {
  const row = await prisma.aiAuditLog.create({
    data: {
      actorUserId: params.actorUserId,
      actorRole: params.actorRole,
      purpose: params.purpose,
      borrowerId: params.borrowerId,
      source: params.source,
      model: params.model,
      promptVersion: params.promptVersion,
      configVersion: params.configVersion,
      dataHash: params.dataHash,
      factSheetHash: params.factSheetHash,
      factSheetJson: JSON.stringify(params.factSheet),
      inputText: params.inputText ? params.inputText.slice(0, 500) : null,
      rawOutputsJson: JSON.stringify(params.rawOutputs),
      finalOutputJson: JSON.stringify(params.finalOutput),
      groundingJson: JSON.stringify(params.grounding),
      attempts: params.attempts,
      fallbackReason: params.fallbackReason,
      latencyMs: params.latencyMs,
      inputTokens: params.inputTokens ?? null,
      outputTokens: params.outputTokens ?? null,
    },
    select: { id: true, createdAt: true },
  });
  return row;
}

export async function listAiAuditLogs(
  actor: Actor,
  filters: {
    purpose?: string;
    borrowerId?: string;
    source?: string;
    from?: string;
    to?: string;
    fallbackOnly?: boolean;
    page?: number;
    pageSize?: number;
  }
): Promise<PaginatedResult<AiAuditLogItem>> {
  requireRole(actor, ["ADMIN", "MANAGER"]);

  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 25));

  const where: Prisma.AiAuditLogWhereInput = {};
  if (filters.purpose) where.purpose = filters.purpose;
  if (filters.borrowerId) where.borrowerId = filters.borrowerId;
  if (filters.source) where.source = filters.source;
  if (filters.fallbackOnly) {
    where.fallbackReason = { not: null };
  }
  if (filters.from || filters.to) {
    where.createdAt = {
      ...(filters.from ? { gte: new Date(`${filters.from}T00:00:00Z`) } : {}),
      ...(filters.to ? { lte: new Date(`${filters.to}T23:59:59Z`) } : {}),
    };
  }

  const [rows, total] = await Promise.all([
    prisma.aiAuditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.aiAuditLog.count({ where }),
  ]);

  return {
    items: rows.map((r) => ({
      id: r.id,
      createdAt: r.createdAt.toISOString(),
      actorUserId: r.actorUserId,
      actorRole: r.actorRole as Role,
      purpose: r.purpose as AiPurpose,
      borrowerId: r.borrowerId,
      source: r.source as "llm" | "template",
      model: r.model,
      promptVersion: r.promptVersion,
      configVersion: r.configVersion,
      dataHash: r.dataHash,
      factSheetHash: r.factSheetHash,
      attempts: r.attempts,
      fallbackReason: r.fallbackReason,
      latencyMs: r.latencyMs,
      inputTokens: r.inputTokens,
      outputTokens: r.outputTokens,
    })),
    total,
    page,
    pageSize,
  };
}

export async function getAiAuditLogDetail(
  actor: Actor,
  id: string
): Promise<AiAuditLogDetail> {
  requireRole(actor, ["ADMIN", "MANAGER"]);

  const row = await prisma.aiAuditLog.findUnique({ where: { id } });
  if (!row) {
    throw new NotFoundError(`AI audit record ${id} not found.`);
  }

  return {
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    actorUserId: row.actorUserId,
    actorRole: row.actorRole as Role,
    purpose: row.purpose as AiPurpose,
    borrowerId: row.borrowerId,
    source: row.source as "llm" | "template",
    model: row.model,
    promptVersion: row.promptVersion,
    configVersion: row.configVersion,
    dataHash: row.dataHash,
    factSheetHash: row.factSheetHash,
    attempts: row.attempts,
    fallbackReason: row.fallbackReason,
    latencyMs: row.latencyMs,
    inputTokens: row.inputTokens,
    outputTokens: row.outputTokens,
    factSheet: JSON.parse(row.factSheetJson) as Fact[],
    inputText: row.inputText,
    rawOutputs: JSON.parse(row.rawOutputsJson) as unknown[],
    finalOutput: JSON.parse(row.finalOutputJson) as unknown,
    grounding: JSON.parse(row.groundingJson) as GroundingSummary,
  };
}
