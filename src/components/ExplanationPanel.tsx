"use client";

import { useState } from "react";
import { AuditIdBadge } from "./AuditIdBadge";
import { CitationChip } from "./CitationChip";
import type { AiResponse, AnalystExplanationContent } from "@/types/ai";

export function ExplanationPanel({
  explanation,
  isLoading,
  error,
  onRegenerate,
}: {
  explanation: AiResponse<AnalystExplanationContent> | null;
  isLoading: boolean;
  error: string | null;
  onRegenerate: () => void;
}) {
  const [showChecks, setShowChecks] = useState(false);

  if (isLoading) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-500">
        Generating grounded explanation...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-700">
        {error}
      </div>
    );
  }

  if (!explanation) {
    return null;
  }

  const factMap = new Map(explanation.facts.map((f) => [f.id, f]));

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">
          AI Risk Explanation
        </h2>
        <button
          type="button"
          onClick={onRegenerate}
          className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          Regenerate
        </button>
      </div>

      <p className="text-sm text-slate-900">
        {explanation.content.summary.text}{" "}
        {explanation.content.summary.factIds.map((id) => (
          <CitationChip key={id} factId={id} fact={factMap.get(id)} />
        ))}
      </p>

      {explanation.content.reasons.length > 0 && (
        <div>
          <div className="font-semibold text-slate-700">Key Reasons</div>
          <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-800">
            {explanation.content.reasons.map((r, i) => (
              <li key={i}>
                {r.text}{" "}
                {r.factIds.map((id) => (
                  <CitationChip key={id} factId={id} fact={factMap.get(id)} />
                ))}
              </li>
            ))}
          </ul>
        </div>
      )}

      {explanation.content.actions.length > 0 && (
        <div>
          <div className="font-semibold text-slate-700">Action Guidance</div>
          <ul className="mt-1 space-y-1 text-slate-800">
            {explanation.content.actions.map((a) => (
              <li key={a.action}>
                <span className="font-mono font-semibold text-slate-700">
                  {a.action}:
                </span>{" "}
                {a.text}{" "}
                {a.factIds.map((id) => (
                  <CitationChip key={id} factId={id} fact={factMap.get(id)} />
                ))}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
        <div className="flex flex-wrap items-center gap-2">
          <span>
            Source:{" "}
            {explanation.source === "llm"
              ? `AI (${explanation.model ?? "Gemini"})`
              : "Template"}
          </span>
          <AuditIdBadge auditId={explanation.auditId} />
        </div>
        <button
          type="button"
          onClick={() => setShowChecks((s) => !s)}
          className="text-slate-600 underline"
        >
          {showChecks ? "Hide grounding checks" : "Show grounding checks"}
        </button>
      </div>

      {showChecks && (
        <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
          <div className="font-semibold text-slate-700">
            Grounding Checks ({explanation.grounding.passed ? "PASSED" : "FAILED"}
            {explanation.grounding.fallbackReason
              ? ` · fallback: ${explanation.grounding.fallbackReason}`
              : ""}
            )
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {explanation.grounding.checks.map((c) => (
              <span
                key={c.id}
                title={c.detail}
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                  c.passed
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-red-100 text-red-800"
                }`}
              >
                {c.id}: {c.passed ? "OK" : "FAIL"}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
