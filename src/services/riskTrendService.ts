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
} from "./borrowerRepository";
import { evaluateRecordInMemory } from "./riskAssessmentService";
import { buildPointInTimeRecord } from "./helpers/pointInTimeHelpers";
import { getReplayDates } from "./helpers/dateHelpers";
import { computeDataHash } from "./helpers/hashHelpers";
import { NotFoundError } from "./helpers/apiResponseHelpers";
import type { Actor } from "@/types/auth";
import type { BorrowerRecord } from "@/types/borrower";
import type { IndicatorKey } from "@/types/indicators";
import type {
  AssessmentStatus,
  Confidence,
  RiskCategory,
} from "@/types/risk";
import type {
  RiskTrend,
  TrendDirection,
  TrendMigration,
  TrendPoint,
} from "@/types/trend";

const EMPTY_INDICATOR_POINTS: Record<IndicatorKey, number | null> = {
  dpdLevel: null,
  dpdTrend: null,
  autoDebitFailures: null,
  partialOrMissedPayments: null,
  incomeDecline: null,
  utilizationRise: null,
  balanceDecline: null,
};

export async function getReplayPointsForRecord(
  record: BorrowerRecord,
  months: number
): Promise<TrendPoint[]> {
  const clampedMonths = Math.min(
    RISK_CONFIG.TREND.maxMonths,
    Math.max(RISK_CONFIG.TREND.minMonths, Math.trunc(months))
  );
  const replayDates = getReplayDates(record.asOfDate, clampedMonths);
  const parentDataHash = computeDataHash(record);

  const cachedRows = await prisma.riskSnapshot.findMany({
    where: {
      borrowerId: record.borrowerId,
      source: "REPLAY",
      configVersion: RISK_CONFIG.version,
      dataHash: parentDataHash,
      asOfDate: { in: replayDates },
    },
  });

  const cachedByDate = new Map(cachedRows.map((r) => [r.asOfDate, r]));
  const points: TrendPoint[] = [];

  for (const targetDate of replayDates) {
    const pitRecord = buildPointInTimeRecord(record, targetDate);
    const existing = cachedByDate.get(targetDate);

    if (existing) {
      const pitAssessment = evaluateRecordInMemory(pitRecord);
      const dpdInd = pitAssessment.indicators.find((i) => i.key === "dpdLevel");
      const currentDpd =
        (dpdInd?.metrics.currentDpd as number | null | undefined) ?? null;

      const indicatorPoints = JSON.parse(
        existing.indicatorPointsJson
      ) as Record<IndicatorKey, number | null>;

      const topReasonLabel = existing.topReasonKey
        ? (pitAssessment.indicators.find(
            (i) => i.key === existing.topReasonKey
          )?.label ?? existing.topReasonKey)
        : null;

      points.push({
        asOfDate: existing.asOfDate,
        assessmentStatus: existing.assessmentStatus as AssessmentStatus,
        riskScore: existing.riskScore,
        category: (existing.category as RiskCategory | null) ?? null,
        confidence: existing.confidence as Confidence,
        currentDpd,
        indicatorPoints,
        topReason: topReasonLabel,
        source: "REPLAY",
      });
      continue;
    }

    const pitAssessment = evaluateRecordInMemory(pitRecord);
    const indicatorPoints: Record<IndicatorKey, number | null> = {
      ...EMPTY_INDICATOR_POINTS,
    };
    for (const ind of pitAssessment.indicators) {
      indicatorPoints[ind.key] = ind.status === "ok" ? ind.points : null;
    }

    const dpdInd = pitAssessment.indicators.find((i) => i.key === "dpdLevel");
    const currentDpd =
      (dpdInd?.metrics.currentDpd as number | null | undefined) ?? null;
    const topReasonKey = pitAssessment.topReasons[0]?.key ?? null;

    await prisma.riskSnapshot.upsert({
      where: {
        borrowerId_asOfDate_source_configVersion_dataHash: {
          borrowerId: record.borrowerId,
          asOfDate: targetDate,
          source: "REPLAY",
          configVersion: RISK_CONFIG.version,
          dataHash: parentDataHash,
        },
      },
      update: {},
      create: {
        borrowerId: record.borrowerId,
        asOfDate: targetDate,
        source: "REPLAY",
        configVersion: RISK_CONFIG.version,
        dataHash: parentDataHash,
        assessmentStatus: pitAssessment.assessmentStatus,
        riskScore: pitAssessment.riskScore,
        category: pitAssessment.category,
        confidence: pitAssessment.confidence,
        indicatorPointsJson: JSON.stringify(indicatorPoints),
        topReasonKey,
      },
    });

    points.push({
      asOfDate: targetDate,
      assessmentStatus: pitAssessment.assessmentStatus,
      riskScore: pitAssessment.riskScore,
      category: pitAssessment.category,
      confidence: pitAssessment.confidence,
      currentDpd,
      indicatorPoints,
      topReason: pitAssessment.topReasons[0]?.label ?? null,
      source: "REPLAY",
    });
  }

  return points;
}

