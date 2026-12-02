"use client";

import { Line, LineChart, ResponsiveContainer, Tooltip, YAxis } from "recharts";

export function DpdSparkline({ dpdSeries }: { dpdSeries: number[] }) {
  if (dpdSeries.length < 2) {
    return null;
  }

  const data = dpdSeries.map((dpd, idx) => ({
    installment: `#${idx + 1}`,
    dpd,
  }));

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-slate-900">
          Lookback Installment DPD Sparkline
        </h3>
        <span className="font-mono text-xs text-slate-600">
          [{dpdSeries.join(", ")}]
        </span>
      </div>
      <div className="mt-2 h-24 w-full">
        <ResponsiveContainer width="100%" height={90}>
          <LineChart data={data}>
            <YAxis hide domain={[0, "dataMax + 5"]} />
            <Tooltip />
            <Line
              type="monotone"
              dataKey="dpd"
              stroke="#ea580c"
              strokeWidth={2}
              dot={{ r: 3 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
