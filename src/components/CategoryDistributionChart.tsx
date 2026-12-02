"use client";

import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatInrUi, getCategoryHex } from "./RiskBadge";
import type { PortfolioCategoryBucket } from "@/types/portfolio";

export function CategoryDistributionChart({
  distribution,
}: {
  distribution: PortfolioCategoryBucket[];
}) {
  const [mode, setMode] = useState<"count" | "exposure">("count");

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">
          Category Distribution
        </h2>
        <div className="flex rounded border border-slate-300 text-xs">
          <button
            type="button"
            onClick={() => setMode("count")}
            className={`px-2.5 py-1 ${
              mode === "count"
                ? "bg-slate-900 text-white"
                : "bg-white text-slate-700"
            }`}
          >
            Count
          </button>
          <button
            type="button"
            onClick={() => setMode("exposure")}
            className={`px-2.5 py-1 ${
              mode === "exposure"
                ? "bg-slate-900 text-white"
                : "bg-white text-slate-700"
            }`}
          >
            Exposure
          </button>
        </div>
      </div>

      <div className="mt-3 h-60 w-full">
        <ResponsiveContainer width="100%" height={230}>
          <BarChart data={distribution}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="category" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip
              formatter={(value) =>
                mode === "exposure" ? formatInrUi(Number(value)) : String(value ?? "—")
              }
            />
            <Bar dataKey={mode} isAnimationActive={false}>
              {distribution.map((entry) => (
                <Cell
                  key={entry.category}
                  fill={getCategoryHex(entry.category)}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
