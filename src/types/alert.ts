import type { IndicatorKey } from "./indicators";
import type { Confidence, RiskCategory } from "./risk";

export type AlertSeverity = "low" | "medium" | "high" | "critical";

export interface AlertReason {
  indicator: IndicatorKey | "override";
  label: string;
  points: number;
  evidence: string;
}

export interface Alert {
  alertId: string;
  borrowerId: string;
  createdFor: string;
  category: RiskCategory;
  severity: AlertSeverity;
  riskScore: number;
  confidence: Confidence;
  keyReasons: AlertReason[];
  status: "open";
}

export interface AlertListItem extends Alert {
  borrowerName: string;
  productType: string;
  topReason: string | null;
  primaryAction: string | null;
  assignedAnalyst: { id: string; name: string } | null;
}
