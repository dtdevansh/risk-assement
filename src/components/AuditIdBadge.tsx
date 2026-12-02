"use client";

import { useState } from "react";

export function AuditIdBadge({ auditId }: { auditId: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(auditId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      title="Copy Audit ID"
      className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-700 hover:bg-slate-100"
    >
      <span>Audit ID: {auditId}</span>
      <span className="text-[10px] font-sans text-slate-500">
        {copied ? "Copied" : "Copy"}
      </span>
    </button>
  );
}
