import { NextRequest } from "next/server";
import { requireActor } from "@/services/authService";
import { assignAnalyst } from "@/services/borrowerAdminService";
import { handleApiError, ok } from "@/services/helpers/apiResponseHelpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireActor();
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const result = await assignAnalyst(actor, id, body);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
