import "server-only";

import { BORROWER_STATUS_LABELS } from "./aiConfig";
import { diffDays, getMonthKey } from "./helpers/dateHelpers";
import { RISK_CONFIG } from "./riskThresholds";
import type { BorrowerStepId, Fact, FactSheet } from "@/types/ai";
import type { BorrowerRecord } from "@/types/borrower";
import type { PortfolioSummary, PortfolioTrend } from "@/types/portfolio";
import type { RiskAssessment } from "@/types/risk";
import type {
  AssessmentSummary,
  IndicatorDelta,
  Scenario,
} from "@/types/simulation";
import type { RiskTrend } from "@/types/trend";

export function buildAnalystFactSheet(assessment: RiskAssessment): FactSheet {
  const facts: Fact[] = [];
  let idx = 1;
  const push = (label: string, value: Fact["value"]) => {
    facts.push({ id: `F${idx}`, label, value });
    idx += 1;
  };

  push("Risk category", assessment.category ?? "Not assessed");
  if (assessment.riskScore !== null) {
    push("Risk score", assessment.riskScore);
  }
  push("Confidence", assessment.confidence);
  push("Data completeness (%)", assessment.dataCompleteness);
  if (assessment.appliedOverrides.length > 0) {
    push("Applied overrides", assessment.appliedOverrides.join(", "));
  }
  if (assessment.reviewFlags.length > 0) {
    push("Review flags", assessment.reviewFlags.join(", "));
  }

  for (const ind of assessment.indicators) {
    if (ind.status !== "ok") {
      continue;
    }
    push(`${ind.label} points`, ind.points);
    for (const [mKey, mVal] of Object.entries(ind.metrics)) {
      if (mVal === null || mVal === "") continue;
      if (Array.isArray(mVal) && mVal.length === 0) continue;
      push(`${ind.label}: ${mKey}`, mVal);
    }
  }

  if (assessment.dataGaps.length > 0) {
    push("Data gaps", assessment.dataGaps.join("; "));
  }
  if (assessment.recommendations.length > 0) {
    push(
      "Recommended actions",
      assessment.recommendations.map((r) => r.action).join(", ")
    );
  }

  return {
    purpose: "ANALYST_EXPLANATION",
    subjectId: assessment.borrowerId,
    asOfDate: assessment.asOfDate,
    facts,
    allowedActions: assessment.recommendations.map((r) => r.action),
    category: assessment.category,
  };
}

