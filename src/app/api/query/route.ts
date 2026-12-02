import { NextRequest } from "next/server";
import { requireActor } from "@/services/authService";
import { answerAnalystQuery } from "@/services/analystQueryService";
import { handleApiError, ok } from "@/services/helpers/apiResponseHelpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const actor = await requireActor();
    const body = await request.json().catch(() => ({}));
    const result = await answerAnalystQuery(actor, body);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
