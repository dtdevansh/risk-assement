import { NextRequest } from "next/server";
import { login } from "@/services/authService";
import { handleApiError, ok } from "@/services/helpers/apiResponseHelpers";
import { SESSION_COOKIE_NAME } from "@/services/helpers/sessionHelpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const forwardedFor = request.headers.get("x-forwarded-for");
    const ip =
      forwardedFor?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "127.0.0.1";

    const result = await login(body, ip);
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
