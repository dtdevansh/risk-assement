"use client";

import { FormEvent, useState } from "react";
import { UserPicker } from "./UserPicker";
import type { CreateBorrowerInput, ProductType } from "@/types/borrower";
import type { UserSummary } from "@/types/user";

export function CreateBorrowerForm({
  analysts,
  onSubmit,
}: {
  analysts: UserSummary[];
  onSubmit: (input: CreateBorrowerInput) => Promise<void>;
}) {
  const [userId, setUserId] = useState("");
  const [borrowerId, setBorrowerId] = useState("");
  const [asOfDate, setAsOfDate] = useState("2026-11-30");
  const [declaredMonthlyIncome, setDeclaredMonthlyIncome] = useState("75000");
  const [assignedAnalystId, setAssignedAnalystId] = useState("");
  const [loanId, setLoanId] = useState("");
  const [productType, setProductType] = useState<ProductType>("personal");
  const [sanctionedAmount, setSanctionedAmount] = useState("500000");
  const [disbursementDate, setDisbursementDate] = useState("2026-06-01");
  const [tenureMonths, setTenureMonths] = useState("36");
  const [interestRatePct, setInterestRatePct] = useState("12.5");
  const [emiAmount, setEmiAmount] = useState("16700");
  const [outstandingBalance, setOutstandingBalance] = useState("450000");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        userId,
        ...(borrowerId.trim() ? { borrowerId: borrowerId.trim().toUpperCase() } : {}),
        asOfDate,
        ...(declaredMonthlyIncome
          ? { declaredMonthlyIncome: Number(declaredMonthlyIncome) }
          : {}),
        assignedAnalystId: assignedAnalystId || null,
        loan: {
          loanId: loanId.trim(),
          productType,
          sanctionedAmount: Number(sanctionedAmount),
          disbursementDate,
          tenureMonths: Number(tenureMonths),
          interestRatePct: Number(interestRatePct),
          emiAmount: Number(emiAmount),
          outstandingBalance: Number(outstandingBalance),
        },
      });
      setUserId("");
      setBorrowerId("");
      setLoanId("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create borrower profile"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 text-xs"
    >
      <h2 className="text-sm font-semibold text-slate-900">
        Create Borrower Profile
      </h2>
      {error && (
        <div className="rounded border border-red-200 bg-red-50 p-2 text-red-700">
          {error}
        </div>
      )}

      <UserPicker selectedUserId={userId} onSelect={setUserId} />

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="block font-medium text-slate-700">
            Borrower ID (optional, auto B###)
          </label>
          <input
            type="text"
            value={borrowerId}
            onChange={(e) => setBorrowerId(e.target.value)}
            placeholder="B130"
            className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5"
          />
        </div>
        <div>
          <label className="block font-medium text-slate-700">Loan ID</label>
          <input
            type="text"
            required
            value={loanId}
            onChange={(e) => setLoanId(e.target.value)}
            placeholder="PL-600130"
            className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5"
          />
        </div>
        <div>
          <label className="block font-medium text-slate-700">
            Product Type
          </label>
          <select
            value={productType}
            onChange={(e) => setProductType(e.target.value as ProductType)}
            className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
          >
            <option value="personal">personal</option>
            <option value="home">home</option>
            <option value="auto">auto</option>
            <option value="business">business</option>
            <option value="gold">gold</option>
            <option value="education">education</option>
          </select>
        </div>

        <div>
          <label className="block font-medium text-slate-700">
            As-of Date
          </label>
          <input
            type="date"
            required
            value={asOfDate}
            onChange={(e) => setAsOfDate(e.target.value)}
            className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5"
          />
        </div>
        <div>
          <label className="block font-medium text-slate-700">
            Disbursement Date
          </label>
          <input
            type="date"
            required
            value={disbursementDate}
            onChange={(e) => setDisbursementDate(e.target.value)}
            className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5"
          />
        </div>
        <div>
          <label className="block font-medium text-slate-700">
            Assign Analyst (optional)
          </label>
          <select
            value={assignedAnalystId}
            onChange={(e) => setAssignedAnalystId(e.target.value)}
            className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
          >
            <option value="">Unassigned</option>
            {analysts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-medium text-slate-700">
            Sanctioned (INR)
          </label>
          <input
            type="number"
            required
            min={0}
            value={sanctionedAmount}
            onChange={(e) => setSanctionedAmount(e.target.value)}
            className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5"
          />
        </div>
        <div>
          <label className="block font-medium text-slate-700">
            Outstanding (INR)
          </label>
          <input
            type="number"
            required
            min={0}
            value={outstandingBalance}
            onChange={(e) => setOutstandingBalance(e.target.value)}
            className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5"
          />
        </div>
        <div>
          <label className="block font-medium text-slate-700">EMI (INR)</label>
          <input
            type="number"
            required
            min={1}
            value={emiAmount}
            onChange={(e) => setEmiAmount(e.target.value)}
            className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5"
          />
        </div>

        <div>
          <label className="block font-medium text-slate-700">
            Tenure (Months)
          </label>
          <input
            type="number"
            required
            min={1}
            value={tenureMonths}
            onChange={(e) => setTenureMonths(e.target.value)}
            className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5"
          />
        </div>
        <div>
          <label className="block font-medium text-slate-700">
            Interest Rate (%)
          </label>
          <input
            type="number"
            step="0.1"
            required
            min={0}
            value={interestRatePct}
            onChange={(e) => setInterestRatePct(e.target.value)}
            className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5"
          />
        </div>
        <div>
          <label className="block font-medium text-slate-700">
            Declared Income (INR)
          </label>
          <input
            type="number"
            min={0}
            value={declaredMonthlyIncome}
            onChange={(e) => setDeclaredMonthlyIncome(e.target.value)}
            className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={submitting || !userId}
        className="rounded bg-slate-900 px-4 py-1.5 font-medium text-white hover:bg-slate-800 disabled:opacity-50"
      >
        {submitting ? "Creating..." : "Create borrower profile"}
      </button>
    </form>
  );
}
