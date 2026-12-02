"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { AuditDetail } from "@/components/AuditDetail";
import { NavBar } from "@/components/NavBar";
import { useAuditLogDetail } from "@/hooks/useAuditLogs";

export default function AuditDetailPage() {
  const params = useParams<{ id: string }>();
  const { data, error, isLoading, refetch } = useAuditLogDetail(params.id);

  return (
    <div className="min-h-screen bg-slate-50">
      <NavBar />
      <main className="mx-auto max-w-5xl space-y-4 px-4 py-6">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold text-slate-900">
            AI Audit Record Detail
          </h1>
          <Link
            href="/audit"
            className="text-xs font-medium text-blue-700 hover:underline"
          >
            ← Back to audit log
          </Link>
        </div>

        {isLoading ? (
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
        ) : data ? (
          <AuditDetail detail={data} />
        ) : null}
      </main>
    </div>
  );
}
