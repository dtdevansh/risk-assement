"use client";

import { useState } from "react";
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatDpdUi, getCategoryHex, RiskBadge } from "./RiskBadge";
import type { RiskTrend, TrendPoint } from "@/types/trend";

function DirectionBadge({ direction }: { direction: RiskTrend["direction"] }) {
  const cls =
    direction === "worsening"
      ? "bg-red-50 text-red-700 border-red-200"
      : direction === "improving"
        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
        : direction === "stable"
          ? "bg-slate-100 text-slate-700 border-slate-200"
          : "bg-slate-50 text-slate-500 border-slate-200";
  return (
    <span
      className={`rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${cls}`}
    >
      Direction: {direction}
    </span>
  );
}

function CustomDot(props: {
  cx?: number;
  cy?: number;
  payload?: TrendPoint;
}) {
  const { cx, cy, payload } = props;
  if (
    cx === undefined ||
    cy === undefined ||
    !payload ||
    payload.riskScore === null
  ) {
    return null;
  }
  const color = getCategoryHex(payload.category);
  return (
    <g>
      <circle cx={cx} cy={cy} r={5} fill={color} stroke="#ffffff" strokeWidth={1.5} />
    </g>
  );
}

export function RiskTrendChart({ trend }: { trend: RiskTrend }) {
  const [showTable, setShowTable] = useState(false);

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            Risk Score Trend (Point-in-Time Replay)
          </h2>
          <DirectionBadge direction={trend.direction} />
        </div>
        <button
          type="button"
          onClick={() => setShowTable((s) => !s)}
          className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          {showTable ? "View as chart" : "View as table"}
        </button>
      </div>

      {!showTable ? (
        <div className="mt-3 h-64 w-full">
          <ResponsiveContainer width="100%" height={250}>
            <ComposedChart data={trend.points}>
              <ReferenceArea
                y1={0}
                y2={24}
                fill="#10b981"
                fillOpacity={0.08}
                label={{ value: "Low", position: "insideTopLeft", fontSize: 10, fill: "#065f46" }}
              />
              <ReferenceArea
                y1={25}
                y2={49}
                fill="#f59e0b"
                fillOpacity={0.08}
                label={{ value: "Watchlist", position: "insideTopLeft", fontSize: 10, fill: "#92400e" }}
              />
              <ReferenceArea
                y1={50}
                y2={74}
                fill="#f97316"
                fillOpacity={0.08}
                label={{ value: "High Risk", position: "insideTopLeft", fontSize: 10, fill: "#9a3412" }}
              />
              <ReferenceArea
                y1={75}
                y2={100}
                fill="#ef4444"
                fillOpacity={0.08}
                label={{ value: "Critical", position: "insideTopLeft", fontSize: 10, fill: "#991b1b" }}
              />
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="asOfDate" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const pt = payload[0].payload as TrendPoint;
                  return (
                    <div className="rounded border border-slate-200 bg-white p-2.5 text-xs shadow-md">
                      <div className="font-semibold text-slate-900">
                        {pt.asOfDate}
                      </div>
                      {pt.assessmentStatus === "not_assessed" ? (
                        <div className="mt-1 text-slate-600">Not assessed</div>
                      ) : (
                        <div className="mt-1 space-y-0.5 text-slate-700">
                          <div>
                            Score: <strong>{pt.riskScore}</strong> (
                            {pt.category})
                          </div>
                          <div>Confidence: {pt.confidence}</div>
                          <div>DPD: {formatDpdUi(pt.currentDpd)}</div>
                          {pt.topReason && <div>Top: {pt.topReason}</div>}
                        </div>
                      )}
                    </div>
                  );
                }}
              />
              <Line
                type="monotone"
                dataKey="riskScore"
                stroke="#0f172a"
                strokeWidth={2}
                connectNulls={false}
                dot={<CustomDot />}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left font-semibold text-slate-600">
              <tr>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Source</th>
                <th className="px-3 py-2 text-right">Score</th>
                <th className="px-3 py-2">Category</th>
                <th className="px-3 py-2">Confidence</th>
                <th className="px-3 py-2 text-right">DPD</th>
                <th className="px-3 py-2">Top Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {trend.points.map((pt) => (
                <tr key={`replay-${pt.asOfDate}`}>
                  <td className="px-3 py-2 font-mono">{pt.asOfDate}</td>
                  <td className="px-3 py-2 text-slate-500">Replay</td>
                  <td className="px-3 py-2 text-right tabular-nums font-semibold">
                    {pt.riskScore ?? "—"}
                  </td>
                  <td className="px-3 py-2">
                    <RiskBadge category={pt.category} />
                  </td>
                  <td className="px-3 py-2">{pt.confidence}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {formatDpdUi(pt.currentDpd)}
                  </td>
                  <td className="px-3 py-2 text-slate-700">
                    {pt.topReason ?? "—"}
                  </td>
                </tr>
              ))}
              {(trend.liveSnapshots ?? []).map((pt, i) => (
                <tr key={`live-${pt.asOfDate}-${i}`} className="bg-sky-50/40">
                  <td className="px-3 py-2 font-mono">{pt.asOfDate}</td>
                  <td className="px-3 py-2">
                    <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800">
                      recorded
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums font-semibold">
                    {pt.riskScore ?? "—"}
                  </td>
                  <td className="px-3 py-2">
                    <RiskBadge category={pt.category} />
                  </td>
                  <td className="px-3 py-2">{pt.confidence}</td>
                  <td className="px-3 py-2 text-right tabular-nums">—</td>
                  <td className="px-3 py-2 text-slate-700">
                    {pt.topReason ?? "—"}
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
