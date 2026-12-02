import "server-only";

import type { AiPurpose, BorrowerStepId } from "@/types/ai";
import type { RiskCategory } from "@/types/risk";

export const PROMPT_VERSION = "2.0.0";
export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
export const DEFAULT_GEMINI_TIMEOUT_MS = 15000;

export const AI_LIMITS = Object.freeze({
  ANALYST_EXPLANATION: Object.freeze({
    summaryMaxWords: 35,
    maxReasons: 3,
    reasonMaxWords: 25,
    actionMaxWords: 20,
    totalMaxWords: 150,
    maxOutputTokens: 700,
  }),
  BORROWER_EXPLANATION: Object.freeze({
    summaryMaxWords: 35,
    maxReasons: 3,
    reasonMaxWords: 25,
    stepMaxWords: 20,
    totalMaxWords: 130,
    maxOutputTokens: 600,
  }),
  QUERY_ANSWER: Object.freeze({
    maxSentences: 4,
    sentenceMaxWords: 30,
    totalMaxWords: 100,
    maxOutputTokens: 450,
  }),
  SIMULATION_NARRATIVE: Object.freeze({
    summaryMaxWords: 30,
    maxChanges: 3,
    changeMaxWords: 25,
    totalMaxWords: 110,
    maxOutputTokens: 500,
  }),
  PORTFOLIO_NARRATIVE: Object.freeze({
    summaryMaxWords: 35,
    maxPoints: 4,
    pointMaxWords: 25,
    totalMaxWords: 130,
    maxOutputTokens: 600,
  }),
} as const satisfies Record<AiPurpose, Record<string, number>>);

export const FORBIDDEN_PATTERNS: readonly RegExp[] = Object.freeze([
  /will (likely )?default/i,
  /(probability|chance|likelihood) of default/i,
  /\b(religion|caste|gender|ethnicity|marital)\b/i,
  /\b(lost (his|her|their|your) job|divorce|illness|medical)\b/i,
]);

export const BORROWER_FORBIDDEN_TERMS: readonly RegExp[] = Object.freeze([
  /\bscore\b/i,
  /\brisk category\b/i,
  /\bsma\b/i,
  /\bnpa\b/i,
  /\bcollections\b/i,
  /\bdefault\b/i,
  /\banalyst\b/i,
]);

export const ALL_CATEGORY_WORDS: readonly RiskCategory[] = Object.freeze([
  "Low",
  "Watchlist",
  "High Risk",
  "Critical",
]);

export const BORROWER_STATUS_LABELS: Readonly<
  Record<RiskCategory | "not_assessed", string>
> = Object.freeze({
  Low: "On track",
  Watchlist: "Needs attention",
  "High Risk": "Action needed",
  Critical: "Action needed",
  not_assessed: "Not enough information yet",
});

export const BORROWER_STEP_TEMPLATES: Readonly<Record<BorrowerStepId, string>> =
  Object.freeze({
    PAY_OVERDUE: "Pay the overdue amount on your account as soon as possible.",
    KEEP_BALANCE_BEFORE_EMI:
      "Keep sufficient balance in your bank account before your scheduled auto-debit date.",
    REREGISTER_MANDATE:
      "Re-register your auto-debit mandate so upcoming installments process smoothly.",
    DISCUSS_PAYMENT_PLAN:
      "Speak with our support team to discuss a structured payment plan.",
    CONTACT_SUPPORT:
      "Contact customer support if you need help reviewing your repayment schedule.",
  });

export function getGeminiModelName(): string {
  const envModel = process.env.GEMINI_MODEL?.trim();
  return envModel && envModel.length > 0 ? envModel : DEFAULT_GEMINI_MODEL;
}

export function getGeminiTimeoutMs(): number {
  const raw = Number(process.env.GEMINI_TIMEOUT_MS);
  if (Number.isFinite(raw) && raw >= 1000) {
    return raw;
  }
  return DEFAULT_GEMINI_TIMEOUT_MS;
}
