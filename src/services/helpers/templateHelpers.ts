import "server-only";

import { BORROWER_STEP_TEMPLATES } from "../aiConfig";
import { formatInr } from "./formatHelpers";
import type {
  AnalystExplanationContent,
  BorrowerExplanationContent,
  Fact,
  FactSheet,
  PortfolioNarrativeContent,
  QueryAnswerContent,
  SimulationNarrativeContent,
} from "@/types/ai";
import type { RiskAssessment } from "@/types/risk";
import type { PortfolioSummary, PortfolioTrend } from "@/types/portfolio";
import type {
  AssessmentSummary,
  IndicatorDelta,
} from "@/types/simulation";

function findFactByPrefix(facts: Fact[], prefix: string): Fact | undefined {
  return facts.find((f) => f.label.startsWith(prefix));
}

function findFactExact(facts: Fact[], label: string): Fact | undefined {
  return facts.find((f) => f.label === label);
}

function cleanLabelForTemplate(label: string): string {
  return label
    .replace(/\s*\(90d\)/g, "")
    .replace(/90d/g, "recent")
    .replace(/3mAgo/g, "prior")
    .trim();
}

export function buildAnalystTemplate(
  assessment: RiskAssessment,
  factSheet: FactSheet
): AnalystExplanationContent {
  const facts = factSheet.facts;
  const catFact = findFactExact(facts, "Risk category") ?? facts[0];
  const scoreFact = findFactExact(facts, "Risk score");
  const confFact = findFactExact(facts, "Confidence");

  if (assessment.assessmentStatus === "not_assessed" || !assessment.category) {
    const gapFact = findFactExact(facts, "Data gaps");
    const missingText =
      assessment.dataGaps.length > 0
        ? assessment.dataGaps.slice(0, 2).join("; ")
        : "repayment and account activity data";
    const actionId = gapFact?.id ?? catFact?.id ?? "F1";
    return {
      summary: {
        text: `Not enough data to assess ${assessment.borrowerId} as of ${assessment.asOfDate}. Missing: ${missingText}.`,
        factIds: [catFact?.id ?? "F1", ...(gapFact ? [gapFact.id] : [])],
      },
      reasons: [],
      actions: assessment.recommendations.map((r) => ({
        action: r.action,
        text: "Conduct manual analyst review before relying on automated signals.",
        factIds: [actionId],
      })),
      dataGaps: assessment.dataGaps,
    };
  }

  const summaryFactIds = [
    catFact.id,
    ...(scoreFact ? [scoreFact.id] : []),
    ...(confFact ? [confFact.id] : []),
  ];
  const summaryText = `${assessment.borrowerId} is rated ${assessment.category} with score ${assessment.riskScore} and ${assessment.confidence} confidence as of ${assessment.asOfDate}.`;

  const reasons = assessment.topReasons.slice(0, 3).map((ind) => {
    const pointsFact = findFactExact(facts, `${ind.label} points`);
    const indicatorFacts = facts.filter((f) =>
      f.label.startsWith(`${ind.label}:`)
    );
    const citedFacts = [
      ...(pointsFact ? [pointsFact] : []),
      ...indicatorFacts,
    ];
    const factIds =
      citedFacts.length > 0 ? citedFacts.map((f) => f.id) : [catFact.id];

    let text = `${cleanLabelForTemplate(ind.label)} contributed ${ind.points} points.`;
    if (ind.key === "dpdLevel" && typeof ind.metrics.currentDpd === "number") {
      text = `Current DPD is ${ind.metrics.currentDpd} days (${ind.points} points).`;
    } else if (
      ind.key === "dpdTrend" &&
      typeof ind.metrics.slopeDaysPerInstallment === "number"
    ) {
      text = `DPD trend slope is ${ind.metrics.slopeDaysPerInstallment} with ${String(ind.metrics.consecutiveIncreases)} consecutive increases (${ind.points} points).`;
    } else if (
      ind.key === "autoDebitFailures" &&
      typeof ind.metrics.failedCount90d === "number"
    ) {
      text = `${ind.metrics.failedCount90d} failed auto-debits out of ${String(ind.metrics.attemptCount90d)} attempts (${ind.points} points).`;
    } else if (
      ind.key === "partialOrMissedPayments" &&
      typeof ind.metrics.shortfallAmount === "number"
    ) {
      text = `${String(ind.metrics.partialCount)} partial and ${String(ind.metrics.missedCount)} missed payments, shortfall ${formatInr(ind.metrics.shortfallAmount)} (${ind.points} points).`;
    } else if (
      ind.key === "incomeDecline" &&
      typeof ind.metrics.declinePct === "number"
    ) {
      text = `Monthly income declined by ${ind.metrics.declinePct}% (${ind.points} points).`;
    } else if (
      ind.key === "utilizationRise" &&
      typeof ind.metrics.latestUtilizationPct === "number"
    ) {
      text = `Credit utilization reached ${ind.metrics.latestUtilizationPct}%, up ${String(ind.metrics.deltaPp)} pp (${ind.points} points).`;
    } else if (
      ind.key === "balanceDecline" &&
      typeof ind.metrics.declinePct === "number"
    ) {
      text = `Account balance declined by ${ind.metrics.declinePct}% (${ind.points} points).`;
    }

    return { text, factIds };
  });

  const actionFact = findFactExact(facts, "Recommended actions") ?? catFact;
  const actions = assessment.recommendations.map((rec) => {
    const shortMap: Record<typeof rec.action, string> = {
      PROACTIVE_CALL: "Place a proactive call with the borrower promptly.",
      PAYMENT_PLAN_OFFER: "Offer a structured payment plan for pending dues.",
      RESTRUCTURING_REVIEW: "Initiate formal loan restructuring review.",
      MANUAL_ANALYST_REVIEW: "Complete a manual analyst review of the account.",
      SOFT_REMINDER: "Send a gentle payment reminder before next due date.",
    };
    return {
      action: rec.action,
      text: shortMap[rec.action],
      factIds: [actionFact.id],
    };
  });

  return {
    summary: { text: summaryText, factIds: summaryFactIds },
    reasons,
    actions,
    dataGaps: assessment.dataGaps,
  };
}

