import "server-only";

import { RISK_CONFIG } from "./riskThresholds";
import {
  assertBorrowerAccess,
  requireRole,
} from "./authorizationService";
import { getScopedBorrowerById } from "./borrowerRepository";
import {
  evaluateRecordInMemory,
  sortRankCategory,
} from "./riskAssessmentService";
import { applyScenariosToRecord } from "./helpers/scenarioHelpers";
import { simulationRequestSchema } from "./helpers/scenarioSchema";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "./helpers/apiResponseHelpers";
import { buildSimulationFactSheet } from "./factSheetService";
import { runAiPipeline } from "./aiResponseService";
import { buildSimulationTemplate } from "./helpers/templateHelpers";
import { sha256Hex, canonicalJson } from "./helpers/hashHelpers";
import type { Actor } from "@/types/auth";
import type { RiskAssessment } from "@/types/risk";
import type {
  AssessmentSummary,
  IndicatorDelta,
  SimulationResult,
} from "@/types/simulation";

function toAssessmentSummary(assessment: RiskAssessment): AssessmentSummary {
  const dpdInd = assessment.indicators.find((i) => i.key === "dpdLevel");
  const currentDpd =
    (dpdInd?.metrics.currentDpd as number | null | undefined) ?? null;

  return {
    asOfDate: assessment.asOfDate,
    riskScore: assessment.riskScore,
    category: assessment.category,
    confidence: assessment.confidence,
    currentDpd,
    topReasons: assessment.topReasons.map((r) => ({
      key: r.key,
      label: r.label,
      points: r.points,
    })),
    primaryAction: assessment.recommendations[0]?.action ?? null,
  };
}

export async function runSimulation(
  actor: Actor,
  borrowerId: string,
  rawRequest: unknown
): Promise<SimulationResult> {
  requireRole(actor, ["ADMIN", "MANAGER", "ANALYST"]);
  await assertBorrowerAccess(actor, borrowerId, "STAFF_READ");

  const parsed = simulationRequestSchema.safeParse(rawRequest);
  if (!parsed.success) {
    throw new ValidationError(
      parsed.error.issues[0]?.message ?? "Invalid simulation request",
      parsed.error.issues
    );
  }

  const row = await getScopedBorrowerById(actor, borrowerId);
  if (!row) {
    throw new NotFoundError(`No record for ${borrowerId} is available to you.`);
  }

  const baselineAssessment = evaluateRecordInMemory(row.record);
  if (baselineAssessment.assessmentStatus === "not_assessed") {
    throw new ConflictError(
      "Simulation needs repayment history.",
      "NOT_ASSESSABLE"
    );
  }

  const { simulatedRecord, simAsOfDate, assumptionsApplied } =
    applyScenariosToRecord(
      row.record,
      parsed.data.scenarios,
      parsed.data.evaluateAfterDays
    );

  const simulatedAssessment = evaluateRecordInMemory(simulatedRecord);

  const baselineSummary = toAssessmentSummary(baselineAssessment);
  const simulatedSummary = toAssessmentSummary(simulatedAssessment);

  const baseRank = sortRankCategory(baselineSummary.category);
  const simRank = sortRankCategory(simulatedSummary.category);
  const categoryChange: SimulationResult["categoryChange"] =
    simRank > baseRank ? "worse" : simRank < baseRank ? "better" : "same";

  const indicatorDeltas: IndicatorDelta[] = baselineAssessment.indicators.map(
    (baseInd, i) => {
      const simInd = simulatedAssessment.indicators[i];
      return {
        key: baseInd.key,
        label: baseInd.label,
        baselinePoints: baseInd.points,
        simulatedPoints: simInd.points,
        delta: simInd.points - baseInd.points,
      };
    }
  );

  const factSheet = buildSimulationFactSheet({
    borrowerId,
    baseline: baselineSummary,
    simulated: simulatedSummary,
    indicatorDeltas,
    assumptionsApplied,
    scenarios: parsed.data.scenarios,
  });

  const scenarioHash = sha256Hex(
    canonicalJson({
      dataHash: baselineAssessment.dataHash,
      scenarios: parsed.data.scenarios,
      evaluateAfterDays:
        parsed.data.evaluateAfterDays ??
        RISK_CONFIG.SIMULATION.defaultEvaluateAfterDays,
    })
  );

  const narrative = await runAiPipeline({
    actor,
    purpose: "SIMULATION_NARRATIVE",
    factSheet,
    dataHash: baselineAssessment.dataHash,
    cacheScopeHash: scenarioHash,
    inputText: JSON.stringify(parsed.data.scenarios),
    buildTemplate: () =>
      buildSimulationTemplate({
        borrowerId,
        baseline: baselineSummary,
        simulated: simulatedSummary,
        indicatorDeltas,
        factSheet,
      }),
  });

  return {
    hypothetical: true,
    borrowerId,
    scenarios: parsed.data.scenarios,
    baseline: baselineSummary,
    simulated: simulatedSummary,
    simAsOfDate,
    categoryChange,
    indicatorDeltas,
    newRecommendations: simulatedAssessment.recommendations,
    assumptionsApplied,
    narrative,
  };
}
