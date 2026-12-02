import "server-only";

import { RISK_CONFIG } from "./riskThresholds";
import {
  addDays,
  addMonthsToYm,
  diffDays,
  getMonthKey,
  getWindowMonths,
} from "./helpers/dateHelpers";
import {
  mean,
  olsSlope,
  roundTo,
  trailingStrictIncreases,
} from "./helpers/statsHelpers";
import type { BorrowerRecord, Installment } from "@/types/borrower";
import type {
  IndicatorKey,
  IndicatorResult,
  SmaBucket,
  Tier,
} from "@/types/indicators";

export interface IndicatorComputationOutput {
  indicators: IndicatorResult[];
  warnings: string[];
  recordGaps: string[];
  currentDpd: number | null;
  dueInstallmentCount: number;
  mandateRevoked90d: boolean;
  anyLookbackDpdPositive: boolean;
}

function getSmaBucket(dpd: number): SmaBucket {
  if (dpd <= 0) return "Standard";
  if (dpd <= 30) return "SMA-0";
  if (dpd <= 60) return "SMA-1";
  if (dpd <= 90) return "SMA-2";
  return "NPA";
}

function computeInstallmentDpd(inst: Installment, asOfDate: string): number {
  if (inst.amountPaid >= inst.emiDue && inst.paidDate) {
    return Math.max(0, diffDays(inst.paidDate, inst.dueDate));
  }
  return Math.max(0, diffDays(asOfDate, inst.dueDate));
}

