import type { Alert, AlertSeverity } from "./alert";
import type { IndicatorResult } from "./indicators";
import type { ActionType, Recommendation } from "./recommendation";

export type RiskCategory = "Low" | "Watchlist" | "High Risk" | "Critical";
export type AssessmentStatus = "scored" | "not_assessed";
export type Confidence = "High" | "Medium" | "Low";
export type ReviewFlag =
  | "NO_DATA"
  | "MISSING_PAYMENT_DATA"
  | "INSUFFICIENT_HISTORY"
  | "LOW_CONFIDENCE"
  | "CONFLICTING_SIGNALS"
  | "OVERRIDE_APPLIED";

export interface RiskAssessment {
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
  indicators: IndicatorResult[]; // all 7, fixed order
  topReasons: IndicatorResult[]; // <= 3, points > 0
  dataGaps: string[];
  warnings: string[];
  alert: Alert | null;
  recommendations: Recommendation[];
  dataHash: string;
}

export interface BorrowerListItem {
  borrowerId: string;
  name: string;
  productType: string;
  outstandingBalance: number;
  emiAmount: number;
  currentDpd: number | null;
  assessmentStatus: AssessmentStatus;
  riskScore: number | null;
  category: RiskCategory | null;
  confidence: Confidence;
  alertSeverity: AlertSeverity | null;
  topReason: string | null;
  primaryAction: ActionType | null;
  reviewFlags: ReviewFlag[];
  assignedAnalyst: { id: string; name: string } | null;
}

export interface BorrowerDetailResponse {
  borrower: {
    borrowerId: string;
    displayName: string;
    asOfDate: string;
    declaredMonthlyIncome?: number;
    loan: {
      loanId: string;
      productType: string;
      sanctionedAmount: number;
      disbursementDate: string;
      tenureMonths: number;
      interestRatePct: number;
      emiAmount: number;
      outstandingBalance: number;
    };
    transactionCount: number;
    installmentCount: number;
  };
  assignedAnalyst: { id: string; name: string } | null;
  assessment: RiskAssessment;
}
