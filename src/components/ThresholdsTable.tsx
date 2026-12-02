"use client";

import { useEffect, useState } from "react";

interface ThresholdsPayload {
  riskConfig: {
    version: string;
    CATEGORIES: { category: string; min: number; max: number }[];
    MAX_POINTS: Record<string, number>;
    OVERRIDES: Record<string, { id: string; minCategory: string }>;
  };
}

export function ThresholdsTable() {
  const [data, setData] = useState<ThresholdsPayload | null>(null);

  useEffect(() => {
    void fetch("/api/config/thresholds", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => setData(json as ThresholdsPayload | null));
  }, []);

  if (!data) {
    return (
      <div className="text-xs text-slate-500">
        Loading scoring thresholds...
      </div>
    );
  }

  return (
    <div className="space-y-3 text-xs">
      <div className="text-slate-600">
        Scoring config version:{" "}
        <span className="font-mono font-semibold text-slate-900">
          {data.riskConfig.version}
        </span>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded border border-slate-200 p-3">
          <h4 className="font-semibold text-slate-900">Indicator Weights</h4>
          <ul className="mt-2 space-y-1">
            {Object.entries(data.riskConfig.MAX_POINTS).map(([k, v]) => (
              <li key={k} className="flex justify-between">
                <span className="font-mono text-slate-700">{k}</span>
                <span className="tabular-nums font-semibold">{v} pts</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded border border-slate-200 p-3">
          <h4 className="font-semibold text-slate-900">Category Bands</h4>
          <ul className="mt-2 space-y-1">
            {data.riskConfig.CATEGORIES.map((c) => (
              <li key={c.category} className="flex justify-between">
                <span className="font-medium text-slate-800">{c.category}</span>
                <span className="tabular-nums text-slate-600">
                  {c.min}–{c.max}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
