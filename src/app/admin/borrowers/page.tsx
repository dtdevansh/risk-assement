"use client";

import Link from "next/link";
import { CreateBorrowerForm } from "@/components/CreateBorrowerForm";
import { EmptyState } from "@/components/EmptyState";
import { IngestForm } from "@/components/IngestForm";
import { NavBar } from "@/components/NavBar";
import { formatInrUi, RiskBadge } from "@/components/RiskBadge";
import { useAdminBorrowers } from "@/hooks/useAdminBorrowers";
import { useAdminUsers } from "@/hooks/useAdminUsers";

export default function AdminBorrowersPage() {
  const {
    data: borrowers,
    error,
    isLoading,
    refetch,
    createBorrower,
    ingestRecords,
  } = useAdminBorrowers();
  const { data: analystsData } = useAdminUsers({
    role: "ANALYST",
    active: true,
    pageSize: 100,
  });

  return (
    <div className="min-h-screen bg-slate-50">
      <NavBar />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6">
        <h1 className="text-lg font-bold text-slate-900">
          Borrower Profiles & Activity Ingestion
        </h1>

        <div className="grid gap-6 lg:grid-cols-2">
          <CreateBorrowerForm
            analysts={analystsData?.items ?? []}
            onSubmit={async (input) => {
              await createBorrower(input);
            }}
          />
          <IngestForm onIngest={ingestRecords} />
        </div>

        {isLoading && !borrowers ? (
          <div className="h-64 animate-pulse rounded-lg bg-slate-200" />
        ) : error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-700">
            <div>{error}</div>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-2 rounded bg-red-800 px-3 py-1 text-white"
            >
              Retry
            </button>
          </div>
        ) : borrowers && borrowers.length === 0 ? (
          <EmptyState
            title="No borrower profiles yet"
            description="Create a borrower user first, then create a borrower profile using the form above."
          />
        ) : borrowers ? (
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Borrower ID</th>
                  <th className="px-3 py-2.5">Name</th>
                  <th className="px-3 py-2.5">Email</th>
                  <th className="px-3 py-2.5">Loan</th>
                  <th className="px-3 py-2.5 text-right">Outstanding</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Analyst</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {borrowers.map((b) => (
                  <tr key={b.borrowerId} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono font-semibold">
                      <Link
                        href={`/borrowers/${b.borrowerId}`}
                        className="text-blue-700 hover:underline"
                      >
                        {b.borrowerId}
                      </Link>
                    </td>
                    <td className="px-3 py-2 font-medium text-slate-900">
                      {b.name}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-600">
                      {b.email}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-700">
                      {b.loanId} ({b.productType})
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatInrUi(b.outstandingBalance)}
                    </td>
                    <td className="px-3 py-2">
                      <RiskBadge category={b.category} score={b.riskScore} />
                    </td>
                    <td className="px-3 py-2 text-slate-700">
                      {b.assignedAnalyst?.name ?? "Unassigned"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </main>
    </div>
  );
}
