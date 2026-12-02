import { NextRequest } from "next/server";
import { requireActor } from "@/services/authService";
import { getAnalystExplanation } from "@/services/explanationService";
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
    const refresh = request.nextUrl.searchParams.get("refresh") === "true";
    const result = await getAnalystExplanation(actor, id, refresh);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
