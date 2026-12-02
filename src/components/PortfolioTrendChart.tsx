"use client";

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatInrUi } from "./RiskBadge";
import type { PortfolioTrendPoint } from "@/types/portfolio";

export function PortfolioTrendChart({
  points,
}: {
  points: PortfolioTrendPoint[];
}) {
  const rows = points.map((p) => ({
    monthEnd: p.monthEnd,
    Low: p.counts.Low,
    Watchlist: p.counts.Watchlist,
    HighRisk: p.counts["High Risk"],
    Critical: p.counts.Critical,
    NotAssessed: p.counts["Not assessed"],
    exposureAtRiskLakhs: Math.round(p.exposureAtRisk / 100000),
    exposureAtRisk: p.exposureAtRisk,
  }));

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <h2 className="text-sm font-semibold text-slate-900">
        Portfolio Risk Trend (Month-End Replay)
      </h2>
      <div className="mt-3 h-64 w-full">
        <ResponsiveContainer width="100%" height={245}>
          <ComposedChart data={rows}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="monthEnd" tick={{ fontSize: 11 }} />
            <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
            <YAxis
              yAxisId="right"
              orientation="right"
              tick={{ fontSize: 11 }}
              unit="L"
            />
            <Tooltip
              formatter={(value, name) =>
                name === "Exposure at Risk (₹L)"
                  ? formatInrUi(Number(value) * 100000)
                  : String(value ?? "—")
              }
            />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Bar yAxisId="left" dataKey="Low" stackId="c" fill="#10b981" isAnimationActive={false} />
            <Bar yAxisId="left" dataKey="Watchlist" stackId="c" fill="#f59e0b" isAnimationActive={false} />
            <Bar yAxisId="left" dataKey="HighRisk" name="High Risk" stackId="c" fill="#f97316" isAnimationActive={false} />
            <Bar yAxisId="left" dataKey="Critical" stackId="c" fill="#ef4444" isAnimationActive={false} />
            <Bar yAxisId="left" dataKey="NotAssessed" name="Not assessed" stackId="c" fill="#94a3b8" isAnimationActive={false} />
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="exposureAtRiskLakhs"
              name="Exposure at Risk (₹L)"
              stroke="#0f172a"
              strokeWidth={2}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
