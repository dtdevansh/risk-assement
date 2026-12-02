import type { AlertSeverity } from "./alert";
import type { IndicatorKey } from "./indicators";
import type { ProductType } from "./borrower";
import type { RiskCategory } from "./risk";

export interface PortfolioCategoryBucket {
  category: RiskCategory | "Not assessed";
  count: number;
  exposure: number;
}

export interface PortfolioDpdBucket {
  bucket: "Standard" | "SMA-0" | "SMA-1" | "SMA-2" | "NPA" | "No payment data";
  count: number;
  exposure: number;
}

export interface PortfolioDriverStat {
  key: IndicatorKey;
  label: string;
  topReasonCount: number;
  severeCount: number;
}

export interface PortfolioMigrationCell {
  from: RiskCategory | "Not assessed";
  to: RiskCategory | "Not assessed";
  count: number;
}

export interface PortfolioProductBreakdown {
  productType: ProductType;
  count: number;
  exposure: number;
  exposureAtRisk: number;
}

export interface AnalystWorkloadItem {
  analystId: string | null;
  analystName: string;
  assignedBorrowers: number;
  openAlerts: number;
  criticalCount: number;
  exposureAtRisk: number;
}

export interface TopExposureItem {
  borrowerId: string;
  name: string;
  category: RiskCategory;
  riskScore: number;
  currentDpd: number | null;
  outstandingBalance: number;
  analystName: string | null;
}

export interface PortfolioSummary {
  kpis: {
    totalBorrowers: number;
    totalExposure: number;
    exposureAtRisk: number;
    exposureAtRiskPct: number;
    openAlertsBySeverity: Record<AlertSeverity, number>;
    averageScore: number | null;
    notAssessedCount: number;
    notAssessedExposure: number;
    unassignedCount: number;
    lowConfidenceCount: number;
    asOfDateMin: string | null;
    asOfDateMax: string | null;
  };
  distribution: PortfolioCategoryBucket[];
  dpdBuckets: PortfolioDpdBucket[];
  drivers: PortfolioDriverStat[];
  migration: {
    previousMonthEnd: string | null;
    cells: PortfolioMigrationCell[];
    upgrades: number;
    downgrades: number;
    unchanged: number;
  };
  byProduct: PortfolioProductBreakdown[];
  analystWorkload: AnalystWorkloadItem[];
  topExposureAtRisk: TopExposureItem[];
}

export interface PortfolioTrendPoint {
  monthEnd: string;
  counts: Record<RiskCategory | "Not assessed", number>;
  exposures: Record<RiskCategory | "Not assessed", number>;
  exposureAtRisk: number;
  averageScore: number | null;
}

export interface PortfolioTrend {
  points: PortfolioTrendPoint[];
}
