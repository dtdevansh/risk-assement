"use client";

import { formatInrUi } from "./RiskBadge";
import type { AnalystWorkloadItem } from "@/types/portfolio";

export function AnalystWorkloadTable({
  workload,
}: {
  workload: AnalystWorkloadItem[];
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs">
      <h2 className="text-sm font-semibold text-slate-900">
        Analyst Workload
      </h2>
      <div className="mt-3 overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50 text-left font-semibold text-slate-600">
            <tr>
              <th className="px-3 py-2">Analyst</th>
              <th className="px-3 py-2 text-right">Assigned</th>
              <th className="px-3 py-2 text-right">Open Alerts</th>
              <th className="px-3 py-2 text-right">Critical</th>
              <th className="px-3 py-2 text-right">Exposure at Risk</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {workload.map((row) => (
              <tr key={row.analystId ?? "unassigned"}>
                <td className="px-3 py-1.5 font-medium text-slate-800">
                  {row.analystName}
                </td>
                <td className="px-3 py-1.5 text-right tabular-nums">
                  {row.assignedBorrowers}
                </td>
                <td className="px-3 py-1.5 text-right tabular-nums">
                  {row.openAlerts}
                </td>
                <td className="px-3 py-1.5 text-right tabular-nums font-semibold text-red-700">
                  {row.criticalCount}
                </td>
                <td className="px-3 py-1.5 text-right tabular-nums">
                  {formatInrUi(row.exposureAtRisk)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
