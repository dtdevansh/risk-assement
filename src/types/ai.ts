import type { ActionType } from "./recommendation";
import type { RiskCategory } from "./risk";

export type AiPurpose =
  | "ANALYST_EXPLANATION"
  | "BORROWER_EXPLANATION"
  | "QUERY_ANSWER"
  | "SIMULATION_NARRATIVE"
  | "PORTFOLIO_NARRATIVE";

export type BorrowerStepId =
  | "PAY_OVERDUE"
  | "KEEP_BALANCE_BEFORE_EMI"
  | "REREGISTER_MANDATE"
  | "DISCUSS_PAYMENT_PLAN"
  | "CONTACT_SUPPORT";

export type FallbackReason =
  | "NO_API_KEY"
  | "LLM_ERROR"
  | "TIMEOUT"
  | "VALIDATION_FAILED"
  | "NO_DATA"
  | "NO_ALERT"
  | "UNKNOWN_BORROWER"
  | "MISSING_ID"
  | "PREDICTION"
  | "DATA_NOT_AVAILABLE"
  | "UNSUPPORTED"
  | "NO_RECORDS";

export interface Fact {
  id: string;
  label: string;
  value: string | number | boolean | number[];
}

export interface FactSheet {
  purpose: AiPurpose;
  subjectId: string | null;
  subjectIdsAllowed?: string[];
  asOfDate: string;
  facts: Fact[];
  allowedActions?: ActionType[];
  allowedSteps?: BorrowerStepId[];
  category?: RiskCategory | null;
  statusLabel?: string;
}

export interface GroundedTextItem {
  text: string;
  factIds: string[];
}

export interface AnalystExplanationAction {
  action: ActionType;
  text: string;
  factIds: string[];
}

export interface AnalystExplanationContent {
  summary: GroundedTextItem;
  reasons: GroundedTextItem[];
  actions: AnalystExplanationAction[];
  dataGaps: string[];
}

export interface BorrowerExplanationStep {
  stepId: BorrowerStepId;
  text: string;
  factIds: string[];
}

export interface BorrowerExplanationContent {
  summary: GroundedTextItem;
  reasons: GroundedTextItem[];
  nextSteps: BorrowerExplanationStep[];
}

export interface QueryAnswerContent {
  answer: GroundedTextItem[];
}

export interface SimulationNarrativeContent {
  summary: GroundedTextItem;
  changes: GroundedTextItem[];
}

export interface PortfolioNarrativeContent {
  summary: GroundedTextItem;
  points: GroundedTextItem[];
}

export interface GroundingCheckResult {
  id: string;
  passed: boolean;
  detail?: string;
}

export interface GroundingSummary {
  passed: boolean;
  checks: GroundingCheckResult[];
  attempts: number;
  fallbackReason?: FallbackReason | string;
}

export interface AiResponse<T> {
  auditId: string;
  purpose: AiPurpose;
  source: "llm" | "template";
  model?: string;
  content: T;
  grounding: GroundingSummary;
  facts: Fact[];
  generatedAt: string;
  promptVersion: string;
  configVersion: string;
}
