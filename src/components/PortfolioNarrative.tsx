"use client";

import { AuditIdBadge } from "./AuditIdBadge";
import { CitationChip } from "./CitationChip";
import type { AiResponse, PortfolioNarrativeContent } from "@/types/ai";

export function PortfolioNarrative({
  narrative,
  isLoading,
  onRefresh,
}: {
  narrative: AiResponse<PortfolioNarrativeContent> | null;
  isLoading: boolean;
  onRefresh: () => void;
}) {
  if (isLoading && !narrative) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-500">
        Generating portfolio summary...
      </div>
    );
  }

  if (!narrative) {
    return null;
  }

  const factMap = new Map(narrative.facts.map((f) => [f.id, f]));

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">
          Executive Portfolio Narrative
        </h2>
        <button
          type="button"
          onClick={onRefresh}
          className="rounded border border-slate-300 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
        >
          Regenerate
        </button>
      </div>

      <p className="text-sm text-slate-900">
        {narrative.content.summary.text}{" "}
        {narrative.content.summary.factIds.map((id) => (
          <CitationChip key={id} factId={id} fact={factMap.get(id)} />
        ))}
      </p>

      {narrative.content.points.length > 0 && (
        <ul className="list-disc space-y-1 pl-4 text-slate-700">
          {narrative.content.points.map((p, i) => (
            <li key={i}>
              {p.text}{" "}
              {p.factIds.map((id) => (
                <CitationChip key={id} factId={id} fact={factMap.get(id)} />
              ))}
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
        <span>
          Source:{" "}
          {narrative.source === "llm"
            ? `AI (${narrative.model ?? "Gemini"})`
            : "Template"}
        </span>
        <AuditIdBadge auditId={narrative.auditId} />
      </div>
    </div>
  );
}
