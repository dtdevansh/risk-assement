import "server-only";

import { z } from "zod";
import {
  AI_LIMITS,
  BORROWER_FORBIDDEN_TERMS,
  FORBIDDEN_PATTERNS,
} from "../aiConfig";
import type {
  AiPurpose,
  AnalystExplanationContent,
  BorrowerExplanationContent,
  Fact,
  FactSheet,
  GroundingCheckResult,
  PortfolioNarrativeContent,
  QueryAnswerContent,
  SimulationNarrativeContent,
} from "@/types/ai";

export const groundedTextItemSchema = z.object({
  text: z.string().min(1),
  factIds: z.array(z.string().min(1)).min(1),
});

export const analystExplanationOutputSchema = z.object({
  summary: groundedTextItemSchema,
  reasons: z.array(groundedTextItemSchema).max(AI_LIMITS.ANALYST_EXPLANATION.maxReasons),
  actions: z.array(
    z.object({
      action: z.enum([
        "SOFT_REMINDER",
        "PAYMENT_PLAN_OFFER",
        "PROACTIVE_CALL",
        "RESTRUCTURING_REVIEW",
        "MANUAL_ANALYST_REVIEW",
      ]),
      text: z.string().min(1),
      factIds: z.array(z.string().min(1)).min(1),
    })
  ),
  dataGaps: z.array(z.string()),
}) satisfies z.ZodType<AnalystExplanationContent>;

export const borrowerExplanationOutputSchema = z.object({
  summary: groundedTextItemSchema,
  reasons: z.array(groundedTextItemSchema).max(AI_LIMITS.BORROWER_EXPLANATION.maxReasons),
  nextSteps: z.array(
    z.object({
      stepId: z.enum([
        "PAY_OVERDUE",
        "KEEP_BALANCE_BEFORE_EMI",
        "REREGISTER_MANDATE",
        "DISCUSS_PAYMENT_PLAN",
        "CONTACT_SUPPORT",
      ]),
      text: z.string().min(1),
      factIds: z.array(z.string().min(1)).min(1),
    })
  ),
}) satisfies z.ZodType<BorrowerExplanationContent>;

export const queryAnswerOutputSchema = z.object({
  answer: z
    .array(groundedTextItemSchema)
    .min(1)
    .max(AI_LIMITS.QUERY_ANSWER.maxSentences),
}) satisfies z.ZodType<QueryAnswerContent>;

export const simulationNarrativeOutputSchema = z.object({
  summary: groundedTextItemSchema,
  changes: z
    .array(groundedTextItemSchema)
    .max(AI_LIMITS.SIMULATION_NARRATIVE.maxChanges),
}) satisfies z.ZodType<SimulationNarrativeContent>;

export const portfolioNarrativeOutputSchema = z.object({
  summary: groundedTextItemSchema,
  points: z
    .array(groundedTextItemSchema)
    .max(AI_LIMITS.PORTFOLIO_NARRATIVE.maxPoints),
}) satisfies z.ZodType<PortfolioNarrativeContent>;

export function getPurposeZodSchema(purpose: AiPurpose): z.ZodType<unknown> {
  switch (purpose) {
    case "ANALYST_EXPLANATION":
      return analystExplanationOutputSchema;
    case "BORROWER_EXPLANATION":
      return borrowerExplanationOutputSchema;
    case "QUERY_ANSWER":
      return queryAnswerOutputSchema;
    case "SIMULATION_NARRATIVE":
      return simulationNarrativeOutputSchema;
    case "PORTFOLIO_NARRATIVE":
      return portfolioNarrativeOutputSchema;
  }
}

