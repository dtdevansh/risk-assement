import "server-only";

import { formatIndicatorEvidence } from "./helpers/formatHelpers";
import type { Alert, AlertReason, AlertSeverity } from "@/types/alert";
import type { ScoringResult } from "./scoringService";

function deriveSeverity(
  category: NonNullable<ScoringResult["category"]>,
  hasSevereIndicator: boolean
): AlertSeverity | null {
  if (category === "Critical") return "critical";
  if (category === "High Risk") return "high";
  if (category === "Watchlist") return "medium";
  if (category === "Low" && hasSevereIndicator) return "low";
  return null;
}

export function buildAlert(scoring: ScoringResult): Alert | null {
  if (
    scoring.assessmentStatus !== "scored" ||
    scoring.category === null ||
    scoring.riskScore === null
  ) {
    return null;
  }

  const hasSevereIndicator = scoring.indicators.some(
    (i) => i.tier === "severe"
  );
  const severity = deriveSeverity(scoring.category, hasSevereIndicator);
  if (!severity) {
    return null;
  }

  const keyReasons: AlertReason[] = scoring.topReasons.map((ind) => ({
    indicator: ind.key,
    label: ind.label,
    points: ind.points,
    evidence: formatIndicatorEvidence(ind),
  }));

  if (scoring.appliedOverrides.length > 0) {
    keyReasons.push({
      indicator: "override",
      label: "Policy override applied",
      points: 0,
      evidence: `Minimum category raised via ${scoring.appliedOverrides.join(", ")}.`,
    });
  }

  return {
    alertId: `ALT-${scoring.borrowerId}-${scoring.asOfDate}`,
    borrowerId: scoring.borrowerId,
    createdFor: scoring.asOfDate,
    category: scoring.category,
    severity,
    riskScore: scoring.riskScore,
    confidence: scoring.confidence,
    keyReasons,
    status: "open",
  };
}
