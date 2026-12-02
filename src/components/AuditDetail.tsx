"use client";

import type { AiAuditLogDetail } from "@/types/audit";

export function AuditDetail({ detail }: { detail: AiAuditLogDetail }) {
  return (
    <div className="space-y-4 text-xs">
      <div className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <div>
          <div className="text-slate-500">Audit ID</div>
          <div className="font-mono font-semibold text-slate-900">
            {detail.id}
          </div>
        </div>
        <div>
          <div className="text-slate-500">Purpose</div>
          <div className="font-mono font-semibold text-slate-900">
            {detail.purpose}
          </div>
        </div>
        <div>
          <div className="text-slate-500">Borrower / Subject</div>
          <div className="font-mono text-slate-900">
            {detail.borrowerId ?? "Portfolio"}
          </div>
        </div>
        <div>
          <div className="text-slate-500">Source & Model</div>
          <div className="font-mono text-slate-900">
            {detail.source} {detail.model ? `(${detail.model})` : ""}
          </div>
        </div>
        <div>
          <div className="text-slate-500">Versions (Prompt / Config)</div>
          <div className="font-mono text-slate-900">
            {detail.promptVersion} / {detail.configVersion}
          </div>
        </div>
        <div>
          <div className="text-slate-500">Fallback / Attempts / Latency</div>
          <div className="font-mono text-slate-900">
            {detail.fallbackReason ?? "None"} · {detail.attempts} ·{" "}
            {detail.latencyMs}ms
          </div>
        </div>
      </div>

      {detail.inputText && (
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h3 className="font-semibold text-slate-900">Input Text</h3>
          <pre className="mt-2 whitespace-pre-wrap rounded bg-slate-50 p-3 font-mono text-[11px] text-slate-800">
            {detail.inputText}
          </pre>
        </div>
      )}

      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <h3 className="font-semibold text-slate-900">Grounding Checks</h3>
        <pre className="mt-2 overflow-x-auto rounded bg-slate-50 p-3 font-mono text-[11px] text-slate-800">
          {JSON.stringify(detail.grounding, null, 2)}
        </pre>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <h3 className="font-semibold text-slate-900">Final Output</h3>
        <pre className="mt-2 overflow-x-auto rounded bg-slate-50 p-3 font-mono text-[11px] text-slate-800">
          {JSON.stringify(detail.finalOutput, null, 2)}
        </pre>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <h3 className="font-semibold text-slate-900">
          Fact Sheet ({detail.factSheetHash.slice(0, 12)}…)
        </h3>
        <pre className="mt-2 overflow-x-auto rounded bg-slate-50 p-3 font-mono text-[11px] text-slate-800">
          {JSON.stringify(detail.factSheet, null, 2)}
        </pre>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <h3 className="font-semibold text-slate-900">Raw Model Outputs</h3>
        <pre className="mt-2 overflow-x-auto rounded bg-slate-50 p-3 font-mono text-[11px] text-slate-800">
          {JSON.stringify(detail.rawOutputs, null, 2)}
        </pre>
      </div>
    </div>
  );
}
