"use client";

import type { PortfolioDriverStat } from "@/types/portfolio";

export function DriverBreakdownTable({
  drivers,
}: {
  drivers: PortfolioDriverStat[];
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs">
      <h2 className="text-sm font-semibold text-slate-900">Risk Drivers</h2>
      <div className="mt-3 overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50 text-left font-semibold text-slate-600">
            <tr>
              <th className="px-3 py-2">Indicator</th>
              <th className="px-3 py-2 text-right">Top Reason</th>
              <th className="px-3 py-2 text-right">Severe Tier</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {drivers.map((d) => (
              <tr key={d.key}>
                <td className="px-3 py-1.5 font-medium text-slate-800">
                  {d.label}
                </td>
                <td className="px-3 py-1.5 text-right tabular-nums">
                  {d.topReasonCount}
                </td>
                <td className="px-3 py-1.5 text-right tabular-nums font-semibold text-red-700">
                  {d.severeCount}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
