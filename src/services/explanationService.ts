import "server-only";

import { BORROWER_STATUS_LABELS } from "./aiConfig";
import { prisma } from "./db";
import {
  assertBorrowerAccess,
  requireRole,
} from "./authorizationService";
import { getScopedBorrowerById } from "./borrowerRepository";
import { getAssessmentForRecord } from "./riskAssessmentService";
import {
  buildAnalystFactSheet,
  buildBorrowerFactSheet,
  buildPortfolioFactSheet,
} from "./factSheetService";
import { runAiPipeline } from "./aiResponseService";
import {
  buildAnalystTemplate,
  buildBorrowerTemplate,
  buildPortfolioTemplate,
} from "./helpers/templateHelpers";
import { getPortfolioSummary, getPortfolioTrend } from "./portfolioService";
import { sha256Hex, canonicalJson } from "./helpers/hashHelpers";
import { NotFoundError } from "./helpers/apiResponseHelpers";
import type { Actor } from "@/types/auth";
import type {
  AiResponse,
  AnalystExplanationContent,
  BorrowerExplanationContent,
  PortfolioNarrativeContent,
} from "@/types/ai";

export async function getAnalystExplanation(
  actor: Actor,
  borrowerId: string,
  refresh = false
): Promise<AiResponse<AnalystExplanationContent>> {
  requireRole(actor, ["ADMIN", "MANAGER", "ANALYST"]);
  await assertBorrowerAccess(actor, borrowerId, "STAFF_READ");

  const row = await getScopedBorrowerById(actor, borrowerId);
  if (!row) {
    throw new NotFoundError(`No record for ${borrowerId} is available to you.`);
  }

  const assessment = await getAssessmentForRecord(
    row.record,
    row.storedDataHash
  );
  const factSheet = buildAnalystFactSheet(assessment);

  const skipReason =
    assessment.assessmentStatus === "not_assessed" ? "NO_DATA" : undefined;

  return runAiPipeline({
    actor,
    purpose: "ANALYST_EXPLANATION",
    factSheet,
    dataHash: assessment.dataHash,
    cacheScopeHash: assessment.dataHash,
    bypassCache: refresh,
    skipReason,
    buildTemplate: () => buildAnalystTemplate(assessment, factSheet),
  });
}

export interface BorrowerSelfExplanationResponse
  extends AiResponse<BorrowerExplanationContent> {
  statusLabel: string;
  asOfDate: string;
}

export async function getBorrowerSelfExplanation(
  actor: Actor
): Promise<BorrowerSelfExplanationResponse> {
  requireRole(actor, ["BORROWER"]);

  const profile = await prisma.borrowerProfile.findUnique({
    where: { userId: actor.id },
    select: { borrowerId: true },
  });

  if (!profile) {
    throw new NotFoundError(
      "Your account isn't linked to a loan yet. Please contact support.",
      "PROFILE_NOT_LINKED"
    );
  }

  await assertBorrowerAccess(actor, profile.borrowerId, "SELF_EXPLANATION");
  const row = await getScopedBorrowerById(actor, profile.borrowerId);
  if (!row) {
    throw new NotFoundError(
      "Your account isn't linked to a loan yet. Please contact support.",
      "PROFILE_NOT_LINKED"
    );
  }

  const assessment = await getAssessmentForRecord(
    row.record,
    row.storedDataHash
  );
  const factSheet = buildBorrowerFactSheet(row.record, assessment);
  const statusLabel =
    factSheet.statusLabel ?? BORROWER_STATUS_LABELS.not_assessed;

  const skipReason =
    assessment.assessmentStatus === "not_assessed" ? "NO_DATA" : undefined;

  const aiResp = await runAiPipeline({
    actor,
    purpose: "BORROWER_EXPLANATION",
    factSheet,
    dataHash: assessment.dataHash,
    cacheScopeHash: assessment.dataHash,
    skipReason,
    buildTemplate: () => buildBorrowerTemplate(assessment, factSheet),
  });

  return {
    ...aiResp,
    statusLabel,
    asOfDate: assessment.asOfDate,
  };
}

export async function getPortfolioNarrative(
  actor: Actor,
  refresh = false
): Promise<AiResponse<PortfolioNarrativeContent>> {
  requireRole(actor, ["ADMIN", "MANAGER"]);

  const [summary, trend] = await Promise.all([
    getPortfolioSummary(actor),
    getPortfolioTrend(actor),
  ]);

  const factSheet = buildPortfolioFactSheet(summary, trend);
  const portfolioHash = sha256Hex(canonicalJson({ summary, trend }));
  const skipReason =
    summary.kpis.totalBorrowers === 0 ? "NO_RECORDS" : undefined;

  return runAiPipeline({
    actor,
    purpose: "PORTFOLIO_NARRATIVE",
    factSheet,
    dataHash: portfolioHash,
    cacheScopeHash: portfolioHash,
    bypassCache: refresh,
    skipReason,
    buildTemplate: () => buildPortfolioTemplate(summary, trend, factSheet),
  });
}