export function getPurposeJsonSchema(purpose: AiPurpose): object {
  return z.toJSONSchema(getPurposeZodSchema(purpose)) as object;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

interface TextItemRef {
  section: string;
  text: string;
  factIds: string[];
}

function collectTextItems(purpose: AiPurpose, output: unknown): TextItemRef[] {
  switch (purpose) {
    case "ANALYST_EXPLANATION": {
      const o = output as AnalystExplanationContent;
      return [
        { section: "summary", ...o.summary },
        ...o.reasons.map((r, i) => ({ section: `reasons[${i}]`, ...r })),
        ...o.actions.map((a, i) => ({
          section: `actions[${i}]`,
          text: a.text,
          factIds: a.factIds,
        })),
      ];
    }
    case "BORROWER_EXPLANATION": {
      const o = output as BorrowerExplanationContent;
      return [
        { section: "summary", ...o.summary },
        ...o.reasons.map((r, i) => ({ section: `reasons[${i}]`, ...r })),
        ...o.nextSteps.map((s, i) => ({
          section: `nextSteps[${i}]`,
          text: s.text,
          factIds: s.factIds,
        })),
      ];
    }
    case "QUERY_ANSWER": {
      const o = output as QueryAnswerContent;
      return o.answer.map((a, i) => ({ section: `answer[${i}]`, ...a }));
    }
    case "SIMULATION_NARRATIVE": {
      const o = output as SimulationNarrativeContent;
      return [
        { section: "summary", ...o.summary },
        ...o.changes.map((c, i) => ({ section: `changes[${i}]`, ...c })),
      ];
    }
    case "PORTFOLIO_NARRATIVE": {
      const o = output as PortfolioNarrativeContent;
      return [
        { section: "summary", ...o.summary },
        ...o.points.map((p, i) => ({ section: `points[${i}]`, ...p })),
      ];
    }
  }
}

function extractIsoDatesAndMonthsFromFactSheet(factSheet: FactSheet): string[] {
  const tokens = new Set<string>();
  if (factSheet.asOfDate) {
    tokens.add(factSheet.asOfDate);
    tokens.add(factSheet.asOfDate.slice(0, 7));
  }
  const isoRegex = /\b\d{4}-\d{2}(?:-\d{2})?\b/g;
  for (const f of factSheet.facts) {
    const combined = `${f.label} ${String(f.value)}`;
    const matches = combined.match(isoRegex);
    if (matches) {
      for (const m of matches) {
        tokens.add(m);
        if (m.length === 10) {
          tokens.add(m.slice(0, 7));
        }
      }
    }
  }
  return Array.from(tokens).sort((a, b) => b.length - a.length);
}

function stripNonNumericContext(text: string, factSheet: FactSheet): string {
  let cleaned = text;
  if (factSheet.subjectId) {
    const escaped = factSheet.subjectId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    cleaned = cleaned.replace(new RegExp(`\\b${escaped}\\b`, "gi"), " ");
  }
  for (const id of factSheet.subjectIdsAllowed ?? []) {
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    cleaned = cleaned.replace(new RegExp(`\\b${escaped}\\b`, "gi"), " ");
  }
  for (const dt of extractIsoDatesAndMonthsFromFactSheet(factSheet)) {
    const escaped = dt.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    cleaned = cleaned.replace(new RegExp(escaped, "g"), " ");
  }
  cleaned = cleaned.replace(/[%₹]/g, "");
  return cleaned;
}

function extractNumbers(text: string): number[] {
  const matches = text.match(/-?\d[\d,]*(?:\.\d+)?/g) ?? [];
  const nums: number[] = [];
  for (const m of matches) {
    const parsed = Number(m.replace(/,/g, ""));
    if (Number.isFinite(parsed)) {
      nums.push(parsed);
    }
  }
  return nums;
}

function getFactNumbers(fact: Fact, factSheet: FactSheet): number[] {
  const nums: number[] = [];
  if (typeof fact.value === "number") {
    nums.push(fact.value);
  } else if (Array.isArray(fact.value)) {
    for (const v of fact.value) {
      if (typeof v === "number" && Number.isFinite(v)) {
        nums.push(v);
      }
    }
  } else if (typeof fact.value === "string") {
    const stripped = stripNonNumericContext(fact.value, factSheet);
    nums.push(...extractNumbers(stripped));
  }
  return nums;
}

function numberMatchesFactValues(candidate: number, factNums: number[]): boolean {
  for (const f of factNums) {
    if (candidate === f) return true;
    if (Math.round(f) === candidate) return true;
    if (Math.round(f * 10) / 10 === candidate) return true;
  }
  return false;
}

function findMentionedCategories(text: string): string[] {
  const withoutConfidence = text.replace(/\bLow\s+confidence\b/gi, "");
  const found: string[] = [];
  if (/\bCritical\b/i.test(withoutConfidence)) found.push("Critical");
  if (/\bHigh Risk\b/i.test(withoutConfidence)) found.push("High Risk");
  if (/\bWatchlist\b/i.test(withoutConfidence)) found.push("Watchlist");
  if (
    /\bLow\b/.test(withoutConfidence) ||
    /\blow risk\b/i.test(withoutConfidence)
  ) {
    found.push("Low");
  }
  return found;
}

export function validateAiOutput(
  purpose: AiPurpose,
  rawOrParsed: unknown,
  factSheet: FactSheet
): {
  passed: boolean;
  checks: GroundingCheckResult[];
  parsedOutput?: unknown;
} {
  const checks: GroundingCheckResult[] = [];
  let candidate = rawOrParsed;

  if (typeof rawOrParsed === "string") {
    try {
      candidate = JSON.parse(rawOrParsed);
    } catch (err) {
      checks.push({
        id: "G_SCHEMA",
        passed: false,
        detail: `Invalid JSON: ${err instanceof Error ? err.message : "parse error"}`,
      });
      return { passed: false, checks };
    }
  }

  const schemaRes = getPurposeZodSchema(purpose).safeParse(candidate);
  if (!schemaRes.success) {
    checks.push({
      id: "G_SCHEMA",
      passed: false,
      detail: schemaRes.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; "),
    });
    return { passed: false, checks };
  }
  checks.push({ id: "G_SCHEMA", passed: true });

  const parsedOutput = schemaRes.data;
  const items = collectTextItems(purpose, parsedOutput);
  const factMap = new Map(factSheet.facts.map((f) => [f.id, f]));

  // G_FACT_IDS
  const badFactIds: string[] = [];
  for (const item of items) {
    if (item.factIds.length === 0) {
      badFactIds.push(`${item.section}: empty factIds`);
    }
    for (const id of item.factIds) {
      if (!factMap.has(id)) {
        badFactIds.push(`${item.section}: unknown factId ${id}`);
      }
    }
  }
  checks.push(
    badFactIds.length === 0
      ? { id: "G_FACT_IDS", passed: true }
      : { id: "G_FACT_IDS", passed: false, detail: badFactIds.join("; ") }
  );

  // G_NUMBERS
  const badNumbers: string[] = [];
  for (const item of items) {
    const citedNums: number[] = [];
    for (const id of item.factIds) {
      const f = factMap.get(id);
      if (f) {
        citedNums.push(...getFactNumbers(f, factSheet));
      }
    }
    const stripped = stripNonNumericContext(item.text, factSheet);
    const extracted = extractNumbers(stripped);
    for (const num of extracted) {
      if (!numberMatchesFactValues(num, citedNums)) {
        badNumbers.push(`${item.section}: ungrounded number ${num}`);
      }
    }
  }
  checks.push(
    badNumbers.length === 0
      ? { id: "G_NUMBERS", passed: true }
      : { id: "G_NUMBERS", passed: false, detail: badNumbers.join("; ") }
  );

  // G_SUBJECT
  const allowedIds = new Set<string>();
  if (factSheet.subjectId) allowedIds.add(factSheet.subjectId.toUpperCase());
  for (const id of factSheet.subjectIdsAllowed ?? []) {
    allowedIds.add(id.toUpperCase());
  }
  const extraSubjectTokens: string[] = [];
  for (const item of items) {
    const matches = item.text.match(/\bB\d{3,6}\b/gi) ?? [];
    for (const m of matches) {
      if (!allowedIds.has(m.toUpperCase())) {
        extraSubjectTokens.push(`${item.section}: unexpected ID ${m}`);
      }
    }
  }
  checks.push(
    extraSubjectTokens.length === 0
      ? { id: "G_SUBJECT", passed: true }
      : { id: "G_SUBJECT", passed: false, detail: extraSubjectTokens.join("; ") }
  );

  // G_CATEGORY
  const allCombinedText = items.map((i) => i.text).join(" ");
  const mentionedCats = findMentionedCategories(allCombinedText);
  let catError: string | null = null;
  if (purpose === "BORROWER_EXPLANATION") {
    if (mentionedCats.length > 0) {
      catError = `Borrower explanation cannot mention category words: ${mentionedCats.join(", ")}`;
    }
  } else if (purpose === "ANALYST_EXPLANATION") {
    for (const cat of mentionedCats) {
      if (cat !== factSheet.category) {
        catError = `Mentioned category "${cat}" does not match "${String(factSheet.category)}"`;
        break;
      }
    }
  } else {
    const factText = factSheet.facts
      .map((f) => `${f.label} ${String(f.value)}`)
      .join(" ");
    for (const cat of mentionedCats) {
      if (!new RegExp(`\\b${cat}\\b`, "i").test(factText)) {
        catError = `Mentioned category "${cat}" is not present in the fact sheet`;
        break;
      }
    }
  }
  checks.push(
    catError === null
      ? { id: "G_CATEGORY", passed: true }
      : { id: "G_CATEGORY", passed: false, detail: catError }
  );

  // G_ACTIONS
  if (purpose === "ANALYST_EXPLANATION") {
    const o = parsedOutput as AnalystExplanationContent;
    const expected = factSheet.allowedActions ?? [];
    const got = o.actions.map((a) => a.action);
    const sameLength = got.length === expected.length;
    const expectedSet = new Set(expected);
    const gotSet = new Set(got);
    const exactMatch =
      sameLength &&
      gotSet.size === expectedSet.size &&
      expected.every((a) => gotSet.has(a));
    checks.push(
      exactMatch
        ? { id: "G_ACTIONS", passed: true }
        : {
            id: "G_ACTIONS",
            passed: false,
            detail: `Expected actions [${expected.join(", ")}], got [${got.join(", ")}]`,
          }
    );
  } else if (purpose === "BORROWER_EXPLANATION") {
    const o = parsedOutput as BorrowerExplanationContent;
    const allowedSet = new Set(factSheet.allowedSteps ?? []);
    const invalidSteps = o.nextSteps
      .map((s) => s.stepId)
      .filter((s) => !allowedSet.has(s));
    checks.push(
      invalidSteps.length === 0
        ? { id: "G_ACTIONS", passed: true }
        : {
            id: "G_ACTIONS",
            passed: false,
            detail: `Disallowed steps: ${invalidSteps.join(", ")}`,
          }
    );
  } else {
    checks.push({ id: "G_ACTIONS", passed: true });
  }

  // G_FORBIDDEN
  const forbiddenHit = FORBIDDEN_PATTERNS.find((re) => re.test(allCombinedText));
  checks.push(
    !forbiddenHit
      ? { id: "G_FORBIDDEN", passed: true }
      : {
          id: "G_FORBIDDEN",
          passed: false,
          detail: `Matched forbidden pattern ${forbiddenHit.source}`,
        }
  );

  // G_AUDIENCE_TERMS
  if (purpose === "BORROWER_EXPLANATION") {
    const termHit = BORROWER_FORBIDDEN_TERMS.find((re) =>
      re.test(allCombinedText)
    );
    checks.push(
      !termHit
        ? { id: "G_AUDIENCE_TERMS", passed: true }
        : {
            id: "G_AUDIENCE_TERMS",
            passed: false,
            detail: `Borrower-forbidden term matched ${termHit.source}`,
          }
    );
  } else {
    checks.push({ id: "G_AUDIENCE_TERMS", passed: true });
  }

  // G_HYPOTHETICAL
  if (purpose === "SIMULATION_NARRATIVE") {
    const o = parsedOutput as SimulationNarrativeContent;
    const hasCond = /\b(would|if)\b/i.test(o.summary.text);
    checks.push(
      hasCond
        ? { id: "G_HYPOTHETICAL", passed: true }
        : {
            id: "G_HYPOTHETICAL",
            passed: false,
            detail: "Simulation summary must include 'would' or 'if'",
          }
    );
  } else {
    checks.push({ id: "G_HYPOTHETICAL", passed: true });
  }

  // G_LENGTH
  const lengthErrors: string[] = [];
  const totalWords = items.reduce((s, item) => s + countWords(item.text), 0);

  if (purpose === "ANALYST_EXPLANATION") {
    const o = parsedOutput as AnalystExplanationContent;
    const lim = AI_LIMITS.ANALYST_EXPLANATION;
    if (countWords(o.summary.text) > lim.summaryMaxWords) {
      lengthErrors.push(`summary > ${lim.summaryMaxWords} words`);
    }
    o.reasons.forEach((r, i) => {
      if (countWords(r.text) > lim.reasonMaxWords) {
        lengthErrors.push(`reasons[${i}] > ${lim.reasonMaxWords} words`);
      }
    });
    o.actions.forEach((a, i) => {
      if (countWords(a.text) > lim.actionMaxWords) {
        lengthErrors.push(`actions[${i}] > ${lim.actionMaxWords} words`);
      }
    });
    if (totalWords > lim.totalMaxWords) {
      lengthErrors.push(`total ${totalWords} > ${lim.totalMaxWords} words`);
    }
  } else if (purpose === "BORROWER_EXPLANATION") {
    const o = parsedOutput as BorrowerExplanationContent;
    const lim = AI_LIMITS.BORROWER_EXPLANATION;
    if (countWords(o.summary.text) > lim.summaryMaxWords) {
      lengthErrors.push(`summary > ${lim.summaryMaxWords} words`);
    }
    o.reasons.forEach((r, i) => {
      if (countWords(r.text) > lim.reasonMaxWords) {
        lengthErrors.push(`reasons[${i}] > ${lim.reasonMaxWords} words`);
      }
    });
    o.nextSteps.forEach((s, i) => {
      if (countWords(s.text) > lim.stepMaxWords) {
        lengthErrors.push(`nextSteps[${i}] > ${lim.stepMaxWords} words`);
      }
    });
    if (totalWords > lim.totalMaxWords) {
      lengthErrors.push(`total ${totalWords} > ${lim.totalMaxWords} words`);
    }
  } else if (purpose === "QUERY_ANSWER") {
    const o = parsedOutput as QueryAnswerContent;
    const lim = AI_LIMITS.QUERY_ANSWER;
    o.answer.forEach((a, i) => {
      if (countWords(a.text) > lim.sentenceMaxWords) {
        lengthErrors.push(`answer[${i}] > ${lim.sentenceMaxWords} words`);
      }
    });
    if (totalWords > lim.totalMaxWords) {
      lengthErrors.push(`total ${totalWords} > ${lim.totalMaxWords} words`);
    }
  } else if (purpose === "SIMULATION_NARRATIVE") {
    const o = parsedOutput as SimulationNarrativeContent;
    const lim = AI_LIMITS.SIMULATION_NARRATIVE;
    if (countWords(o.summary.text) > lim.summaryMaxWords) {
      lengthErrors.push(`summary > ${lim.summaryMaxWords} words`);
    }
    o.changes.forEach((c, i) => {
      if (countWords(c.text) > lim.changeMaxWords) {
        lengthErrors.push(`changes[${i}] > ${lim.changeMaxWords} words`);
      }
    });
    if (totalWords > lim.totalMaxWords) {
      lengthErrors.push(`total ${totalWords} > ${lim.totalMaxWords} words`);
    }
  } else if (purpose === "PORTFOLIO_NARRATIVE") {
    const o = parsedOutput as PortfolioNarrativeContent;
    const lim = AI_LIMITS.PORTFOLIO_NARRATIVE;
    if (countWords(o.summary.text) > lim.summaryMaxWords) {
      lengthErrors.push(`summary > ${lim.summaryMaxWords} words`);
    }
    o.points.forEach((p, i) => {
      if (countWords(p.text) > lim.pointMaxWords) {
        lengthErrors.push(`points[${i}] > ${lim.pointMaxWords} words`);
      }
    });
    if (totalWords > lim.totalMaxWords) {
      lengthErrors.push(`total ${totalWords} > ${lim.totalMaxWords} words`);
    }
  }

  checks.push(
    lengthErrors.length === 0
      ? { id: "G_LENGTH", passed: true }
      : { id: "G_LENGTH", passed: false, detail: lengthErrors.join("; ") }
  );

  const passed = checks.every((c) => c.passed);
  return { passed, checks, parsedOutput };
}
