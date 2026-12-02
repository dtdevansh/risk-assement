import "server-only";

import { createHash } from "node:crypto";
import type { BorrowerRecord } from "@/types/borrower";
import type { FactSheet } from "@/types/ai";

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortValue);
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => a.localeCompare(b));
    const sorted: Record<string, unknown> = {};
    for (const [k, v] of entries) {
      sorted[k] = sortValue(v);
    }
    return sorted;
  }
  return value;
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortValue(value));
}

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function computeDataHash(record: BorrowerRecord): string {
  const withoutPii = {
    borrowerId: record.borrowerId,
    asOfDate: record.asOfDate,
    declaredMonthlyIncome: record.declaredMonthlyIncome ?? null,
    loan: record.loan,
    repaymentSchedule: [...record.repaymentSchedule].sort(
      (a, b) => a.installmentNo - b.installmentNo
    ),
    autoDebitAttempts: [...record.autoDebitAttempts].sort((a, b) =>
      a.attemptDate.localeCompare(b.attemptDate)
    ),
    transactions: [...record.transactions].sort((a, b) =>
      a.txnId.localeCompare(b.txnId)
    ),
    balanceSnapshots: [...record.balanceSnapshots].sort((a, b) =>
      a.month.localeCompare(b.month)
    ),
    utilization: [...record.utilization].sort((a, b) =>
      a.month.localeCompare(b.month)
    ),
  };
  return sha256Hex(canonicalJson(withoutPii));
}

export function computeFactSheetHash(factSheet: FactSheet): string {
  return sha256Hex(canonicalJson(factSheet));
}
