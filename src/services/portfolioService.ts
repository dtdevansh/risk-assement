import "server-only";

import { prisma } from "./db";
import { RISK_CONFIG } from "./riskThresholds";
import { requireRole } from "./authorizationService";
import { listAllBorrowersInternal } from "./borrowerRepository";
import {
  evaluateRecordInMemory,
  getAssessmentForRecord,
  sortRankCategory,
} from "./riskAssessmentService";
import { getReplayPointsForRecord } from "./riskTrendService";
import { buildPointInTimeRecord } from "./helpers/pointInTimeHelpers";
import {
  addMonthsToYm,
  getMonthKey,
  lastDayOfMonth,
} from "./helpers/dateHelpers";
import { roundTo } from "./helpers/statsHelpers";
import type { Actor } from "@/types/auth";
import type { AlertSeverity } from "@/types/alert";
import type { ProductType } from "@/types/borrower";
import type { SmaBucket } from "@/types/indicators";
import type {
  AnalystWorkloadItem,
  PortfolioCategoryBucket,
  PortfolioDpdBucket,
  PortfolioDriverStat,
  PortfolioMigrationCell,
  PortfolioProductBreakdown,
  PortfolioSummary,
  PortfolioTrend,
  PortfolioTrendPoint,
  TopExposureItem,
} from "@/types/portfolio";
import type { RiskCategory } from "@/types/risk";

const CATEGORY_ORDER: readonly (RiskCategory | "Not assessed")[] = [
  "Critical",
  "High Risk",
  "Watchlist",
  "Low",
  "Not assessed",
];

const DPD_BUCKETS: readonly SmaBucket[] = [
  "Standard",
  "SMA-0",
  "SMA-1",
  "SMA-2",
  "NPA",
  "No payment data",
];

const PRODUCT_TYPES: readonly ProductType[] = [
  "personal",
  "home",
  "auto",
  "business",
  "gold",
  "education",
];

function getCatRank(cat: RiskCategory | "Not assessed"): number {
  return cat === "Not assessed" ? 0 : sortRankCategory(cat);
}

