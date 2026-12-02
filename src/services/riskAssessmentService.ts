import "server-only";

import { prisma } from "./db";
import { RISK_CONFIG } from "./riskThresholds";
import {
  assertBorrowerAccess,
  requireRole,
} from "./authorizationService";
import {
  getBorrowerByIdInternal,
  getScopedBorrowerById,
  listScopedBorrowers,
} from "./borrowerRepository";
import { scoreBorrowerRecord } from "./scoringService";
import { buildAlert } from "./alertService";
import { buildRecommendations } from "./recommendationService";
import { NotFoundError } from "./helpers/apiResponseHelpers";
import type { Actor } from "@/types/auth";
import type { AlertListItem, AlertSeverity } from "@/types/alert";
import type { BorrowerRecord } from "@/types/borrower";
import type { IndicatorKey } from "@/types/indicators";
import type {
  BorrowerDetailResponse,
  BorrowerListItem,
  Confidence,
  RiskAssessment,
  RiskCategory,
} from "@/types/risk";

const assessmentCache = new Map<string, RiskAssessment>();

export function invalidateBorrowerCaches(borrowerIds: string[]): void {
  for (const id of borrowerIds) {
    assessmentCache.delete(id);
  }
}

export function evaluateRecordInMemory(
  record: BorrowerRecord
): RiskAssessment {
  const scoring = scoreBorrowerRecord(record);
  const alert = buildAlert(scoring);
  const recommendations = buildRecommendations(scoring);

  return {
    borrowerId: scoring.borrowerId,
    asOfDate: scoring.asOfDate,
    configVersion: scoring.configVersion,
    assessmentStatus: scoring.assessmentStatus,
    riskScore: scoring.riskScore,
    scoreCategory: scoring.scoreCategory,
    category: scoring.category,
    dataCompleteness: scoring.dataCompleteness,
    confidence: scoring.confidence,
    appliedOverrides: scoring.appliedOverrides,
    reviewFlags: scoring.reviewFlags,
    indicators: scoring.indicators,
    topReasons: scoring.topReasons,
    dataGaps: scoring.dataGaps,
    warnings: scoring.warnings,
    alert,
    recommendations,
    dataHash: scoring.dataHash,
  };
}

export async function recordLiveSnapshot(
  assessment: RiskAssessment
): Promise<void> {
  const indicatorPoints: Record<IndicatorKey, number | null> = {
    dpdLevel: null,
    dpdTrend: null,
    autoDebitFailures: null,
    partialOrMissedPayments: null,
    incomeDecline: null,
    utilizationRise: null,
    balanceDecline: null,
  };
  for (const ind of assessment.indicators) {
    indicatorPoints[ind.key] = ind.status === "ok" ? ind.points : null;
  }

  const topReasonKey = assessment.topReasons[0]?.key ?? null;

  await prisma.borrowerProfile.update({
    where: { borrowerId: assessment.borrowerId },
    data: { dataHash: assessment.dataHash },
  });

  await prisma.riskSnapshot.upsert({
    where: {
      borrowerId_asOfDate_source_configVersion_dataHash: {
        borrowerId: assessment.borrowerId,
        asOfDate: assessment.asOfDate,
        source: "LIVE",
        configVersion: assessment.configVersion,
        dataHash: assessment.dataHash,
      },
    },
    update: {},
    create: {
      borrowerId: assessment.borrowerId,
      asOfDate: assessment.asOfDate,
      source: "LIVE",
      configVersion: assessment.configVersion,
      dataHash: assessment.dataHash,
      assessmentStatus: assessment.assessmentStatus,
      riskScore: assessment.riskScore,
      category: assessment.category,
      confidence: assessment.confidence,
      indicatorPointsJson: JSON.stringify(indicatorPoints),
      topReasonKey,
    },
  });
}

export async function computeAndPersistLiveAssessment(
  record: BorrowerRecord
): Promise<RiskAssessment> {
  const assessment = evaluateRecordInMemory(record);
  await recordLiveSnapshot(assessment);
  assessmentCache.set(record.borrowerId, assessment);
  return assessment;
}

export async function getAssessmentForRecord(
  record: BorrowerRecord,
  storedDataHash: string | null
): Promise<RiskAssessment> {
  const cached = assessmentCache.get(record.borrowerId);
  if (
    cached &&
    cached.configVersion === RISK_CONFIG.version &&
    storedDataHash === cached.dataHash
  ) {
    return cached;
  }
  return computeAndPersistLiveAssessment(record);
}

