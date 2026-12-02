import { NextRequest } from "next/server";
import { requireActor } from "@/services/authService";
import {
  createBorrowerProfile,
  listAdminBorrowers,
} from "@/services/borrowerAdminService";
import {
  created,
  handleApiError,
  ok,
} from "@/services/helpers/apiResponseHelpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const actor = await requireActor();
    const result = await listAdminBorrowers(actor);
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireActor();
    const body = await request.json().catch(() => ({}));
    const result = await createBorrowerProfile(actor, body);
    return created({ borrower: result });
  } catch (error) {
    return handleApiError(error);
  }
}
