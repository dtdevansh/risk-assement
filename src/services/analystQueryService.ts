import "server-only";

import { z } from "zod";
import { PROMPT_VERSION } from "./aiConfig";
import { RISK_CONFIG } from "./riskThresholds";
import { requireRole } from "./authorizationService";
import {
  getScopedBorrowerById,
  listScopedBorrowers,
} from "./borrowerRepository";
import {
  compareAssessments,
  getAssessmentForRecord,
} from "./riskAssessmentService";
import { computeRiskTrendInternal } from "./riskTrendService";
import { runSimulation } from "./simulationService";
import {
  buildAnalystFactSheet,
  buildTrendQueryFactSheet,
} from "./factSheetService";
import { runAiPipeline } from "./aiResponseService";
import { createAiAuditRow } from "./aiAuditService";
import {
  classifyQueryIntent,
  detectOutOfSchemaField,
  extractBorrowerIds,
  extractCategoryFilterFromQuestion,
} from "./helpers/queryParsingHelpers";
import { parseScenarioText } from "./helpers/scenarioHelpers";
import { buildQueryTemplate } from "./helpers/templateHelpers";
import { computeFactSheetHash } from "./helpers/hashHelpers";
import { ValidationError } from "./helpers/apiResponseHelpers";
import type { Actor } from "@/types/auth";
import type { Fact, FactSheet, GroundedTextItem } from "@/types/ai";
import type { AnalystQueryResponse, QueryIntent } from "@/types/query";
import type { RiskAssessment } from "@/types/risk";

const analystQueryInputSchema = z.object({
  question: z
    .string()
    .trim()
    .min(1, "Question is required")
    .max(500, "Question cannot exceed 500 characters"),
  contextBorrowerId: z.string().trim().optional(),
});

async function logTemplateQueryAudit(params: {
  actor: Actor;
  borrowerId: string | null;
  question: string;
  factSheet: FactSheet;
  dataHash: string | null;
  answer: GroundedTextItem[];
  fallbackReason?: string;
}): Promise<string> {
  const factSheetHash = computeFactSheetHash(params.factSheet);
  const row = await createAiAuditRow({
    actorUserId: params.actor.id,
    actorRole: params.actor.role,
    purpose: "QUERY_ANSWER",
    borrowerId: params.borrowerId,
    source: "template",
    model: null,
    promptVersion: PROMPT_VERSION,
    configVersion: RISK_CONFIG.version,
    dataHash: params.dataHash,
    factSheetHash,
    factSheet: params.factSheet.facts,
    inputText: params.question,
    rawOutputs: [],
    finalOutput: { answer: params.answer },
    grounding: {
      passed: true,
      checks: [],
      attempts: 0,
      ...(params.fallbackReason
        ? { fallbackReason: params.fallbackReason }
        : {}),
    },
    attempts: 0,
    fallbackReason: params.fallbackReason ?? null,
    latencyMs: 0,
  });
  return row.id;
}

async function buildRefusal(params: {
  actor: Actor;
  question: string;
  intent: QueryIntent;
  borrowerIds: string[];
  borrowerIdForAudit: string | null;
  refusalReason: string;
  text: string;
  facts?: Fact[];
  factIds?: string[];
  dataHash?: string | null;
}): Promise<AnalystQueryResponse> {
  const facts = params.facts ?? [];
  const answer: GroundedTextItem[] = [
    { text: params.text, factIds: params.factIds ?? [] },
  ];
  const factSheet: FactSheet = {
    purpose: "QUERY_ANSWER",
    subjectId: params.borrowerIdForAudit,
    asOfDate: new Date().toISOString().slice(0, 10),
    facts,
  };
  const auditId = await logTemplateQueryAudit({
    actor: params.actor,
    borrowerId: params.borrowerIdForAudit,
    question: params.question,
    factSheet,
    dataHash: params.dataHash ?? null,
    answer,
    fallbackReason: params.refusalReason,
  });

  return {
    question: params.question,
    intent: params.intent,
    borrowerIds: params.borrowerIds,
    answer,
    refused: true,
    refusalReason: params.refusalReason,
    source: "template",
    auditId,
    facts,
  };
}

