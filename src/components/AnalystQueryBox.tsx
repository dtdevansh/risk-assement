"use client";

import { FormEvent, useState } from "react";
import { useAnalystQuery } from "@/hooks/useAnalystQuery";
import { AuditIdBadge } from "./AuditIdBadge";
import { CitationChip } from "./CitationChip";
import { SimulationResult } from "./SimulationResult";

const DEFAULT_EXAMPLES = [
  "Why was borrower B123 flagged?",
  "What if B123 misses the next EMI?",
  "Which borrowers are Critical?",
  "Is B123 getting worse?",
];

export function AnalystQueryBox({
  contextBorrowerId,
}: {
  contextBorrowerId?: string;
}) {
  const { data, error, isLoading, ask } = useAnalystQuery(contextBorrowerId);
  const [question, setQuestion] = useState("");

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    void ask(question.trim());
  };

  const examples = contextBorrowerId
    ? [
        `Why was borrower ${contextBorrowerId} flagged?`,
        `What if ${contextBorrowerId} misses the next EMI?`,
        `Is ${contextBorrowerId} getting worse?`,
        `What should we do for ${contextBorrowerId}?`,
      ]
    : DEFAULT_EXAMPLES;

  const factMap = new Map((data?.facts ?? []).map((f) => [f.id, f]));

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">
          Analyst Query Assistant
        </h2>
        {contextBorrowerId && (
          <span className="font-mono text-[11px] text-slate-500">
            Context: {contextBorrowerId}
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {examples.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => {
              setQuestion(ex);
              void ask(ex);
            }}
            className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-700 hover:bg-slate-100"
          >
            {ex}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          maxLength={500}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about risk drivers, trends, actions, or run a what-if..."
          className="flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
        />
        <button
          type="submit"
          disabled={isLoading || !question.trim()}
          className="rounded-md bg-slate-900 px-4 py-1.5 font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {isLoading ? "Asking..." : "Ask"}
        </button>
      </form>

      {error && (
        <div className="rounded border border-red-200 bg-red-50 p-2.5 text-red-700">
          {error}
        </div>
      )}

      {data && (
        <div className="space-y-2 rounded border border-slate-200 bg-slate-50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>
              Intent: <strong className="text-slate-700">{data.intent}</strong>
              {data.refused && data.refusalReason
                ? ` · Refused (${data.refusalReason})`
                : ""}
            </span>
            {data.auditId && <AuditIdBadge auditId={data.auditId} />}
          </div>

          <div className="space-y-1 text-sm text-slate-900">
            {data.answer.map((item, i) => (
              <p key={i}>
                {item.text}{" "}
                {item.factIds.map((id) => (
                  <CitationChip key={id} factId={id} fact={factMap.get(id)} />
                ))}
              </p>
            ))}
          </div>

          {data.simulation && <SimulationResult result={data.simulation} />}
        </div>
      )}
    </div>
  );
}
