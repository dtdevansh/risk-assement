import { NextRequest } from "next/server";
import { changePassword, requireActor } from "@/services/authService";
import { handleApiError, ok } from "@/services/helpers/apiResponseHelpers";
import { SESSION_COOKIE_NAME } from "@/services/helpers/sessionHelpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const actor = await requireActor({ allowPasswordChangeRequired: true });
    const body = await request.json().catch(() => ({}));
    const result = await changePassword(actor, body);

    const response = ok({ actor: result.actor });
    response.cookies.set(SESSION_COOKIE_NAME, result.token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: result.maxAgeSeconds,
    });
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
