import { NextRequest } from "next/server";
import { requireActor } from "@/services/authService";
import { createUser, listUsers } from "@/services/userService";
import {
  created,
  handleApiError,
  ok,
} from "@/services/helpers/apiResponseHelpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireActor();
    const sp = request.nextUrl.searchParams;
    const role = sp.get("role") ?? undefined;
    const unlinked = sp.get("unlinked") === "true";
    const activeParam = sp.get("active");
    const active =
      activeParam === "true"
        ? true
        : activeParam === "false"
          ? false
          : undefined;
    const search = sp.get("search") ?? undefined;
    const page = sp.get("page") ? Number(sp.get("page")) : undefined;
    const pageSize = sp.get("pageSize")
      ? Number(sp.get("pageSize"))
      : undefined;

    const result = await listUsers(actor, {
      role,
      unlinked,
      active,
      search,
      page,
      pageSize,
    });
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireActor();
    const body = await request.json().catch(() => ({}));
    const result = await createUser(actor, body);
    return created(result);
  } catch (error) {
    return handleApiError(error);
  }
}
