import "server-only";

import type { BorrowerRecord } from "@/types/borrower";
import { getMonthKey } from "./dateHelpers";

export function buildPointInTimeRecord(
  record: BorrowerRecord,
  asOfDate: string
): BorrowerRecord {
  const asOfMonth = getMonthKey(asOfDate);

  const repaymentSchedule = record.repaymentSchedule
    .filter((inst) => inst.dueDate <= asOfDate)
    .map((inst) => {
      if (inst.paidDate !== null && inst.paidDate > asOfDate) {
        return {
          ...inst,
          amountPaid: 0,
          paidDate: null,
          status: "missed" as const,
        };
      }
      return { ...inst };
    });

  const autoDebitAttempts = record.autoDebitAttempts
    .filter((a) => a.attemptDate <= asOfDate)
    .map((a) => ({ ...a }));

  const transactions = record.transactions
    .filter((t) => t.date <= asOfDate)
    .map((t) => ({ ...t }));

  const balanceSnapshots = record.balanceSnapshots
    .filter((b) => b.month <= asOfMonth)
    .map((b) => ({ ...b }));

  const utilization = record.utilization
    .filter((u) => u.month <= asOfMonth)
    .map((u) => ({ ...u }));

  return {
    ...record,
    asOfDate,
    loan: { ...record.loan },
    repaymentSchedule,
    autoDebitAttempts,
    transactions,
    balanceSnapshots,
    utilization,
  };
}
