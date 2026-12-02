export type ProductType =
  | "personal"
  | "home"
  | "auto"
  | "business"
  | "gold"
  | "education";

export type InstallmentStatus = "paid" | "partial" | "missed" | "pending";

export type AutoDebitFailureReason =
  | "insufficient_funds"
  | "mandate_revoked"
  | "account_closed"
  | "technical";

export type TxnCategory =
  | "salary"
  | "business_income"
  | "emi"
  | "utility"
  | "cash_withdrawal"
  | "transfer"
  | "other";

export interface Loan {
  loanId: string;
  productType: ProductType;
  sanctionedAmount: number;
  disbursementDate: string;
  tenureMonths: number;
  interestRatePct: number;
  emiAmount: number;
  outstandingBalance: number;
}

export interface Installment {
  installmentNo: number;
  dueDate: string;
  emiDue: number;
  amountPaid: number;
  paidDate: string | null;
  status: InstallmentStatus;
}

export interface AutoDebitAttempt {
  attemptDate: string;
  amount: number;
  status: "success" | "failed";
  failureReason?: AutoDebitFailureReason;
}

export interface Transaction {
  txnId: string;
  date: string;
  type: "credit" | "debit";
  category: TxnCategory;
  amount: number;
}

export interface BalanceSnapshot {
  month: string;
  accountBalance: number;
}

export interface UtilizationSnapshot {
  month: string;
  creditLimit: number;
  utilizedAmount: number;
}

/** The engine's input. Built by borrowerRepository from the DB. Pure data; no user/auth fields. */
export interface BorrowerRecord {
  borrowerId: string;
  displayName: string; // from linked User.name — PII, never sent to the LLM
  asOfDate: string;
  declaredMonthlyIncome?: number;
  loan: Loan;
  repaymentSchedule: Installment[];
  autoDebitAttempts: AutoDebitAttempt[];
  transactions: Transaction[];
  balanceSnapshots: BalanceSnapshot[];
  utilization: UtilizationSnapshot[];
}

export interface ActivityPayload {
  borrowerId: string;
  asOfDate: string;
  outstandingBalance?: number;
  declaredMonthlyIncome?: number;
  repaymentSchedule?: Installment[];
  autoDebitAttempts?: AutoDebitAttempt[];
  transactions?: Transaction[];
  balanceSnapshots?: BalanceSnapshot[];
  utilization?: UtilizationSnapshot[];
}

export interface CreateBorrowerInput {
  userId: string;
  borrowerId?: string;
  asOfDate: string;
  declaredMonthlyIncome?: number;
  assignedAnalystId?: string | null;
  loan: Loan;
}

export interface IngestionErrorItem {
  path: string;
  message: string;
}

export interface IngestionRejectedItem {
  index: number;
  borrowerId?: string;
  errors: IngestionErrorItem[];
}

export interface IngestionWarningItem {
  borrowerId: string;
  message: string;
}

export interface IngestionResult {
  ingested: string[];
  rejected: IngestionRejectedItem[];
  warnings: IngestionWarningItem[];
}
