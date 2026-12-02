"use client";

import { formatInrUi } from "./RiskBadge";
import type { PortfolioSummary } from "@/types/portfolio";

export function PortfolioKpiCards({ kpis }: { kpis: PortfolioSummary["kpis"] }) {
  const totalOpenAlerts =
    kpis.openAlertsBySeverity.critical +
    kpis.openAlertsBySeverity.high +
    kpis.openAlertsBySeverity.medium +
    kpis.openAlertsBySeverity.low;

  const cards = [
    {
      label: "Total Borrowers",
      value: String(kpis.totalBorrowers),
      sub:
        kpis.asOfDateMin && kpis.asOfDateMax
          ? `As of ${kpis.asOfDateMax}`
          : "No profiles",
    },
    {
      label: "Total Exposure",
      value: formatInrUi(kpis.totalExposure),
      sub: `Avg score: ${kpis.averageScore ?? "—"}`,
    },
    {
      label: "Exposure at Risk",
      value: formatInrUi(kpis.exposureAtRisk),
      sub: `${kpis.exposureAtRiskPct}% of portfolio`,
    },
    {
      label: "Open Alerts",
      value: String(totalOpenAlerts),
      sub: `C:${kpis.openAlertsBySeverity.critical} H:${kpis.openAlertsBySeverity.high} M:${kpis.openAlertsBySeverity.medium} L:${kpis.openAlertsBySeverity.low}`,
    },
    {
      label: "Not Assessed",
      value: String(kpis.notAssessedCount),
      sub: formatInrUi(kpis.notAssessedExposure),
    },
    {
      label: "Unassigned / Low Conf",
      value: `${kpis.unassignedCount} / ${kpis.lowConfidenceCount}`,
      sub: "Unassigned · Low confidence",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
      {cards.map((c) => (
        <div
          key={c.label}
          className="rounded-lg border border-slate-200 bg-white p-3"
        >
          <div className="text-xs font-medium text-slate-500">{c.label}</div>
          <div className="mt-1 text-lg font-bold tabular-nums text-slate-900">
            {c.value}
          </div>
          <div className="mt-0.5 text-[11px] tabular-nums text-slate-600">
            {c.sub}
          </div>
        </div>
      ))}
    </div>
  );
}
