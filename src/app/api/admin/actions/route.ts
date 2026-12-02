import { NextRequest } from "next/server";
import { requireActor } from "@/services/authService";
import { listAdminActions } from "@/services/adminAuditService";
import { handleApiError, ok } from "@/services/helpers/apiResponseHelpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireActor();
    const sp = request.nextUrl.searchParams;
    const page = sp.get("page") ? Number(sp.get("page")) : undefined;
    const pageSize = sp.get("pageSize")
      ? Number(sp.get("pageSize"))
      : undefined;

    const result = await listAdminActions(actor, { page, pageSize });
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
