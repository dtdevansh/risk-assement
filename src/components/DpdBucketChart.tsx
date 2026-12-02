"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatInrUi } from "./RiskBadge";
import type { PortfolioDpdBucket } from "@/types/portfolio";

export function DpdBucketChart({
  buckets,
}: {
  buckets: PortfolioDpdBucket[];
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <h2 className="text-sm font-semibold text-slate-900">DPD / SMA Buckets</h2>
      <div className="mt-3 h-56 w-full">
        <ResponsiveContainer width="100%" height={215}>
          <BarChart data={buckets}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="bucket" tick={{ fontSize: 10 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip
              formatter={(value, name) =>
                name === "exposure"
                  ? formatInrUi(Number(value))
                  : String(value ?? "—")
              }
            />
            <Bar dataKey="count" name="Borrowers" fill="#334155" isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
