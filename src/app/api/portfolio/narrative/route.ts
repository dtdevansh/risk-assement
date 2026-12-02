import { NextRequest } from "next/server";
import { requireActor } from "@/services/authService";
import { getPortfolioNarrative } from "@/services/explanationService";
import { handleApiError, ok } from "@/services/helpers/apiResponseHelpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireActor();
    const refresh = request.nextUrl.searchParams.get("refresh") === "true";
    const result = await getPortfolioNarrative(actor, refresh);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
