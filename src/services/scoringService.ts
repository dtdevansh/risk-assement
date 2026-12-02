import "server-only";

import { RISK_CONFIG } from "./riskThresholds";
import { computeIndicators } from "./indicatorService";
import { computeDataHash } from "./helpers/hashHelpers";
import type { BorrowerRecord } from "@/types/borrower";
import type { IndicatorResult } from "@/types/indicators";
import type {
  AssessmentStatus,
  Confidence,
  ReviewFlag,
  RiskCategory,
} from "@/types/risk";

export interface ScoringResult {
  borrowerId: string;
  asOfDate: string;
  configVersion: string;
  assessmentStatus: AssessmentStatus;
  riskScore: number | null;
  scoreCategory: RiskCategory | null;
  category: RiskCategory | null;
  dataCompleteness: number;
  confidence: Confidence;
  appliedOverrides: string[];
  reviewFlags: ReviewFlag[];
  indicators: IndicatorResult[];
  topReasons: IndicatorResult[];
  dataGaps: string[];
  warnings: string[];
  dataHash: string;
  currentDpd: number | null;
  mandateRevoked90d: boolean;
  anyLookbackDpdPositive: boolean;
}

function getScoreCategory(score: number): RiskCategory {
  const band = RISK_CONFIG.CATEGORIES.find(
    (c) => score >= c.min && score <= c.max
  );
  return band?.category ?? "Critical";
}

function maxCategory(a: RiskCategory, b: RiskCategory): RiskCategory {
  return RISK_CONFIG.CATEGORY_RANK[a] >= RISK_CONFIG.CATEGORY_RANK[b] ? a : b;
}

export function scoreBorrowerRecord(record: BorrowerRecord): ScoringResult {
  const computed = computeIndicators(record);
  const { indicators, currentDpd, dueInstallmentCount, mandateRevoked90d } =
    computed;

  const okCount = indicators.filter((i) => i.status === "ok").length;
  const notApplicableCount = indicators.filter(
    (i) => i.status === "not_applicable"
  ).length;
  const applicableDenom = 7 - notApplicableCount;

  const dataCompleteness =
    applicableDenom > 0 ? Math.round((okCount / applicableDenom) * 100) : 0;

  const confidence: Confidence =
    okCount === 0
      ? "Low"
      : dataCompleteness >= RISK_CONFIG.CONFIDENCE.highMinPct
        ? "High"
        : dataCompleteness >= RISK_CONFIG.CONFIDENCE.mediumMinPct
          ? "Medium"
          : "Low";

  const dataGaps = Array.from(
    new Set([
      ...computed.recordGaps,
      ...indicators.flatMap((i) => i.dataGaps),
    ])
  );

  const dataHash = computeDataHash(record);

  // Case E1: No usable data at all
  if (okCount === 0) {
    return {
      borrowerId: record.borrowerId,
      asOfDate: record.asOfDate,
      configVersion: RISK_CONFIG.version,
      assessmentStatus: "not_assessed",
      riskScore: null,
      scoreCategory: null,
      category: null,
      dataCompleteness,
      confidence: "Low",
      appliedOverrides: [],
      reviewFlags: ["NO_DATA"],
      indicators,
      topReasons: [],
      dataGaps,
      warnings: computed.warnings,
      dataHash,
      currentDpd,
      mandateRevoked90d,
      anyLookbackDpdPositive: computed.anyLookbackDpdPositive,
    };
  }

  const rawSum = indicators.reduce((sum, i) => sum + i.points, 0);
  const riskScore = Math.min(100, rawSum);
  const scoreCategory = getScoreCategory(riskScore);

  const appliedOverrides: string[] = [];
  let finalCategory: RiskCategory = scoreCategory;

  if (currentDpd !== null && currentDpd > RISK_CONFIG.OVERRIDES.OVR_NPA.dpdGt) {
    appliedOverrides.push(RISK_CONFIG.OVERRIDES.OVR_NPA.id);
    finalCategory = maxCategory(
      finalCategory,
      RISK_CONFIG.OVERRIDES.OVR_NPA.minCategory
    );
  } else if (
    currentDpd !== null &&
    currentDpd >= RISK_CONFIG.OVERRIDES.OVR_SMA2.dpdGte
  ) {
    appliedOverrides.push(RISK_CONFIG.OVERRIDES.OVR_SMA2.id);
    finalCategory = maxCategory(
      finalCategory,
      RISK_CONFIG.OVERRIDES.OVR_SMA2.minCategory
    );
  }

  if (mandateRevoked90d && currentDpd !== null && currentDpd > 0) {
    appliedOverrides.push(RISK_CONFIG.OVERRIDES.OVR_MANDATE.id);
    finalCategory = maxCategory(
      finalCategory,
      RISK_CONFIG.OVERRIDES.OVR_MANDATE.minCategory
    );
  }

  const reviewFlags: ReviewFlag[] = [];
  if (dueInstallmentCount === 0) {
    reviewFlags.push("MISSING_PAYMENT_DATA");
  } else if (
    dueInstallmentCount >= 1 &&
    dueInstallmentCount < RISK_CONFIG.WINDOWS.minTrendInstallments
  ) {
    reviewFlags.push("INSUFFICIENT_HISTORY");
  }
  if (confidence === "Low") {
    reviewFlags.push("LOW_CONFIDENCE");
  }
  if (
    riskScore >= RISK_CONFIG.CONFLICTING_SIGNALS_MIN_SCORE &&
    currentDpd === 0
  ) {
    reviewFlags.push("CONFLICTING_SIGNALS");
  }
  if (appliedOverrides.length > 0) {
    reviewFlags.push("OVERRIDE_APPLIED");
  }

  const topReasons = indicators
    .map((ind, idx) => ({ ind, idx }))
    .filter((entry) => entry.ind.points > 0)
    .sort((a, b) => b.ind.points - a.ind.points || a.idx - b.idx)
    .slice(0, RISK_CONFIG.TOP_REASONS_LIMIT)
    .map((entry) => entry.ind);

  return {
    borrowerId: record.borrowerId,
    asOfDate: record.asOfDate,
    configVersion: RISK_CONFIG.version,
    assessmentStatus: "scored",
    riskScore,
    scoreCategory,
    category: finalCategory,
    dataCompleteness,
    confidence,
    appliedOverrides,
    reviewFlags,
    indicators,
    topReasons,
    dataGaps,
    warnings: computed.warnings,
    dataHash,
    currentDpd,
    mandateRevoked90d,
    anyLookbackDpdPositive: computed.anyLookbackDpdPositive,
  };
}
