"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TrendPoint } from "@/types/trend";

const SERIES = [
  { key: "dpdLevel", label: "DPD Level", color: "#ef4444" },
  { key: "dpdTrend", label: "DPD Trend", color: "#f97316" },
  { key: "autoDebitFailures", label: "Auto-Debit", color: "#eab308" },
  { key: "partialOrMissedPayments", label: "Partial/Missed", color: "#ec4899" },
  { key: "incomeDecline", label: "Income", color: "#8b5cf6" },
  { key: "utilizationRise", label: "Utilization", color: "#06b6d4" },
  { key: "balanceDecline", label: "Balance", color: "#3b82f6" },
] as const;

export function IndicatorContributionChart({
  points,
}: {
  points: TrendPoint[];
}) {
  const rows = points.map((pt) => ({
    asOfDate: pt.asOfDate,
    dpdLevel: pt.indicatorPoints.dpdLevel ?? 0,
    dpdTrend: pt.indicatorPoints.dpdTrend ?? 0,
    autoDebitFailures: pt.indicatorPoints.autoDebitFailures ?? 0,
    partialOrMissedPayments: pt.indicatorPoints.partialOrMissedPayments ?? 0,
    incomeDecline: pt.indicatorPoints.incomeDecline ?? 0,
    utilizationRise: pt.indicatorPoints.utilizationRise ?? 0,
    balanceDecline: pt.indicatorPoints.balanceDecline ?? 0,
  }));

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <h2 className="text-sm font-semibold text-slate-900">
        Indicator Contributions Over Time
      </h2>
      <div className="mt-3 h-64 w-full">
        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={rows}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="asOfDate" tick={{ fontSize: 11 }} />
            <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            {SERIES.map((s) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.label}
                stackId="pts"
                fill={s.color}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
