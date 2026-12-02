import { NextRequest } from "next/server";
import { requireActor } from "@/services/authService";
import { getPortfolioTrend } from "@/services/portfolioService";
import { handleApiError, ok } from "@/services/helpers/apiResponseHelpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireActor();
    const monthsParam = request.nextUrl.searchParams.get("months");
    const months = monthsParam ? Number(monthsParam) : undefined;
    const result = await getPortfolioTrend(actor, months);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
