"use client";

import { AuditIdBadge } from "./AuditIdBadge";
import { CitationChip } from "./CitationChip";
import { formatDpdUi, RiskBadge } from "./RiskBadge";
import type { SimulationResult as SimResultType } from "@/types/simulation";

export function SimulationResult({ result }: { result: SimResultType }) {
  const factMap = new Map(result.narrative.facts.map((f) => [f.id, f]));

  return (
    <div className="space-y-4 rounded-lg border-2 border-amber-300 bg-amber-50/30 p-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-amber-100 px-3 py-1.5 font-semibold text-amber-950">
        <span>Hypothetical — not the borrower&apos;s actual status</span>
        <span className="font-mono">Simulated as of {result.simAsOfDate}</span>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded border border-slate-200 bg-white p-3">
          <div className="font-semibold text-slate-500">
            Baseline ({result.baseline.asOfDate})
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="text-xl font-bold tabular-nums text-slate-900">
              {result.baseline.riskScore ?? "—"}
            </span>
            <RiskBadge category={result.baseline.category} />
          </div>
          <div className="mt-1 text-slate-600">
            DPD: {formatDpdUi(result.baseline.currentDpd)} · Primary:{" "}
            <span className="font-mono">
              {result.baseline.primaryAction ?? "—"}
            </span>
          </div>
        </div>

        <div className="rounded border border-slate-300 bg-white p-3">
          <div className="font-semibold text-slate-500">
            Simulated ({result.simulated.asOfDate}) ·{" "}
            <span className="uppercase">{result.categoryChange}</span>
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="text-xl font-bold tabular-nums text-slate-900">
              {result.simulated.riskScore ?? "—"}
            </span>
            <RiskBadge category={result.simulated.category} />
          </div>
          <div className="mt-1 text-slate-600">
            DPD: {formatDpdUi(result.simulated.currentDpd)} · Primary:{" "}
            <span className="font-mono">
              {result.simulated.primaryAction ?? "—"}
            </span>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50 text-left font-semibold text-slate-600">
            <tr>
              <th className="px-3 py-2">Indicator</th>
              <th className="px-3 py-2 text-right">Baseline</th>
              <th className="px-3 py-2 text-right">Simulated</th>
              <th className="px-3 py-2 text-right">Delta</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {result.indicatorDeltas.map((d) => (
              <tr key={d.key}>
                <td className="px-3 py-1.5 font-medium text-slate-800">
                  {d.label}
                </td>
                <td className="px-3 py-1.5 text-right tabular-nums">
                  {d.baselinePoints}
                </td>
                <td className="px-3 py-1.5 text-right tabular-nums font-semibold">
                  {d.simulatedPoints}
                </td>
                <td
                  className={`px-3 py-1.5 text-right tabular-nums font-semibold ${
                    d.delta > 0
                      ? "text-red-700"
                      : d.delta < 0
                        ? "text-emerald-700"
                        : "text-slate-500"
                  }`}
                >
                  {d.delta > 0
                    ? `↑ +${d.delta}`
                    : d.delta < 0
                      ? `↓ ${d.delta}`
                      : "0"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded border border-slate-200 bg-white p-3">
        <div className="font-semibold text-slate-900">Narrative</div>
        <p className="mt-1 text-slate-800">
          {result.narrative.content.summary.text}{" "}
          {result.narrative.content.summary.factIds.map((id) => (
            <CitationChip key={id} factId={id} fact={factMap.get(id)} />
          ))}
        </p>
        {result.narrative.content.changes.length > 0 && (
          <ul className="mt-2 list-disc space-y-1 pl-4 text-slate-700">
            {result.narrative.content.changes.map((c, i) => (
              <li key={i}>
                {c.text}{" "}
                {c.factIds.map((id) => (
                  <CitationChip key={id} factId={id} fact={factMap.get(id)} />
                ))}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
          <span>
            Source:{" "}
            {result.narrative.source === "llm" ? "Gemini AI" : "Template"}
          </span>
          <AuditIdBadge auditId={result.narrative.auditId} />
        </div>
      </div>

      {result.assumptionsApplied.length > 0 && (
        <div className="rounded border border-slate-200 bg-white p-3">
          <div className="font-semibold text-slate-900">
            Assumptions Applied
          </div>
          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-700">
            {result.assumptionsApplied.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
