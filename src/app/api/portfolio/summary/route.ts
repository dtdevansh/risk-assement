import { requireActor } from "@/services/authService";
import { getPortfolioSummary } from "@/services/portfolioService";
import { handleApiError, ok } from "@/services/helpers/apiResponseHelpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const actor = await requireActor();
    const result = await getPortfolioSummary(actor);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
