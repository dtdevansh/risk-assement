"use client";

import type { MyExplanationPayload } from "@/hooks/useMyExplanation";

export function BorrowerExplanationCard({
  data,
}: {
  data: MyExplanationPayload;
}) {
  const statusStyles =
    data.statusLabel === "On track"
      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
      : data.statusLabel === "Needs attention"
        ? "bg-amber-50 text-amber-800 border-amber-200"
        : data.statusLabel === "Action needed"
          ? "bg-orange-50 text-orange-800 border-orange-200"
          : "bg-slate-100 text-slate-700 border-slate-300";

  return (
    <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-semibold text-slate-900">
          Your Loan Account Summary
        </h1>
        <span
          className={`rounded-full border px-3 py-1 text-xs font-semibold ${statusStyles}`}
        >
          {data.statusLabel}
        </span>
      </div>

      <p className="text-sm text-slate-800">{data.content.summary.text}</p>

      {data.content.reasons.length > 0 && (
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            What we observed
          </h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm text-slate-700">
            {data.content.reasons.map((r, i) => (
              <li key={i}>{r.text}</li>
            ))}
          </ul>
        </div>
      )}

      {data.content.nextSteps.length > 0 && (
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Suggested Next Steps
          </h2>
          <ul className="mt-2 space-y-2">
            {data.content.nextSteps.map((step) => (
              <li
                key={step.stepId}
                className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800"
              >
                {step.text}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="border-t border-slate-100 pt-3 text-xs text-slate-500">
        Generated from your account data on {data.asOfDate}. Reference:{" "}
        <span className="font-mono">{data.auditId}</span>
      </div>
    </div>
  );
}