export async function getAssessmentInternal(
  borrowerId: string
): Promise<{
  record: BorrowerRecord;
  assignedAnalyst: { id: string; name: string } | null;
  assessment: RiskAssessment;
}> {
  const row = await getBorrowerByIdInternal(borrowerId);
  if (!row) {
    throw new NotFoundError(`Borrower ${borrowerId} not found.`);
  }
  const assessment = await getAssessmentForRecord(
    row.record,
    row.storedDataHash
  );
  return {
    record: row.record,
    assignedAnalyst: row.assignedAnalyst,
    assessment,
  };
}

export function sortRankCategory(category: RiskCategory | null): number {
  if (category === null) return 0;
  return RISK_CONFIG.CATEGORY_RANK[category];
}

export function compareAssessments(
  a: { assessment: RiskAssessment; borrowerId: string },
  b: { assessment: RiskAssessment; borrowerId: string }
): number {
  const rankDiff =
    sortRankCategory(b.assessment.category) -
    sortRankCategory(a.assessment.category);
  if (rankDiff !== 0) return rankDiff;

  const scoreA = a.assessment.riskScore ?? -1;
  const scoreB = b.assessment.riskScore ?? -1;
  if (scoreB !== scoreA) return scoreB - scoreA;

  const dpdA =
    (a.assessment.indicators.find((i) => i.key === "dpdLevel")?.metrics
      .currentDpd as number | null) ?? -1;
  const dpdB =
    (b.assessment.indicators.find((i) => i.key === "dpdLevel")?.metrics
      .currentDpd as number | null) ?? -1;
  if (dpdB !== dpdA) return dpdB - dpdA;

  return a.borrowerId.localeCompare(b.borrowerId);
}

export interface BorrowerListQuery {
  category?: string;
  confidence?: string;
  assigned?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface BorrowerListResult {
  items: BorrowerListItem[];
  total: number;
  page: number;
  pageSize: number;
  summary: {
    totalBorrowers: number;
    totalExposure: number;
    byCategory: Record<RiskCategory | "Not assessed", number>;
    exposureByCategory: Record<RiskCategory | "Not assessed", number>;
  };
}

export async function listBorrowersForActor(
  actor: Actor,
  query: BorrowerListQuery
): Promise<BorrowerListResult> {
  requireRole(actor, ["ADMIN", "MANAGER", "ANALYST"]);

  const extraWhere: {
    assignedAnalystId?: string | null;
  } = {};

  if (query.assigned && (actor.role === "ADMIN" || actor.role === "MANAGER")) {
    if (query.assigned === "none") {
      extraWhere.assignedAnalystId = null;
    } else if (query.assigned === "me") {
      extraWhere.assignedAnalystId = actor.id;
    } else {
      extraWhere.assignedAnalystId = query.assigned;
    }
  }

  const scopedRows = await listScopedBorrowers(actor, extraWhere);
  const assessed = await Promise.all(
    scopedRows.map(async (row) => {
      const assessment = await getAssessmentForRecord(
        row.record,
        row.storedDataHash
      );
      return { row, assessment };
    })
  );

  // Scoped summary before category/confidence/search filters
  const byCategory: Record<RiskCategory | "Not assessed", number> = {
    Critical: 0,
    "High Risk": 0,
    Watchlist: 0,
    Low: 0,
    "Not assessed": 0,
  };
  const exposureByCategory: Record<RiskCategory | "Not assessed", number> = {
    Critical: 0,
    "High Risk": 0,
    Watchlist: 0,
    Low: 0,
    "Not assessed": 0,
  };
  let totalExposure = 0;

  for (const { row, assessment } of assessed) {
    const key: RiskCategory | "Not assessed" =
      assessment.category ?? "Not assessed";
    byCategory[key] += 1;
    exposureByCategory[key] += row.record.loan.outstandingBalance;
    totalExposure += row.record.loan.outstandingBalance;
  }

  let filtered = assessed;

  if (query.category && query.category.trim()) {
    const allowed = new Set(
      query.category
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    );
    filtered = filtered.filter(({ assessment }) => {
      if (assessment.category === null) {
        return allowed.has("NotAssessed") || allowed.has("Not assessed");
      }
      return allowed.has(assessment.category);
    });
  }

  if (query.confidence && query.confidence.trim()) {
    const conf = query.confidence.trim() as Confidence;
    filtered = filtered.filter(
      ({ assessment }) => assessment.confidence === conf
    );
  }

  if (query.search && query.search.trim()) {
    const q = query.search.trim().toLowerCase();
    filtered = filtered.filter(
      ({ row }) =>
        row.record.borrowerId.toLowerCase().includes(q) ||
        row.record.displayName.toLowerCase().includes(q) ||
        row.record.loan.loanId.toLowerCase().includes(q)
    );
  }

  filtered.sort((a, b) =>
    compareAssessments(
      { assessment: a.assessment, borrowerId: a.row.record.borrowerId },
      { assessment: b.assessment, borrowerId: b.row.record.borrowerId }
    )
  );

  const page = Math.max(1, query.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, query.pageSize ?? 50));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const items: BorrowerListItem[] = paged.map(({ row, assessment }) => {
    const dpdInd = assessment.indicators.find((i) => i.key === "dpdLevel");
    const currentDpd =
      (dpdInd?.metrics.currentDpd as number | null | undefined) ?? null;

    return {
      borrowerId: row.record.borrowerId,
      name: row.record.displayName,
      productType: row.record.loan.productType,
      outstandingBalance: row.record.loan.outstandingBalance,
      emiAmount: row.record.loan.emiAmount,
      currentDpd,
      assessmentStatus: assessment.assessmentStatus,
      riskScore: assessment.riskScore,
      category: assessment.category,
      confidence: assessment.confidence,
      alertSeverity: assessment.alert?.severity ?? null,
      topReason: assessment.topReasons[0]?.label ?? null,
      primaryAction: assessment.recommendations[0]?.action ?? null,
      reviewFlags: assessment.reviewFlags,
      assignedAnalyst: row.assignedAnalyst,
    };
  });

