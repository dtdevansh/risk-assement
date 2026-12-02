import "server-only";

import type { ActionType } from "@/types/recommendation";
import type { RiskCategory } from "@/types/risk";

export const RISK_CONFIG = Object.freeze({
  version: "2.0.0",
  WINDOWS: Object.freeze({
    installmentLookback: 6,
    recentMonths: 3,
    priorMonths: 3,
    minUsableMonthsInWindow: 2,
    autoDebitDays: 90,
    minTrendInstallments: 3,
    minUtilizationSnapshots: 4,
    prepaymentMaxDays: 60,
  }),
  MAX_POINTS: Object.freeze({
    dpdLevel: 20,
    dpdTrend: 10,
    autoDebitFailures: 15,
    partialOrMissedPayments: 15,
    incomeDecline: 15,
    utilizationRise: 15,
    balanceDecline: 10,
  }),
  DPD_LEVEL_TIERS: Object.freeze([
    { maxDpd: 0, points: 0, tier: "none", label: "currentDpd 0 → 0 pts" },
    { maxDpd: 15, points: 5, tier: "mild", label: "currentDpd 1–15 → 5 pts" },
    { maxDpd: 30, points: 10, tier: "moderate", label: "currentDpd 16–30 → 10 pts" },
    { maxDpd: 60, points: 15, tier: "severe", label: "currentDpd 31–60 → 15 pts" },
    { maxDpd: Infinity, points: 20, tier: "severe", label: "currentDpd ≥ 61 → 20 pts" },
  ] as const),
  DPD_TREND_TIERS: Object.freeze([
    { maxSlope: 0, points: 0, tier: "none", label: "slope ≤ 0 → 0 pts" },
    { maxSlope: 3, points: 3, tier: "mild", label: "slope (0, 3] → 3 pts" },
    { maxSlope: 7, points: 6, tier: "moderate", label: "slope (3, 7] → 6 pts" },
    { maxSlope: Infinity, points: 10, tier: "severe", label: "slope > 7 or consecutiveIncreases ≥ 3 → 10 pts" },
  ] as const),
  DPD_TREND_CONSECUTIVE_SEVERE: 3,
  AUTO_DEBIT_TIERS: Object.freeze([
    { maxFailed: 0, points: 0, tier: "none", label: "0 failed auto-debits → 0 pts" },
    { maxFailed: 1, points: 5, tier: "mild", label: "1 failed auto-debit → 5 pts" },
    { maxFailed: 2, points: 10, tier: "moderate", label: "2 failed auto-debits → 10 pts" },
    { maxFailed: Infinity, points: 15, tier: "severe", label: "≥ 3 failed auto-debits or mandate revoked → 15 pts" },
  ] as const),
  PARTIAL_MISSED: Object.freeze({
    partialWeight: 3,
    missedWeight: 6,
    maxPoints: 15,
    mildMax: 5,
    moderateMax: 11,
  }),
  INCOME_DECLINE_TIERS: Object.freeze([
    { ltPct: 10, points: 0, tier: "none", label: "income decline < 10% → 0 pts" },
    { ltPct: 25, points: 5, tier: "mild", label: "income decline 10–<25% → 5 pts" },
    { ltPct: 40, points: 10, tier: "moderate", label: "income decline 25–<40% → 10 pts" },
    { ltPct: Infinity, points: 15, tier: "severe", label: "income decline ≥ 40% or latest income 0 → 15 pts" },
  ] as const),
  UTILIZATION_LEVEL_TIERS: Object.freeze([
    { ltPct: 50, points: 0, label: "utilization < 50% → 0 pts" },
    { ltPct: 75, points: 4, label: "utilization 50–<75% → 4 pts" },
    { ltPct: 90, points: 7, label: "utilization 75–<90% → 7 pts" },
    { ltPct: Infinity, points: 10, label: "utilization ≥ 90% → 10 pts" },
  ] as const),
  UTILIZATION_DELTA_TIERS: Object.freeze([
    { ltDelta: 10, points: 0, label: "deltaPp < 10 → +0 pts" },
    { ltDelta: 20, points: 3, label: "deltaPp 10–<20 → +3 pts" },
    { ltDelta: Infinity, points: 5, label: "deltaPp ≥ 20 → +5 pts" },
  ] as const),
  UTILIZATION_TIER_CUTOFFS: Object.freeze({
    mildMax: 5,
    moderateMax: 10,
  }),
  BALANCE_DECLINE_TIERS: Object.freeze([
    { ltPct: 15, points: 0, tier: "none", label: "balance decline < 15% → 0 pts" },
    { ltPct: 30, points: 4, tier: "mild", label: "balance decline 15–<30% → 4 pts" },
    { ltPct: 50, points: 7, tier: "moderate", label: "balance decline 30–<50% → 7 pts" },
    { ltPct: Infinity, points: 10, tier: "severe", label: "balance decline ≥ 50% → 10 pts" },
  ] as const),
  BALANCE_BELOW_EMI_FLOOR: 7,
  CATEGORIES: Object.freeze([
    { category: "Low" as RiskCategory, min: 0, max: 24 },
    { category: "Watchlist" as RiskCategory, min: 25, max: 49 },
    { category: "High Risk" as RiskCategory, min: 50, max: 74 },
    { category: "Critical" as RiskCategory, min: 75, max: 100 },
  ] as const),
  CATEGORY_RANK: Object.freeze({
    Critical: 4,
    "High Risk": 3,
    Watchlist: 2,
    Low: 1,
  } as const),
  OVERRIDES: Object.freeze({
    OVR_NPA: Object.freeze({ id: "OVR_NPA", dpdGt: 90, minCategory: "Critical" as RiskCategory }),
    OVR_SMA2: Object.freeze({ id: "OVR_SMA2", dpdGte: 61, minCategory: "High Risk" as RiskCategory }),
    OVR_MANDATE: Object.freeze({ id: "OVR_MANDATE", minCategory: "High Risk" as RiskCategory }),
  }),
  CONFIDENCE: Object.freeze({
    highMinPct: 85,
    mediumMinPct: 60,
  }),
  ACTION_RANK: Object.freeze({
    RESTRUCTURING_REVIEW: 1,
    PROACTIVE_CALL: 2,
    PAYMENT_PLAN_OFFER: 3,
    MANUAL_ANALYST_REVIEW: 4,
    SOFT_REMINDER: 5,
  } as Record<ActionType, number>),
  SIMULATION: Object.freeze({
    maxScenarios: 3,
    defaultEvaluateAfterDays: 30,
    minEvaluateAfterDays: 1,
    maxEvaluateAfterDays: 90,
    maxMissedCount: 3,
    minPartialPaidPct: 1,
    maxPartialPaidPct: 99,
    minIncomePctChange: -100,
    maxIncomePctChange: 100,
    minUtilizationPct: 0,
    maxUtilizationPct: 150,
  }),
  TREND: Object.freeze({
    defaultMonths: 6,
    minMonths: 3,
    maxMonths: 12,
    directionDeltaThreshold: 10,
  }),
  INGESTION: Object.freeze({
    maxRecordsPerRequest: 500,
  }),
  TOP_REASONS_LIMIT: 3,
  CONFLICTING_SIGNALS_MIN_SCORE: 50,
});
