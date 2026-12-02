import { requireActor } from "@/services/authService";
import { getBorrowerSelfExplanation } from "@/services/explanationService";
import { handleApiError, ok } from "@/services/helpers/apiResponseHelpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const actor = await requireActor();
    const result = await getBorrowerSelfExplanation(actor);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
