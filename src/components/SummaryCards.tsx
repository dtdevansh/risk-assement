"use client";

import { formatInrUi } from "./RiskBadge";
import type { RiskCategory } from "@/types/risk";

export interface DashboardSummary {
  totalBorrowers: number;
  totalExposure: number;
  byCategory: Record<RiskCategory | "Not assessed", number>;
  exposureByCategory: Record<RiskCategory | "Not assessed", number>;
}

export function SummaryCards({ summary }: { summary: DashboardSummary }) {
  const cards: {
    label: string;
    count: number;
    exposure: number;
    accent: string;
  }[] = [
    {
      label: "Total",
      count: summary.totalBorrowers,
      exposure: summary.totalExposure,
      accent: "border-slate-200",
    },
    {
      label: "Critical",
      count: summary.byCategory.Critical,
      exposure: summary.exposureByCategory.Critical,
      accent: "border-l-4 border-l-red-500 border-slate-200",
    },
    {
      label: "High Risk",
      count: summary.byCategory["High Risk"],
      exposure: summary.exposureByCategory["High Risk"],
      accent: "border-l-4 border-l-orange-500 border-slate-200",
    },
    {
      label: "Watchlist",
      count: summary.byCategory.Watchlist,
      exposure: summary.exposureByCategory.Watchlist,
      accent: "border-l-4 border-l-amber-500 border-slate-200",
    },
    {
      label: "Low",
      count: summary.byCategory.Low,
      exposure: summary.exposureByCategory.Low,
      accent: "border-l-4 border-l-emerald-500 border-slate-200",
    },
  ];

  if (summary.byCategory["Not assessed"] > 0) {
    cards.push({
      label: "Not assessed",
      count: summary.byCategory["Not assessed"],
      exposure: summary.exposureByCategory["Not assessed"],
      accent: "border-l-4 border-l-slate-400 border-slate-200",
    });
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {cards.map((c) => (
        <div
          key={c.label}
          className={`rounded-lg border bg-white p-3 shadow-xs ${c.accent}`}
        >
          <div className="text-xs font-medium text-slate-500">{c.label}</div>
          <div className="mt-1 text-xl font-bold tabular-nums text-slate-900">
            {c.count}
          </div>
          <div className="mt-0.5 text-xs tabular-nums text-slate-600">
            {formatInrUi(c.exposure)}
          </div>
        </div>
      ))}
    </div>
  );
}
