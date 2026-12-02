"use client";

import type { Recommendation } from "@/types/recommendation";

export function RecommendationList({
  recommendations,
}: {
  recommendations: Recommendation[];
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <h2 className="text-sm font-semibold text-slate-900">
        Recommended Actions
      </h2>
      {recommendations.length === 0 ? (
        <p className="mt-2 text-xs text-slate-600">
          No intervention actions required at this time.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {recommendations.map((rec, idx) => (
            <li
              key={rec.action}
              className={`rounded-md border p-3 text-xs ${
                idx === 0
                  ? "border-slate-300 bg-slate-50"
                  : "border-slate-200 bg-white"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900">
                    {rec.label}
                  </span>
                  {idx === 0 && (
                    <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      Primary
                    </span>
                  )}
                </div>
                <span className="font-mono text-[11px] text-slate-500">
                  P{rec.priority} · {rec.triggeredBy.join(", ")}
                </span>
              </div>
              <p className="mt-1 text-slate-700">{rec.rationale}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
