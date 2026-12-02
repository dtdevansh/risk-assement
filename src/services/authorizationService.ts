import "server-only";

import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { ForbiddenError, NotFoundError } from "./helpers/apiResponseHelpers";
import type { Actor, Role } from "@/types/auth";

export function requireRole(actor: Actor, roles: Role[]): void {
  if (!roles.includes(actor.role)) {
    throw new ForbiddenError(
      "You do not have permission to access this resource."
    );
  }
}

export function borrowerScope(actor: Actor): Prisma.BorrowerProfileWhereInput {
  switch (actor.role) {
    case "ADMIN":
    case "MANAGER":
      return {};
    case "ANALYST":
      return { assignedAnalystId: actor.id };
    case "BORROWER":
      return { userId: actor.id };
  }
}

export async function assertBorrowerAccess(
  actor: Actor,
  borrowerId: string,
  purpose: "STAFF_READ" | "SELF_EXPLANATION"
): Promise<void> {
  if (purpose === "STAFF_READ") {
    if (actor.role === "BORROWER") {
      throw new ForbiddenError(
        "Borrowers cannot access staff borrower endpoints."
      );
    }
    const found = await prisma.borrowerProfile.findFirst({
      where: {
        borrowerId,
        ...borrowerScope(actor),
      },
      select: { borrowerId: true },
    });
    if (!found) {
      throw new NotFoundError(
        `No record for ${borrowerId} is available to you.`
      );
    }
    return;
  }

  requireRole(actor, ["BORROWER"]);
  const found = await prisma.borrowerProfile.findFirst({
    where: {
      borrowerId,
      userId: actor.id,
    },
    select: { borrowerId: true },
  });
  if (!found) {
    throw new NotFoundError(
      `No record for ${borrowerId} is available to you.`
    );
  }
}
