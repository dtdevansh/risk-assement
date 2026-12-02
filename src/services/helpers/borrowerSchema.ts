import "server-only";

import { z } from "zod";
import { diffDays, isValidYm, isValidYmd } from "./dateHelpers";
import { RISK_CONFIG } from "../riskThresholds";
import type {
  ActivityPayload,
  AutoDebitAttempt,
  BalanceSnapshot,
  CreateBorrowerInput,
  Installment,
  Loan,
  Transaction,
  UtilizationSnapshot,
} from "@/types/borrower";

const ymdSchema = z
  .string()
  .refine(isValidYmd, { message: "Expected YYYY-MM-DD valid date" });

const ymSchema = z
  .string()
  .refine(isValidYm, { message: "Expected YYYY-MM valid month" });

export const productTypeSchema = z.enum([
  "personal",
  "home",
  "auto",
  "business",
  "gold",
  "education",
]);

export const installmentStatusSchema = z.enum([
  "paid",
  "partial",
  "missed",
  "pending",
]);

export const autoDebitFailureReasonSchema = z.enum([
  "insufficient_funds",
  "mandate_revoked",
  "account_closed",
  "technical",
]);

export const txnCategorySchema = z.enum([
  "salary",
  "business_income",
  "emi",
  "utility",
  "cash_withdrawal",
  "transfer",
  "other",
]);

export const loanSchema = z.object({
  loanId: z.string().trim().min(1),
  productType: productTypeSchema,
  sanctionedAmount: z.number().int().nonnegative(),
  disbursementDate: ymdSchema,
  tenureMonths: z.number().int().positive(),
  interestRatePct: z.number().nonnegative().finite(),
  emiAmount: z.number().int().positive(),
  outstandingBalance: z.number().int().nonnegative(),
}) satisfies z.ZodType<Loan>;

export const installmentSchema = z.object({
  installmentNo: z.number().int().positive(),
  dueDate: ymdSchema,
  emiDue: z.number().int().nonnegative(),
  amountPaid: z.number().int().nonnegative(),
  paidDate: ymdSchema.nullable(),
  status: installmentStatusSchema,
}) satisfies z.ZodType<Installment>;

export const autoDebitAttemptSchema = z
  .object({
    attemptDate: ymdSchema,
    amount: z.number().int().nonnegative(),
    status: z.enum(["success", "failed"]),
    failureReason: autoDebitFailureReasonSchema.optional(),
  })
  .superRefine((val, ctx) => {
    if (val.status === "failed" && !val.failureReason) {
      ctx.addIssue({
        code: "custom",
        path: ["failureReason"],
        message: "failureReason is required on a failed attempt",
      });
    }
    if (val.status === "success" && val.failureReason !== undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["failureReason"],
        message: "failureReason must not be present on a successful attempt",
      });
    }
  }) satisfies z.ZodType<AutoDebitAttempt>;

export const transactionSchema = z.object({
  txnId: z.string().trim().min(1),
  date: ymdSchema,
  type: z.enum(["credit", "debit"]),
  category: txnCategorySchema,
  amount: z.number().int().nonnegative(),
}) satisfies z.ZodType<Transaction>;

export const balanceSnapshotSchema = z.object({
  month: ymSchema,
  accountBalance: z.number().int().nonnegative(),
}) satisfies z.ZodType<BalanceSnapshot>;

export const utilizationSnapshotSchema = z.object({
  month: ymSchema,
  creditLimit: z.number().int().nonnegative(),
  utilizedAmount: z.number().int().nonnegative(),
}) satisfies z.ZodType<UtilizationSnapshot>;

export const createBorrowerInputSchema = z.object({
  userId: z.string().trim().min(1),
  borrowerId: z
    .string()
    .trim()
    .regex(/^B\d{3,6}$/, "borrowerId must match ^B\\d{3,6}$")
    .optional(),
  asOfDate: ymdSchema,
  declaredMonthlyIncome: z.number().int().nonnegative().optional(),
  assignedAnalystId: z.string().trim().min(1).nullable().optional(),
  loan: loanSchema,
}).superRefine((val, ctx) => {
  if (val.asOfDate < val.loan.disbursementDate) {
    ctx.addIssue({
      code: "custom",
      path: ["asOfDate"],
      message: "asOfDate cannot be earlier than loan.disbursementDate",
    });
  }
}) satisfies z.ZodType<CreateBorrowerInput>;

