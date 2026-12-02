"use client";

import Link from "next/link";
import type { AiAuditLogItem } from "@/types/audit";

export function AuditLogTable({ items }: { items: AiAuditLogItem[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="min-w-full divide-y divide-slate-200 text-xs">
        <thead className="bg-slate-50 text-left font-semibold text-slate-600">
          <tr>
            <th className="px-3 py-2.5">Audit ID</th>
            <th className="px-3 py-2.5">Timestamp</th>
            <th className="px-3 py-2.5">Purpose</th>
            <th className="px-3 py-2.5">Borrower</th>
            <th className="px-3 py-2.5">Source / Model</th>
            <th className="px-3 py-2.5">Fallback</th>
            <th className="px-3 py-2.5 text-right">Attempts</th>
            <th className="px-3 py-2.5 text-right">Latency</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {items.map((row) => (
            <tr key={row.id} className="hover:bg-slate-50">
              <td className="px-3 py-2 font-mono">
                <Link
                  href={`/audit/${row.id}`}
                  className="text-blue-700 hover:underline"
                >
                  {row.id}
                </Link>
              </td>
              <td className="px-3 py-2 font-mono text-[11px] text-slate-600">
                {row.createdAt.slice(0, 19).replace("T", " ")}
              </td>
              <td className="px-3 py-2 font-mono text-[11px] text-slate-800">
                {row.purpose}
              </td>
              <td className="px-3 py-2 font-mono text-slate-700">
                {row.borrowerId ?? "Portfolio"}
              </td>
              <td className="px-3 py-2">
                <span
                  className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                    row.source === "llm"
                      ? "bg-sky-50 text-sky-800"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {row.source}
                </span>{" "}
                {row.model && (
                  <span className="font-mono text-[11px] text-slate-500">
                    {row.model}
                  </span>
                )}
              </td>
              <td className="px-3 py-2 font-mono text-[11px] text-amber-800">
                {row.fallbackReason ?? "—"}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {row.attempts}
              </td>
              <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                {row.latencyMs}ms
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
