import type { AiPurpose, Fact, GroundingSummary } from "./ai";
import type { Role } from "./auth";

export interface AiAuditLogItem {
  id: string;
  createdAt: string;
  actorUserId: string;
  actorRole: Role;
  purpose: AiPurpose;
  borrowerId: string | null;
  source: "llm" | "template";
  model: string | null;
  promptVersion: string;
  configVersion: string;
  dataHash: string | null;
  factSheetHash: string;
  attempts: number;
  fallbackReason: string | null;
  latencyMs: number;
  inputTokens: number | null;
  outputTokens: number | null;
}

export interface AiAuditLogDetail extends AiAuditLogItem {
  factSheet: Fact[];
  inputText: string | null;
  rawOutputs: unknown[];
  finalOutput: unknown;
  grounding: GroundingSummary;
}

export type AdminAuditAction =
  | "USER_CREATED"
  | "USER_DEACTIVATED"
  | "USER_REACTIVATED"
  | "PASSWORD_RESET"
  | "BORROWER_CREATED"
  | "ANALYST_ASSIGNED"
  | "ANALYST_UNASSIGNED"
  | "DATA_INGESTED";

export interface AdminAuditLogItem {
  id: string;
  createdAt: string;
  actorUserId: string;
  action: AdminAuditAction | string;
  targetType: "USER" | "BORROWER" | "INGEST" | string;
  targetId: string | null;
  details: Record<string, unknown>;
}