export const activityPayloadSchema = z.object({
  borrowerId: z.string().trim().min(1),
  asOfDate: ymdSchema,
  outstandingBalance: z.number().int().nonnegative().optional(),
  declaredMonthlyIncome: z.number().int().nonnegative().optional(),
  repaymentSchedule: z.array(installmentSchema).optional(),
  autoDebitAttempts: z.array(autoDebitAttemptSchema).optional(),
  transactions: z.array(transactionSchema).optional(),
  balanceSnapshots: z.array(balanceSnapshotSchema).optional(),
  utilization: z.array(utilizationSnapshotSchema).optional(),
}) satisfies z.ZodType<ActivityPayload>;

export const ingestRequestSchema = z.object({
  records: z
    .array(z.unknown())
    .min(1, "At least one record is required")
    .max(
      RISK_CONFIG.INGESTION.maxRecordsPerRequest,
      `At most ${RISK_CONFIG.INGESTION.maxRecordsPerRequest} records per request`
    ),
});

export function validateActivityBusinessRules(
  payload: ActivityPayload,
  disbursementDate: string
): { path: string; message: string }[] {
  const errors: { path: string; message: string }[] = [];

  if (payload.asOfDate < disbursementDate) {
    errors.push({
      path: "asOfDate",
      message: `asOfDate (${payload.asOfDate}) cannot be earlier than disbursementDate (${disbursementDate})`,
    });
  }

  const seenInstallments = new Set<number>();
  for (let i = 0; i < (payload.repaymentSchedule ?? []).length; i += 1) {
    const inst = payload.repaymentSchedule![i];
    if (seenInstallments.has(inst.installmentNo)) {
      errors.push({
        path: `repaymentSchedule.${i}.installmentNo`,
        message: `Duplicate installmentNo ${inst.installmentNo}`,
      });
    }
    seenInstallments.add(inst.installmentNo);

    if (inst.status === "paid") {
      if (inst.amountPaid < inst.emiDue || !inst.paidDate) {
        errors.push({
          path: `repaymentSchedule.${i}`,
          message: "paid installment requires amountPaid >= emiDue and paidDate",
        });
      }
    } else if (inst.status === "partial") {
      if (!(inst.amountPaid > 0 && inst.amountPaid < inst.emiDue)) {
        errors.push({
          path: `repaymentSchedule.${i}.amountPaid`,
          message: "partial installment requires 0 < amountPaid < emiDue",
        });
      }
    } else if (inst.status === "missed") {
      if (inst.amountPaid !== 0) {
        errors.push({
          path: `repaymentSchedule.${i}.amountPaid`,
          message: "missed installment requires amountPaid = 0",
        });
      }
    } else if (inst.status === "pending") {
      if (inst.dueDate <= payload.asOfDate) {
        errors.push({
          path: `repaymentSchedule.${i}.dueDate`,
          message: "pending installment must have dueDate > asOfDate",
        });
      }
    }

    if (inst.paidDate) {
      const daysDiff = diffDays(inst.dueDate, inst.paidDate);
      if (daysDiff > RISK_CONFIG.WINDOWS.prepaymentMaxDays) {
        errors.push({
          path: `repaymentSchedule.${i}.paidDate`,
          message: `paidDate cannot be more than ${RISK_CONFIG.WINDOWS.prepaymentMaxDays} days before dueDate`,
        });
      }
    }
  }

  const seenTxns = new Set<string>();
  for (let i = 0; i < (payload.transactions ?? []).length; i += 1) {
    const txn = payload.transactions![i];
    if (seenTxns.has(txn.txnId)) {
      errors.push({
        path: `transactions.${i}.txnId`,
        message: `Duplicate txnId ${txn.txnId}`,
      });
    }
    seenTxns.add(txn.txnId);
  }

  const seenBalanceMonths = new Set<string>();
  for (let i = 0; i < (payload.balanceSnapshots ?? []).length; i += 1) {
    const snap = payload.balanceSnapshots![i];
    if (seenBalanceMonths.has(snap.month)) {
      errors.push({
        path: `balanceSnapshots.${i}.month`,
        message: `Duplicate balance snapshot month ${snap.month}`,
      });
    }
    seenBalanceMonths.add(snap.month);
  }

  const seenUtilMonths = new Set<string>();
  for (let i = 0; i < (payload.utilization ?? []).length; i += 1) {
    const snap = payload.utilization![i];
    if (seenUtilMonths.has(snap.month)) {
      errors.push({
        path: `utilization.${i}.month`,
        message: `Duplicate utilization snapshot month ${snap.month}`,
      });
    }
    seenUtilMonths.add(snap.month);
  }

  return errors;
}
