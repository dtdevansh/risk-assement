"use client";

import { useState } from "react";
import { AlertTable } from "@/components/AlertTable";
import { EmptyState } from "@/components/EmptyState";
import { NavBar } from "@/components/NavBar";
import { useAlerts } from "@/hooks/useAlerts";
import { useSession } from "@/hooks/useSession";

const SEVERITIES = [
  { value: "", label: "All severities" },
  { value: "critical", label: "Critical" },
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
];

export default function AlertsPage() {
  const { data: actor } = useSession();
  const [severity, setSeverity] = useState("");
  const { data, error, isLoading, refetch } = useAlerts(severity);

  const isAnalyst = actor?.role === "ANALYST";

  return (
    <div className="min-h-screen bg-slate-50">
      <NavBar />
      <main className="mx-auto max-w-7xl space-y-4 px-4 py-6">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            {isAnalyst ? "My Alerts" : "Early-Warning Alert Queue"}
          </h1>
          <p className="text-xs text-slate-600">
            Open alerts sorted by severity and risk score.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-white p-3">
          {SEVERITIES.map((s) => (
            <button
              key={s.value || "all"}
              type="button"
              onClick={() => setSeverity(s.value)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                severity === s.value
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {s.label}
            </button>
          ))}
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
        ) : data && data.length === 0 ? (
          <EmptyState
            title={
              isAnalyst
                ? "No borrowers are assigned to you yet."
                : "No open alerts"
            }
            description={
              isAnalyst
                ? "No active alerts in your assigned borrower scope."
                : "No borrowers currently match the selected severity filter."
            }
          />
        ) : data ? (
          <AlertTable items={data} />
        ) : null}
      </main>
    </div>
  );
}
