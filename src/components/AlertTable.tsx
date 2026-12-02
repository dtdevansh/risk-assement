"use client";

import Link from "next/link";
import { ConfidenceBadge } from "./ConfidenceBadge";
import { RiskBadge } from "./RiskBadge";
import type { AlertListItem, AlertSeverity } from "@/types/alert";

function severityBadgeClass(severity: AlertSeverity): string {
  switch (severity) {
    case "critical":
      return "bg-red-100 text-red-800 border-red-300";
    case "high":
      return "bg-orange-100 text-orange-800 border-orange-300";
    case "medium":
      return "bg-amber-100 text-amber-800 border-amber-300";
    case "low":
      return "bg-emerald-100 text-emerald-800 border-emerald-300";
  }
}

export function AlertTable({ items }: { items: AlertListItem[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="min-w-full divide-y divide-slate-200 text-xs">
        <thead className="bg-slate-50 text-left font-semibold text-slate-600">
          <tr>
            <th className="px-3 py-2.5">Severity</th>
            <th className="px-3 py-2.5">Borrower</th>
            <th className="px-3 py-2.5">Category</th>
            <th className="px-3 py-2.5 text-right">Score</th>
            <th className="px-3 py-2.5">Top Reason</th>
            <th className="px-3 py-2.5">Primary Action</th>
            <th className="px-3 py-2.5">Confidence</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {items.map((alert) => (
            <tr key={alert.alertId} className="hover:bg-slate-50">
              <td className="px-3 py-2.5">
                <span
                  className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase ${severityBadgeClass(alert.severity)}`}
                >
                  {alert.severity}
                </span>
              </td>
              <td className="px-3 py-2.5">
                <Link
                  href={`/borrowers/${alert.borrowerId}`}
                  className="font-mono font-semibold text-blue-700 hover:underline"
                >
                  {alert.borrowerId}
                </Link>{" "}
                <span className="text-slate-700">{alert.borrowerName}</span>
              </td>
              <td className="px-3 py-2.5">
                <RiskBadge category={alert.category} />
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums font-semibold text-slate-900">
                {alert.riskScore}
              </td>
              <td className="px-3 py-2.5 text-slate-700">
                {alert.topReason ?? "—"}
              </td>
              <td className="px-3 py-2.5 font-mono text-[11px] text-slate-700">
                {alert.primaryAction ?? "—"}
              </td>
              <td className="px-3 py-2.5">
                <ConfidenceBadge confidence={alert.confidence} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
