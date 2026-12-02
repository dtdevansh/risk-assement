import "server-only";

import { RISK_CONFIG } from "../riskThresholds";
import {
  addDays,
  addMonthsKeepingDay,
  addMonthsToYm,
  getMonthKey,
  lastDayOfMonth,
  listMonthsBetweenExclusiveStart,
} from "./dateHelpers";
import type { BorrowerRecord, Installment } from "@/types/borrower";
import type { Scenario } from "@/types/simulation";

export interface AppliedScenarioOutput {
  simulatedRecord: BorrowerRecord;
  simAsOfDate: string;
  assumptionsApplied: string[];
}

function cloneRecord(record: BorrowerRecord): BorrowerRecord {
  return {
    ...record,
    loan: { ...record.loan },
    repaymentSchedule: record.repaymentSchedule.map((i) => ({ ...i })),
    autoDebitAttempts: record.autoDebitAttempts.map((a) => ({ ...a })),
    transactions: record.transactions.map((t) => ({ ...t })),
    balanceSnapshots: record.balanceSnapshots.map((b) => ({ ...b })),
    utilization: record.utilization.map((u) => ({ ...u })),
  };
}

export function applyScenariosToRecord(
  baseline: BorrowerRecord,
  scenarios: Scenario[],
  evaluateAfterDays: number = RISK_CONFIG.SIMULATION.defaultEvaluateAfterDays
): AppliedScenarioOutput {
  const sim = cloneRecord(baseline);
  const assumptionsApplied: string[] = [];
  const hasAutoDebitHistory = baseline.autoDebitAttempts.length > 0;

  let touchedInstallmentLastDueDate: string | null = null;
  const touchedInstallmentNos = new Set<number>();

  let incomePctMultiplier = 1;
  let hasIncomeOverride = false;
  let utilizationPctOverride: number | null = null;

  const ensureNextPendingInstallments = (needed: number): Installment[] => {
    const existingPending = sim.repaymentSchedule
      .filter(
        (inst) =>
          !touchedInstallmentNos.has(inst.installmentNo) &&
          (inst.status === "pending" || inst.dueDate > baseline.asOfDate)
      )
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

    const result = existingPending.slice(0, needed);
    while (result.length < needed) {
      const sortedAll = [...sim.repaymentSchedule].sort(
        (a, b) => a.installmentNo - b.installmentNo
      );
      const last = sortedAll[sortedAll.length - 1];
      const nextNo = last ? last.installmentNo + 1 : 1;
      const nextDueDate = last
        ? addMonthsKeepingDay(last.dueDate, 1)
        : addMonthsKeepingDay(baseline.asOfDate, 1);

      const synthetic: Installment = {
        installmentNo: nextNo,
        dueDate: nextDueDate,
        emiDue: sim.loan.emiAmount,
        amountPaid: 0,
        paidDate: null,
        status: "pending",
      };
      sim.repaymentSchedule.push(synthetic);
      result.push(synthetic);
    }
    return result;
  };

  for (const scenario of scenarios) {
    switch (scenario.type) {
      case "MISS_NEXT_EMI": {
        const targets = ensureNextPendingInstallments(scenario.count);
        for (const inst of targets) {
          inst.status = "missed";
          inst.amountPaid = 0;
          inst.paidDate = null;
          touchedInstallmentNos.add(inst.installmentNo);
          if (
            !touchedInstallmentLastDueDate ||
            inst.dueDate > touchedInstallmentLastDueDate
          ) {
            touchedInstallmentLastDueDate = inst.dueDate;
          }
          if (hasAutoDebitHistory) {
            sim.autoDebitAttempts.push({
              attemptDate: inst.dueDate,
              amount: inst.emiDue,
              status: "failed",
              failureReason: "insufficient_funds",
            });
          }
        }
        assumptionsApplied.push(
          `Marked next ${targets.length} installment(s) (${targets.map((t) => `#${t.installmentNo} due ${t.dueDate}`).join(", ")}) as missed${hasAutoDebitHistory ? " with failed insufficient-funds auto-debit attempts" : ""}.`
        );
        break;
      }

      case "PARTIAL_NEXT_EMI": {
        const [inst] = ensureNextPendingInstallments(1);
        const partialPaid = Math.round((inst.emiDue * scenario.paidPct) / 100);
        inst.status = "partial";
        inst.amountPaid = Math.max(1, Math.min(inst.emiDue - 1, partialPaid));
        inst.paidDate = inst.dueDate;
        touchedInstallmentNos.add(inst.installmentNo);
        if (
          !touchedInstallmentLastDueDate ||
          inst.dueDate > touchedInstallmentLastDueDate
        ) {
          touchedInstallmentLastDueDate = inst.dueDate;
        }
        assumptionsApplied.push(
          `Paid ${scenario.paidPct}% (₹${inst.amountPaid}) of installment #${inst.installmentNo} due ${inst.dueDate}.`
        );
        break;
      }

      case "INCOME_CHANGE": {
        hasIncomeOverride = true;
        incomePctMultiplier *= 1 + scenario.pctChange / 100;
        assumptionsApplied.push(
          `Adjusted projected monthly income by ${scenario.pctChange >= 0 ? "+" : ""}${scenario.pctChange}%.`
        );
        break;
      }

      case "UTILIZATION_CHANGE": {
        utilizationPctOverride = scenario.utilizationPct;
        assumptionsApplied.push(
          `Set projected credit utilization to ${scenario.utilizationPct}% of last credit limit.`
        );
        break;
      }

      case "CLEAR_OVERDUE": {
        let clearedCount = 0;
        for (const inst of sim.repaymentSchedule) {
          if (
            inst.dueDate <= baseline.asOfDate &&
            inst.amountPaid < inst.emiDue
          ) {
            inst.amountPaid = inst.emiDue;
            inst.paidDate = baseline.asOfDate;
            inst.status = "paid";
            clearedCount += 1;
          }
        }
        assumptionsApplied.push(
          clearedCount > 0
            ? `Cleared ${clearedCount} overdue installment(s) in full on ${baseline.asOfDate}.`
            : `No overdue installments existed as of ${baseline.asOfDate}.`
        );
        break;
      }
    }
  }

  const simAsOfDate = touchedInstallmentLastDueDate
    ? addDays(touchedInstallmentLastDueDate, evaluateAfterDays)
    : lastDayOfMonth(addMonthsToYm(getMonthKey(baseline.asOfDate), 1));

  sim.asOfDate = simAsOfDate;

  const baseMonth = getMonthKey(baseline.asOfDate);
  const simMonth = getMonthKey(simAsOfDate);
  const projectedMonths = listMonthsBetweenExclusiveStart(baseMonth, simMonth);

  // Untouched installments between baseline asOfDate (excl) and simAsOfDate (incl) assumed paid on time
  let autoPaidCount = 0;
  for (const inst of sim.repaymentSchedule) {
    if (
      !touchedInstallmentNos.has(inst.installmentNo) &&
      inst.dueDate > baseline.asOfDate &&
      inst.dueDate <= simAsOfDate &&
      inst.status === "pending"
    ) {
      inst.status = "paid";
      inst.amountPaid = inst.emiDue;
      inst.paidDate = inst.dueDate;
      autoPaidCount += 1;
      if (hasAutoDebitHistory) {
        sim.autoDebitAttempts.push({
          attemptDate: inst.dueDate,
          amount: inst.emiDue,
          status: "success",
        });
      }
    }
  }
  if (autoPaidCount > 0) {
    assumptionsApplied.push(
      `Assumed ${autoPaidCount} untouched installment(s) due before ${simAsOfDate} were paid on time.`
    );
  }

  if (projectedMonths.length > 0) {
    // Last observed month income
    const txnsUpToBase = baseline.transactions.filter(
      (t) => t.date <= baseline.asOfDate
    );
    let lastIncomeMonth: string | null = null;
    for (const t of txnsUpToBase) {
      const m = getMonthKey(t.date);
      if (!lastIncomeMonth || m > lastIncomeMonth) {
        lastIncomeMonth = m;
      }
    }
    const lastMonthIncome =
      lastIncomeMonth !== null
        ? txnsUpToBase
            .filter(
              (t) =>
                getMonthKey(t.date) === lastIncomeMonth &&
                t.type === "credit" &&
                (t.category === "salary" || t.category === "business_income")
            )
            .reduce((s, t) => s + t.amount, 0)
        : null;

    if (lastMonthIncome !== null) {
      const carriedIncome = Math.max(
        0,
        Math.round(lastMonthIncome * incomePctMultiplier)
      );
      for (const m of projectedMonths) {
        sim.transactions.push({
          txnId: `SIM-INC-${m}`,
          date: `${m}-01`,
          type: "credit",
          category: "salary",
          amount: carriedIncome,
        });
      }
      assumptionsApplied.push(
        hasIncomeOverride
          ? `Carried forward adjusted income of ₹${carriedIncome}/month for ${projectedMonths.join(", ")}.`
          : `Carried forward last observed income (₹${carriedIncome}/month) for ${projectedMonths.join(", ")}.`
      );
    }

    // Balance snapshots
    const sortedBalances = [...baseline.balanceSnapshots]
      .filter((b) => b.month <= baseMonth)
      .sort((a, b) => a.month.localeCompare(b.month));
    const lastBalance = sortedBalances[sortedBalances.length - 1];
    if (lastBalance) {
      for (const m of projectedMonths) {
        sim.balanceSnapshots.push({
          month: m,
          accountBalance: lastBalance.accountBalance,
        });
      }
      assumptionsApplied.push(
        `Carried forward account balance of ₹${lastBalance.accountBalance} for ${projectedMonths.join(", ")}.`
      );
    }

    // Utilization snapshots
    const sortedUtil = [...baseline.utilization]
      .filter((u) => u.month <= baseMonth)
      .sort((a, b) => a.month.localeCompare(b.month));
    const lastUtil = sortedUtil[sortedUtil.length - 1];
    if (lastUtil) {
      const projectedUtilized =
        utilizationPctOverride !== null
          ? Math.round((lastUtil.creditLimit * utilizationPctOverride) / 100)
          : lastUtil.utilizedAmount;
      for (const m of projectedMonths) {
        sim.utilization.push({
          month: m,
          creditLimit: lastUtil.creditLimit,
          utilizedAmount: projectedUtilized,
        });
      }
      const pctDisplay =
        lastUtil.creditLimit > 0
          ? Math.round((projectedUtilized / lastUtil.creditLimit) * 1000) / 10
          : 0;
      assumptionsApplied.push(
        utilizationPctOverride !== null
          ? `Set credit utilization to ${utilizationPctOverride}% (₹${projectedUtilized} / ₹${lastUtil.creditLimit}) for ${projectedMonths.join(", ")}.`
          : `Carried forward credit utilization (${pctDisplay}%) for ${projectedMonths.join(", ")}.`
      );
    }
  }

  return {
    simulatedRecord: sim,
    simAsOfDate,
    assumptionsApplied,
  };
}

