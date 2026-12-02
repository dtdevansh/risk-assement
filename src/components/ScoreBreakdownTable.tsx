"use client";

import type { IndicatorResult } from "@/types/indicators";

function tierColor(tier: IndicatorResult["tier"]): string {
  switch (tier) {
    case "severe":
      return "bg-red-100 text-red-800";
    case "moderate":
      return "bg-orange-100 text-orange-800";
    case "mild":
      return "bg-amber-100 text-amber-800";
    default:
      return "bg-slate-100 text-slate-700";
  }
}

export function ScoreBreakdownTable({
  indicators,
}: {
  indicators: IndicatorResult[];
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-4 py-3">
        <h2 className="text-sm font-semibold text-slate-900">
          Indicator Score Breakdown
        </h2>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-xs">
          <thead className="bg-slate-50 text-left font-semibold text-slate-600">
            <tr>
              <th className="px-3 py-2">Indicator</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Tier</th>
              <th className="px-3 py-2 text-right">Points</th>
              <th className="px-3 py-2">Rule Applied</th>
              <th className="px-3 py-2">Metrics</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {indicators.map((ind) => (
              <tr key={ind.key}>
                <td className="px-3 py-2 font-medium text-slate-900">
                  {ind.label}
                </td>
                <td className="px-3 py-2 font-mono text-[11px] text-slate-600">
                  {ind.status}
                </td>
                <td className="px-3 py-2">
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-medium capitalize ${tierColor(ind.tier)}`}
                  >
                    {ind.tier}
                  </span>
                </td>
                <td className="px-3 py-2 text-right tabular-nums font-semibold text-slate-900">
                  {ind.status === "ok" ? `${ind.points} / ${ind.maxPoints}` : "—"}
                </td>
                <td className="px-3 py-2 text-slate-700">
                  {ind.thresholdApplied}
                </td>
                <td className="px-3 py-2 font-mono text-[11px] text-slate-600">
                  {Object.entries(ind.metrics)
                    .filter(([, v]) => v !== null && v !== "")
                    .map(([k, v]) => `${k}: ${Array.isArray(v) ? `[${v.join(",")}]` : String(v)}`)
                    .join(" · ") || "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