export function buildBorrowerTemplate(
  assessment: RiskAssessment,
  factSheet: FactSheet
): BorrowerExplanationContent {
  const facts = factSheet.facts;
  const statusFact = findFactExact(facts, "Account status") ?? facts[0];
  const dpdFact = findFactExact(facts, "Days overdue");
  const shortfallFact = findFactExact(facts, "Overdue shortfall (INR)");
  const onTimeFact = findFactExact(facts, "Recent on-time payments");
  const lateFact = findFactExact(facts, "Recent late or unpaid installments");
  const failedDebitFact = findFactExact(facts, "Failed auto-debit attempts (90d)");
  const utilFact = findFactExact(facts, "Credit utilization (%)");
  const incomeFact = findFactExact(facts, "Income change (%)");
  const balanceFact = findFactExact(facts, "Account balance change (%)");

  const statusLabel = factSheet.statusLabel ?? "Action needed";

  const summaryText = `Your account status as of ${assessment.asOfDate} is ${statusLabel}.`;

  const reasons: { text: string; factIds: string[] }[] = [];

  if (dpdFact && typeof dpdFact.value === "number" && dpdFact.value > 0) {
    const ids = [dpdFact.id, ...(shortfallFact ? [shortfallFact.id] : [])];
    const shortfallSuffix =
      shortfallFact && typeof shortfallFact.value === "number" && shortfallFact.value > 0
        ? ` with ${formatInr(shortfallFact.value)} overdue`
        : "";
    reasons.push({
      text: `Your payment is currently ${dpdFact.value} days past the due date${shortfallSuffix}.`,
      factIds: ids,
    });
  } else if (lateFact && typeof lateFact.value === "number" && lateFact.value > 0) {
    reasons.push({
      text: `You had ${lateFact.value} recent delayed or unpaid installment(s) alongside ${String(onTimeFact?.value ?? 0)} on-time payment(s).`,
      factIds: [lateFact.id, ...(onTimeFact ? [onTimeFact.id] : [])],
    });
  }

  if (
    failedDebitFact &&
    typeof failedDebitFact.value === "number" &&
    failedDebitFact.value > 0 &&
    reasons.length < 3
  ) {
    reasons.push({
      text: `${failedDebitFact.value} recent auto-debit attempt(s) did not go through.`,
      factIds: [failedDebitFact.id],
    });
  }

  if (
    utilFact &&
    typeof utilFact.value === "number" &&
    utilFact.value >= 50 &&
    reasons.length < 3
  ) {
    reasons.push({
      text: `Your credit line usage is currently at ${utilFact.value}%.`,
      factIds: [utilFact.id],
    });
  }

  if (
    incomeFact &&
    typeof incomeFact.value === "number" &&
    incomeFact.value >= 10 &&
    reasons.length < 3
  ) {
    reasons.push({
      text: `Recorded monthly inflows decreased by ${incomeFact.value}% recently.`,
      factIds: [incomeFact.id],
    });
  }

  if (
    balanceFact &&
    typeof balanceFact.value === "number" &&
    balanceFact.value >= 15 &&
    reasons.length < 3
  ) {
    reasons.push({
      text: `Your average account balance changed by ${balanceFact.value}% recently.`,
      factIds: [balanceFact.id],
    });
  }

  const nextSteps = (factSheet.allowedSteps ?? ["CONTACT_SUPPORT"]).map(
    (stepId) => {
      let factIds = [statusFact.id];
      if (stepId === "PAY_OVERDUE" && dpdFact) factIds = [dpdFact.id];
      if (stepId === "KEEP_BALANCE_BEFORE_EMI" && failedDebitFact)
        factIds = [failedDebitFact.id];
      if (stepId === "REREGISTER_MANDATE") {
        const revFact = findFactExact(facts, "Auto-debit mandate revoked");
        if (revFact) factIds = [revFact.id];
      }
      return {
        stepId,
        text: BORROWER_STEP_TEMPLATES[stepId],
        factIds,
      };
    }
  );

  return {
    summary: { text: summaryText, factIds: [statusFact.id] },
    reasons: reasons.slice(0, 3),
    nextSteps,
  };
}

