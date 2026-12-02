import { NextRequest } from "next/server";
import { requireActor } from "@/services/authService";
import { getBorrowerDetailForActor } from "@/services/riskAssessmentService";
import { handleApiError, ok } from "@/services/helpers/apiResponseHelpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireActor();
    const { id } = await context.params;
    const result = await getBorrowerDetailForActor(actor, id);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