export function buildBorrowerFactSheet(
  record: BorrowerRecord,
  assessment: RiskAssessment
): FactSheet {
  const facts: Fact[] = [];
  let idx = 1;
  const push = (label: string, value: Fact["value"]) => {
    facts.push({ id: `F${idx}`, label, value });
    idx += 1;
  };

  const statusLabel =
    assessment.assessmentStatus === "not_assessed" || assessment.category === null
      ? BORROWER_STATUS_LABELS.not_assessed
      : BORROWER_STATUS_LABELS[assessment.category];

  push("Account status", statusLabel);
  push("As-of date", assessment.asOfDate);

  const dpdInd = assessment.indicators.find((i) => i.key === "dpdLevel");
  const currentDpd =
    (dpdInd?.metrics.currentDpd as number | null | undefined) ?? null;
  if (currentDpd !== null) {
    push("Days overdue", currentDpd);
  }

  const partialInd = assessment.indicators.find(
    (i) => i.key === "partialOrMissedPayments"
  );
  const shortfall = partialInd?.metrics.shortfallAmount;
  if (typeof shortfall === "number") {
    push("Overdue shortfall (INR)", shortfall);
  }

  // Last 6 payments as on-time vs late counts
  const dueInstallments = [...record.repaymentSchedule]
    .filter((i) => i.dueDate <= record.asOfDate)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(-RISK_CONFIG.WINDOWS.installmentLookback);

  if (dueInstallments.length > 0) {
    let onTimeCount = 0;
    let lateCount = 0;
    for (const inst of dueInstallments) {
      const dpd =
        inst.amountPaid >= inst.emiDue && inst.paidDate
          ? Math.max(0, diffDays(inst.paidDate, inst.dueDate))
          : Math.max(0, diffDays(record.asOfDate, inst.dueDate));
      if (dpd === 0 && inst.amountPaid >= inst.emiDue) {
        onTimeCount += 1;
      } else {
        lateCount += 1;
      }
    }
    push("Recent on-time payments", onTimeCount);
    push("Recent late or unpaid installments", lateCount);
  }

  const autoDebitInd = assessment.indicators.find(
    (i) => i.key === "autoDebitFailures"
  );
  const mandateRevoked = autoDebitInd?.metrics.mandateRevoked === true;
  if (autoDebitInd?.status === "ok") {
    const failedCount = autoDebitInd.metrics.failedCount90d;
    if (typeof failedCount === "number") {
      push("Failed auto-debit attempts (90d)", failedCount);
    }
    push("Auto-debit mandate revoked", mandateRevoked);
  }

  const incomeInd = assessment.indicators.find((i) => i.key === "incomeDecline");
  if (
    incomeInd?.status === "ok" &&
    typeof incomeInd.metrics.declinePct === "number"
  ) {
    push("Income change (%)", incomeInd.metrics.declinePct);
  }

  const balanceInd = assessment.indicators.find(
    (i) => i.key === "balanceDecline"
  );
  if (
    balanceInd?.status === "ok" &&
    typeof balanceInd.metrics.declinePct === "number"
  ) {
    push("Account balance change (%)", balanceInd.metrics.declinePct);
  }

  const utilInd = assessment.indicators.find((i) => i.key === "utilizationRise");
  if (
    utilInd?.status === "ok" &&
    typeof utilInd.metrics.latestUtilizationPct === "number"
  ) {
    push("Credit utilization (%)", utilInd.metrics.latestUtilizationPct);
  }

  const allowedSteps: BorrowerStepId[] = [];
  if (currentDpd !== null && currentDpd > 0) {
    allowedSteps.push("PAY_OVERDUE");
  }
  const failed90d = Number(autoDebitInd?.metrics.failedCount90d ?? 0);
  if (failed90d > 0) {
    allowedSteps.push("KEEP_BALANCE_BEFORE_EMI");
  }
  if (mandateRevoked) {
    allowedSteps.push("REREGISTER_MANDATE");
  }
  if (
    assessment.recommendations.some(
      (r) =>
        r.action === "PAYMENT_PLAN_OFFER" ||
        r.action === "RESTRUCTURING_REVIEW"
    )
  ) {
    allowedSteps.push("DISCUSS_PAYMENT_PLAN");
  }
  allowedSteps.push("CONTACT_SUPPORT");

  return {
    purpose: "BORROWER_EXPLANATION",
    subjectId: assessment.borrowerId,
    asOfDate: assessment.asOfDate,
    facts,
    allowedSteps,
    statusLabel,
    category: assessment.category,
  };
}

export function buildSimulationFactSheet(params: {
  borrowerId: string;
  baseline: AssessmentSummary;
  simulated: AssessmentSummary;
  indicatorDeltas: IndicatorDelta[];
  assumptionsApplied: string[];
  scenarios: Scenario[];
}): FactSheet {
  const facts: Fact[] = [];
  let bIdx = 1;
  let sIdx = 1;
  let aIdx = 1;

  const pushB = (label: string, value: Fact["value"]) => {
    facts.push({ id: `B${bIdx}`, label, value });
    bIdx += 1;
  };
  const pushS = (label: string, value: Fact["value"]) => {
    facts.push({ id: `S${sIdx}`, label, value });
    sIdx += 1;
  };
  const pushA = (label: string, value: Fact["value"]) => {
    facts.push({ id: `A${aIdx}`, label, value });
    aIdx += 1;
  };

  pushB("Baseline as-of date", params.baseline.asOfDate);
  pushB("Baseline category", params.baseline.category ?? "Not assessed");
  if (params.baseline.riskScore !== null) {
    pushB("Baseline risk score", params.baseline.riskScore);
  }
  if (params.baseline.currentDpd !== null) {
    pushB("Baseline current DPD", params.baseline.currentDpd);
  }
  if (params.baseline.primaryAction) {
    pushB("Baseline primary action", params.baseline.primaryAction);
  }

  pushS("Simulated as-of date", params.simulated.asOfDate);
  pushS("Simulated category", params.simulated.category ?? "Not assessed");
  if (params.simulated.riskScore !== null) {
    pushS("Simulated risk score", params.simulated.riskScore);
  }
  if (params.simulated.currentDpd !== null) {
    pushS("Simulated current DPD", params.simulated.currentDpd);
  }
  if (params.simulated.primaryAction) {
    pushS("Simulated primary action", params.simulated.primaryAction);
  }

  for (const d of params.indicatorDeltas) {
    if (d.delta !== 0) {
      pushS(
        `${d.label} points (baseline -> simulated)`,
        [d.baselinePoints, d.simulatedPoints]
      );
    }
  }

  for (const assumption of params.assumptionsApplied) {
    pushA("Applied assumption", assumption);
  }

  return {
    purpose: "SIMULATION_NARRATIVE",
    subjectId: params.borrowerId,
    asOfDate: params.simulated.asOfDate,
    facts,
    category: params.simulated.category,
  };
}

