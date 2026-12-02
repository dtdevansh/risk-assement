import { requireActor } from "@/services/authService";
import { handleApiError, ok } from "@/services/helpers/apiResponseHelpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const actor = await requireActor({ allowPasswordChangeRequired: true });
    return ok({
      id: actor.id,
      name: actor.name,
      email: actor.email,
      role: actor.role,
      mustChangePassword: actor.mustChangePassword,
      ...(actor.borrowerId ? { borrowerId: actor.borrowerId } : {}),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
