import "server-only";

import { RISK_CONFIG } from "./riskThresholds";
import type { ScoringResult } from "./scoringService";
import type { ActionType, Recommendation } from "@/types/recommendation";

const ACTION_LABELS: Record<ActionType, string> = {
  RESTRUCTURING_REVIEW: "Restructuring Review",
  PROACTIVE_CALL: "Proactive Call",
  PAYMENT_PLAN_OFFER: "Payment Plan Offer",
  MANUAL_ANALYST_REVIEW: "Manual Analyst Review",
  SOFT_REMINDER: "Soft Reminder",
};

interface CandidateRule {
  ruleId: string;
  action: ActionType;
  priority: 1 | 2 | 3;
  rationale: string;
}

export function buildRecommendations(
  scoring: ScoringResult
): Recommendation[] {
  // E1: not assessed -> only MANUAL_ANALYST_REVIEW
  if (scoring.assessmentStatus === "not_assessed" || scoring.category === null) {
    return [
      {
        action: "MANUAL_ANALYST_REVIEW",
        label: ACTION_LABELS.MANUAL_ANALYST_REVIEW,
        priority: 1,
        rationale:
          "Insufficient data to compute an automated risk assessment; manual analyst review required.",
        triggeredBy: ["R_NO_DATA"],
      },
    ];
  }

  const candidates: CandidateRule[] = [];
  const incomeInd = scoring.indicators.find((i) => i.key === "incomeDecline");
  const partialInd = scoring.indicators.find(
    (i) => i.key === "partialOrMissedPayments"
  );
  const incomeModOrSev =
    incomeInd?.tier === "moderate" || incomeInd?.tier === "severe";

  // R_LOW_NUDGE
  if (scoring.category === "Low" && scoring.anyLookbackDpdPositive) {
    candidates.push({
      ruleId: "R_LOW_NUDGE",
      action: "SOFT_REMINDER",
      priority: 3,
      rationale:
        "Recent lookback installment had delayed payment; send a preventive reminder.",
    });
  }

  // R_WATCH_REMIND & R_WATCH_INCOME
  if (scoring.category === "Watchlist") {
    candidates.push({
      ruleId: "R_WATCH_REMIND",
      action: "SOFT_REMINDER",
      priority: 2,
      rationale: "Account is on Watchlist; send an early payment reminder.",
    });
    if (incomeModOrSev) {
      candidates.push({
        ruleId: "R_WATCH_INCOME",
        action: "PAYMENT_PLAN_OFFER",
        priority: 2,
        rationale:
          "Watchlist account shows moderate or severe income decline; offer flexible payment terms.",
      });
    }
  }

  // R_HIGH_CALL & R_HIGH_PLAN
  if (scoring.category === "High Risk") {
    candidates.push({
      ruleId: "R_HIGH_CALL",
      action: "PROACTIVE_CALL",
      priority: 1,
      rationale:
        "High Risk account requires direct analyst outreach to address emerging stress.",
    });
    if ((partialInd?.points ?? 0) >= 3 || incomeModOrSev) {
      candidates.push({
        ruleId: "R_HIGH_PLAN",
        action: "PAYMENT_PLAN_OFFER",
        priority: 2,
        rationale:
          "High Risk account has partial/missed payments or income decline; prepare a structured payment plan.",
      });
    }
  }

  // R_MANDATE
  if (scoring.mandateRevoked90d) {
    candidates.push({
      ruleId: "R_MANDATE",
      action: "PROACTIVE_CALL",
      priority: 1,
      rationale:
        "Auto-debit mandate was revoked; contact borrower promptly to re-register mandate.",
    });
  }

  // R_CRIT_*
  if (scoring.category === "Critical") {
    candidates.push({
      ruleId: "R_CRIT_RESTRUCTURE",
      action: "RESTRUCTURING_REVIEW",
      priority: 1,
      rationale:
        "Critical risk account requires formal loan restructuring evaluation.",
    });
    candidates.push({
      ruleId: "R_CRIT_CALL",
      action: "PROACTIVE_CALL",
      priority: 1,
      rationale:
        "Critical risk account requires immediate proactive outreach.",
    });
    candidates.push({
      ruleId: "R_CRIT_REVIEW",
      action: "MANUAL_ANALYST_REVIEW",
      priority: 2,
      rationale:
        "Critical risk account requires comprehensive manual analyst case review.",
    });
  }

  // R_FLAG_REVIEW: any review flag except NO_DATA
  const nonNoDataFlags = scoring.reviewFlags.filter((f) => f !== "NO_DATA");
  if (nonNoDataFlags.length > 0) {
    candidates.push({
      ruleId: "R_FLAG_REVIEW",
      action: "MANUAL_ANALYST_REVIEW",
      priority: 1,
      rationale: `Manual analyst review triggered by flag(s): ${nonNoDataFlags.join(", ")}.`,
    });
  }

  // Deduplicate by action (keep best priority, merge triggeredBy)
  const deduped = new Map<ActionType, Recommendation>();
  for (const c of candidates) {
    const existing = deduped.get(c.action);
    if (!existing) {
      deduped.set(c.action, {
        action: c.action,
        label: ACTION_LABELS[c.action],
        priority: c.priority,
        rationale: c.rationale,
        triggeredBy: [c.ruleId],
      });
    } else {
      existing.triggeredBy.push(c.ruleId);
      if (c.priority < existing.priority) {
        existing.priority = c.priority;
        existing.rationale = c.rationale;
      }
    }
  }

  return Array.from(deduped.values()).sort(
    (a, b) =>
      a.priority - b.priority ||
      RISK_CONFIG.ACTION_RANK[a.action] - RISK_CONFIG.ACTION_RANK[b.action]
  );
}
