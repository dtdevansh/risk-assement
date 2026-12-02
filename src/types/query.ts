import type { Fact, GroundedTextItem, GroundingSummary } from "./ai";
import type { SimulationResult } from "./simulation";

export type QueryIntent =
  | "WHAT_IF"
  | "PREDICTION"
  | "COMPARE"
  | "TREND"
  | "RECOMMENDATION"
  | "INDICATOR_DETAIL"
  | "WHY_FLAGGED"
  | "STATUS"
  | "LIST"
  | "UNSUPPORTED";

export interface AnalystQueryInput {
  question: string;
  contextBorrowerId?: string;
}

export interface AnalystQueryResponse {
  question: string;
  intent: QueryIntent;
  borrowerIds: string[];
  answer: GroundedTextItem[];
  refused: boolean;
  refusalReason?: string;
  source: "llm" | "template";
  auditId?: string;
  grounding?: GroundingSummary;
  facts: Fact[];
  simulation?: SimulationResult;
}
