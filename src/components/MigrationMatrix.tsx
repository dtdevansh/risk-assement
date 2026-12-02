"use client";

import type { PortfolioSummary } from "@/types/portfolio";
import type { RiskCategory } from "@/types/risk";

const ORDER: readonly (RiskCategory | "Not assessed")[] = [
  "Low",
  "Watchlist",
  "High Risk",
  "Critical",
  "Not assessed",
];

export function MigrationMatrix({
  migration,
}: {
  migration: PortfolioSummary["migration"];
}) {
  const countMap = new Map<string, number>();
  for (const c of migration.cells) {
    countMap.set(`${c.from}->${c.to}`, c.count);
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">
          Category Migration (vs {migration.previousMonthEnd ?? "prior month"})
        </h2>
        <div className="flex gap-3 text-slate-600">
          <span>
            Upgrades:{" "}
            <strong className="text-emerald-700">{migration.upgrades}</strong>
          </span>
          <span>
            Downgrades:{" "}
            <strong className="text-red-700">{migration.downgrades}</strong>
          </span>
          <span>
            Unchanged: <strong>{migration.unchanged}</strong>
          </span>
        </div>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50 text-left font-semibold text-slate-600">
            <tr>
              <th className="px-2 py-1.5">From \ To</th>
              {ORDER.map((to) => (
                <th key={to} className="px-2 py-1.5 text-center">
                  {to}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {ORDER.map((from) => (
              <tr key={from}>
                <td className="px-2 py-1.5 font-medium text-slate-800">
                  {from}
                </td>
                {ORDER.map((to) => {
                  const val = countMap.get(`${from}->${to}`) ?? 0;
                  return (
                    <td
                      key={to}
                      className={`px-2 py-1.5 text-center tabular-nums ${
                        val > 0
                          ? "font-semibold text-slate-900"
                          : "text-slate-300"
                      }`}
                    >
                      {val}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
