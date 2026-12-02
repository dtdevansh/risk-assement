import "server-only";

import { cookies } from "next/headers";
import { prisma } from "./db";
import { ensureAdminOnce } from "./seedService";
import {
  ForbiddenError,
  ServerConfigError,
  UnauthorizedError,
  ValidationError,
} from "./helpers/apiResponseHelpers";
import { hashPassword, verifyPassword } from "./helpers/passwordHelpers";
import {
  checkLoginRateLimit,
  clearLoginFailuresForEmail,
  recordLoginFailure,
} from "./helpers/rateLimitHelpers";
import {
  getSessionTtlHours,
  isAuthSecretConfigured,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
} from "./helpers/sessionHelpers";
import {
  changePasswordInputSchema,
  loginInputSchema,
} from "./helpers/userSchema";
import type { Actor, Role } from "@/types/auth";

export interface AuthSessionResult {
  actor: Actor;
  token: string;
  maxAgeSeconds: number;
}

function ensureSecretConfigured(): void {
  if (!isAuthSecretConfigured()) {
    throw new ServerConfigError(
      "AUTH_SECRET must be configured with at least 32 characters."
    );
  }
}

function toActor(user: {
  id: string;
  email: string;
  name: string;
  role: string;
  isActive: boolean;
  mustChangePassword: boolean;
  sessionVersion: number;
  borrowerProfile?: { borrowerId: string } | null;
}): Actor {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as Role,
    isActive: user.isActive,
    mustChangePassword: user.mustChangePassword,
    sessionVersion: user.sessionVersion,
    ...(user.borrowerProfile?.borrowerId
      ? { borrowerId: user.borrowerProfile.borrowerId }
      : {}),
  };
}

export async function login(
  rawInput: unknown,
  clientIp: string
): Promise<AuthSessionResult> {
  ensureSecretConfigured();
  await ensureAdminOnce();

  const parsed = loginInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ValidationError(
      parsed.error.issues[0]?.message ?? "Invalid login payload",
      parsed.error.issues
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
  const password = parsed.data.password;

  checkLoginRateLimit(email, clientIp);

  const user = await prisma.user.findUnique({
    where: { email },
    include: { borrowerProfile: { select: { borrowerId: true } } },
  });

  if (!user || !user.isActive) {
    recordLoginFailure(email, clientIp);
    throw new UnauthorizedError("Invalid email or password.");
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    recordLoginFailure(email, clientIp);
    throw new UnauthorizedError("Invalid email or password.");
  }

  clearLoginFailuresForEmail(email);

  const ttlHours = getSessionTtlHours();
  const token = await signSessionToken(
    {
      sub: user.id,
      role: user.role as Role,
      sv: user.sessionVersion,
      mcp: user.mustChangePassword,
    },
    ttlHours
  );

  return {
    actor: toActor(user),
    token,
    maxAgeSeconds: ttlHours * 3600,
  };
}

export async function requireActor(options?: {
  allowPasswordChangeRequired?: boolean;
}): Promise<Actor> {
  ensureSecretConfigured();

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    throw new UnauthorizedError("Authentication required");
  }

  const payload = await verifySessionToken(token);
  if (!payload) {
    throw new UnauthorizedError("Invalid or expired session");
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    include: { borrowerProfile: { select: { borrowerId: true } } },
  });

  if (!user || !user.isActive || user.sessionVersion !== payload.sv) {
    throw new UnauthorizedError("Session is no longer valid");
  }

  if (user.mustChangePassword && !options?.allowPasswordChangeRequired) {
    throw new ForbiddenError(
      "Password change required before accessing this resource",
      "PASSWORD_CHANGE_REQUIRED"
    );
  }

  return toActor(user);
}

export async function getOptionalActor(): Promise<Actor | null> {
  try {
    return await requireActor({ allowPasswordChangeRequired: true });
  } catch {
    return null;
  }
}

export async function changePassword(
  actor: Actor,
  rawInput: unknown
): Promise<AuthSessionResult> {
  ensureSecretConfigured();

  const parsed = changePasswordInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ValidationError(
      parsed.error.issues[0]?.message ?? "Invalid password payload",
      parsed.error.issues
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: actor.id },
    include: { borrowerProfile: { select: { borrowerId: true } } },
  });

  if (!user || !user.isActive) {
    throw new UnauthorizedError("User account not active");
  }

  const currentMatches = await verifyPassword(
    parsed.data.currentPassword,
    user.passwordHash
  );
  if (!currentMatches) {
    throw new UnauthorizedError("Current password is incorrect.");
  }

  const newHash = await hashPassword(parsed.data.newPassword);
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: newHash,
      mustChangePassword: false,
      sessionVersion: { increment: 1 },
    },
    include: { borrowerProfile: { select: { borrowerId: true } } },
  });

  const ttlHours = getSessionTtlHours();
  const token = await signSessionToken(
    {
      sub: updated.id,
      role: updated.role as Role,
      sv: updated.sessionVersion,
      mcp: updated.mustChangePassword,
    },
    ttlHours
  );

  return {
    actor: toActor(updated),
    token,
    maxAgeSeconds: ttlHours * 3600,
  };
}
