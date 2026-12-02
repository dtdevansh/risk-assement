"use client";

import { BorrowerExplanationCard } from "@/components/BorrowerExplanationCard";
import { EmptyState } from "@/components/EmptyState";
import { NavBar } from "@/components/NavBar";
import { useMyExplanation } from "@/hooks/useMyExplanation";

export default function MePage() {
  const { data, error, errorCode, isLoading, refetch } = useMyExplanation();

  return (
    <div className="min-h-screen bg-slate-50">
      <NavBar />
      <main className="mx-auto max-w-2xl px-4 py-8">
        {isLoading ? (
          <div className="h-56 animate-pulse rounded-lg bg-slate-200" />
        ) : errorCode === "PROFILE_NOT_LINKED" ? (
          <EmptyState
            title="Account Not Linked Yet"
            description="Your account isn't linked to a loan yet. Please contact support."
          />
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
        ) : data && data.statusLabel === "Not enough information yet" ? (
          <EmptyState
            title="Not Enough Information Yet"
            description="We don't have enough information about your account yet."
          />
        ) : data ? (
          <BorrowerExplanationCard data={data} />
        ) : null}
      </main>
    </div>
  );
}
