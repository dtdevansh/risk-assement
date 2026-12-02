import "server-only";

import fs from "node:fs";
import path from "node:path";
import { prisma } from "./db";
import { ServerConfigError } from "./helpers/apiResponseHelpers";
import { hashPassword, validatePasswordPolicy } from "./helpers/passwordHelpers";
import { ingestActivityPayloadDirect } from "./ingestionService";
import type { ActivityPayload, Loan } from "@/types/borrower";

let adminEnsuredInProcess = false;

interface SampleBorrowerEntry extends ActivityPayload {
  borrowerId: string;
  displayName: string;
  loan: Loan;
}

const ANALYST_1_BORROWERS = new Set([
  "B101",
  "B102",
  "B103",
  "B104",
  "B105",
  "B106",
  "B107",
  "B123",
]);

const ANALYST_2_BORROWERS = new Set([
  "B108",
  "B109",
  "B110",
  "B111",
  "B112",
  "B114",
]);

export async function ensureAdmin(): Promise<void> {
  const emailRaw = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME?.trim() || "System Admin";
  const resetPassword =
    process.env.ADMIN_RESET_PASSWORD?.trim().toLowerCase() === "true";

  if (!emailRaw || !password) {
    throw new ServerConfigError(
      "ADMIN_EMAIL and ADMIN_PASSWORD must be configured in environment variables."
    );
  }

  const policyError = validatePasswordPolicy(password);
  if (policyError) {
    throw new ServerConfigError(`ADMIN_PASSWORD is invalid: ${policyError}`);
  }

  const existing = await prisma.user.findUnique({
    where: { email: emailRaw },
  });

  if (!existing) {
    const passwordHash = await hashPassword(password);
    await prisma.user.create({
      data: {
        email: emailRaw,
        name,
        passwordHash,
        role: "ADMIN",
        isActive: true,
        mustChangePassword: false,
        sessionVersion: 0,
      },
    });
    adminEnsuredInProcess = true;
    return;
  }

  if (resetPassword) {
    const passwordHash = await hashPassword(password);
    await prisma.user.update({
      where: { id: existing.id },
      data: {
        passwordHash,
        name,
        role: "ADMIN",
        isActive: true,
        mustChangePassword: false,
        sessionVersion: { increment: 1 },
      },
    });
  }

  adminEnsuredInProcess = true;
}

export async function ensureAdminOnce(): Promise<void> {
  if (adminEnsuredInProcess) {
    return;
  }
  await ensureAdmin();
}

async function upsertDemoUser(params: {
  email: string;
  name: string;
  role: "MANAGER" | "ANALYST" | "BORROWER";
  passwordHash: string;
}) {
  return prisma.user.upsert({
    where: { email: params.email },
    update: {
      name: params.name,
      role: params.role,
      passwordHash: params.passwordHash,
      isActive: true,
      mustChangePassword: false,
    },
    create: {
      email: params.email,
      name: params.name,
      role: params.role,
      passwordHash: params.passwordHash,
      isActive: true,
      mustChangePassword: false,
      sessionVersion: 0,
    },
  });
}

