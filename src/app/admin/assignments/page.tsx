"use client";

import { AssignmentTable } from "@/components/AssignmentTable";
import { EmptyState } from "@/components/EmptyState";
import { NavBar } from "@/components/NavBar";
import { useAdminBorrowers } from "@/hooks/useAdminBorrowers";
import { useAdminUsers } from "@/hooks/useAdminUsers";

export default function AdminAssignmentsPage() {
  const {
    data: borrowers,
    error,
    isLoading,
    refetch,
    assignAnalyst,
  } = useAdminBorrowers();
  const { data: analystsData } = useAdminUsers({
    role: "ANALYST",
    active: true,
    pageSize: 100,
  });

  return (
    <div className="min-h-screen bg-slate-50">
      <NavBar />
      <main className="mx-auto max-w-7xl space-y-4 px-4 py-6">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Analyst Assignments
          </h1>
          <p className="text-xs text-slate-600">
            Unassigned borrowers are listed first. Select rows for bulk
            assignment or update individual dropdowns.
          </p>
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
            title="No borrower profiles to assign"
            description="Create borrower profiles first."
            actionLabel="Go to Admin Borrowers"
            actionHref="/admin/borrowers"
          />
        ) : borrowers ? (
          <AssignmentTable
            borrowers={borrowers}
            analysts={analystsData?.items ?? []}
            onAssign={assignAnalyst}
          />
        ) : null}
      </main>
    </div>
  );
}
