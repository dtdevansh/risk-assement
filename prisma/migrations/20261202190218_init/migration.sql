-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "mustChangePassword" BOOLEAN NOT NULL DEFAULT true,
    "sessionVersion" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "BorrowerProfile" (
    "borrowerId" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "assignedAnalystId" TEXT,
    "asOfDate" TEXT NOT NULL,
    "declaredMonthlyIncome" INTEGER,
    "loanId" TEXT NOT NULL,
    "productType" TEXT NOT NULL,
    "sanctionedAmount" INTEGER NOT NULL,
    "disbursementDate" TEXT NOT NULL,
    "tenureMonths" INTEGER NOT NULL,
    "interestRatePct" REAL NOT NULL,
    "emiAmount" INTEGER NOT NULL,
    "outstandingBalance" INTEGER NOT NULL,
    "dataHash" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "BorrowerProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "BorrowerProfile_assignedAnalystId_fkey" FOREIGN KEY ("assignedAnalystId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Installment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "borrowerId" TEXT NOT NULL,
    "installmentNo" INTEGER NOT NULL,
    "dueDate" TEXT NOT NULL,
    "emiDue" INTEGER NOT NULL,
    "amountPaid" INTEGER NOT NULL,
    "paidDate" TEXT,
    "status" TEXT NOT NULL,
    CONSTRAINT "Installment_borrowerId_fkey" FOREIGN KEY ("borrowerId") REFERENCES "BorrowerProfile" ("borrowerId") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AutoDebitAttempt" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "borrowerId" TEXT NOT NULL,
    "attemptDate" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "failureReason" TEXT,
    CONSTRAINT "AutoDebitAttempt_borrowerId_fkey" FOREIGN KEY ("borrowerId") REFERENCES "BorrowerProfile" ("borrowerId") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Transaction" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "borrowerId" TEXT NOT NULL,
    "txnId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    CONSTRAINT "Transaction_borrowerId_fkey" FOREIGN KEY ("borrowerId") REFERENCES "BorrowerProfile" ("borrowerId") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BalanceSnapshot" (
    "borrowerId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "accountBalance" INTEGER NOT NULL,

    PRIMARY KEY ("borrowerId", "month"),
    CONSTRAINT "BalanceSnapshot_borrowerId_fkey" FOREIGN KEY ("borrowerId") REFERENCES "BorrowerProfile" ("borrowerId") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "UtilizationSnapshot" (
    "borrowerId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "creditLimit" INTEGER NOT NULL,
    "utilizedAmount" INTEGER NOT NULL,

    PRIMARY KEY ("borrowerId", "month"),
    CONSTRAINT "UtilizationSnapshot_borrowerId_fkey" FOREIGN KEY ("borrowerId") REFERENCES "BorrowerProfile" ("borrowerId") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RiskSnapshot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "borrowerId" TEXT NOT NULL,
    "asOfDate" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "configVersion" TEXT NOT NULL,
    "dataHash" TEXT NOT NULL,
    "assessmentStatus" TEXT NOT NULL,
    "riskScore" INTEGER,
    "category" TEXT,
    "confidence" TEXT NOT NULL,
    "indicatorPointsJson" TEXT NOT NULL,
    "topReasonKey" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RiskSnapshot_borrowerId_fkey" FOREIGN KEY ("borrowerId") REFERENCES "BorrowerProfile" ("borrowerId") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AiAuditLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorUserId" TEXT NOT NULL,
    "actorRole" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "borrowerId" TEXT,
    "source" TEXT NOT NULL,
    "model" TEXT,
    "promptVersion" TEXT NOT NULL,
    "configVersion" TEXT NOT NULL,
    "dataHash" TEXT,
    "factSheetHash" TEXT NOT NULL,
    "factSheetJson" TEXT NOT NULL,
    "inputText" TEXT,
    "rawOutputsJson" TEXT NOT NULL,
    "finalOutputJson" TEXT NOT NULL,
    "groundingJson" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL,
    "fallbackReason" TEXT,
    "latencyMs" INTEGER NOT NULL,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER
);

-- CreateTable
CREATE TABLE "AdminAuditLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorUserId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT,
    "detailsJson" TEXT NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "BorrowerProfile_userId_key" ON "BorrowerProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "BorrowerProfile_loanId_key" ON "BorrowerProfile"("loanId");

-- CreateIndex
CREATE INDEX "BorrowerProfile_assignedAnalystId_idx" ON "BorrowerProfile"("assignedAnalystId");

-- CreateIndex
CREATE UNIQUE INDEX "Installment_borrowerId_installmentNo_key" ON "Installment"("borrowerId", "installmentNo");

-- CreateIndex
CREATE UNIQUE INDEX "Transaction_borrowerId_txnId_key" ON "Transaction"("borrowerId", "txnId");

-- CreateIndex
CREATE INDEX "RiskSnapshot_asOfDate_idx" ON "RiskSnapshot"("asOfDate");

-- CreateIndex
CREATE UNIQUE INDEX "RiskSnapshot_borrowerId_asOfDate_source_configVersion_dataHash_key" ON "RiskSnapshot"("borrowerId", "asOfDate", "source", "configVersion", "dataHash");

-- CreateIndex
CREATE INDEX "AiAuditLog_borrowerId_createdAt_idx" ON "AiAuditLog"("borrowerId", "createdAt");

-- CreateIndex
CREATE INDEX "AiAuditLog_purpose_createdAt_idx" ON "AiAuditLog"("purpose", "createdAt");