export function buildPortfolioFactSheet(
  summary: PortfolioSummary,
  trend: PortfolioTrend
): FactSheet {
  const facts: Fact[] = [];
  let idx = 1;
  const push = (label: string, value: Fact["value"]) => {
    facts.push({ id: `P${idx}`, label, value });
    idx += 1;
  };

  push("Total borrowers", summary.kpis.totalBorrowers);
  push("Total exposure (INR)", summary.kpis.totalExposure);
  push("Exposure at risk (INR)", summary.kpis.exposureAtRisk);
  push("Exposure at risk (%)", summary.kpis.exposureAtRiskPct);
  if (summary.kpis.averageScore !== null) {
    push("Portfolio average score", summary.kpis.averageScore);
  }
  push("Not assessed count", summary.kpis.notAssessedCount);
  push("Unassigned count", summary.kpis.unassignedCount);
  push("Low confidence count", summary.kpis.lowConfidenceCount);

  for (const bucket of summary.distribution) {
    push(`${bucket.category} borrowers`, bucket.count);
    push(`${bucket.category} exposure (INR)`, bucket.exposure);
  }

  push("Portfolio upgrades vs prior month", summary.migration.upgrades);
  push("Portfolio downgrades vs prior month", summary.migration.downgrades);

  const topDrivers = [...summary.drivers]
    .sort((a, b) => b.topReasonCount - a.topReasonCount)
    .slice(0, 3);
  for (const drv of topDrivers) {
    push(
      `Driver ${drv.label} top-reason count`,
      drv.topReasonCount
    );
  }

  const topIds: string[] = [];
  for (const top of summary.topExposureAtRisk.slice(0, 5)) {
    topIds.push(top.borrowerId);
    push(
      `Top exposure ${top.borrowerId} (${top.category}, score ${top.riskScore})`,
      top.outstandingBalance
    );
  }

  if (trend.points.length >= 2) {
    const first = trend.points[0];
    const last = trend.points[trend.points.length - 1];
    push("Trend start month-end", first.monthEnd);
    push("Trend start exposure at risk (INR)", first.exposureAtRisk);
    push("Trend latest month-end", last.monthEnd);
    push("Trend latest exposure at risk (INR)", last.exposureAtRisk);
  }

  return {
    purpose: "PORTFOLIO_NARRATIVE",
    subjectId: null,
    subjectIdsAllowed: topIds,
    asOfDate: summary.kpis.asOfDateMax ?? getMonthKey(new Date().toISOString()) + "-01",
    facts,
  };
}

export function buildTrendQueryFactSheet(trend: RiskTrend): FactSheet {
  const facts: Fact[] = [];
  let idx = 1;
  const push = (label: string, value: Fact["value"]) => {
    facts.push({ id: `F${idx}`, label, value });
    idx += 1;
  };

  push("Trend direction", trend.direction);
  for (const pt of trend.points) {
    if (pt.assessmentStatus === "not_assessed") {
      push(`${pt.asOfDate} status`, "Not assessed");
    } else {
      push(
        `${pt.asOfDate} score and category`,
        `${pt.riskScore} (${pt.category})`
      );
      if (pt.riskScore !== null) {
        push(`${pt.asOfDate} score`, pt.riskScore);
      }
    }
  }
  if (trend.migrations.length > 0) {
    push(
      "Category migrations",
      trend.migrations.map((m) => `${m.asOfDate}: ${m.from} -> ${m.to}`).join("; ")
    );
  }

  const latestDate =
    trend.points[trend.points.length - 1]?.asOfDate ?? "2026-11-30";

  return {
    purpose: "QUERY_ANSWER",
    subjectId: trend.borrowerId,
    asOfDate: latestDate,
    facts,
  };
}
