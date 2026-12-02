import "server-only";

import { z } from "zod";
import { prisma } from "./db";
import { requireRole } from "./authorizationService";
import { recordAdminAction } from "./adminAuditService";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "./helpers/apiResponseHelpers";
import { createBorrowerInputSchema } from "./helpers/borrowerSchema";
import type { Actor } from "@/types/auth";
import type { RiskCategory } from "@/types/risk";

const assignmentInputSchema = z.object({
  analystId: z.string().trim().min(1).nullable(),
});

export interface AdminBorrowerListItem {
  borrowerId: string;
  userId: string;
  name: string;
  email: string;
  loanId: string;
  productType: string;
  sanctionedAmount: number;
  outstandingBalance: number;
  emiAmount: number;
  asOfDate: string;
  assignedAnalyst: { id: string; name: string } | null;
  assessmentStatus: string;
  category: RiskCategory | null;
  riskScore: number | null;
}

async function generateNextBorrowerId(): Promise<string> {
  const existing = await prisma.borrowerProfile.findMany({
    select: { borrowerId: true },
  });
  let maxNum = 100;
  for (const row of existing) {
    const match = /^B(\d+)$/.exec(row.borrowerId);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }
  return `B${String(maxNum + 1).padStart(3, "0")}`;
}

export async function listAdminBorrowers(
  actor: Actor
): Promise<{ items: AdminBorrowerListItem[] }> {
  requireRole(actor, ["ADMIN"]);

  const profiles = await prisma.borrowerProfile.findMany({
    orderBy: [{ assignedAnalystId: "asc" }, { borrowerId: "asc" }],
    include: {
      user: { select: { id: true, name: true, email: true } },
      assignedAnalyst: { select: { id: true, name: true } },
      riskSnapshots: {
        where: { source: "LIVE" },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  return {
    items: profiles.map((p) => {
      const latest = p.riskSnapshots[0];
      return {
        borrowerId: p.borrowerId,
        userId: p.userId,
        name: p.user.name,
        email: p.user.email,
        loanId: p.loanId,
        productType: p.productType,
        sanctionedAmount: p.sanctionedAmount,
        outstandingBalance: p.outstandingBalance,
        emiAmount: p.emiAmount,
        asOfDate: p.asOfDate,
        assignedAnalyst: p.assignedAnalyst
          ? { id: p.assignedAnalyst.id, name: p.assignedAnalyst.name }
          : null,
        assessmentStatus: latest?.assessmentStatus ?? "not_assessed",
        category: (latest?.category as RiskCategory | null) ?? null,
        riskScore: latest?.riskScore ?? null,
      };
    }),
  };
}

export async function createBorrowerProfile(
  actor: Actor,
  rawInput: unknown
): Promise<AdminBorrowerListItem> {
  requireRole(actor, ["ADMIN"]);

  const parsed = createBorrowerInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ValidationError(
      parsed.error.issues[0]?.message ?? "Invalid borrower profile payload",
      parsed.error.issues
    );
  }

  const input = parsed.data;

  const targetUser = await prisma.user.findUnique({
    where: { id: input.userId },
    include: { borrowerProfile: { select: { borrowerId: true } } },
  });

  if (!targetUser) {
    throw new ConflictError("Selected user does not exist.", "USER_NOT_ELIGIBLE");
  }
  if (!targetUser.isActive) {
    throw new ConflictError(
      "Selected user is inactive.",
      "USER_NOT_ELIGIBLE"
    );
  }
  if (targetUser.role !== "BORROWER") {
    throw new ConflictError(
      "Selected user does not have role BORROWER.",
      "USER_NOT_ELIGIBLE"
    );
  }
  if (targetUser.borrowerProfile) {
    throw new ConflictError(
      `Selected user is already linked to borrower ${targetUser.borrowerProfile.borrowerId}.`,
      "USER_NOT_ELIGIBLE"
    );
  }

  const borrowerId = input.borrowerId ?? (await generateNextBorrowerId());

  const [existingBorrowerId, existingLoanId] = await Promise.all([
    prisma.borrowerProfile.findUnique({ where: { borrowerId } }),
    prisma.borrowerProfile.findUnique({ where: { loanId: input.loan.loanId } }),
  ]);

  if (existingBorrowerId) {
    throw new ConflictError(
      `Borrower ID ${borrowerId} already exists.`,
      "DUPLICATE_BORROWER_ID"
    );
  }
  if (existingLoanId) {
    throw new ConflictError(
      `Loan ID ${input.loan.loanId} already exists.`,
      "DUPLICATE_LOAN_ID"
    );
  }

  let analyst: { id: string; name: string } | null = null;
  if (input.assignedAnalystId) {
    const analystRow = await prisma.user.findUnique({
      where: { id: input.assignedAnalystId },
    });
    if (!analystRow || !analystRow.isActive || analystRow.role !== "ANALYST") {
      throw new ValidationError(
        "assignedAnalystId must refer to an active ANALYST user."
      );
    }
    analyst = { id: analystRow.id, name: analystRow.name };
  }

  const created = await prisma.$transaction(async (tx) => {
    const profile = await tx.borrowerProfile.create({
      data: {
        borrowerId,
        userId: targetUser.id,
        assignedAnalystId: analyst?.id ?? null,
        asOfDate: input.asOfDate,
        declaredMonthlyIncome: input.declaredMonthlyIncome ?? null,
        loanId: input.loan.loanId,
        productType: input.loan.productType,
        sanctionedAmount: input.loan.sanctionedAmount,
        disbursementDate: input.loan.disbursementDate,
        tenureMonths: input.loan.tenureMonths,
        interestRatePct: input.loan.interestRatePct,
        emiAmount: input.loan.emiAmount,
        outstandingBalance: input.loan.outstandingBalance,
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        assignedAnalyst: { select: { id: true, name: true } },
      },
    });

    await recordAdminAction(tx, {
      actorUserId: actor.id,
      action: "BORROWER_CREATED",
      targetType: "BORROWER",
      targetId: profile.borrowerId,
      details: {
        userId: targetUser.id,
        loanId: profile.loanId,
        productType: profile.productType,
        assignedAnalystId: analyst?.id ?? null,
      },
    });

    if (analyst) {
      await recordAdminAction(tx, {
        actorUserId: actor.id,
        action: "ANALYST_ASSIGNED",
        targetType: "BORROWER",
        targetId: profile.borrowerId,
        details: { analystId: analyst.id },
      });
    }

    return profile;
  });

  return {
    borrowerId: created.borrowerId,
    userId: created.userId,
    name: created.user.name,
    email: created.user.email,
    loanId: created.loanId,
    productType: created.productType,
    sanctionedAmount: created.sanctionedAmount,
    outstandingBalance: created.outstandingBalance,
    emiAmount: created.emiAmount,
    asOfDate: created.asOfDate,
    assignedAnalyst: created.assignedAnalyst
      ? { id: created.assignedAnalyst.id, name: created.assignedAnalyst.name }
      : null,
    assessmentStatus: "not_assessed",
    category: null,
    riskScore: null,
  };
}

export async function assignAnalyst(
  actor: Actor,
  borrowerId: string,
  rawInput: unknown
): Promise<{
  borrowerId: string;
  assignedAnalyst: { id: string; name: string } | null;
}> {
  requireRole(actor, ["ADMIN"]);

  const parsed = assignmentInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ValidationError(
      parsed.error.issues[0]?.message ?? "Invalid assignment payload",
      parsed.error.issues
    );
  }

  const profile = await prisma.borrowerProfile.findUnique({
    where: { borrowerId },
    select: { borrowerId: true, assignedAnalystId: true },
  });
  if (!profile) {
    throw new NotFoundError(`Borrower ${borrowerId} not found.`);
  }

  let analyst: { id: string; name: string } | null = null;
  if (parsed.data.analystId !== null) {
    const analystRow = await prisma.user.findUnique({
      where: { id: parsed.data.analystId },
    });
    if (!analystRow || !analystRow.isActive || analystRow.role !== "ANALYST") {
      throw new ValidationError(
        "analystId must refer to an active ANALYST user."
      );
    }
    analyst = { id: analystRow.id, name: analystRow.name };
  }

  await prisma.$transaction(async (tx) => {
    await tx.borrowerProfile.update({
      where: { borrowerId },
      data: { assignedAnalystId: analyst?.id ?? null },
    });

    await recordAdminAction(tx, {
      actorUserId: actor.id,
      action: analyst ? "ANALYST_ASSIGNED" : "ANALYST_UNASSIGNED",
      targetType: "BORROWER",
      targetId: borrowerId,
      details: {
        previousAnalystId: profile.assignedAnalystId,
        analystId: analyst?.id ?? null,
      },
    });
  });

  return {
    borrowerId,
    assignedAnalyst: analyst,
  };
}