export async function getPortfolioSummary(
  actor: Actor
): Promise<PortfolioSummary> {
  requireRole(actor, ["ADMIN", "MANAGER"]);

  const [borrowerRows, activeAnalysts] = await Promise.all([
    listAllBorrowersInternal(),
    prisma.user.findMany({
      where: { role: "ANALYST", isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const assessed = await Promise.all(
    borrowerRows.map(async (row) => {
      const assessment = await getAssessmentForRecord(
        row.record,
        row.storedDataHash
      );
      return { row, assessment };
    })
  );

  const distMap = new Map<
    RiskCategory | "Not assessed",
    PortfolioCategoryBucket
  >();
  for (const c of CATEGORY_ORDER) {
    distMap.set(c, { category: c, count: 0, exposure: 0 });
  }

  const dpdMap = new Map<SmaBucket, PortfolioDpdBucket>();
  for (const b of DPD_BUCKETS) {
    dpdMap.set(b, { bucket: b, count: 0, exposure: 0 });
  }

  const productMap = new Map<ProductType, PortfolioProductBreakdown>();
  for (const p of PRODUCT_TYPES) {
    productMap.set(p, {
      productType: p,
      count: 0,
      exposure: 0,
      exposureAtRisk: 0,
    });
  }

  const driverMap = new Map<string, PortfolioDriverStat>();
  const indicatorMeta: { key: PortfolioDriverStat["key"]; label: string }[] = [
    { key: "dpdLevel", label: "Current days past due" },
    { key: "dpdTrend", label: "Days-past-due trend" },
    { key: "autoDebitFailures", label: "Failed auto-debits (90d)" },
    { key: "partialOrMissedPayments", label: "Partial / skipped payments" },
    { key: "incomeDecline", label: "Reduced income inflows" },
    { key: "utilizationRise", label: "Rising credit utilization" },
    { key: "balanceDecline", label: "Declining account balance" },
  ];
  for (const m of indicatorMeta) {
    driverMap.set(m.key, {
      key: m.key,
      label: m.label,
      topReasonCount: 0,
      severeCount: 0,
    });
  }

  const workloadMap = new Map<string, AnalystWorkloadItem>();
  for (const a of activeAnalysts) {
    workloadMap.set(a.id, {
      analystId: a.id,
      analystName: a.name,
      assignedBorrowers: 0,
      openAlerts: 0,
      criticalCount: 0,
      exposureAtRisk: 0,
    });
  }
  const unassignedRow: AnalystWorkloadItem = {
    analystId: null,
    analystName: "Unassigned",
    assignedBorrowers: 0,
    openAlerts: 0,
    criticalCount: 0,
    exposureAtRisk: 0,
  };

  let totalExposure = 0;
  let exposureAtRisk = 0;
  let scoredSum = 0;
  let scoredCount = 0;
  let notAssessedCount = 0;
  let notAssessedExposure = 0;
  let unassignedCount = 0;
  let lowConfidenceCount = 0;
  let asOfDateMin: string | null = null;
  let asOfDateMax: string | null = null;

  const openAlertsBySeverity: Record<AlertSeverity, number> = {
    low: 0,
    medium: 0,
    high: 0,
    critical: 0,
  };

  const migrationCellCounts = new Map<string, PortfolioMigrationCell>();
  let upgrades = 0;
  let downgrades = 0;
  let unchanged = 0;
  let latestPrevMonthEnd: string | null = null;

  const topRiskCandidates: TopExposureItem[] = [];

  for (const { row, assessment } of assessed) {
    const out = row.record.loan.outstandingBalance;
    totalExposure += out;

    if (!asOfDateMin || row.record.asOfDate < asOfDateMin) {
      asOfDateMin = row.record.asOfDate;
    }
    if (!asOfDateMax || row.record.asOfDate > asOfDateMax) {
      asOfDateMax = row.record.asOfDate;
    }

    const catKey: RiskCategory | "Not assessed" =
      assessment.category ?? "Not assessed";
    const bucket = distMap.get(catKey)!;
    bucket.count += 1;
    bucket.exposure += out;

    const isAtRisk =
      assessment.category === "High Risk" || assessment.category === "Critical";
    if (isAtRisk) {
      exposureAtRisk += out;
    }

    if (assessment.assessmentStatus === "scored" && assessment.riskScore !== null) {
      scoredSum += assessment.riskScore;
      scoredCount += 1;
    } else {
      notAssessedCount += 1;
      notAssessedExposure += out;
    }

    if (assessment.confidence === "Low") {
      lowConfidenceCount += 1;
    }

    if (assessment.alert) {
      openAlertsBySeverity[assessment.alert.severity] += 1;
    }

    // DPD bucket
    const dpdInd = assessment.indicators.find((i) => i.key === "dpdLevel");
    const smaBucket =
      (dpdInd?.metrics.smaBucket as SmaBucket | undefined) ?? "No payment data";
    const dpdBucket = dpdMap.get(smaBucket) ?? dpdMap.get("No payment data")!;
    dpdBucket.count += 1;
    dpdBucket.exposure += out;

    // Product breakdown
    const prod = productMap.get(row.record.loan.productType);
    if (prod) {
      prod.count += 1;
      prod.exposure += out;
      if (isAtRisk) {
        prod.exposureAtRisk += out;
      }
    }

    // Drivers
    const topReasonKeys = new Set(assessment.topReasons.map((r) => r.key));
    for (const ind of assessment.indicators) {
      const stat = driverMap.get(ind.key);
      if (!stat) continue;
      if (topReasonKeys.has(ind.key)) stat.topReasonCount += 1;
      if (ind.tier === "severe") stat.severeCount += 1;
    }

    // Workload
    if (!row.assignedAnalyst) {
      unassignedCount += 1;
      unassignedRow.assignedBorrowers += 1;
      if (assessment.alert) unassignedRow.openAlerts += 1;
      if (assessment.category === "Critical") unassignedRow.criticalCount += 1;
      if (isAtRisk) unassignedRow.exposureAtRisk += out;
    } else {
      const wl = workloadMap.get(row.assignedAnalyst.id);
      if (wl) {
        wl.assignedBorrowers += 1;
        if (assessment.alert) wl.openAlerts += 1;
        if (assessment.category === "Critical") wl.criticalCount += 1;
        if (isAtRisk) wl.exposureAtRisk += out;
      }
    }

    // Top exposure at risk
    if (isAtRisk && assessment.category && assessment.riskScore !== null) {
      const currentDpd =
        (dpdInd?.metrics.currentDpd as number | null | undefined) ?? null;
      topRiskCandidates.push({
        borrowerId: row.record.borrowerId,
        name: row.record.displayName,
        category: assessment.category,
        riskScore: assessment.riskScore,
        currentDpd,
        outstandingBalance: out,
        analystName: row.assignedAnalyst?.name ?? null,
      });
    }

    // Migration vs previous month-end
    const prevMonthEnd = lastDayOfMonth(
      addMonthsToYm(getMonthKey(row.record.asOfDate), -1)
    );
    if (!latestPrevMonthEnd || prevMonthEnd > latestPrevMonthEnd) {
      latestPrevMonthEnd = prevMonthEnd;
    }
    const prevAssessment = evaluateRecordInMemory(
      buildPointInTimeRecord(row.record, prevMonthEnd)
    );
    const fromCat: RiskCategory | "Not assessed" =
      prevAssessment.category ?? "Not assessed";
    const toCat: RiskCategory | "Not assessed" = catKey;
    const cellKey = `${fromCat}->${toCat}`;
    const existingCell = migrationCellCounts.get(cellKey);
    if (existingCell) {
      existingCell.count += 1;
    } else {
      migrationCellCounts.set(cellKey, { from: fromCat, to: toCat, count: 1 });
    }

    if (fromCat !== "Not assessed" && toCat !== "Not assessed") {
      const fromRank = getCatRank(fromCat);
      const toRank = getCatRank(toCat);
      if (toRank < fromRank) upgrades += 1;
      else if (toRank > fromRank) downgrades += 1;
      else unchanged += 1;
    } else if (fromCat === toCat) {
      unchanged += 1;
    }
  }

  topRiskCandidates.sort(
    (a, b) =>
      b.outstandingBalance - a.outstandingBalance ||
      b.riskScore - a.riskScore ||
      a.borrowerId.localeCompare(b.borrowerId)
  );

  const exposureAtRiskPct =
    totalExposure > 0 ? roundTo((exposureAtRisk / totalExposure) * 100, 1) : 0;

  return {
    kpis: {
      totalBorrowers: assessed.length,
      totalExposure,
      exposureAtRisk,
      exposureAtRiskPct,
      openAlertsBySeverity,
      averageScore:
        scoredCount > 0 ? roundTo(scoredSum / scoredCount, 1) : null,
      notAssessedCount,
      notAssessedExposure,
      unassignedCount,
      lowConfidenceCount,
      asOfDateMin,
      asOfDateMax,
    },
    distribution: CATEGORY_ORDER.map((c) => distMap.get(c)!),
    dpdBuckets: DPD_BUCKETS.map((b) => dpdMap.get(b)!),
    drivers: indicatorMeta.map((m) => driverMap.get(m.key)!),
    migration: {
      previousMonthEnd: latestPrevMonthEnd,
      cells: Array.from(migrationCellCounts.values()),
      upgrades,
      downgrades,
      unchanged,
    },
    byProduct: PRODUCT_TYPES.map((p) => productMap.get(p)!),
    analystWorkload: [...Array.from(workloadMap.values()), unassignedRow],
    topExposureAtRisk: topRiskCandidates.slice(0, 10),
  };
}

export async function getPortfolioTrend(
  actor: Actor,
  months: number = RISK_CONFIG.TREND.defaultMonths
): Promise<PortfolioTrend> {
  requireRole(actor, ["ADMIN", "MANAGER"]);

  const clampedMonths = Math.min(
    RISK_CONFIG.TREND.maxMonths,
    Math.max(RISK_CONFIG.TREND.minMonths, Math.trunc(months))
  );

  const borrowerRows = await listAllBorrowersInternal();
  if (borrowerRows.length === 0) {
    return { points: [] };
  }

  const allTrendLists = await Promise.all(
    borrowerRows.map(async (row) => {
      const pts = await getReplayPointsForRecord(row.record, clampedMonths);
      return {
        outstandingBalance: row.record.loan.outstandingBalance,
        pts,
      };
    })
  );

  // Align by slot index (0 .. clampedMonths-1)
  const points: PortfolioTrendPoint[] = [];
  for (let i = 0; i < clampedMonths; i += 1) {
    const counts: Record<RiskCategory | "Not assessed", number> = {
      Critical: 0,
      "High Risk": 0,
      Watchlist: 0,
      Low: 0,
      "Not assessed": 0,
    };
    const exposures: Record<RiskCategory | "Not assessed", number> = {
      Critical: 0,
      "High Risk": 0,
      Watchlist: 0,
      Low: 0,
      "Not assessed": 0,
    };

    let exposureAtRisk = 0;
    let scoreSum = 0;
    let scoreCount = 0;
    let monthEnd = "";

    for (const item of allTrendLists) {
      const pt = item.pts[i];
      if (!pt) continue;
      if (!monthEnd || pt.asOfDate > monthEnd) {
        monthEnd = pt.asOfDate;
      }
      const key: RiskCategory | "Not assessed" = pt.category ?? "Not assessed";
      counts[key] += 1;
      exposures[key] += item.outstandingBalance;
      if (pt.category === "High Risk" || pt.category === "Critical") {
        exposureAtRisk += item.outstandingBalance;
      }
      if (pt.assessmentStatus === "scored" && pt.riskScore !== null) {
        scoreSum += pt.riskScore;
        scoreCount += 1;
      }
    }

    points.push({
      monthEnd,
      counts,
      exposures,
      exposureAtRisk,
      averageScore: scoreCount > 0 ? roundTo(scoreSum / scoreCount, 1) : null,
    });
  }

  return { points };
}
