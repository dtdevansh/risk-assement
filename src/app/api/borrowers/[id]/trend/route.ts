import { NextRequest } from "next/server";
import { requireActor } from "@/services/authService";
import { getRiskTrendForActor } from "@/services/riskTrendService";
import { handleApiError, ok } from "@/services/helpers/apiResponseHelpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireActor();
    const { id } = await context.params;
    const monthsParam = request.nextUrl.searchParams.get("months");
    const months = monthsParam ? Number(monthsParam) : undefined;
    const result = await getRiskTrendForActor(actor, id, months);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
