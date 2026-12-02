"use client";

import Link from "next/link";
import { ConfidenceBadge } from "./ConfidenceBadge";
import { formatDpdUi, formatInrUi, RiskBadge } from "./RiskBadge";
import type { BorrowerListItem } from "@/types/risk";

export function BorrowerTable({
  items,
  showAnalyst,
}: {
  items: BorrowerListItem[];
  showAnalyst: boolean;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="min-w-full divide-y divide-slate-200 text-xs">
        <thead className="bg-slate-50 text-left font-semibold text-slate-600">
          <tr>
            <th className="px-3 py-2.5">ID</th>
            <th className="px-3 py-2.5">Borrower</th>
            <th className="px-3 py-2.5">Product</th>
            <th className="px-3 py-2.5 text-right">Outstanding</th>
            <th className="px-3 py-2.5 text-right">EMI</th>
            <th className="px-3 py-2.5 text-right">DPD</th>
            <th className="px-3 py-2.5">Score</th>
            <th className="px-3 py-2.5">Category & Confidence</th>
            <th className="px-3 py-2.5">Top Reason</th>
            <th className="px-3 py-2.5">Primary Action</th>
            <th className="px-3 py-2.5">Flags</th>
            {showAnalyst && <th className="px-3 py-2.5">Analyst</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {items.map((row) => (
            <tr key={row.borrowerId} className="hover:bg-slate-50">
              <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">
                <Link
                  href={`/borrowers/${row.borrowerId}`}
                  className="text-blue-700 hover:underline"
                >
                  {row.borrowerId}
                </Link>
              </td>
              <td className="px-3 py-2.5 font-medium text-slate-900">
                <Link
                  href={`/borrowers/${row.borrowerId}`}
                  className="hover:underline"
                >
                  {row.name}
                </Link>
              </td>
              <td className="px-3 py-2.5 capitalize text-slate-600">
                {row.productType}
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums text-slate-800">
                {formatInrUi(row.outstandingBalance)}
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                {formatInrUi(row.emiAmount)}
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums font-medium text-slate-800">
                {formatDpdUi(row.currentDpd)}
              </td>
              <td className="px-3 py-2.5">
                {row.riskScore !== null ? (
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-16 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full bg-slate-800"
                        style={{ width: `${Math.min(100, row.riskScore)}%` }}
                      />
                    </div>
                    <span className="tabular-nums font-semibold text-slate-900">
                      {row.riskScore}
                    </span>
                  </div>
                ) : (
                  <span className="text-slate-400">—</span>
                )}
              </td>
              <td className="px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-1">
                  <RiskBadge category={row.category} />
                  <ConfidenceBadge confidence={row.confidence} />
                </div>
              </td>
              <td className="px-3 py-2.5 text-slate-700">
                {row.topReason ?? "—"}
              </td>
              <td className="px-3 py-2.5 font-mono text-[11px] text-slate-700">
                {row.primaryAction ?? "—"}
              </td>
              <td className="px-3 py-2.5">
                {row.reviewFlags.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {row.reviewFlags.map((flag) => (
                      <span
                        key={flag}
                        className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700"
                      >
                        {flag}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-slate-400">—</span>
                )}
              </td>
              {showAnalyst && (
                <td className="px-3 py-2.5">
                  {row.assignedAnalyst ? (
                    <span className="text-slate-800">
                      {row.assignedAnalyst.name}
                    </span>
                  ) : (
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                      Unassigned
                    </span>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