export function buildSimulationTemplate(params: {
  borrowerId: string;
  baseline: AssessmentSummary;
  simulated: AssessmentSummary;
  indicatorDeltas: IndicatorDelta[];
  factSheet: FactSheet;
}): SimulationNarrativeContent {
  const facts = params.factSheet.facts;
  const baseCat = findFactExact(facts, "Baseline category");
  const baseScore = findFactExact(facts, "Baseline risk score");
  const simCat = findFactExact(facts, "Simulated category");
  const simScore = findFactExact(facts, "Simulated risk score");

  const summaryIds = [
    ...(baseCat ? [baseCat.id] : []),
    ...(baseScore ? [baseScore.id] : []),
    ...(simCat ? [simCat.id] : []),
    ...(simScore ? [simScore.id] : []),
  ];

  const summaryText = `Under this hypothetical scenario, ${params.borrowerId} would move from ${params.baseline.riskScore} ${params.baseline.category} to ${params.simulated.riskScore} ${params.simulated.category}.`;

  const changes: { text: string; factIds: string[] }[] = [];
  const topDeltas = [...params.indicatorDeltas]
    .filter((d) => d.delta !== 0)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .slice(0, 3);

  for (const d of topDeltas) {
    const f = findFactByPrefix(facts, `${d.label} points`);
    if (f) {
      changes.push({
        text: `${cleanLabelForTemplate(d.label)} points would change from ${d.baselinePoints} to ${d.simulatedPoints}.`,
        factIds: [f.id],
      });
    }
  }

  const simDpd = findFactExact(facts, "Simulated current DPD");
  const baseDpd = findFactExact(facts, "Baseline current DPD");
  if (
    changes.length < 3 &&
    simDpd &&
    baseDpd &&
    simDpd.value !== baseDpd.value
  ) {
    changes.push({
      text: `Days past due would shift from ${String(baseDpd.value)} to ${String(simDpd.value)}.`,
      factIds: [baseDpd.id, simDpd.id],
    });
  }

  return {
    summary: {
      text: summaryText,
      factIds: summaryIds.length > 0 ? summaryIds : [facts[0].id],
    },
    changes,
  };
}

export function buildPortfolioTemplate(
  summary: PortfolioSummary,
  _trend: PortfolioTrend,
  factSheet: FactSheet
): PortfolioNarrativeContent {
  const facts = factSheet.facts;
  const totalFact = findFactExact(facts, "Total borrowers") ?? facts[0];
  const expFact = findFactExact(facts, "Total exposure (INR)");
  const riskExpFact = findFactExact(facts, "Exposure at risk (INR)");
  const riskPctFact = findFactExact(facts, "Exposure at risk (%)");

  const summaryIds = [
    totalFact.id,
    ...(expFact ? [expFact.id] : []),
    ...(riskExpFact ? [riskExpFact.id] : []),
    ...(riskPctFact ? [riskPctFact.id] : []),
  ];

  const summaryText = `Portfolio holds ${summary.kpis.totalBorrowers} borrowers with ${formatInr(summary.kpis.totalExposure)} total exposure and ${formatInr(summary.kpis.exposureAtRisk)} (${summary.kpis.exposureAtRiskPct}%) at risk.`;

  const points: { text: string; factIds: string[] }[] = [];

  const critFact = findFactExact(facts, "Critical borrowers");
  const highFact = findFactExact(facts, "High Risk borrowers");
  if (critFact && highFact) {
    points.push({
      text: `${String(critFact.value)} borrowers are Critical and ${String(highFact.value)} are High Risk.`,
      factIds: [critFact.id, highFact.id],
    });
  }

  const upFact = findFactExact(facts, "Portfolio upgrades vs prior month");
  const downFact = findFactExact(facts, "Portfolio downgrades vs prior month");
  if (upFact && downFact) {
    points.push({
      text: `Month-over-month migration shows ${String(upFact.value)} upgrades and ${String(downFact.value)} downgrades.`,
      factIds: [upFact.id, downFact.id],
    });
  }

  const notAssessedFact = findFactExact(facts, "Not assessed count");
  const unassignedFact = findFactExact(facts, "Unassigned count");
  if (notAssessedFact && unassignedFact) {
    points.push({
      text: `${String(notAssessedFact.value)} borrowers remain Not assessed and ${String(unassignedFact.value)} are unassigned.`,
      factIds: [notAssessedFact.id, unassignedFact.id],
    });
  }

  const topDriverFact = findFactByPrefix(facts, "Driver ");
  if (topDriverFact && points.length < 4) {
    points.push({
      text: `${topDriverFact.label.replace(/^Driver\s+/, "").replace(/\s+top-reason count$/, "")} is a top driver across ${String(topDriverFact.value)} borrowers.`,
      factIds: [topDriverFact.id],
    });
  }

  return {
    summary: { text: summaryText, factIds: summaryIds },
    points: points.slice(0, 4),
  };
}