export function computeIndicators(
  record: BorrowerRecord
): IndicatorComputationOutput {
  const asOfDate = record.asOfDate;
  const asOfMonth = getMonthKey(asOfDate);
  const warnings: string[] = [];
  const recordGaps: string[] = [];

  // Filter out future records dated after asOfDate (except pending installments)
  const ignoredFutureInstallments = record.repaymentSchedule.filter(
    (inst) => inst.dueDate > asOfDate && inst.status !== "pending"
  ).length;
  const ignoredFutureAutoDebits = record.autoDebitAttempts.filter(
    (a) => a.attemptDate > asOfDate
  ).length;
  const ignoredFutureTransactions = record.transactions.filter(
    (t) => t.date > asOfDate
  ).length;
  const ignoredFutureBalances = record.balanceSnapshots.filter(
    (b) => b.month > asOfMonth
  ).length;
  const ignoredFutureUtil = record.utilization.filter(
    (u) => u.month > asOfMonth
  ).length;

  const totalFutureIgnored =
    ignoredFutureInstallments +
    ignoredFutureAutoDebits +
    ignoredFutureTransactions +
    ignoredFutureBalances +
    ignoredFutureUtil;

  if (totalFutureIgnored > 0) {
    warnings.push(
      `${totalFutureIgnored} record(s) dated after asOfDate (${asOfDate}) were ignored.`
    );
  }

  const dueInstallments = [...record.repaymentSchedule]
    .filter((inst) => inst.dueDate <= asOfDate)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.installmentNo - b.installmentNo);

  const lookbackInstallments = dueInstallments.slice(
    -RISK_CONFIG.WINDOWS.installmentLookback
  );

  // Oldest unpaid due installment
  const unpaidDue = dueInstallments.filter(
    (inst) => inst.amountPaid < inst.emiDue
  );
  const oldestUnpaid = unpaidDue[0] ?? null;
  const currentDpd: number | null =
    dueInstallments.length === 0
      ? null
      : oldestUnpaid
        ? Math.max(0, diffDays(asOfDate, oldestUnpaid.dueDate))
        : 0;

  if (dueInstallments.length === 0) {
    recordGaps.push(`No repayment records on or before ${asOfDate}`);
  }

  const anyLookbackDpdPositive = lookbackInstallments.some(
    (inst) => computeInstallmentDpd(inst, asOfDate) > 0
  );

  // 1. dpdLevel
  let dpdLevelResult: IndicatorResult;
  if (currentDpd === null) {
    dpdLevelResult = {
      key: "dpdLevel",
      label: "Current days past due",
      status: "insufficient_data",
      tier: "none",
      points: 0,
      maxPoints: RISK_CONFIG.MAX_POINTS.dpdLevel,
      metrics: { currentDpd: null, smaBucket: "No payment data" },
      thresholdApplied: "Insufficient data (< 1 installment due)",
      dataGaps: [`No installment due on or before ${asOfDate}`],
    };
  } else {
    const matched = RISK_CONFIG.DPD_LEVEL_TIERS.find(
      (t) => currentDpd <= t.maxDpd
    )!;
    dpdLevelResult = {
      key: "dpdLevel",
      label: "Current days past due",
      status: "ok",
      tier: matched.tier,
      points: matched.points,
      maxPoints: RISK_CONFIG.MAX_POINTS.dpdLevel,
      metrics: {
        currentDpd,
        smaBucket: getSmaBucket(currentDpd),
      },
      thresholdApplied: matched.label,
      dataGaps: [],
    };
  }

  // 2. dpdTrend
  let dpdTrendResult: IndicatorResult;
  if (dueInstallments.length < RISK_CONFIG.WINDOWS.minTrendInstallments) {
    dpdTrendResult = {
      key: "dpdTrend",
      label: "Days-past-due trend",
      status: "insufficient_data",
      tier: "none",
      points: 0,
      maxPoints: RISK_CONFIG.MAX_POINTS.dpdTrend,
      metrics: {
        dpdSeries: lookbackInstallments.map((i) =>
          computeInstallmentDpd(i, asOfDate)
        ),
        slopeDaysPerInstallment: null,
        consecutiveIncreases: 0,
        maxDpd: null,
      },
      thresholdApplied: `Insufficient data (< ${RISK_CONFIG.WINDOWS.minTrendInstallments} installments due)`,
      dataGaps: [
        `Only ${dueInstallments.length} installment(s) due on or before ${asOfDate}; need at least ${RISK_CONFIG.WINDOWS.minTrendInstallments} for DPD trend`,
      ],
    };
  } else {
    const dpdSeries = lookbackInstallments.map((i) =>
      computeInstallmentDpd(i, asOfDate)
    );
    const slope = olsSlope(dpdSeries);
    const consecutiveIncreases = trailingStrictIncreases(dpdSeries);
    const maxDpd = Math.max(...dpdSeries);
    const lastInstallmentDpd = dpdSeries[dpdSeries.length - 1] ?? 0;

    let points = 0;
    let tier: Tier = "none";
    let thresholdApplied = "slope ≤ 0 → 0 pts";

    if (currentDpd === 0 && lastInstallmentDpd === 0) {
      points = 0;
      tier = "none";
      thresholdApplied =
        "currentDpd = 0 and last installment DPD = 0 (recovered) → 0 pts";
    } else if (
      slope > 7 ||
      consecutiveIncreases >= RISK_CONFIG.DPD_TREND_CONSECUTIVE_SEVERE
    ) {
      points = 10;
      tier = "severe";
      thresholdApplied =
        consecutiveIncreases >= RISK_CONFIG.DPD_TREND_CONSECUTIVE_SEVERE
          ? `consecutiveIncreases (${consecutiveIncreases}) ≥ 3 → 10 pts`
          : `slope (${slope}) > 7 → 10 pts`;
    } else {
      const matched = RISK_CONFIG.DPD_TREND_TIERS.find(
        (t) => slope <= t.maxSlope
      )!;
      points = matched.points;
      tier = matched.tier;
      thresholdApplied = matched.label;
    }

    dpdTrendResult = {
      key: "dpdTrend",
      label: "Days-past-due trend",
      status: "ok",
      tier,
      points,
      maxPoints: RISK_CONFIG.MAX_POINTS.dpdTrend,
      metrics: {
        dpdSeries,
        slopeDaysPerInstallment: slope,
        consecutiveIncreases,
        maxDpd,
      },
      thresholdApplied,
      dataGaps: [],
    };
  }

  // 3. autoDebitFailures
  const allAttemptsUpToAsOf = record.autoDebitAttempts.filter(
    (a) => a.attemptDate <= asOfDate
  );
  const windowStartExclusive = addDays(
    asOfDate,
    -RISK_CONFIG.WINDOWS.autoDebitDays
  );
  const windowAttempts = allAttemptsUpToAsOf.filter(
    (a) =>
      a.attemptDate > windowStartExclusive && a.attemptDate <= asOfDate
  );
  const failedAttempts90d = windowAttempts.filter((a) => a.status === "failed");
  const mandateRevoked90d = failedAttempts90d.some(
    (a) => a.failureReason === "mandate_revoked"
  );

  let autoDebitResult: IndicatorResult;
  if (allAttemptsUpToAsOf.length === 0) {
    autoDebitResult = {
      key: "autoDebitFailures",
      label: "Failed auto-debits (90d)",
      status: "not_applicable",
      tier: "none",
      points: 0,
      maxPoints: RISK_CONFIG.MAX_POINTS.autoDebitFailures,
      metrics: {
        failedCount90d: 0,
        attemptCount90d: 0,
        failureRatePct: null,
        mandateRevoked: false,
        reasons: "",
      },
      thresholdApplied: "No auto-debit attempts on record",
      dataGaps: ["No auto-debit mandate attempts on record"],
    };
  } else {
    const attemptCount90d = windowAttempts.length;
    const failedCount90d = failedAttempts90d.length;
    const failureRatePct =
      attemptCount90d > 0
        ? roundTo((failedCount90d / attemptCount90d) * 100, 1)
        : null;
    const reasonCounts = new Map<string, number>();
    for (const fa of failedAttempts90d) {
      const r = (fa.failureReason ?? "technical").replace(/_/g, " ");
      reasonCounts.set(r, (reasonCounts.get(r) ?? 0) + 1);
    }
    const reasonsSummary = Array.from(reasonCounts.entries())
      .map(([r, c]) => `${r} ×${c}`)
      .join(", ");

    let points = 0;
    let tier: Tier = "none";
    let thresholdApplied = "0 failed auto-debits → 0 pts";

    if (mandateRevoked90d) {
      points = 15;
      tier = "severe";
      thresholdApplied = "mandate_revoked in 90d window → 15 pts";
    } else if (attemptCount90d > 0) {
      const matched = RISK_CONFIG.AUTO_DEBIT_TIERS.find(
        (t) => failedCount90d <= t.maxFailed
      )!;
      points = matched.points;
      tier = matched.tier;
      thresholdApplied = matched.label;
    } else {
      thresholdApplied = "No auto-debit attempts in last 90 days → 0 pts";
    }

    autoDebitResult = {
      key: "autoDebitFailures",
      label: "Failed auto-debits (90d)",
      status: "ok",
      tier,
      points,
      maxPoints: RISK_CONFIG.MAX_POINTS.autoDebitFailures,
      metrics: {
        failedCount90d,
        attemptCount90d,
        failureRatePct,
        mandateRevoked: mandateRevoked90d,
        reasons: reasonsSummary,
      },
      thresholdApplied,
      dataGaps: [],
    };
  }

  // 4. partialOrMissedPayments
  let partialMissedResult: IndicatorResult;
  if (dueInstallments.length === 0) {
    partialMissedResult = {
      key: "partialOrMissedPayments",
      label: "Partial / skipped payments",
      status: "insufficient_data",
      tier: "none",
      points: 0,
      maxPoints: RISK_CONFIG.MAX_POINTS.partialOrMissedPayments,
      metrics: {
        partialCount: null,
        missedCount: null,
        shortfallAmount: null,
      },
      thresholdApplied: "Insufficient data (< 1 installment due)",
      dataGaps: [`No installment due on or before ${asOfDate}`],
    };
  } else {
    const partialCount = lookbackInstallments.filter(
      (i) => i.status === "partial"
    ).length;
    const missedCount = lookbackInstallments.filter(
      (i) => i.status === "missed"
    ).length;
    const shortfallAmount = lookbackInstallments.reduce(
      (sum, i) => sum + Math.max(0, i.emiDue - i.amountPaid),
      0
    );

    const rawPoints =
      partialCount * RISK_CONFIG.PARTIAL_MISSED.partialWeight +
      missedCount * RISK_CONFIG.PARTIAL_MISSED.missedWeight;
    const points = Math.min(RISK_CONFIG.PARTIAL_MISSED.maxPoints, rawPoints);
    const tier: Tier =
      points === 0
        ? "none"
        : points <= RISK_CONFIG.PARTIAL_MISSED.mildMax
          ? "mild"
          : points <= RISK_CONFIG.PARTIAL_MISSED.moderateMax
            ? "moderate"
            : "severe";

    partialMissedResult = {
      key: "partialOrMissedPayments",
      label: "Partial / skipped payments",
      status: "ok",
      tier,
      points,
      maxPoints: RISK_CONFIG.MAX_POINTS.partialOrMissedPayments,
      metrics: {
        partialCount,
        missedCount,
        shortfallAmount,
      },
      thresholdApplied: `3×${partialCount} + 6×${missedCount} (cap 15) → ${points} pts`,
      dataGaps: [],
    };
  }

  // Monthly windows
  const { recentMonths, priorMonths } = getWindowMonths(asOfDate);

  // 5. incomeDecline
  const txnsUpToAsOf = record.transactions.filter((t) => t.date <= asOfDate);
  const txnMonthsPresent = new Set<string>();
  const incomeByMonth = new Map<string, number>();

  for (const t of txnsUpToAsOf) {
    const m = getMonthKey(t.date);
    txnMonthsPresent.add(m);
    if (
      t.type === "credit" &&
      (t.category === "salary" || t.category === "business_income")
    ) {
      incomeByMonth.set(m, (incomeByMonth.get(m) ?? 0) + t.amount);
    }
  }

  const incomeGaps: string[] = [];
  const priorIncomeVals: number[] = [];
  for (const m of priorMonths) {
    if (txnMonthsPresent.has(m)) {
      priorIncomeVals.push(incomeByMonth.get(m) ?? 0);
    } else {
      incomeGaps.push(`No transaction data for ${m}`);
    }
  }
  const recentIncomeVals: number[] = [];
  for (const m of recentMonths) {
    if (txnMonthsPresent.has(m)) {
      recentIncomeVals.push(incomeByMonth.get(m) ?? 0);
    } else {
      incomeGaps.push(`No transaction data for ${m}`);
    }
  }

  const minWindowMonths = RISK_CONFIG.WINDOWS.minUsableMonthsInWindow;
  let incomeDeclineResult: IndicatorResult;

  if (
    priorIncomeVals.length < minWindowMonths ||
    recentIncomeVals.length < minWindowMonths
  ) {
    incomeDeclineResult = {
      key: "incomeDecline",
      label: "Reduced income inflows",
      status: "insufficient_data",
      tier: "none",
      points: 0,
      maxPoints: RISK_CONFIG.MAX_POINTS.incomeDecline,
      metrics: {
        priorAvgIncome: null,
        recentAvgIncome: null,
        declinePct: null,
        latestMonthIncome: null,
        incomeToEmiRatio: null,
      },
      thresholdApplied: "Insufficient data (< 2 of 3 months in prior or recent window)",
      dataGaps: incomeGaps,
    };
  } else {
    const priorAvgIncome = roundTo(mean(priorIncomeVals), 2);
    const recentAvgIncome = roundTo(mean(recentIncomeVals), 2);
    if (priorAvgIncome === 0) {
      incomeDeclineResult = {
        key: "incomeDecline",
        label: "Reduced income inflows",
        status: "insufficient_data",
        tier: "none",
        points: 0,
        maxPoints: RISK_CONFIG.MAX_POINTS.incomeDecline,
        metrics: {
          priorAvgIncome: 0,
          recentAvgIncome,
          declinePct: null,
          latestMonthIncome:
            recentIncomeVals[recentIncomeVals.length - 1] ?? null,
          incomeToEmiRatio: null,
        },
        thresholdApplied: "Zero denominator (prior average income is 0)",
        dataGaps: [...incomeGaps, "Prior average income is 0"],
      };
    } else {
      const declinePct = roundTo(
        ((priorAvgIncome - recentAvgIncome) / priorAvgIncome) * 100,
        1
      );
      const latestMonthIncome =
        txnMonthsPresent.has(asOfMonth)
          ? (incomeByMonth.get(asOfMonth) ?? 0)
          : recentIncomeVals[recentIncomeVals.length - 1] ?? 0;
      const incomeToEmiRatio =
        record.loan.emiAmount > 0
          ? roundTo(latestMonthIncome / record.loan.emiAmount, 2)
          : null;

      let points = 0;
      let tier: Tier = "none";
      let thresholdApplied = "income decline < 10% → 0 pts";

      if (latestMonthIncome === 0 || declinePct >= 40) {
        points = 15;
        tier = "severe";
        thresholdApplied =
          latestMonthIncome === 0
            ? "latestMonthIncome = 0 → 15 pts"
            : `income decline ${declinePct}% ≥ 40% → 15 pts`;
      } else {
        const matched = RISK_CONFIG.INCOME_DECLINE_TIERS.find(
          (t) => declinePct < t.ltPct
        )!;
        points = matched.points;
        tier = matched.tier;
        thresholdApplied = matched.label;
      }

      incomeDeclineResult = {
        key: "incomeDecline",
        label: "Reduced income inflows",
        status: "ok",
        tier,
        points,
        maxPoints: RISK_CONFIG.MAX_POINTS.incomeDecline,
        metrics: {
          priorAvgIncome,
          recentAvgIncome,
          declinePct,
          latestMonthIncome,
          incomeToEmiRatio,
        },
        thresholdApplied,
        dataGaps: incomeGaps,
      };
    }
  }

  // 6. utilizationRise
  const utilUpToAsOf = [...record.utilization]
    .filter((u) => u.month <= asOfMonth)
    .sort((a, b) => a.month.localeCompare(b.month));

  let utilizationResult: IndicatorResult;
  if (utilUpToAsOf.length === 0) {
    utilizationResult = {
      key: "utilizationRise",
      label: "Rising credit utilization",
      status: "not_applicable",
      tier: "none",
      points: 0,
      maxPoints: RISK_CONFIG.MAX_POINTS.utilizationRise,
      metrics: {
        latestUtilizationPct: null,
        utilizationPct3mAgo: null,
        deltaPp: null,
        series: [],
      },
      thresholdApplied: "No revolving credit facility on record",
      dataGaps: ["No revolving credit facility on record"],
    };
  } else {
    const month3Ago = addMonthsToYm(asOfMonth, -3);
    const snapLatest = utilUpToAsOf.find((u) => u.month === asOfMonth);
    const snap3mAgo = utilUpToAsOf.find((u) => u.month === month3Ago);
    const hasZeroLimit =
      (snapLatest && snapLatest.creditLimit === 0) ||
      (snap3mAgo && snap3mAgo.creditLimit === 0);

    const utilGaps: string[] = [];
    if (!snapLatest) {
      utilGaps.push(`No utilization snapshot for ${asOfMonth}`);
    }
    if (!snap3mAgo) {
      utilGaps.push(`No utilization snapshot for ${month3Ago}`);
    }
    if (utilUpToAsOf.length < RISK_CONFIG.WINDOWS.minUtilizationSnapshots) {
      utilGaps.push(
        `Only ${utilUpToAsOf.length} utilization snapshot(s); need at least ${RISK_CONFIG.WINDOWS.minUtilizationSnapshots}`
      );
    }

    if (
      !snapLatest ||
      !snap3mAgo ||
      utilUpToAsOf.length < RISK_CONFIG.WINDOWS.minUtilizationSnapshots ||
      hasZeroLimit
    ) {
      if (hasZeroLimit) {
        utilGaps.push("Credit limit is 0");
      }
      utilizationResult = {
        key: "utilizationRise",
        label: "Rising credit utilization",
        status: "insufficient_data",
        tier: "none",
        points: 0,
        maxPoints: RISK_CONFIG.MAX_POINTS.utilizationRise,
        metrics: {
          latestUtilizationPct: null,
          utilizationPct3mAgo: null,
          deltaPp: null,
          series: utilUpToAsOf.map((u) =>
            u.creditLimit > 0
              ? roundTo((u.utilizedAmount / u.creditLimit) * 100, 1)
              : 0
          ),
        },
        thresholdApplied: hasZeroLimit
          ? "Zero denominator (creditLimit is 0)"
          : "Insufficient utilization history",
        dataGaps: utilGaps,
      };
    } else {
      const latestUtilizationPct = roundTo(
        (snapLatest.utilizedAmount / snapLatest.creditLimit) * 100,
        1
      );
      const utilizationPct3mAgo = roundTo(
        (snap3mAgo.utilizedAmount / snap3mAgo.creditLimit) * 100,
        1
      );
      const deltaPp = roundTo(latestUtilizationPct - utilizationPct3mAgo, 1);

      const levelMatched = RISK_CONFIG.UTILIZATION_LEVEL_TIERS.find(
        (t) => latestUtilizationPct < t.ltPct
      )!;
      const deltaMatched = RISK_CONFIG.UTILIZATION_DELTA_TIERS.find(
        (t) => deltaPp < t.ltDelta
      )!;

      const points = Math.min(
        RISK_CONFIG.MAX_POINTS.utilizationRise,
        levelMatched.points + deltaMatched.points
      );
      const tier: Tier =
        points === 0
          ? "none"
          : points <= RISK_CONFIG.UTILIZATION_TIER_CUTOFFS.mildMax
            ? "mild"
            : points <= RISK_CONFIG.UTILIZATION_TIER_CUTOFFS.moderateMax
              ? "moderate"
              : "severe";

      utilizationResult = {
        key: "utilizationRise",
        label: "Rising credit utilization",
        status: "ok",
        tier,
        points,
        maxPoints: RISK_CONFIG.MAX_POINTS.utilizationRise,
        metrics: {
          latestUtilizationPct,
          utilizationPct3mAgo,
          deltaPp,
          series: utilUpToAsOf
            .slice(-6)
            .map((u) =>
              u.creditLimit > 0
                ? roundTo((u.utilizedAmount / u.creditLimit) * 100, 1)
                : 0
            ),
        },
        thresholdApplied: `${levelMatched.label}; ${deltaMatched.label} → ${points} pts`,
        dataGaps: [],
      };
    }
  }

  // 7. balanceDecline
  const balMap = new Map<string, number>();
  for (const b of record.balanceSnapshots) {
    if (b.month <= asOfMonth) {
      balMap.set(b.month, b.accountBalance);
    }
  }

  const balanceGaps: string[] = [];
  const priorBalVals: number[] = [];
  for (const m of priorMonths) {
    const val = balMap.get(m);
    if (val !== undefined) {
      priorBalVals.push(val);
    } else {
      balanceGaps.push(`No balance snapshot for ${m}`);
    }
  }
  const recentBalVals: number[] = [];
  for (const m of recentMonths) {
    const val = balMap.get(m);
    if (val !== undefined) {
      recentBalVals.push(val);
    } else {
      balanceGaps.push(`No balance snapshot for ${m}`);
    }
  }

  let balanceDeclineResult: IndicatorResult;
  if (
    priorBalVals.length < minWindowMonths ||
    recentBalVals.length < minWindowMonths
  ) {
    balanceDeclineResult = {
      key: "balanceDecline",
      label: "Declining account balance",
      status: "insufficient_data",
      tier: "none",
      points: 0,
      maxPoints: RISK_CONFIG.MAX_POINTS.balanceDecline,
      metrics: {
        priorAvgBalance: null,
        recentAvgBalance: null,
        declinePct: null,
        latestBalance: null,
        latestBelowEmi: null,
      },
      thresholdApplied: "Insufficient data (< 2 of 3 months in prior or recent window)",
      dataGaps: balanceGaps,
    };
  } else {
    const priorAvgBalance = roundTo(mean(priorBalVals), 2);
    const recentAvgBalance = roundTo(mean(recentBalVals), 2);
    const latestBalance =
      balMap.get(asOfMonth) ?? recentBalVals[recentBalVals.length - 1] ?? 0;

    if (priorAvgBalance === 0) {
      balanceDeclineResult = {
        key: "balanceDecline",
        label: "Declining account balance",
        status: "insufficient_data",
        tier: "none",
        points: 0,
        maxPoints: RISK_CONFIG.MAX_POINTS.balanceDecline,
        metrics: {
          priorAvgBalance: 0,
          recentAvgBalance,
          declinePct: null,
          latestBalance,
          latestBelowEmi: latestBalance < record.loan.emiAmount,
        },
        thresholdApplied: "Zero denominator (prior average balance is 0)",
        dataGaps: [...balanceGaps, "Prior average balance is 0"],
      };
    } else {
      const declinePct = roundTo(
        ((priorAvgBalance - recentAvgBalance) / priorAvgBalance) * 100,
        1
      );
      const latestBelowEmi = latestBalance < record.loan.emiAmount;

      const matched = RISK_CONFIG.BALANCE_DECLINE_TIERS.find(
        (t) => declinePct < t.ltPct
      )!;
      let points: number = matched.points;
      let tier: Tier = matched.tier;
      let thresholdApplied: string = matched.label;

      if (latestBelowEmi && points < RISK_CONFIG.BALANCE_BELOW_EMI_FLOOR) {
        points = RISK_CONFIG.BALANCE_BELOW_EMI_FLOOR;
        if (tier === "none" || tier === "mild") {
          tier = "moderate";
        }
        thresholdApplied = `${matched.label}; floored at 7 because latestBalance < EMI`;
      }

      balanceDeclineResult = {
        key: "balanceDecline",
        label: "Declining account balance",
        status: "ok",
        tier,
        points,
        maxPoints: RISK_CONFIG.MAX_POINTS.balanceDecline,
        metrics: {
          priorAvgBalance,
          recentAvgBalance,
          declinePct,
          latestBalance,
          latestBelowEmi,
        },
        thresholdApplied,
        dataGaps: balanceGaps,
      };
    }
  }

  const indicators: IndicatorResult[] = [
    dpdLevelResult,
    dpdTrendResult,
    autoDebitResult,
    partialMissedResult,
    incomeDeclineResult,
    utilizationResult,
    balanceDeclineResult,
  ];

  return {
    indicators,
    warnings,
    recordGaps,
    currentDpd,
    dueInstallmentCount: dueInstallments.length,
    mandateRevoked90d,
    anyLookbackDpdPositive,
  };
}

export const INDICATOR_FIXED_ORDER: readonly IndicatorKey[] = [
  "dpdLevel",
  "dpdTrend",
  "autoDebitFailures",
  "partialOrMissedPayments",
  "incomeDecline",
  "utilizationRise",
  "balanceDecline",
];
