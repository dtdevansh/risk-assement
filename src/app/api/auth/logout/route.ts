import { ok } from "@/services/helpers/apiResponseHelpers";
import { SESSION_COOKIE_NAME } from "@/services/helpers/sessionHelpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const response = ok({ success: true });
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
