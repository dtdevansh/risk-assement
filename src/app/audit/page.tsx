"use client";

import { useState } from "react";
import { AuditLogTable } from "@/components/AuditLogTable";
import { EmptyState } from "@/components/EmptyState";
import { NavBar } from "@/components/NavBar";
import { useAuditLogs } from "@/hooks/useAuditLogs";

export default function AuditPage() {
  const [purpose, setPurpose] = useState("");
  const [borrowerId, setBorrowerId] = useState("");
  const [source, setSource] = useState("");
  const [fallbackOnly, setFallbackOnly] = useState(false);
  const [page, setPage] = useState(1);

  const { data, error, isLoading, refetch } = useAuditLogs({
    purpose,
    borrowerId,
    source,
    fallbackOnly,
    page,
    pageSize: 25,
  });

  return (
    <div className="min-h-screen bg-slate-50">
      <NavBar />
      <main className="mx-auto max-w-7xl space-y-4 px-4 py-6">
        <div>
          <h1 className="text-lg font-bold text-slate-900">AI Audit Log</h1>
          <p className="text-xs text-slate-600">
            Append-only log of all Gemini and template outputs, grounding
            checks, and fact sheets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3 text-xs">
          <select
            value={purpose}
            onChange={(e) => {
              setPurpose(e.target.value);
              setPage(1);
            }}
            className="rounded border border-slate-300 bg-white px-2.5 py-1"
          >
            <option value="">All purposes</option>
            <option value="ANALYST_EXPLANATION">ANALYST_EXPLANATION</option>
            <option value="BORROWER_EXPLANATION">BORROWER_EXPLANATION</option>
            <option value="QUERY_ANSWER">QUERY_ANSWER</option>
            <option value="SIMULATION_NARRATIVE">SIMULATION_NARRATIVE</option>
            <option value="PORTFOLIO_NARRATIVE">PORTFOLIO_NARRATIVE</option>
          </select>

          <select
            value={source}
            onChange={(e) => {
              setSource(e.target.value);
              setPage(1);
            }}
            className="rounded border border-slate-300 bg-white px-2.5 py-1"
          >
            <option value="">All sources</option>
            <option value="llm">llm</option>
            <option value="template">template</option>
          </select>

          <input
            type="text"
            value={borrowerId}
            onChange={(e) => {
              setBorrowerId(e.target.value.toUpperCase());
              setPage(1);
            }}
            placeholder="Borrower ID (e.g. B123)"
            className="rounded border border-slate-300 px-2.5 py-1 font-mono"
          />

          <label className="flex items-center gap-1.5 text-slate-700">
            <input
              type="checkbox"
              checked={fallbackOnly}
              onChange={(e) => {
                setFallbackOnly(e.target.checked);
                setPage(1);
              }}
            />
            <span>Fallback only</span>
          </label>
        </div>

        {isLoading && !data ? (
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
        ) : data && data.items.length === 0 ? (
          <EmptyState
            title="No AI audit records"
            description="AI audit rows will appear here after explanations, simulations, narratives, or queries are generated."
          />
        ) : data ? (
          <>
            <AuditLogTable items={data.items} />
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>
                Showing page {data.page} · {data.total} total records
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1 disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page * data.pageSize >= data.total}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1 disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        ) : null}
      </main>
    </div>
  );
}
