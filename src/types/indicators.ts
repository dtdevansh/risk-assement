export type IndicatorKey =
  | "dpdLevel"
  | "dpdTrend"
  | "autoDebitFailures"
  | "partialOrMissedPayments"
  | "incomeDecline"
  | "utilizationRise"
  | "balanceDecline";

export type IndicatorStatus = "ok" | "not_applicable" | "insufficient_data";

export type Tier = "none" | "mild" | "moderate" | "severe";

export type SmaBucket =
  | "Standard"
  | "SMA-0"
  | "SMA-1"
  | "SMA-2"
  | "NPA"
  | "No payment data";

export interface IndicatorResult {
  key: IndicatorKey;
  label: string;
  status: IndicatorStatus;
  tier: Tier;
  points: number;
  maxPoints: number;
  metrics: Record<string, number | string | boolean | number[] | null>;
  thresholdApplied: string;
  dataGaps: string[];
}
