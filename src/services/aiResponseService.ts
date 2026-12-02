import "server-only";

import {
  AI_LIMITS,
  getGeminiModelName,
  PROMPT_VERSION,
} from "./aiConfig";
import { RISK_CONFIG } from "./riskThresholds";
import { generateJson, LlmUnavailableError } from "./geminiClient";
import { buildSystemInstruction } from "./prompts";
import { createAiAuditRow } from "./aiAuditService";
import { canonicalJson, computeFactSheetHash } from "./helpers/hashHelpers";
import {
  getPurposeJsonSchema,
  validateAiOutput,
} from "./helpers/groundingHelpers";
import type { Actor } from "@/types/auth";
import type {
  AiPurpose,
  AiResponse,
  FactSheet,
  FallbackReason,
  GroundingSummary,
} from "@/types/ai";

const aiResponseCache = new Map<string, AiResponse<unknown>>();

export function invalidateAiCachesForBorrowers(borrowerIds: string[]): void {
  const idSet = new Set(borrowerIds);
  for (const [key, val] of aiResponseCache.entries()) {
    if (
      val.purpose === "PORTFOLIO_NARRATIVE" ||
      key.split("|").some((part) => idSet.has(part))
    ) {
      aiResponseCache.delete(key);
    }
  }
}

export interface RunAiPipelineArgs<T> {
  actor: Actor;
  purpose: AiPurpose;
  factSheet: FactSheet;
  dataHash: string | null;
  cacheScopeHash: string;
  inputText?: string | null;
  questionForPrompt?: string;
  skipReason?: FallbackReason;
  bypassCache?: boolean;
  buildTemplate: () => T;
}

export async function runAiPipeline<T>(
  args: RunAiPipelineArgs<T>
): Promise<AiResponse<T>> {
  const modelName = getGeminiModelName();
  const hasApiKey = Boolean(process.env.GEMINI_API_KEY?.trim());
  const cacheKey = [
    args.purpose,
    args.factSheet.subjectId ?? "PORTFOLIO",
    args.cacheScopeHash,
    PROMPT_VERSION,
    RISK_CONFIG.version,
    hasApiKey ? modelName : "template",
    args.questionForPrompt ?? "",
  ].join("|");

  if (!args.bypassCache) {
    const cached = aiResponseCache.get(cacheKey);
    if (cached) {
      return cached as AiResponse<T>;
    }
  }

  const factSheetHash = computeFactSheetHash(args.factSheet);
  const startedAt = Date.now();
  const rawOutputs: unknown[] = [];

  let source: "llm" | "template" = "template";
  let usedModel: string | undefined;
  let attempts = 0;
  let fallbackReason: FallbackReason | undefined = args.skipReason;
  let finalContent: T | undefined;
  let groundingSummary: GroundingSummary | undefined;
  let inputTokens: number | undefined;
  let outputTokens: number | undefined;

  if (!args.skipReason && !hasApiKey) {
    fallbackReason = "NO_API_KEY";
  }

  if (!args.skipReason && hasApiKey) {
    const systemInstruction = buildSystemInstruction(args.purpose);
    const jsonSchema = getPurposeJsonSchema(args.purpose);
    const maxOutputTokens = AI_LIMITS[args.purpose].maxOutputTokens;
    const baseUserContent = args.questionForPrompt
      ? `FACT SHEET:\n${canonicalJson(args.factSheet)}\n<question>${args.questionForPrompt}</question>`
      : `FACT SHEET:\n${canonicalJson(args.factSheet)}`;

    let userContent = baseUserContent;

    for (let attempt = 1; attempt <= 2; attempt += 1) {
      attempts = attempt;
      try {
        const res = await generateJson({
          systemInstruction,
          userContent,
          jsonSchema,
          maxOutputTokens,
        });
        usedModel = res.model;
        inputTokens = (inputTokens ?? 0) + (res.inputTokens ?? 0);
        outputTokens = (outputTokens ?? 0) + (res.outputTokens ?? 0);
        rawOutputs.push(res.text);

        const validation = validateAiOutput(
          args.purpose,
          res.text,
          args.factSheet
        );

        if (validation.passed) {
          source = "llm";
          finalContent = validation.parsedOutput as T;
          groundingSummary = {
            passed: true,
            checks: validation.checks,
            attempts,
          };
          break;
        }

        const failedDetails = validation.checks
          .filter((c) => !c.passed)
          .map((c) => `${c.id}${c.detail ? ` (${c.detail})` : ""}`)
          .join("; ");

        if (attempt === 1) {
          userContent = `${baseUserContent}\n\nYour previous answer failed these checks: ${failedDetails}. Return corrected JSON.`;
        } else {
          fallbackReason = "VALIDATION_FAILED";
        }
      } catch (err) {
        if (err instanceof LlmUnavailableError) {
          fallbackReason = err.reason;
        } else {
          fallbackReason = "LLM_ERROR";
        }
        rawOutputs.push({
          error: err instanceof Error ? err.message : String(err),
        });
        break;
      }
    }
  }

  if (!finalContent) {
    source = "template";
    finalContent = args.buildTemplate();
    const templateValidation = validateAiOutput(
      args.purpose,
      finalContent,
      args.factSheet
    );
    groundingSummary = {
      passed: templateValidation.passed,
      checks: templateValidation.checks,
      attempts,
      ...(fallbackReason ? { fallbackReason } : {}),
    };
  }

  const latencyMs = Date.now() - startedAt;
  const auditRow = await createAiAuditRow({
    actorUserId: args.actor.id,
    actorRole: args.actor.role,
    purpose: args.purpose,
    borrowerId: args.factSheet.subjectId,
    source,
    model: source === "llm" ? (usedModel ?? modelName) : null,
    promptVersion: PROMPT_VERSION,
    configVersion: RISK_CONFIG.version,
    dataHash: args.dataHash,
    factSheetHash,
    factSheet: args.factSheet.facts,
    inputText: args.inputText ?? null,
    rawOutputs,
    finalOutput: finalContent,
    grounding: groundingSummary!,
    attempts,
    fallbackReason: fallbackReason ?? null,
    latencyMs,
    inputTokens,
    outputTokens,
  });

  const response: AiResponse<T> = {
    auditId: auditRow.id,
    purpose: args.purpose,
    source,
    ...(source === "llm" ? { model: usedModel ?? modelName } : {}),
    content: finalContent,
    grounding: groundingSummary!,
    facts: args.factSheet.facts,
    generatedAt: auditRow.createdAt.toISOString(),
    promptVersion: PROMPT_VERSION,
    configVersion: RISK_CONFIG.version,
  };

  aiResponseCache.set(cacheKey, response as AiResponse<unknown>);
  return response;
}
