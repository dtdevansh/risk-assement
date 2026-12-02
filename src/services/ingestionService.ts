import "server-only";

import { prisma } from "./db";
import { requireRole } from "./authorizationService";
import { recordAdminAction } from "./adminAuditService";
import {
  computeAndPersistLiveAssessment,
  invalidateBorrowerCaches,
} from "./riskAssessmentService";
import { invalidateAiCachesForBorrowers } from "./aiResponseService";
import { getBorrowerByIdInternal } from "./borrowerRepository";
import { ValidationError } from "./helpers/apiResponseHelpers";
import {
  activityPayloadSchema,
  ingestRequestSchema,
  validateActivityBusinessRules,
} from "./helpers/borrowerSchema";
import type { Actor } from "@/types/auth";
import type {
  ActivityPayload,
  IngestionRejectedItem,
  IngestionResult,
  IngestionWarningItem,
} from "@/types/borrower";

export async function ingestActivityPayloadDirect(
  payload: ActivityPayload,
  actorUserId?: string
): Promise<IngestionWarningItem[]> {
  const existing = await prisma.borrowerProfile.findUnique({
    where: { borrowerId: payload.borrowerId },
    select: {
      borrowerId: true,
      disbursementDate: true,
    },
  });

  if (!existing) {
    throw new Error("Create the borrower profile first.");
  }

  const ruleErrors = validateActivityBusinessRules(
    payload,
    existing.disbursementDate
  );
  if (ruleErrors.length > 0) {
    throw new Error(ruleErrors.map((e) => `${e.path}: ${e.message}`).join("; "));
  }

  await prisma.$transaction(async (tx) => {
    await tx.borrowerProfile.update({
      where: { borrowerId: payload.borrowerId },
      data: {
        asOfDate: payload.asOfDate,
        ...(payload.outstandingBalance !== undefined
          ? { outstandingBalance: payload.outstandingBalance }
          : {}),
        ...(payload.declaredMonthlyIncome !== undefined
          ? { declaredMonthlyIncome: payload.declaredMonthlyIncome }
          : {}),
      },
    });

    if (payload.repaymentSchedule !== undefined) {
      await tx.installment.deleteMany({
        where: { borrowerId: payload.borrowerId },
      });
      if (payload.repaymentSchedule.length > 0) {
        await tx.installment.createMany({
          data: payload.repaymentSchedule.map((inst) => ({
            borrowerId: payload.borrowerId,
            installmentNo: inst.installmentNo,
            dueDate: inst.dueDate,
            emiDue: inst.emiDue,
            amountPaid: inst.amountPaid,
            paidDate: inst.paidDate,
            status: inst.status,
          })),
        });
      }
    }

    if (payload.autoDebitAttempts !== undefined) {
      await tx.autoDebitAttempt.deleteMany({
        where: { borrowerId: payload.borrowerId },
      });
      if (payload.autoDebitAttempts.length > 0) {
        await tx.autoDebitAttempt.createMany({
          data: payload.autoDebitAttempts.map((attempt) => ({
            borrowerId: payload.borrowerId,
            attemptDate: attempt.attemptDate,
            amount: attempt.amount,
            status: attempt.status,
            failureReason: attempt.failureReason ?? null,
          })),
        });
      }
    }

    if (payload.transactions !== undefined) {
      await tx.transaction.deleteMany({
        where: { borrowerId: payload.borrowerId },
      });
      if (payload.transactions.length > 0) {
        await tx.transaction.createMany({
          data: payload.transactions.map((t) => ({
            borrowerId: payload.borrowerId,
            txnId: t.txnId,
            date: t.date,
            type: t.type,
            category: t.category,
            amount: t.amount,
          })),
        });
      }
    }

    if (payload.balanceSnapshots !== undefined) {
      await tx.balanceSnapshot.deleteMany({
        where: { borrowerId: payload.borrowerId },
      });
      if (payload.balanceSnapshots.length > 0) {
        await tx.balanceSnapshot.createMany({
          data: payload.balanceSnapshots.map((b) => ({
            borrowerId: payload.borrowerId,
            month: b.month,
            accountBalance: b.accountBalance,
          })),
        });
      }
    }

    if (payload.utilization !== undefined) {
      await tx.utilizationSnapshot.deleteMany({
        where: { borrowerId: payload.borrowerId },
      });
      if (payload.utilization.length > 0) {
        await tx.utilizationSnapshot.createMany({
          data: payload.utilization.map((u) => ({
            borrowerId: payload.borrowerId,
            month: u.month,
            creditLimit: u.creditLimit,
            utilizedAmount: u.utilizedAmount,
          })),
        });
      }
    }

    if (actorUserId) {
      await recordAdminAction(tx, {
        actorUserId,
        action: "DATA_INGESTED",
        targetType: "INGEST",
        targetId: payload.borrowerId,
        details: {
          asOfDate: payload.asOfDate,
          installments: payload.repaymentSchedule?.length ?? null,
          autoDebitAttempts: payload.autoDebitAttempts?.length ?? null,
          transactions: payload.transactions?.length ?? null,
          balanceSnapshots: payload.balanceSnapshots?.length ?? null,
          utilization: payload.utilization?.length ?? null,
        },
      });
    }
  });

  invalidateBorrowerCaches([payload.borrowerId]);
  invalidateAiCachesForBorrowers([payload.borrowerId]);
  const updatedRow = await getBorrowerByIdInternal(payload.borrowerId);
  if (!updatedRow) {
    return [];
  }
  const assessment = await computeAndPersistLiveAssessment(updatedRow.record);
  return assessment.warnings.map((message) => ({
    borrowerId: payload.borrowerId,
    message,
  }));
}

