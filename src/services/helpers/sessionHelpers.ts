import { SignJWT, jwtVerify } from "jose";
import type { Role, SessionPayload } from "@/types/auth";

export const SESSION_COOKIE_NAME = "ews_session";
export const DEFAULT_SESSION_TTL_HOURS = 8;

export function getSessionTtlHours(): number {
  const parsed = Number(process.env.SESSION_TTL_HOURS);
  if (Number.isFinite(parsed) && parsed > 0 && parsed <= 168) {
    return parsed;
  }
  return DEFAULT_SESSION_TTL_HOURS;
}

export function isAuthSecretConfigured(): boolean {
  const secret = process.env.AUTH_SECRET;
  return typeof secret === "string" && secret.length >= 32;
}

function getSecretKey(): Uint8Array | null {
  const secret = process.env.AUTH_SECRET;
  if (typeof secret !== "string" || secret.length < 32) {
    return null;
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(
  payload: Omit<SessionPayload, "iat" | "exp">,
  ttlHours = getSessionTtlHours()
): Promise<string> {
  const key = getSecretKey();
  if (!key) {
    throw new Error("SERVER_NOT_CONFIGURED");
  }

  return new SignJWT({
    role: payload.role,
    sv: payload.sv,
    mcp: payload.mcp,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${ttlHours}h`)
    .sign(key);
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  const key = getSecretKey();
  if (!key || !token) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(token, key, {
      algorithms: ["HS256"],
    });
    if (
      typeof payload.sub !== "string" ||
      typeof payload.role !== "string" ||
      typeof payload.sv !== "number" ||
      typeof payload.mcp !== "boolean"
    ) {
      return null;
    }

    const role = payload.role as Role;
    if (
      role !== "ADMIN" &&
      role !== "MANAGER" &&
      role !== "ANALYST" &&
      role !== "BORROWER"
    ) {
      return null;
    }

    return {
      sub: payload.sub,
      role,
      sv: payload.sv,
      mcp: payload.mcp,
      iat: payload.iat,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

export function getRoleHomePath(role: Role): string {
  switch (role) {
    case "ADMIN":
      return "/admin";
    case "MANAGER":
      return "/portfolio";
    case "ANALYST":
      return "/dashboard";
    case "BORROWER":
      return "/me";
  }
}
