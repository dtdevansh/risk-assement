import { NextRequest } from "next/server";
import { requireActor } from "@/services/authService";
import { listAlertsForActor } from "@/services/riskAssessmentService";
import { handleApiError, ok } from "@/services/helpers/apiResponseHelpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireActor();
    const severity = request.nextUrl.searchParams.get("severity") ?? undefined;
    const result = await listAlertsForActor(actor, severity);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
