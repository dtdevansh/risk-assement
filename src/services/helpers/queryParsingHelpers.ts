import "server-only";

import type { QueryIntent } from "@/types/query";
import type { RiskCategory } from "@/types/risk";

export function extractBorrowerIds(
  question: string,
  contextBorrowerId?: string
): string[] {
  const matches = question.match(/\bB\d{3,6}\b/gi) ?? [];
  const deduped = Array.from(new Set(matches.map((m) => m.toUpperCase())));
  if (deduped.length === 0 && contextBorrowerId) {
    return [contextBorrowerId.toUpperCase()];
  }
  return deduped;
}

export function detectOutOfSchemaField(question: string): string | null {
  const lower = question.toLowerCase();
  const patterns: { re: RegExp; label: string }[] = [
    { re: /\bcibil\b/i, label: "CIBIL score" },
    { re: /\bbureau\b/i, label: "credit bureau data" },
    { re: /\bemployer\b/i, label: "employer information" },
    { re: /\baddress\b/i, label: "address" },
    { re: /\bage\b/i, label: "age" },
    { re: /\bphone\b/i, label: "phone number" },
    { re: /\bfamily\b/i, label: "family details" },
    { re: /\breligion\b/i, label: "religion" },
    { re: /\bgender\b/i, label: "gender" },
  ];
  for (const p of patterns) {
    if (p.re.test(lower)) {
      return p.label;
    }
  }
  return null;
}

export function classifyQueryIntent(
  question: string,
  borrowerIdsCount: number
): QueryIntent {
  const q = question.toLowerCase();

  if (
    /\b(what if|simulate|suppose)\b/i.test(q) ||
    /\bif\b[^.?!]*\b(miss|pay|income|utili[sz])/i.test(q)
  ) {
    return "WHAT_IF";
  }

  if (
    /\bwill\b[^.?!]*\bdefault\b/i.test(q) ||
    /\b(predict|forecast|likely to pay)\b/i.test(q) ||
    /\bnext month\b/i.test(q)
  ) {
    return "PREDICTION";
  }

  if (
    borrowerIdsCount >= 2 &&
    /\b(compare|vs|versus|difference)\b/i.test(q)
  ) {
    return "COMPARE";
  }

  if (
    /\b(trend|over time|history|getting worse|improving)\b/i.test(q)
  ) {
    return "TREND";
  }

  if (
    /\b(what should|action|next step|recommend)\b/i.test(q)
  ) {
    return "RECOMMENDATION";
  }

  if (
    /\b(dpd|days past due|auto-debit|mandate|utili[sz]|income|salary|balance|partial|missed)\b/i.test(
      q
    )
  ) {
    return "INDICATOR_DETAIL";
  }

  if (/\b(why|flag|reason|alert|explain)\b/i.test(q)) {
    return "WHY_FLAGGED";
  }

  if (/\b(category|score|risk level|status)\b/i.test(q)) {
    return "STATUS";
  }

  if (/\b(which borrowers|list|show all|how many)\b/i.test(q)) {
    return "LIST";
  }

  return "UNSUPPORTED";
}

export function extractCategoryFilterFromQuestion(
  question: string
): RiskCategory | "Not assessed" | null {
  const lower = question.toLowerCase();
  if (lower.includes("critical")) return "Critical";
  if (lower.includes("high risk")) return "High Risk";
  if (lower.includes("watchlist")) return "Watchlist";
  if (/\blow\b/.test(lower)) return "Low";
  if (lower.includes("not assessed")) return "Not assessed";
  return null;
}