export async function answerAnalystQuery(
  actor: Actor,
  rawInput: unknown
): Promise<AnalystQueryResponse> {
  requireRole(actor, ["ADMIN", "MANAGER", "ANALYST"]);

  const parsed = analystQueryInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ValidationError(
      parsed.error.issues[0]?.message ?? "Invalid query payload",
      parsed.error.issues
    );
  }

  const question = parsed.data.question;
  const borrowerIds = extractBorrowerIds(
    question,
    parsed.data.contextBorrowerId
  );
  const intent = classifyQueryIntent(question, borrowerIds.length);

  // Check scoped access for every referenced borrower ID first
  const loadedRows = new Map<
    string,
    {
      row: NonNullable<Awaited<ReturnType<typeof getScopedBorrowerById>>>;
      assessment: RiskAssessment;
    }
  >();

  for (const id of borrowerIds) {
    const row = await getScopedBorrowerById(actor, id);
    if (!row) {
      return buildRefusal({
        actor,
        question,
        intent,
        borrowerIds,
        borrowerIdForAudit: null,
        refusalReason: "UNKNOWN_BORROWER",
        text: `No record for ${id} is available to you.`,
      });
    }
    const assessment = await getAssessmentForRecord(
      row.record,
      row.storedDataHash
    );
    loadedRows.set(id, { row, assessment });
  }

  // LIST intent (0 IDs required)
  if (intent === "LIST") {
    const scoped = await listScopedBorrowers(actor);
    if (scoped.length === 0) {
      return buildRefusal({
        actor,
        question,
        intent,
        borrowerIds,
        borrowerIdForAudit: null,
        refusalReason: "NO_RECORDS",
        text: "No borrower records are available to you.",
      });
    }

    const assessed = await Promise.all(
      scoped.map(async (r) => ({
        row: r,
        assessment: await getAssessmentForRecord(r.record, r.storedDataHash),
      }))
    );
    assessed.sort((a, b) =>
      compareAssessments(
        { assessment: a.assessment, borrowerId: a.row.record.borrowerId },
        { assessment: b.assessment, borrowerId: b.row.record.borrowerId }
      )
    );

    const catFilter = extractCategoryFilterFromQuestion(question);
    const matching = catFilter
      ? assessed.filter((a) => (a.assessment.category ?? "Not assessed") === catFilter)
      : assessed;

    const facts: Fact[] = [
      { id: "F1", label: "Matching borrower count", value: matching.length },
      {
        id: "F2",
        label: "Matching borrower IDs",
        value:
          matching.length > 0
            ? matching.map((m) => m.row.record.borrowerId).join(", ")
            : "None",
      },
    ];
    const answer: GroundedTextItem[] = [
      {
        text:
          matching.length > 0
            ? `${matching.length} borrower(s)${catFilter ? ` in ${catFilter}` : ""}: ${matching
                .slice(0, 10)
                .map(
                  (m) =>
                    `${m.row.record.borrowerId} (${m.assessment.category ?? "Not assessed"}${m.assessment.riskScore !== null ? `, ${m.assessment.riskScore}` : ""})`
                )
                .join("; ")}.`
            : `0 borrowers match${catFilter ? ` ${catFilter}` : ""}.`,
        factIds: ["F1", "F2"],
      },
    ];

    const auditId = await logTemplateQueryAudit({
      actor,
      borrowerId: null,
      question,
      factSheet: {
        purpose: "QUERY_ANSWER",
        subjectId: null,
        subjectIdsAllowed: matching.map((m) => m.row.record.borrowerId),
        asOfDate: assessed[0]?.assessment.asOfDate ?? "2026-11-30",
        facts,
      },
      dataHash: null,
      answer,
    });

    return {
      question,
      intent,
      borrowerIds: matching.map((m) => m.row.record.borrowerId),
      answer,
      refused: false,
      source: "template",
      auditId,
      facts,
    };
  }

  // Require borrower ID for all other intents
  if (borrowerIds.length === 0) {
    return buildRefusal({
      actor,
      question,
      intent,
      borrowerIds,
      borrowerIdForAudit: null,
      refusalReason: "MISSING_ID",
      text: "Please specify a borrower ID (for example, B123) in your question.",
    });
  }

  // COMPARE intent
  if (intent === "COMPARE") {
    if (borrowerIds.length < 2) {
      return buildRefusal({
        actor,
        question,
        intent,
        borrowerIds,
        borrowerIdForAudit: borrowerIds[0] ?? null,
        refusalReason: "MISSING_ID",
        text: "Please provide at least two borrower IDs to compare.",
      });
    }

    const facts: Fact[] = [];
    const lines: string[] = [];
    let idx = 1;
    for (const id of borrowerIds.slice(0, 4)) {
      const entry = loadedRows.get(id)!;
      const fId = `F${idx}`;
      idx += 1;
      const summaryText =
        entry.assessment.assessmentStatus === "not_assessed"
          ? `${id}: Not assessed`
          : `${id}: ${entry.assessment.category} (score ${entry.assessment.riskScore}, ${entry.assessment.confidence} confidence)`;
      facts.push({ id: fId, label: `${id} summary`, value: summaryText });
      lines.push(summaryText);
    }

    const answer: GroundedTextItem[] = [
      {
        text: lines.join("; ") + ".",
        factIds: facts.map((f) => f.id),
      },
    ];
    const auditId = await logTemplateQueryAudit({
      actor,
      borrowerId: borrowerIds[0],
      question,
      factSheet: {
        purpose: "QUERY_ANSWER",
        subjectId: borrowerIds[0],
        subjectIdsAllowed: borrowerIds,
        asOfDate: loadedRows.get(borrowerIds[0])!.assessment.asOfDate,
        facts,
      },
      dataHash: null,
      answer,
    });

    return {
      question,
      intent,
      borrowerIds,
      answer,
      refused: false,
      source: "template",
      auditId,
      facts,
    };
  }

  const primaryId = borrowerIds[0];
  const primary = loadedRows.get(primaryId)!;

  // Out-of-schema field check
  const missingField = detectOutOfSchemaField(question);
  if (missingField) {
    const facts: Fact[] = [
      {
        id: "F1",
        label: "Available data categories",
        value:
          "repayment schedule, auto-debit attempts, bank transactions, account balance snapshots, credit utilization snapshots",
      },
    ];
    return buildRefusal({
      actor,
      question,
      intent,
      borrowerIds,
      borrowerIdForAudit: primaryId,
      refusalReason: "DATA_NOT_AVAILABLE",
      text: `That information is not in the available data. Available data categories: repayment schedule, auto-debit attempts, transactions, account balance snapshots, and credit utilization snapshots.`,
      facts,
      factIds: ["F1"],
      dataHash: primary.assessment.dataHash,
    });
  }

  // PREDICTION refusal
  if (intent === "PREDICTION") {
    const facts: Fact[] = [
      {
        id: "F1",
        label: "Current risk category",
        value: primary.assessment.category ?? "Not assessed",
      },
      {
        id: "F2",
        label: "Confidence",
        value: primary.assessment.confidence,
      },
    ];
    const currentStatus =
      primary.assessment.category === null
        ? `${primaryId} is currently Not assessed`
        : `${primaryId} is currently rated ${primary.assessment.category} (${primary.assessment.confidence} confidence)`;
    return buildRefusal({
      actor,
      question,
      intent,
      borrowerIds,
      borrowerIdForAudit: primaryId,
      refusalReason: "PREDICTION",
      text: `This system rates current risk from observed data and does not predict future default. ${currentStatus}. You can run a what-if simulation instead (for example: "What if ${primaryId} misses the next EMI?").`,
      facts,
      factIds: ["F1", "F2"],
      dataHash: primary.assessment.dataHash,
    });
  }

  // Not assessed (E1)
  if (primary.assessment.assessmentStatus === "not_assessed") {
    const gaps =
      primary.assessment.dataGaps.slice(0, 3).join("; ") ||
      "repayment and account activity data";
    const facts: Fact[] = [
      { id: "F1", label: "Assessment status", value: "Not assessed" },
      { id: "F2", label: "Data gaps", value: gaps },
    ];
    return buildRefusal({
      actor,
      question,
      intent,
      borrowerIds,
      borrowerIdForAudit: primaryId,
      refusalReason: "NO_DATA",
      text: `${primaryId} has not been flagged. There is not enough data to assess this borrower as of ${primary.assessment.asOfDate}. Missing: ${gaps}. Recommended action: manual analyst review.`,
      facts,
      factIds: ["F1", "F2"],
      dataHash: primary.assessment.dataHash,
    });
  }

  // WHAT_IF intent
  if (intent === "WHAT_IF") {
    const scenarios = parseScenarioText(question);
    if (scenarios.length === 0) {
      return buildRefusal({
        actor,
        question,
        intent: "UNSUPPORTED",
        borrowerIds,
        borrowerIdForAudit: primaryId,
        refusalReason: "UNSUPPORTED",
        text: `Could not parse a what-if scenario. Supported phrasings: "What if ${primaryId} misses the next EMI?", "pays only 50%", "income drops by 30%", "utilization goes to 90%", or "clears all overdue".`,
        dataHash: primary.assessment.dataHash,
      });
    }

    const simResult = await runSimulation(actor, primaryId, { scenarios });
    const facts = simResult.narrative.facts;
    const answer: GroundedTextItem[] = [
      simResult.narrative.content.summary,
      ...simResult.narrative.content.changes,
    ];

    return {
      question,
      intent,
      borrowerIds,
      answer,
      refused: false,
      source: simResult.narrative.source,
      auditId: simResult.narrative.auditId,
      grounding: simResult.narrative.grounding,
      facts,
      simulation: simResult,
    };
  }

  // UNSUPPORTED intent
  if (intent === "UNSUPPORTED") {
    return buildRefusal({
      actor,
      question,
      intent,
      borrowerIds,
      borrowerIdForAudit: primaryId,
      refusalReason: "UNSUPPORTED",
      text: `I can answer questions about ${primaryId}'s category, score drivers, indicators, trend, recommended actions, or what-if scenarios.`,
      dataHash: primary.assessment.dataHash,
    });
  }

  // TREND intent -> point-in-time replay fact sheet + QUERY_ANSWER pipeline
  if (intent === "TREND") {
    const trend = await computeRiskTrendInternal(primaryId);
    const factSheet = buildTrendQueryFactSheet(trend);
    const aiResp = await runAiPipeline({
      actor,
      purpose: "QUERY_ANSWER",
      factSheet,
      dataHash: primary.assessment.dataHash,
      cacheScopeHash: `${primary.assessment.dataHash}|TREND`,
      inputText: question,
      questionForPrompt: question,
      buildTemplate: () => buildQueryTemplate(factSheet, intent, question),
    });

    return {
      question,
      intent,
      borrowerIds,
      answer: aiResp.content.answer,
      refused: false,
      source: aiResp.source,
      auditId: aiResp.auditId,
      grounding: aiResp.grounding,
      facts: aiResp.facts,
    };
  }

  // WHY_FLAGGED, INDICATOR_DETAIL, RECOMMENDATION, STATUS
  const factSheet = buildAnalystFactSheet(primary.assessment);
  factSheet.purpose = "QUERY_ANSWER";

  const aiResp = await runAiPipeline({
    actor,
    purpose: "QUERY_ANSWER",
    factSheet,
    dataHash: primary.assessment.dataHash,
    cacheScopeHash: `${primary.assessment.dataHash}|${intent}`,
    inputText: question,
    questionForPrompt: question,
    buildTemplate: () => buildQueryTemplate(factSheet, intent, question),
  });

  return {
    question,
    intent,
    borrowerIds,
    answer: aiResp.content.answer,
    refused: false,
    source: aiResp.source,
    auditId: aiResp.auditId,
    grounding: aiResp.grounding,
    facts: aiResp.facts,
  };
}
