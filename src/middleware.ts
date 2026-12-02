import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/services/helpers/sessionHelpers";
import type { Role } from "@/types/auth";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

const ROLE_PREFIX_RULES: { prefix: string; roles: Role[] }[] = [
  { prefix: "/admin", roles: ["ADMIN"] },
  { prefix: "/portfolio", roles: ["ADMIN", "MANAGER"] },
  { prefix: "/audit", roles: ["ADMIN", "MANAGER"] },
  { prefix: "/dashboard", roles: ["ADMIN", "MANAGER", "ANALYST"] },
  { prefix: "/alerts", roles: ["ADMIN", "MANAGER", "ANALYST"] },
  { prefix: "/borrowers", roles: ["ADMIN", "MANAGER", "ANALYST"] },
  { prefix: "/me", roles: ["BORROWER"] },
];

function isPublicPage(pathname: string): boolean {
  return pathname === "/login";
}

function isPublicApi(pathname: string): boolean {
  return pathname === "/api/auth/login" || pathname === "/api/auth/logout";
}

function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) {
    return false;
  }
  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = forwardedHost ?? request.headers.get("host");
  if (!host) {
    return false;
  }
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith("/api/");

  if (isApi && MUTATING_METHODS.has(request.method)) {
    if (!isSameOrigin(request)) {
      return NextResponse.json(
        {
          error: {
            code: "CSRF_FORBIDDEN",
            message: "Missing or mismatched Origin header",
          },
        },
        { status: 403 }
      );
    }
  }

  if (isPublicPage(pathname) || isPublicApi(pathname)) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value ?? "";
  const session = token ? await verifySessionToken(token) : null;

  if (!session) {
    if (isApi) {
      return NextResponse.json(
        {
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication required",
          },
        },
        { status: 401 }
      );
    }
    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/") {
      loginUrl.searchParams.set("next", pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  if (session.mcp) {
    if (isApi) {
      if (!pathname.startsWith("/api/auth/")) {
        return NextResponse.json(
          {
            error: {
              code: "PASSWORD_CHANGE_REQUIRED",
              message: "Password change required before accessing this API",
            },
          },
          { status: 403 }
        );
      }
      return NextResponse.next();
    }

    if (pathname !== "/change-password") {
      return NextResponse.redirect(new URL("/change-password", request.url));
    }
    return NextResponse.next();
  }

  if (!isApi) {
    const rule = ROLE_PREFIX_RULES.find(
      (r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`)
    );
    if (rule && !rule.roles.includes(session.role)) {
      return new NextResponse("Forbidden: insufficient role permissions.", {
        status: 403,
      });
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
