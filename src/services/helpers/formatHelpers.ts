import "server-only";

import type { IndicatorResult } from "@/types/indicators";

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function formatInr(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  return inrFormatter.format(value);
}

export function formatNullableDpd(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  return `${value}d`;
}

export function formatIndicatorEvidence(indicator: IndicatorResult): string {
  const m = indicator.metrics;
  switch (indicator.key) {
    case "dpdLevel": {
      const dpd = m.currentDpd;
      const bucket = m.smaBucket;
      if (dpd === null || dpd === undefined) {
        return "No payment due records available.";
      }
      return `Current DPD is ${dpd} days (${String(bucket)}).`;
    }
    case "dpdTrend": {
      const slope = m.slopeDaysPerInstallment;
      const inc = m.consecutiveIncreases;
      return `DPD slope is ${String(slope)} days/installment with ${String(inc)} consecutive increases.`;
    }
    case "autoDebitFailures": {
      const failed = m.failedCount90d;
      const attempts = m.attemptCount90d;
      const reasons = m.reasons;
      const revoked = m.mandateRevoked === true;
      const reasonSuffix =
        typeof reasons === "string" && reasons.length > 0 ? ` (${reasons})` : "";
      if (revoked) {
        return `${String(failed)} failed auto-debits in the last 90 days including mandate revoked${reasonSuffix}.`;
      }
      return `${String(failed)} of ${String(attempts)} auto-debit attempts failed in the last 90 days${reasonSuffix}.`;
    }
    case "partialOrMissedPayments": {
      const partial = m.partialCount;
      const missed = m.missedCount;
      const shortfall = Number(m.shortfallAmount ?? 0);
      return `${String(partial)} partial and ${String(missed)} missed payments with ${formatInr(shortfall)} shortfall.`;
    }
    case "incomeDecline": {
      const prior = Number(m.priorAvgIncome ?? 0);
      const recent = Number(m.recentAvgIncome ?? 0);
      const decline = m.declinePct;
      return `Average monthly income changed from ${formatInr(Math.round(prior))} to ${formatInr(Math.round(recent))} (${String(decline)}% decline).`;
    }
    case "utilizationRise": {
      const latest = m.latestUtilizationPct;
      const delta = m.deltaPp;
      const sign = typeof delta === "number" && delta >= 0 ? "+" : "";
      return `Credit utilization is ${String(latest)}% (${sign}${String(delta)} pp over 3 months).`;
    }
    case "balanceDecline": {
      const prior = Number(m.priorAvgBalance ?? 0);
      const recent = Number(m.recentAvgBalance ?? 0);
      const decline = m.declinePct;
      const belowEmi = m.latestBelowEmi === true ? "; latest balance is below EMI" : "";
      return `Average account balance moved from ${formatInr(Math.round(prior))} to ${formatInr(Math.round(recent))} (${String(decline)}% decline${belowEmi}).`;
    }
  }
}