export async function runSeed(): Promise<void> {
  await ensureAdmin();
  const adminEmail = process.env.ADMIN_EMAIL!.trim().toLowerCase();

  const seedDemo =
    process.env.SEED_DEMO_DATA?.trim().toLowerCase() === "true";

  if (!seedDemo) {
    console.log(
      `Seed complete (admin only): ${adminEmail}. Set SEED_DEMO_DATA=true to seed demo accounts and borrowers.`
    );
    return;
  }

  const demoPassword = process.env.DEMO_USER_PASSWORD;
  if (!demoPassword) {
    throw new ServerConfigError(
      "DEMO_USER_PASSWORD is required when SEED_DEMO_DATA=true."
    );
  }
  const demoPolicyError = validatePasswordPolicy(demoPassword);
  if (demoPolicyError) {
    throw new ServerConfigError(
      `DEMO_USER_PASSWORD is invalid: ${demoPolicyError}`
    );
  }

  const demoHash = await hashPassword(demoPassword);

  const [manager, analyst1, analyst2] = await Promise.all([
    upsertDemoUser({
      email: "manager@demo.local",
      name: "Ritu Kapoor",
      role: "MANAGER",
      passwordHash: demoHash,
    }),
    upsertDemoUser({
      email: "analyst1@demo.local",
      name: "Priya Nair",
      role: "ANALYST",
      passwordHash: demoHash,
    }),
    upsertDemoUser({
      email: "analyst2@demo.local",
      name: "Arjun Rao",
      role: "ANALYST",
      passwordHash: demoHash,
    }),
    upsertDemoUser({
      email: "newcustomer1@demo.local",
      name: "Unlinked Customer One",
      role: "BORROWER",
      passwordHash: demoHash,
    }),
    upsertDemoUser({
      email: "newcustomer2@demo.local",
      name: "Unlinked Customer Two",
      role: "BORROWER",
      passwordHash: demoHash,
    }),
  ]);

  const samplePath = path.resolve(process.cwd(), "data/borrowers.sample.json");
  const sampleRaw = fs.readFileSync(samplePath, "utf8");
  const sampleRecords = JSON.parse(sampleRaw) as SampleBorrowerEntry[];

  for (const item of sampleRecords) {
    const email = `${item.borrowerId.toLowerCase()}@demo.local`;
    const borrowerUser = await upsertDemoUser({
      email,
      name: item.displayName,
      role: "BORROWER",
      passwordHash: demoHash,
    });

    const assignedAnalystId = ANALYST_1_BORROWERS.has(item.borrowerId)
      ? analyst1.id
      : ANALYST_2_BORROWERS.has(item.borrowerId)
        ? analyst2.id
        : null;

    await prisma.borrowerProfile.upsert({
      where: { borrowerId: item.borrowerId },
      update: {
        userId: borrowerUser.id,
        assignedAnalystId,
        asOfDate: item.asOfDate,
        declaredMonthlyIncome: item.declaredMonthlyIncome ?? null,
        loanId: item.loan.loanId,
        productType: item.loan.productType,
        sanctionedAmount: item.loan.sanctionedAmount,
        disbursementDate: item.loan.disbursementDate,
        tenureMonths: item.loan.tenureMonths,
        interestRatePct: item.loan.interestRatePct,
        emiAmount: item.loan.emiAmount,
        outstandingBalance: item.loan.outstandingBalance,
      },
      create: {
        borrowerId: item.borrowerId,
        userId: borrowerUser.id,
        assignedAnalystId,
        asOfDate: item.asOfDate,
        declaredMonthlyIncome: item.declaredMonthlyIncome ?? null,
        loanId: item.loan.loanId,
        productType: item.loan.productType,
        sanctionedAmount: item.loan.sanctionedAmount,
        disbursementDate: item.loan.disbursementDate,
        tenureMonths: item.loan.tenureMonths,
        interestRatePct: item.loan.interestRatePct,
        emiAmount: item.loan.emiAmount,
        outstandingBalance: item.loan.outstandingBalance,
      },
    });

    await ingestActivityPayloadDirect({
      borrowerId: item.borrowerId,
      asOfDate: item.asOfDate,
      outstandingBalance: item.loan.outstandingBalance,
      declaredMonthlyIncome: item.declaredMonthlyIncome,
      repaymentSchedule: item.repaymentSchedule ?? [],
      autoDebitAttempts: item.autoDebitAttempts ?? [],
      transactions: item.transactions ?? [],
      balanceSnapshots: item.balanceSnapshots ?? [],
      utilization: item.utilization ?? [],
    });
  }

  console.log("Seed complete:", {
    admin: adminEmail,
    manager: manager.email,
    analysts: [analyst1.email, analyst2.email],
    unlinkedBorrowers: ["newcustomer1@demo.local", "newcustomer2@demo.local"],
    borrowersSeeded: sampleRecords.length,
  });
}