export async function computeRiskTrendInternal(
  borrowerId: string,
  months: number = RISK_CONFIG.TREND.defaultMonths
): Promise<RiskTrend> {
  const row = await getBorrowerByIdInternal(borrowerId);
  if (!row) {
    throw new NotFoundError(`Borrower ${borrowerId} not found.`);
  }

  const points = await getReplayPointsForRecord(row.record, months);

  const liveRows = await prisma.riskSnapshot.findMany({
    where: { borrowerId, source: "LIVE" },
    orderBy: { asOfDate: "asc" },
  });

  const liveSnapshots: TrendPoint[] = liveRows.map((r) => ({
    asOfDate: r.asOfDate,
    assessmentStatus: r.assessmentStatus as AssessmentStatus,
    riskScore: r.riskScore,
    category: (r.category as RiskCategory | null) ?? null,
    confidence: r.confidence as Confidence,
    currentDpd: null,
    indicatorPoints: JSON.parse(r.indicatorPointsJson) as Record<
      IndicatorKey,
      number | null
    >,
    topReason: r.topReasonKey,
    source: "LIVE",
  }));

  const migrations: TrendMigration[] = [];
  let prevCat: string | null = null;
  for (const pt of points) {
    const label = pt.category ?? "Not assessed";
    if (prevCat !== null && prevCat !== label) {
      migrations.push({
        from: prevCat,
        to: label,
        asOfDate: pt.asOfDate,
      });
    }
    prevCat = label;
  }

  const scoredPoints = points.filter(
    (p) => p.assessmentStatus === "scored" && p.riskScore !== null
  );
  let direction: TrendDirection = "insufficient";
  if (scoredPoints.length >= 2) {
    const first = scoredPoints[0].riskScore!;
    const last = scoredPoints[scoredPoints.length - 1].riskScore!;
    const delta = last - first;
    if (delta >= RISK_CONFIG.TREND.directionDeltaThreshold) {
      direction = "worsening";
    } else if (delta <= -RISK_CONFIG.TREND.directionDeltaThreshold) {
      direction = "improving";
    } else {
      direction = "stable";
    }
  }

  return {
    borrowerId,
    points,
    liveSnapshots,
    migrations,
    direction,
  };
}

export async function getRiskTrendForActor(
  actor: Actor,
  borrowerId: string,
  months: number = RISK_CONFIG.TREND.defaultMonths
): Promise<RiskTrend> {
  requireRole(actor, ["ADMIN", "MANAGER", "ANALYST"]);
  await assertBorrowerAccess(actor, borrowerId, "STAFF_READ");

  const row = await getScopedBorrowerById(actor, borrowerId);
  if (!row) {
    throw new NotFoundError(`No record for ${borrowerId} is available to you.`);
  }

  return computeRiskTrendInternal(borrowerId, months);
}
