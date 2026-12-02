"use client";

import type { Confidence } from "@/types/risk";

export function ConfidenceBadge({
  confidence,
  completeness,
}: {
  confidence: Confidence;
  completeness?: number;
}) {
  const cls =
    confidence === "High"
      ? "bg-sky-50 text-sky-800 border-sky-200"
      : confidence === "Medium"
        ? "bg-indigo-50 text-indigo-800 border-indigo-200"
        : "bg-slate-100 text-slate-700 border-slate-300";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium ${cls}`}
    >
      <span>{confidence} confidence</span>
      {completeness !== undefined && (
        <span className="tabular-nums opacity-75">({completeness}%)</span>
      )}
    </span>
  );
}
