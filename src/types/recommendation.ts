export type ActionType =
  | "SOFT_REMINDER"
  | "PAYMENT_PLAN_OFFER"
  | "PROACTIVE_CALL"
  | "RESTRUCTURING_REVIEW"
  | "MANUAL_ANALYST_REVIEW";

export interface Recommendation {
  action: ActionType;
  label: string;
  priority: 1 | 2 | 3;
  rationale: string;
  triggeredBy: string[];
}