export function parseScenarioText(text: string): Scenario[] {
  const lower = text.toLowerCase();
  const scenarios: Scenario[] = [];

  const missMatch =
    /miss(?:es|ed)?\s+(?:the\s+)?next(?:\s+(two|three|1|2|3))?\s+emis?/i.exec(
      lower
    );
  if (missMatch) {
    const word = missMatch[1];
    const count =
      word === "two" || word === "2"
        ? 2
        : word === "three" || word === "3"
          ? 3
          : 1;
    scenarios.push({ type: "MISS_NEXT_EMI", count });
  }

  const partialMatch = /pays?\s+(?:only\s+)?(\d{1,2})%/i.exec(lower);
  if (partialMatch) {
    const paidPct = Math.min(99, Math.max(1, Number(partialMatch[1])));
    scenarios.push({ type: "PARTIAL_NEXT_EMI", paidPct });
  }

  const incomeMatch =
    /income\s+(drops|falls|declines)\s+(?:by\s+)?(\d{1,3})%/i.exec(lower);
  if (incomeMatch) {
    const n = Math.min(100, Math.max(1, Number(incomeMatch[2])));
    scenarios.push({ type: "INCOME_CHANGE", pctChange: -n });
  }

  const utilMatch =
    /utili[sz]ation\s+(?:goes to|reaches|rises to|hits)\s+(\d{1,3})%/i.exec(
      lower
    );
  if (utilMatch) {
    const pct = Math.min(150, Math.max(0, Number(utilMatch[1])));
    scenarios.push({ type: "UTILIZATION_CHANGE", utilizationPct: pct });
  }

  if (/clears?\s+(?:all\s+)?(?:the\s+)?(?:overdue|arrears|dues)/i.test(lower)) {
    scenarios.push({ type: "CLEAR_OVERDUE" });
  }

  return scenarios.slice(0, RISK_CONFIG.SIMULATION.maxScenarios);
}
