import type { AiResponse, SimulationNarrativeContent } from "./ai";
import type { IndicatorKey } from "./indicators";
import type { ActionType, Recommendation } from "./recommendation";
import type { Confidence, RiskCategory } from "./risk";

export type Scenario =
  | { type: "MISS_NEXT_EMI"; count: number }
  | { type: "PARTIAL_NEXT_EMI"; paidPct: number }
  | { type: "INCOME_CHANGE"; pctChange: number }
  | { type: "UTILIZATION_CHANGE"; utilizationPct: number }
  | { type: "CLEAR_OVERDUE" };

export interface SimulationRequest {
  scenarios: Scenario[];
  evaluateAfterDays?: number;
}

export interface AssessmentSummary {
  asOfDate: string;
  riskScore: number | null;
  category: RiskCategory | null;
  confidence: Confidence;
  currentDpd: number | null;
  topReasons: { key: IndicatorKey; label: string; points: number }[];
  primaryAction: ActionType | null;
}

export interface IndicatorDelta {
  key: IndicatorKey;
  label: string;
  baselinePoints: number;
  simulatedPoints: number;
  delta: number;
}

export interface SimulationResult {
  hypothetical: true;
  borrowerId: string;
  scenarios: Scenario[];
  baseline: AssessmentSummary;
  simulated: AssessmentSummary;
  simAsOfDate: string;
  categoryChange: "worse" | "better" | "same";
  indicatorDeltas: IndicatorDelta[];
  newRecommendations: Recommendation[];
  assumptionsApplied: string[];
  narrative: AiResponse<SimulationNarrativeContent>;
}
