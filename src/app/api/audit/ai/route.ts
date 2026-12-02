import { NextRequest } from "next/server";
import { requireActor } from "@/services/authService";
import { listAiAuditLogs } from "@/services/aiAuditService";
import { handleApiError, ok } from "@/services/helpers/apiResponseHelpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireActor();
    const sp = request.nextUrl.searchParams;
    const result = await listAiAuditLogs(actor, {
      purpose: sp.get("purpose") ?? undefined,
      borrowerId: sp.get("borrowerId") ?? undefined,
      source: sp.get("source") ?? undefined,
      from: sp.get("from") ?? undefined,
      to: sp.get("to") ?? undefined,
      fallbackOnly: sp.get("fallbackOnly") === "true",
      page: sp.get("page") ? Number(sp.get("page")) : undefined,
      pageSize: sp.get("pageSize") ? Number(sp.get("pageSize")) : undefined,
    });
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