export async function ingestActivities(
  actor: Actor,
  rawBody: unknown
): Promise<IngestionResult> {
  requireRole(actor, ["ADMIN"]);

  const parsedReq = ingestRequestSchema.safeParse(rawBody);
  if (!parsedReq.success) {
    throw new ValidationError(
      parsedReq.error.issues[0]?.message ?? "Invalid ingestion request",
      parsedReq.error.issues
    );
  }

  const ingested: string[] = [];
  const rejected: IngestionRejectedItem[] = [];
  const warnings: IngestionWarningItem[] = [];

  for (let i = 0; i < parsedReq.data.records.length; i += 1) {
    const rawRec = parsedReq.data.records[i];
    const parsedRec = activityPayloadSchema.safeParse(rawRec);

    if (!parsedRec.success) {
      const candidateId =
        typeof rawRec === "object" &&
        rawRec !== null &&
        "borrowerId" in rawRec &&
        typeof (rawRec as { borrowerId?: unknown }).borrowerId === "string"
          ? (rawRec as { borrowerId: string }).borrowerId
          : undefined;
      rejected.push({
        index: i,
        ...(candidateId ? { borrowerId: candidateId } : {}),
        errors: parsedRec.error.issues.map((issue) => ({
          path: issue.path.join(".") || "record",
          message: issue.message,
        })),
      });
      continue;
    }

    const payload = parsedRec.data;
    const existing = await prisma.borrowerProfile.findUnique({
      where: { borrowerId: payload.borrowerId },
      select: { borrowerId: true, disbursementDate: true },
    });

    if (!existing) {
      rejected.push({
        index: i,
        borrowerId: payload.borrowerId,
        errors: [
          {
            path: "borrowerId",
            message: "Create the borrower profile first.",
          },
        ],
      });
      continue;
    }

    const ruleErrors = validateActivityBusinessRules(
      payload,
      existing.disbursementDate
    );
    if (ruleErrors.length > 0) {
      rejected.push({
        index: i,
        borrowerId: payload.borrowerId,
        errors: ruleErrors,
      });
      continue;
    }

    const recWarnings = await ingestActivityPayloadDirect(payload, actor.id);
    ingested.push(payload.borrowerId);
    warnings.push(...recWarnings);
  }

  return {
    ingested,
    rejected,
    warnings,
  };
}
