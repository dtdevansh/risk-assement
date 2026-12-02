import "server-only";

import { z } from "zod";
import { RISK_CONFIG } from "../riskThresholds";
import type { Scenario, SimulationRequest } from "@/types/simulation";

const { SIMULATION } = RISK_CONFIG;

export const scenarioSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("MISS_NEXT_EMI"),
    count: z.number().int().min(1).max(SIMULATION.maxMissedCount),
  }),
  z.object({
    type: z.literal("PARTIAL_NEXT_EMI"),
    paidPct: z
      .number()
      .int()
      .min(SIMULATION.minPartialPaidPct)
      .max(SIMULATION.maxPartialPaidPct),
  }),
  z.object({
    type: z.literal("INCOME_CHANGE"),
    pctChange: z
      .number()
      .min(SIMULATION.minIncomePctChange)
      .max(SIMULATION.maxIncomePctChange),
  }),
  z.object({
    type: z.literal("UTILIZATION_CHANGE"),
    utilizationPct: z
      .number()
      .min(SIMULATION.minUtilizationPct)
      .max(SIMULATION.maxUtilizationPct),
  }),
  z.object({
    type: z.literal("CLEAR_OVERDUE"),
  }),
]) satisfies z.ZodType<Scenario>;

export const simulationRequestSchema = z.object({
  scenarios: z
    .array(scenarioSchema)
    .min(1, "At least one scenario is required")
    .max(SIMULATION.maxScenarios, `At most ${SIMULATION.maxScenarios} scenarios allowed`),
  evaluateAfterDays: z
    .number()
    .int()
    .min(SIMULATION.minEvaluateAfterDays)
    .max(SIMULATION.maxEvaluateAfterDays)
    .optional(),
}) satisfies z.ZodType<SimulationRequest>;
