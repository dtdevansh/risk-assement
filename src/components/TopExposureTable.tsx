"use client";

import Link from "next/link";
import { formatDpdUi, formatInrUi, RiskBadge } from "./RiskBadge";
import type { TopExposureItem } from "@/types/portfolio";

export function TopExposureTable({ items }: { items: TopExposureItem[] }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs">
      <h2 className="text-sm font-semibold text-slate-900">
        Top Exposure at Risk (High Risk & Critical)
      </h2>
      {items.length === 0 ? (
        <p className="mt-2 text-slate-500">
          No High Risk or Critical borrowers in the portfolio.
        </p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50 text-left font-semibold text-slate-600">
              <tr>
                <th className="px-3 py-2">Borrower</th>
                <th className="px-3 py-2">Category</th>
                <th className="px-3 py-2 text-right">Score</th>
                <th className="px-3 py-2 text-right">DPD</th>
                <th className="px-3 py-2 text-right">Outstanding</th>
                <th className="px-3 py-2">Analyst</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => (
                <tr key={item.borrowerId} className="hover:bg-slate-50">
                  <td className="px-3 py-2">
                    <Link
                      href={`/borrowers/${item.borrowerId}`}
                      className="font-mono font-semibold text-blue-700 hover:underline"
                    >
                      {item.borrowerId}
                    </Link>{" "}
                    <span className="text-slate-800">{item.name}</span>
                  </td>
                  <td className="px-3 py-2">
                    <RiskBadge category={item.category} />
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums font-semibold">
                    {item.riskScore}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {formatDpdUi(item.currentDpd)}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums font-semibold">
                    {formatInrUi(item.outstandingBalance)}
                  </td>
                  <td className="px-3 py-2 text-slate-600">
                    {item.analystName ?? "Unassigned"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
