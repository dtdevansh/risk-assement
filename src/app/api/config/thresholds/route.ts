import { requireActor } from "@/services/authService";
import { requireRole } from "@/services/authorizationService";
import { RISK_CONFIG } from "@/services/riskThresholds";
import { AI_LIMITS, PROMPT_VERSION } from "@/services/aiConfig";
import { handleApiError, ok } from "@/services/helpers/apiResponseHelpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const actor = await requireActor();
    requireRole(actor, ["ADMIN", "MANAGER", "ANALYST"]);
    return ok({
      riskConfig: RISK_CONFIG,
      aiConfig: {
        promptVersion: PROMPT_VERSION,
        limits: AI_LIMITS,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