export function buildQueryTemplate(
  factSheet: FactSheet,
  intent: string,
  question: string
): QueryAnswerContent {
  const facts = factSheet.facts;
  if (facts.length === 0) {
    return {
      answer: [
        {
          text: "That information is not in the available data.",
          factIds: [],
        },
      ],
    };
  }

  const subject = factSheet.subjectId ?? "The borrower";
  const catFact = findFactExact(facts, "Risk category") ?? facts[0];
  const scoreFact = findFactExact(facts, "Risk score");
  const confFact = findFactExact(facts, "Confidence");

  if (intent === "TREND") {
    const dirFact = findFactExact(facts, "Trend direction") ?? facts[0];
    const scoredFacts = facts.filter((f) => f.label.endsWith(" score"));
    const first = scoredFacts[0];
    const last = scoredFacts[scoredFacts.length - 1];
    if (first && last && first.id !== last.id) {
      return {
        answer: [
          {
            text: `${subject}'s risk trend is ${String(dirFact.value)}, moving from score ${String(first.value)} to ${String(last.value)}.`,
            factIds: [dirFact.id, first.id, last.id],
          },
        ],
      };
    }
    return {
      answer: [
        {
          text: `${subject}'s risk trend status is ${String(dirFact.value)}.`,
          factIds: [dirFact.id],
        },
      ],
    };
  }

  if (intent === "RECOMMENDATION") {
    const actFact = findFactExact(facts, "Recommended actions");
    if (actFact) {
      return {
        answer: [
          {
            text: `Recommended actions for ${subject} are ${String(actFact.value)} based on ${String(catFact.value)} category.`,
            factIds: [actFact.id, catFact.id],
          },
        ],
      };
    }
  }

  if (intent === "INDICATOR_DETAIL") {
    const q = question.toLowerCase();
    let prefix = "Current days past due";
    if (q.includes("auto-debit") || q.includes("mandate"))
      prefix = "Failed auto-debits";
    else if (q.includes("utili")) prefix = "Rising credit utilization";
    else if (q.includes("income") || q.includes("salary"))
      prefix = "Reduced income inflows";
    else if (q.includes("balance")) prefix = "Declining account balance";
    else if (q.includes("partial") || q.includes("missed"))
      prefix = "Partial / skipped payments";

    const pts = findFactExact(facts, `${prefix} points`);
    const related = facts.filter((f) => f.label.startsWith(`${prefix}:`));
    if (pts || related.length > 0) {
      const cited = [...(pts ? [pts] : []), ...related.slice(0, 2)];
      const parts = cited.map(
        (f) => `${cleanLabelForTemplate(f.label)}: ${String(f.value)}`
      );
      return {
        answer: [
          {
            text: `${subject} — ${parts.join("; ")}.`.slice(0, 220),
            factIds: cited.map((f) => f.id),
          },
        ],
      };
    }
  }

  const pointFacts = facts
    .filter((f) => f.label.endsWith(" points") && typeof f.value === "number" && f.value > 0)
    .sort((a, b) => Number(b.value) - Number(a.value))
    .slice(0, 3);

  const answerItems: { text: string; factIds: string[] }[] = [
    {
      text: `${subject} is classified as ${String(catFact.value)}${scoreFact ? ` with score ${String(scoreFact.value)}` : ""}${confFact ? ` (${String(confFact.value)} confidence)` : ""}.`,
      factIds: [
        catFact.id,
        ...(scoreFact ? [scoreFact.id] : []),
        ...(confFact ? [confFact.id] : []),
      ],
    },
  ];

  if (pointFacts.length > 0) {
    const driversText = pointFacts
      .map(
        (f) =>
          `${cleanLabelForTemplate(f.label.replace(/ points$/, ""))} (${String(f.value)} pts)`
      )
      .join(", ");
    answerItems.push({
      text: `Top drivers: ${driversText}.`,
      factIds: pointFacts.map((f) => f.id),
    });
  }

  return { answer: answerItems };
}
