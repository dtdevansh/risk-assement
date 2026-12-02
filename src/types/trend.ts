import type { IndicatorKey } from "./indicators";
import type { AssessmentStatus, Confidence, RiskCategory } from "./risk";

export interface TrendPoint {
  asOfDate: string;
  assessmentStatus: AssessmentStatus;
  riskScore: number | null;
  category: RiskCategory | null;
  confidence: Confidence;
  currentDpd: number | null;
  indicatorPoints: Record<IndicatorKey, number | null>;
  topReason: string | null;
  source?: "REPLAY" | "LIVE";
}

export interface TrendMigration {
  from: string;
  to: string;
  asOfDate: string;
}

export type TrendDirection =
  | "worsening"
  | "improving"
  | "stable"
  | "insufficient";

export interface RiskTrend {
  borrowerId: string;
  points: TrendPoint[];
  liveSnapshots?: TrendPoint[];
  migrations: TrendMigration[];
  direction: TrendDirection;
}