  return {
    items,
    total: filtered.length,
    page,
    pageSize,
    summary: {
      totalBorrowers: assessed.length,
      totalExposure,
      byCategory,
      exposureByCategory,
    },
  };
}

export async function getBorrowerDetailForActor(
  actor: Actor,
  borrowerId: string
): Promise<BorrowerDetailResponse> {
  requireRole(actor, ["ADMIN", "MANAGER", "ANALYST"]);
  await assertBorrowerAccess(actor, borrowerId, "STAFF_READ");

  const row = await getScopedBorrowerById(actor, borrowerId);
  if (!row) {
    throw new NotFoundError(`No record for ${borrowerId} is available to you.`);
  }

  const assessment = await getAssessmentForRecord(
    row.record,
    row.storedDataHash
  );

  return {
    borrower: {
      borrowerId: row.record.borrowerId,
      displayName: row.record.displayName,
      asOfDate: row.record.asOfDate,
      ...(row.record.declaredMonthlyIncome !== undefined
        ? { declaredMonthlyIncome: row.record.declaredMonthlyIncome }
        : {}),
      loan: row.record.loan,
      transactionCount: row.record.transactions.length,
      installmentCount: row.record.repaymentSchedule.length,
    },
    assignedAnalyst: row.assignedAnalyst,
    assessment,
  };
}

const SEVERITY_RANK: Record<AlertSeverity, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

export async function listAlertsForActor(
  actor: Actor,
  severityFilter?: string
): Promise<{ items: AlertListItem[] }> {
  requireRole(actor, ["ADMIN", "MANAGER", "ANALYST"]);

  const scopedRows = await listScopedBorrowers(actor);
  const items: AlertListItem[] = [];

  for (const row of scopedRows) {
    const assessment = await getAssessmentForRecord(
      row.record,
      row.storedDataHash
    );
    if (!assessment.alert) {
      continue;
    }
    if (
      severityFilter &&
      severityFilter.trim() &&
      assessment.alert.severity !== severityFilter.trim().toLowerCase()
    ) {
      continue;
    }

    items.push({
      ...assessment.alert,
      borrowerName: row.record.displayName,
      productType: row.record.loan.productType,
      topReason: assessment.topReasons[0]?.label ?? null,
      primaryAction: assessment.recommendations[0]?.action ?? null,
      assignedAnalyst: row.assignedAnalyst,
    });
  }

  items.sort(
    (a, b) =>
      SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity] ||
      b.riskScore - a.riskScore ||
      a.borrowerId.localeCompare(b.borrowerId)
  );

  return { items };
}
