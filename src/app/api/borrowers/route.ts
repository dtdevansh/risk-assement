import { NextRequest } from "next/server";
import { requireActor } from "@/services/authService";
import { listBorrowersForActor } from "@/services/riskAssessmentService";
import { handleApiError, ok } from "@/services/helpers/apiResponseHelpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireActor();
    const sp = request.nextUrl.searchParams;
    const result = await listBorrowersForActor(actor, {
      category: sp.get("category") ?? undefined,
      confidence: sp.get("confidence") ?? undefined,
      assigned: sp.get("assigned") ?? undefined,
      search: sp.get("search") ?? undefined,
      page: sp.get("page") ? Number(sp.get("page")) : undefined,
      pageSize: sp.get("pageSize") ? Number(sp.get("pageSize")) : undefined,
    });
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
