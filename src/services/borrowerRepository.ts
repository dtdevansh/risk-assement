import "server-only";

import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { borrowerScope } from "./authorizationService";
import type { Actor } from "@/types/auth";
import type {
  AutoDebitFailureReason,
  BorrowerRecord,
  InstallmentStatus,
  ProductType,
  TxnCategory,
} from "@/types/borrower";

export interface ScopedBorrowerRow {
  record: BorrowerRecord;
  assignedAnalyst: { id: string; name: string } | null;
  storedDataHash: string | null;
}

type ProfileWithRelations = Prisma.BorrowerProfileGetPayload<{
  include: {
    user: { select: { name: true } };
    assignedAnalyst: { select: { id: true; name: true } };
    installments: true;
    autoDebitAttempts: true;
    transactions: true;
    balanceSnapshots: true;
    utilizationSnapshots: true;
  };
}>;

function mapProfileToRecord(profile: ProfileWithRelations): ScopedBorrowerRow {
  const record: BorrowerRecord = {
    borrowerId: profile.borrowerId,
    displayName: profile.user.name,
    asOfDate: profile.asOfDate,
    ...(profile.declaredMonthlyIncome !== null
      ? { declaredMonthlyIncome: profile.declaredMonthlyIncome }
      : {}),
    loan: {
      loanId: profile.loanId,
      productType: profile.productType as ProductType,
      sanctionedAmount: profile.sanctionedAmount,
      disbursementDate: profile.disbursementDate,
      tenureMonths: profile.tenureMonths,
      interestRatePct: profile.interestRatePct,
      emiAmount: profile.emiAmount,
      outstandingBalance: profile.outstandingBalance,
    },
    repaymentSchedule: profile.installments
      .map((inst) => ({
        installmentNo: inst.installmentNo,
        dueDate: inst.dueDate,
        emiDue: inst.emiDue,
        amountPaid: inst.amountPaid,
        paidDate: inst.paidDate,
        status: inst.status as InstallmentStatus,
      }))
      .sort((a, b) => a.installmentNo - b.installmentNo),
    autoDebitAttempts: profile.autoDebitAttempts
      .map((a) => ({
        attemptDate: a.attemptDate,
        amount: a.amount,
        status: a.status as "success" | "failed",
        ...(a.failureReason
          ? { failureReason: a.failureReason as AutoDebitFailureReason }
          : {}),
      }))
      .sort((a, b) => a.attemptDate.localeCompare(b.attemptDate)),
    transactions: profile.transactions
      .map((t) => ({
        txnId: t.txnId,
        date: t.date,
        type: t.type as "credit" | "debit",
        category: t.category as TxnCategory,
        amount: t.amount,
      }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    balanceSnapshots: profile.balanceSnapshots
      .map((b) => ({
        month: b.month,
        accountBalance: b.accountBalance,
      }))
      .sort((a, b) => a.month.localeCompare(b.month)),
    utilization: profile.utilizationSnapshots
      .map((u) => ({
        month: u.month,
        creditLimit: u.creditLimit,
        utilizedAmount: u.utilizedAmount,
      }))
      .sort((a, b) => a.month.localeCompare(b.month)),
  };

  return {
    record,
    assignedAnalyst: profile.assignedAnalyst
      ? { id: profile.assignedAnalyst.id, name: profile.assignedAnalyst.name }
      : null,
    storedDataHash: profile.dataHash,
  };
}

const fullInclude = {
  user: { select: { name: true } },
  assignedAnalyst: { select: { id: true, name: true } },
  installments: true,
  autoDebitAttempts: true,
  transactions: true,
  balanceSnapshots: true,
  utilizationSnapshots: true,
} as const;

export async function getScopedBorrowerById(
  actor: Actor,
  borrowerId: string
): Promise<ScopedBorrowerRow | null> {
  const row = await prisma.borrowerProfile.findFirst({
    where: {
      borrowerId,
      ...borrowerScope(actor),
    },
    include: fullInclude,
  });

  return row ? mapProfileToRecord(row) : null;
}

export async function listScopedBorrowers(
  actor: Actor,
  extraWhere?: Prisma.BorrowerProfileWhereInput
): Promise<ScopedBorrowerRow[]> {
  const rows = await prisma.borrowerProfile.findMany({
    where: {
      ...borrowerScope(actor),
      ...(extraWhere ?? {}),
    },
    include: fullInclude,
    orderBy: { borrowerId: "asc" },
  });

  return rows.map(mapProfileToRecord);
}

export async function getBorrowerByIdInternal(
  borrowerId: string
): Promise<ScopedBorrowerRow | null> {
  const row = await prisma.borrowerProfile.findUnique({
    where: { borrowerId },
    include: fullInclude,
  });
  return row ? mapProfileToRecord(row) : null;
}

export async function listAllBorrowersInternal(): Promise<ScopedBorrowerRow[]> {
  const rows = await prisma.borrowerProfile.findMany({
    include: fullInclude,
    orderBy: { borrowerId: "asc" },
  });
  return rows.map(mapProfileToRecord);
}
