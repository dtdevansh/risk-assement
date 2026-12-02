"use client";

import { useState } from "react";
import { AnalystQueryBox } from "@/components/AnalystQueryBox";
import { BorrowerTable } from "@/components/BorrowerTable";
import { CategoryFilter } from "@/components/CategoryFilter";
import { EmptyState } from "@/components/EmptyState";
import { NavBar } from "@/components/NavBar";
import { SummaryCards } from "@/components/SummaryCards";
import { ThresholdsTable } from "@/components/ThresholdsTable";
import { useBorrowers } from "@/hooks/useBorrowers";
import { useSession } from "@/hooks/useSession";

export default function DashboardPage() {
  const { data: actor } = useSession();
  const [category, setCategory] = useState("");
  const [confidence, setConfidence] = useState("");
  const [search, setSearch] = useState("");
  const [showQuery, setShowQuery] = useState(false);
  const [showScoring, setShowScoring] = useState(false);

  const { data, error, isLoading, refetch } = useBorrowers({
    category,
    confidence,
    search,
  });

  const isAnalyst = actor?.role === "ANALYST";
  const showAnalystColumn =
    actor?.role === "ADMIN" || actor?.role === "MANAGER";

  return (
    <div className="min-h-screen bg-slate-50">
      <NavBar />
      <main className="mx-auto max-w-7xl space-y-4 px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {isAnalyst ? "My Assigned Borrowers" : "Borrower Risk Dashboard"}
            </h1>
            <p className="text-xs text-slate-600">
              Deterministic early-warning scoring sorted by risk priority.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setShowQuery((s) => !s)}
              className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {showQuery ? "Hide Query Assistant" : "Analyst Query"}
            </button>
            <button
              type="button"
              onClick={() => setShowScoring((s) => !s)}
              className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {showScoring ? "Hide Scoring Rules" : "How scoring works"}
            </button>
          </div>
        </div>

        {showQuery && <AnalystQueryBox />}

        {showScoring && (
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <ThresholdsTable />
          </div>
        )}

        {data && <SummaryCards summary={data.summary} />}

        <CategoryFilter
          category={category}
          confidence={confidence}
          search={search}
          onCategoryChange={setCategory}
          onConfidenceChange={setConfidence}
          onSearchChange={setSearch}
        />

        {isLoading && !data ? (
          <div className="space-y-2">
            <div className="h-12 animate-pulse rounded bg-slate-200" />
            <div className="h-64 animate-pulse rounded bg-slate-200" />
          </div>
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
        ) : data && data.summary.totalBorrowers === 0 ? (
          <EmptyState
            title={
              isAnalyst
                ? "No borrowers are assigned to you yet."
                : "No borrower profiles found"
            }
            description={
              isAnalyst
                ? "An administrator will assign borrower accounts to your queue."
                : "Create a borrower user, then create a borrower profile."
            }
            actionLabel={actor?.role === "ADMIN" ? "Go to Admin Borrowers" : undefined}
            actionHref={actor?.role === "ADMIN" ? "/admin/borrowers" : undefined}
          />
        ) : data && data.items.length === 0 ? (
          <EmptyState
            title="No matching borrowers"
            description="Adjust your category, confidence, or search filters."
          />
        ) : data ? (
          <BorrowerTable items={data.items} showAnalyst={showAnalystColumn} />
        ) : null}
      </main>
    </div>
  );
}
